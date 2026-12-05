/**
 * Görevin dosyaları ve geçmişi (eski panel src/components/tasks/task-parts.tsx).
 */
import { createElement } from "react";
import { Image, Platform, Text, View } from "react-native";
import { FileText } from "lucide-react-native";
import { eventLabel, FILE_STAGE_LABELS, isImageFile, type TaskEvent, type TaskFile } from "@/lib/task-detail";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { apiUrl } from "~/lib/api";

const web = Platform.OS === "web";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(new Date(iso));

/** Küçük resim (eski: <img alt loading="lazy">). */
function Thumb({ src, alt }: { src: string; alt: string }) {
  if (web) return createElement("img", { src, alt, loading: "lazy", className: "aspect-square w-full object-cover transition-transform group-hover:scale-105" });
  return <Image source={{ uri: apiUrl(src) }} alt={alt} aria-label={alt} className="aspect-square w-full" resizeMode="cover" />;
}

/** Görevin fotoğraf ve belgeleri: görseller küçük resim, PDF'ler satır; tıklayınca yeni sekmede açılır. */
export function TaskFiles({ files, empty = "Dosya eklenmemiş." }: { files: TaskFile[]; empty?: string }) {
  if (files.length === 0) return <Text className="text-sm text-muted">{empty}</Text>;
  const images = files.filter(isImageFile);
  const docs = files.filter((f) => !isImageFile(f));
  return (
    <View className="gap-3">
      {images.length > 0 && (
        <View role="list" className={cn("gap-2", web ? "grid grid-cols-3 sm:grid-cols-4" : "flex-row flex-wrap")}>
          {images.map((f) => (
            <View role="listitem" key={f.id} className={web ? undefined : "w-[31%]"}>
              <DisLink
                href={`/api/is-planlama/dosya/${f.id}?goster=1`}
                target="_blank"
                rel="noopener"
                title={`${f.file_name} · ${FILE_STAGE_LABELS[f.stage] ?? ""}`}
                className="group block overflow-hidden rounded-lg border border-border bg-surface-2"
              >
                <Thumb src={`/api/is-planlama/dosya/${f.id}?goster=1&ham=1`} alt={f.file_name} />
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

const DOT: Record<string, string> = {
  issue: "bg-danger",
  accepted: "bg-brand",
  completed: "bg-success",
  finished: "bg-success",
  cancelled: "bg-muted",
};

/** Görevin geçmişi: kim, ne zaman, ne yaptı. `staffTask`: merkez görevi ("Personel" yerine "Görevli"). */
export function TaskTimeline({ events, staffTask = false }: { events: TaskEvent[]; staffTask?: boolean }) {
  if (events.length === 0) return <Text className="text-sm text-muted">Kayıt yok.</Text>;
  return (
    <View role="list" className="relative gap-4 border-l border-border pl-5">
      {events.map((e) => (
        <View role="listitem" key={e.id} className="relative">
          <View aria-hidden className={cn("absolute -left-[1.6rem] top-1 size-2.5 rounded-full ring-4 ring-surface", DOT[e.kind] ?? "bg-brand/60")} />
          <Text className="text-sm font-medium text-fg">{eventLabel(e.kind, staffTask)}</Text>
          <Text className="text-xs text-muted">
            {fmt(e.created_at)}
            {e.actor_name ? ` · ${e.actor_name}` : ""}
          </Text>
          {e.note && <Text className={cn("mt-1 whitespace-pre-line text-sm", e.kind === "issue" ? "text-danger" : "text-fg/80")}>{e.note}</Text>}
        </View>
      ))}
    </View>
  );
}
