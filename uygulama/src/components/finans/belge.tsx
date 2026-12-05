/**
 * Finans ekranlarındaki belge parçaları (eski panel src/components/doc-ui.tsx, delete-doc-button.tsx):
 * "PDF indir" bağlantısı (+ ortak ~/components/doc-viewer "Görüntüle" düğmesi), sayfa içi önizleme ve "Sil".
 */
import { createElement } from "react";
import { Platform, Text, View } from "react-native";
import { Download, FileSpreadsheet, FileText, Trash2 } from "lucide-react-native";
import { DisLink } from "~/components/dis-link";
import { ViewButton } from "~/components/doc-viewer";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { eylem, form } from "~/lib/api";
import { OnayDugmesi, type OnayMetni } from "./onay";

const web = Platform.OS === "web";

/* ------------------------------------------------------------------ */
/* İndirme bağlantısı ve önizleme                                      */
/* ------------------------------------------------------------------ */
/** "PDF indir" bağlantısı; `view` ise yanında "Görüntüle" düğmesi. */
export function DownloadLink({
  id, label = "PDF indir", icon = true, className, view = true, title, base = "/api/documents",
}: { id: string; label?: string; icon?: boolean; className?: string; view?: boolean; title?: string; base?: string }) {
  const link = (
    <DisLink
      href={`${base}/${id}`}
      title={label}
      className={cn("inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft", className)}
    >
      {icon && <Ikon icon={Download} className="size-4 text-brand" />}
      <Text className="text-sm font-medium text-brand">{label}</Text>
    </DisLink>
  );
  if (!view) return link;
  return (
    <View className="inline-flex flex-row items-center justify-end gap-2 whitespace-nowrap">
      {link}
      <ViewButton src={`${base}/${id}/view`} title={title ?? "Belge"} downloadHref={`${base}/${id}`} />
    </View>
  );
}

/** Sayfa içi önizleme. PDF/görsel gömülür; Excel gibi dosyalar için "Excel Aç" (indir) gösterilir. */
export function DocPreview({ id, title, fileName, mime }: { id: string; title: string; fileName: string; mime: string | null }) {
  const previewable = mime === "application/pdf" || (mime ?? "").startsWith("image/") || /\.(pdf|png|jpe?g)$/i.test(fileName);
  const sheet = /\.(xlsx?|csv)$/i.test(fileName);
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <View className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-2/60 px-5 py-3">
        <View className="flex flex-row items-center gap-2">
          {sheet ? <Ikon icon={FileSpreadsheet} className="size-4 text-success" /> : <Ikon icon={FileText} className="size-4 text-danger" />}
          <Text className="font-semibold text-fg">{title}</Text>
        </View>
        <DownloadLink id={id} label={sheet ? "Excel Aç" : "PDF indir"} view={false} />
      </View>
      {previewable ? (
        web ? (
          createElement("iframe", { src: `/api/documents/${id}/view#toolbar=1`, title, className: "h-[75vh] min-h-96 w-full bg-white" })
        ) : (
          <View className="px-5 py-10">
            <DisLink href={`/api/documents/${id}/view`} className="self-center" textClassName="text-center text-sm font-medium text-brand">Görüntüle</DisLink>
          </View>
        )
      ) : (
        <Text className="px-5 py-10 text-center text-sm text-muted">Bu dosya türü sayfada önizlenemez. Yukarıdaki düğmeyle açabilirsiniz.</Text>
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sil                                                                 */
/* ------------------------------------------------------------------ */
/**
 * Liste satırındaki "Sil" (eski: DeleteDocButton). Onaylanınca `action` (varsayılan documents.deleteDocument)
 * FormData { id, back, ...extra } ile çağrılır; sonra `onDone` (ekran verisini yeniden yükle).
 */
export function DeleteDocButton({
  id, title, back, className, action = "documents.deleteDocument", confirm, extra, onDone,
}: {
  id: string; title: string; back: string; className?: string; action?: string;
  confirm?: Partial<OnayMetni>; extra?: Record<string, string>; onDone?: () => void | Promise<void>;
}) {
  return (
    <View className={cn("inline", className)}>
      <OnayDugmesi
        title={`“${title}” silinsin mi?`}
        description="Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz."
        {...confirm}
        label={`${title} — sil`}
        icon={<Ikon icon={Trash2} className="size-4 text-danger" />}
        className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
        textClassName="text-sm font-medium text-danger"
        onConfirm={async () => {
          await eylem(action, form({ id, back, ...extra }));
          await onDone?.();
        }}
      >
        Sil
      </OnayDugmesi>
    </View>
  );
}
