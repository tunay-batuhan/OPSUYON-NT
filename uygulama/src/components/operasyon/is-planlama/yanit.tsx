/**
 * Merkez görevinde görevin atandığı kullanıcının yanıtı (eski panel src/components/tasks/task-respond.tsx):
 * bekleyen görevde "Kabul et" / "Sorun var"; kabul edilen görevde "İşi bitirdim" / "Sorun var". Sorun ve iş bitiminde
 * not + isteğe bağlı dosya. Action: tasks.respondTask.
 */
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { AlertTriangle, CheckCircle2, Loader2, Paperclip, ThumbsUp, X } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { Ikon } from "~/components/icon";
import { btn, btnText, cn, textareaCls } from "~/components/ui";
import type { SecilenDosya } from "~/components/operasyon/dosya";
import { useEylem } from "~/components/operasyon/ortak";
import { uploadTaskFile, useDosyaSecici } from "./dosya";

const solid = "inline-flex flex-row h-10 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium text-white transition hover:brightness-110 disabled:pointer-events-none disabled:opacity-50";
const green = cn(solid, "bg-success");
const red = cn(solid, "bg-danger");

export function TaskRespond({ id, status, finished, onDone }: { id: string; status: string; finished: boolean; onDone: () => void }) {
  const run = useEylem();
  const [mode, setMode] = useState<null | "issue" | "finish">(null);
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<SecilenDosya[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const picker = useDosyaSecici((picked) => setFiles((cur) => [...cur, ...picked].slice(0, 6)));

  const send = async (action: "accept" | "issue" | "finish") => {
    setError(null);
    setDone(null);
    if (action === "issue" && note.trim().length < 3) {
      setError("Lütfen sorunu kısaca yazın.");
      return;
    }
    setPending(true);
    try {
      const failed: string[] = [];
      for (const f of files) {
        try {
          await uploadTaskFile(id, f, action === "finish" ? "finish" : "issue");
        } catch (e) {
          failed.push(e instanceof Error ? e.message : f.name);
        }
      }
      const res = await run<ActionState>("tasks.respondTask", { id, action, note: note.trim() || undefined });
      if (!res?.ok) {
        setError(res?.error ?? "İşlem yapılamadı. Tekrar deneyin.");
        return;
      }
      setDone(res.message ?? null);
      if (failed.length) setError(`Bazı dosyalar yüklenemedi: ${failed.join(" · ")}`);
      setMode(null);
      setNote("");
      setFiles([]);
      onDone();
    } finally {
      setPending(false);
    }
  };

  const canAccept = status === "pending" || status === "issue";
  const canFinish = status === "accepted" && !finished;
  const canIssue = canAccept || canFinish;
  const label = mode === "issue" ? "Sorun nedir?" : "Not (isteğe bağlı)";

  return (
    <View className="gap-3">
      {status === "accepted" && finished && <Text className="text-sm text-success">İşi bitirdiğinizi bildirdiniz; görevi verenin onayı bekleniyor.</Text>}
      {status === "issue" && !mode && (
        <Text className="text-sm text-muted">Sorun bildirdiniz. Görev düzeltilince size yeniden gelir; isterseniz şimdi kabul edebilir ya da açıklamayı güncelleyebilirsiniz.</Text>
      )}
      {done && <Text role="status" className="rounded-lg bg-success-soft px-3 py-2 text-sm font-medium text-success">{done}</Text>}
      {error && <Text role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</Text>}

      {mode ? (
        <View className="gap-3">
          <View className="block text-sm">
            <Text className="mb-1 block text-sm font-medium text-fg">{label}</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              multiline
              numberOfLines={3}
              maxLength={2000}
              autoFocus
              aria-label={label}
              placeholder={mode === "issue" ? "Örn. Bu iş için gerekli bilgi bende yok." : "Örn. Rapor hazırlandı, ekte."}
              textAlignVertical="top"
              className={textareaCls}
            />
          </View>
          <View>
            {picker.girdi}
            <Pressable role="button" onPress={picker.ac} className={cn(btn("secondary", "sm"), "self-start")}>
              <Ikon icon={Paperclip} className={cn("size-4", btnText("secondary", "sm"))} />
              <Text className={btnText("secondary", "sm")}>Fotoğraf / PDF ekle</Text>
            </Pressable>
            {files.length > 0 && (
              <View role="list" className="mt-2 gap-1">
                {files.map((f, i) => (
                  <View role="listitem" key={`${f.name}-${i}`} className="flex flex-row items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-1.5">
                    <Text numberOfLines={1} className="shrink truncate text-sm text-fg">{f.name}</Text>
                    <Pressable role="button" onPress={() => setFiles((cur) => cur.filter((_, j) => j !== i))} aria-label={`${f.name} dosyasını çıkar`} className="text-muted hover:text-danger">
                      <Ikon icon={X} className="size-4 text-muted" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
          <View className="flex flex-row flex-wrap gap-2">
            <Pressable role="button" disabled={pending} onPress={() => void send(mode)} className={mode === "issue" ? red : green}>
              <Ikon icon={pending ? Loader2 : mode === "issue" ? AlertTriangle : CheckCircle2} className={cn("size-4 text-white", pending && "animate-spin")} />
              <Text className="text-sm font-medium text-white">{mode === "issue" ? "Sorunu gönder" : "İşi bitirdim"}</Text>
            </Pressable>
            <Pressable
              role="button"
              disabled={pending}
              onPress={() => {
                setMode(null);
                setError(null);
              }}
              className={btn("ghost", "md")}
            >
              <Text className={btnText("ghost")}>Vazgeç</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        (canAccept || canIssue) && (
          <View className="flex flex-row flex-wrap gap-2">
            {canAccept && (
              <Pressable role="button" disabled={pending} onPress={() => void send("accept")} className={green}>
                <Ikon icon={pending ? Loader2 : ThumbsUp} className={cn("size-4 text-white", pending && "animate-spin")} />
                <Text className="text-sm font-medium text-white">Kabul et</Text>
              </Pressable>
            )}
            {canFinish && (
              <Pressable role="button" disabled={pending} onPress={() => setMode("finish")} className={green}>
                <Ikon icon={CheckCircle2} className="size-4 text-white" />
                <Text className="text-sm font-medium text-white">İşi bitirdim</Text>
              </Pressable>
            )}
            {canIssue && (
              <Pressable role="button" disabled={pending} onPress={() => setMode("issue")} className={btn("secondary", "md", "text-danger")}>
                <Ikon icon={AlertTriangle} className="size-4 text-danger" />
                <Text className="text-sm font-medium text-danger">{status === "issue" ? "Açıklamayı güncelle" : "Sorun var"}</Text>
              </Pressable>
            )}
          </View>
        )
      )}
    </View>
  );
}
