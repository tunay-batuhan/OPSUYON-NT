/**
 * Personelin görev kartı (eski panel src/components/tasks/personnel-task-card.tsx) ve görev dosyaları
 * (src/components/tasks/task-parts.tsx → TaskFiles). Bekleyen görevde "Kabul et" / "Sorun var"; kabul edilen görevde
 * "İşi bitirdim" ve "Sorun var". Sorun ve iş bitimi panelinde not + isteğe bağlı fotoğraf (en çok 6).
 * Eylemler aynı server action'lar: tasks.respondTask, tasks.prepareTaskUpload → PUT → tasks.registerTaskFile.
 */
import { createElement, useRef, useState, type ReactNode } from "react";
import { Alert, Image, Platform, Pressable, Text, TextInput, View } from "react-native";
import { AlertTriangle, Calendar, Camera, CheckCircle2, FileText, Hourglass, Loader2, MapPin, ThumbsUp, X } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { TASK_FILE_ACCEPT } from "@/lib/schemas-tasks";
import { FILE_STAGE_LABELS, isImageFile, type TaskFile } from "@/lib/task-detail";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { apiUrl, eylem } from "~/lib/api";
import { uploadTaskFile } from "./gorev-dosya";

const web = Platform.OS === "web";

export type PortalTask = {
  id: string;
  title: string;
  job: string | null;
  description: string | null;
  location: string | null;
  planned_date: string | null;
  planned_time: string | null;
  status: string;
  issue_note: string | null;
  finished_by_personnel_at: string | null;
  finish_note: string | null;
  project: string | null;
};

const dateLabel = (d: string) =>
  new Intl.DateTimeFormat("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));

const bigBtn = "inline-flex min-h-12 flex-1 flex-row items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold transition disabled:opacity-60";

/* ------------------------------------------------------------------ */
/* TaskFiles                                                           */
/* ------------------------------------------------------------------ */

/** Görevin fotoğraf ve belgeleri: görseller küçük resim, PDF'ler satır; tıklayınca yeni sekmede açılır. */
export function TaskFiles({ files, empty = "Dosya eklenmemiş." }: { files: TaskFile[]; empty?: string }) {
  if (files.length === 0) return <Text className="text-sm text-muted">{empty}</Text>;
  const images = files.filter(isImageFile);
  const docs = files.filter((f) => !isImageFile(f));
  return (
    <View className="gap-3">
      {images.length > 0 && (
        <View role="list" className={web ? "grid grid-cols-3 gap-2 sm:grid-cols-4" : "flex-row flex-wrap gap-2"}>
          {images.map((f) => (
            <View role="listitem" key={f.id} className={web ? undefined : "w-[31%]"}>
              <DisLink
                href={`/api/is-planlama/dosya/${f.id}?goster=1`}
                target="_blank"
                rel="noopener"
                title={`${f.file_name} · ${FILE_STAGE_LABELS[f.stage] ?? ""}`}
                className="group block overflow-hidden rounded-lg border border-border bg-surface-2"
              >
                <Image
                  source={{ uri: apiUrl(`/api/is-planlama/dosya/${f.id}?goster=1&ham=1`) }}
                  aria-label={f.file_name}
                  resizeMode="cover"
                  className="aspect-square w-full transition-transform group-hover:scale-105"
                />
                <Text numberOfLines={1} className="block truncate px-2 py-1 text-[11px] text-muted">{FILE_STAGE_LABELS[f.stage] ?? f.file_name}</Text>
              </DisLink>
            </View>
          ))}
        </View>
      )}
      {docs.length > 0 && (
        <View role="list" className="gap-1.5">
          {docs.map((f) => (
            <View role="listitem" key={f.id}>
              <DisLink
                href={`/api/is-planlama/dosya/${f.id}?goster=1`}
                target="_blank"
                rel="noopener"
                className="flex flex-row items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-surface-2"
              >
                <Ikon icon={FileText} className="size-4 shrink-0 text-danger" />
                <Text numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">{f.file_name}</Text>
                <Text className="shrink-0 text-xs text-muted">{FILE_STAGE_LABELS[f.stage]}</Text>
              </DisLink>
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Dosya seçici (web: gizli <input type="file">; telefonda henüz yok)  */
/* ------------------------------------------------------------------ */
function useFilePicker(onPick: (files: File[]) => void) {
  const input = useRef<HTMLInputElement | null>(null);
  const element = web
    ? createElement("input", {
        ref: input,
        type: "file",
        accept: TASK_FILE_ACCEPT,
        multiple: true,
        className: "sr-only",
        onChange: (e: { target: { files: FileList | null } }) => {
          // dosyalar kutu temizlenmeden ÖNCE kopyalanır (durum güncellemesi sonradan çalışır)
          const picked = Array.from(e.target.files ?? []);
          onPick(picked);
          if (input.current) input.current.value = "";
        },
      })
    : null;
  const open = () => {
    if (web) input.current?.click();
    else Alert.alert("Fotoğraf ekle", "Fotoğraf ekleme telefonda henüz yok; web panelinden ekleyin.");
  };
  return { element, open };
}

/* ------------------------------------------------------------------ */
/* PersonnelTaskCard                                                   */
/* ------------------------------------------------------------------ */
export function PersonnelTaskCard({ task, files, onChanged }: { task: PortalTask; files?: ReactNode; onChanged: () => Promise<void> | void }) {
  const [mode, setMode] = useState<null | "issue" | "finish">(null);
  const [note, setNote] = useState("");
  const [photos, setPhotos] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const picker = useFilePicker((picked) => setPhotos((cur) => [...cur, ...picked].slice(0, 6)));

  const finishedByMe = Boolean(task.finished_by_personnel_at);
  const tone =
    task.status === "pending" ? "border-warning/50" : task.status === "issue" ? "border-danger/40" : task.status === "done" ? "border-success/30 opacity-90" : "border-brand/30";

  const send = async (action: "accept" | "issue" | "finish") => {
    setPending(true);
    try {
      setError(null);
      if (action === "issue" && note.trim().length < 3) {
        setError("Lütfen sorunu kısaca yazın.");
        return;
      }
      const failed: string[] = [];
      for (const f of photos) {
        try {
          await uploadTaskFile(task.id, f, action === "finish" ? "finish" : "issue");
        } catch (e) {
          failed.push(e instanceof Error ? e.message : f.name);
        }
      }
      let res: ActionState;
      try {
        res = await eylem<ActionState>("tasks.respondTask", { id: task.id, action, note: note.trim() || undefined });
      } catch (e) {
        res = { error: e instanceof Error ? e.message : undefined };
      }
      if (!res?.ok) {
        setError(res?.error ?? "İşlem yapılamadı. Tekrar deneyin.");
        return;
      }
      setDone(res.message ?? null);
      if (failed.length) setError(`Bazı fotoğraflar yüklenemedi: ${failed.join(" · ")}`);
      setMode(null);
      setNote("");
      setPhotos([]);
      await onChanged();
    } finally {
      setPending(false);
    }
  };

  return (
    <View role="article" className={cn("overflow-hidden rounded-2xl border-2 bg-surface shadow-card", tone)}>
      <View className="gap-3 p-4">
        <View className="flex flex-row items-start justify-between gap-3">
          <View className="min-w-0 shrink">
            <Text role="heading" aria-level={3} className="text-lg font-bold leading-snug text-fg">{task.title}</Text>
            {(task.job || task.project) && <Text className="mt-0.5 text-sm text-muted">{[task.job, task.project].filter(Boolean).join(" · ")}</Text>}
          </View>
          <StatusChip status={task.status} finished={finishedByMe} />
        </View>

        <View role="list" className="gap-1.5">
          <View role="listitem" className="flex flex-row items-center gap-2">
            <Ikon icon={Calendar} className="size-4 shrink-0 text-brand" />
            {task.planned_date ? (
              <Text className="shrink text-[15px] font-semibold text-fg">
                {dateLabel(task.planned_date)}
                {task.planned_time ? ` · ${task.planned_time.slice(0, 5)}` : ""}
              </Text>
            ) : (
              <Text className="text-[15px] text-muted">Tarih henüz verilmedi</Text>
            )}
          </View>
          {task.location && (
            <View role="listitem" className="flex flex-row items-center gap-2">
              <Ikon icon={MapPin} className="size-4 shrink-0 text-brand" />
              <Text className="shrink text-[15px] text-fg">{task.location}</Text>
            </View>
          )}
        </View>

        {task.description && <Text className="whitespace-pre-line rounded-xl bg-surface-2 px-3 py-2.5 text-[15px] leading-relaxed text-fg">{task.description}</Text>}
        {files}

        {task.status === "issue" && task.issue_note && (
          <View className="rounded-xl bg-danger-soft px-3 py-2.5">
            <Text className="text-sm text-danger">
              <Text className="text-sm font-semibold text-danger">Bildirdiğiniz sorun:</Text> {task.issue_note}
            </Text>
            <Text className="mt-1 block text-xs text-fg/70">Müdürünüz inceliyor. Düzeltilince görev size yeniden gelir.</Text>
          </View>
        )}
        {finishedByMe && task.status === "accepted" && (
          <Text className="rounded-xl bg-success-soft px-3 py-2.5 text-sm text-success">
            İşi bitirdiğinizi bildirdiniz; müdürünüzün onayı bekleniyor.{task.finish_note ? ` Notunuz: ${task.finish_note}` : ""}
          </Text>
        )}
        {done && <Text role="status" className="rounded-xl bg-success-soft px-3 py-2.5 text-sm font-medium text-success">{done}</Text>}
        {error && <Text role="alert" className="rounded-xl bg-danger-soft px-3 py-2.5 text-sm text-danger">{error}</Text>}
      </View>

      {mode ? (
        <View className="gap-3 border-t border-border bg-surface-2/60 p-4">
          <View className="block">
            <Text className="mb-1.5 block text-sm font-semibold text-fg">{mode === "issue" ? "Sorun nedir?" : "Not (isteğe bağlı)"}</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={3}
              maxLength={2000}
              autoFocus
              aria-label={mode === "issue" ? "Sorun nedir?" : "Not (isteğe bağlı)"}
              placeholder={mode === "issue" ? "Örn. Asansör arızalı, giriş kapalı." : "Örn. Temizlik bitti, fotoğraf ekledim."}
              textAlignVertical="top"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2.5 text-base text-fg placeholder:text-muted/60 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
              style={web ? undefined : { minHeight: 3 * 22 + 20 }}
            />
          </View>
          <View>
            {picker.element}
            <Pressable
              role="button"
              onPress={picker.open}
              className="inline-flex flex-row items-center gap-2 self-start rounded-xl border border-border bg-surface px-4 py-2.5 text-sm font-semibold"
            >
              <Ikon icon={Camera} className="size-5 text-brand" />
              <Text className="text-sm font-semibold text-fg">Fotoğraf ekle</Text>
            </Pressable>
            {photos.length > 0 && (
              <View role="list" className="mt-2 gap-1">
                {photos.map((f, i) => (
                  <View role="listitem" key={`${f.name}-${i}`} className="flex flex-row items-center justify-between gap-2 rounded-lg bg-surface px-3 py-1.5">
                    <Text numberOfLines={1} className="shrink truncate text-sm text-fg">{f.name}</Text>
                    <Pressable role="button" onPress={() => setPhotos((cur) => cur.filter((_, j) => j !== i))} aria-label={`${f.name} çıkar`} className="text-muted">
                      <Ikon icon={X} className="size-4 text-muted" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
          <View className="flex flex-row gap-2">
            <Pressable
              role="button"
              disabled={pending}
              onPress={() => {
                setMode(null);
                setError(null);
              }}
              className={cn(bigBtn, "flex-none border border-border bg-surface px-5")}
            >
              <Text className="text-base font-semibold text-fg">Vazgeç</Text>
            </Pressable>
            <Pressable
              role="button"
              disabled={pending}
              onPress={() => void send(mode)}
              className={cn(bigBtn, mode === "issue" ? "bg-danger text-white" : "bg-success text-white")}
            >
              <Ikon icon={pending ? Loader2 : mode === "issue" ? AlertTriangle : CheckCircle2} className={cn("size-5 text-white", pending && "animate-spin")} />
              <Text className="text-base font-semibold text-white">{mode === "issue" ? "Sorunu gönder" : "İşi bitirdim"}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <Actions task={task} pending={pending} finished={finishedByMe} onAccept={() => void send("accept")} onMode={setMode} />
      )}
    </View>
  );
}

function Actions({
  task, pending, finished, onAccept, onMode,
}: { task: PortalTask; pending: boolean; finished: boolean; onAccept: () => void; onMode: (m: "issue" | "finish") => void }) {
  if (task.status === "pending" || task.status === "issue") {
    return (
      <View className="flex flex-row gap-2 border-t border-border p-4">
        <Pressable role="button" disabled={pending} onPress={onAccept} className={cn(bigBtn, "bg-success text-white")}>
          <Ikon icon={pending ? Loader2 : ThumbsUp} className={cn("size-5 text-white", pending && "animate-spin")} />
          <Text className="text-base font-semibold text-white">Kabul et</Text>
        </Pressable>
        <Pressable role="button" disabled={pending} onPress={() => onMode("issue")} className={cn(bigBtn, "border-2 border-danger/40 bg-surface text-danger")}>
          <Ikon icon={AlertTriangle} className="size-5 text-danger" />
          <Text className="text-base font-semibold text-danger">{task.status === "issue" ? "Açıklamayı güncelle" : "Sorun var"}</Text>
        </Pressable>
      </View>
    );
  }
  if (task.status === "accepted" && !finished) {
    return (
      <View className="flex flex-row gap-2 border-t border-border p-4">
        <Pressable role="button" disabled={pending} onPress={() => onMode("finish")} className={cn(bigBtn, "bg-success text-white")}>
          <Ikon icon={CheckCircle2} className="size-5 text-white" />
          <Text className="text-base font-semibold text-white">İşi bitirdim</Text>
        </Pressable>
        <Pressable role="button" disabled={pending} onPress={() => onMode("issue")} className={cn(bigBtn, "flex-none border-2 border-danger/40 bg-surface px-4 text-danger")}>
          <Ikon icon={AlertTriangle} className="size-5 text-danger" />
          <Text className="text-base font-semibold text-danger">Sorun var</Text>
        </Pressable>
      </View>
    );
  }
  return null;
}

function StatusChip({ status, finished }: { status: string; finished: boolean }) {
  const map: Record<string, [string, string, string]> = {
    pending: ["Yanıtınızı bekliyor", "bg-warning-soft", "text-warning"],
    issue: ["Sorun bildirdiniz", "bg-danger-soft", "text-danger"],
    accepted: finished ? ["Onay bekleniyor", "bg-success-soft", "text-success"] : ["Kabul ettiniz", "bg-brand-soft", "text-brand"],
    done: ["Tamamlandı", "bg-success-soft", "text-success"],
  };
  const [label, bg, fg] = map[status] ?? ["—", "bg-surface-2", "text-muted"];
  return (
    <View className={cn("inline-flex shrink-0 flex-row items-center gap-1 rounded-full px-2.5 py-1", bg)}>
      {status === "pending" && <Ikon icon={Hourglass} className={cn("size-3.5", fg)} />}
      <Text className={cn("text-xs font-semibold", fg)}>{label}</Text>
    </View>
  );
}
