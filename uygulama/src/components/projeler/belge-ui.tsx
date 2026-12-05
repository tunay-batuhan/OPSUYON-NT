/** Belge bağlantıları (eski panel src/components/doc-ui.tsx): "PDF indir" + Görüntüle, kırmızı PDF rozeti. */
import { Text, View } from "react-native";
import { Download } from "lucide-react-native";
import { DisLink } from "~/components/dis-link";
import { ViewButton } from "~/components/doc-viewer";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";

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
    <View className="flex flex-row items-center justify-end gap-2 whitespace-nowrap">
      {link}
      <ViewButton src={`${base}/${id}/view`} title={title ?? "Belge"} downloadHref={`${base}/${id}`} />
    </View>
  );
}

export function PdfIcon({ id, title }: { id: string; title: string }) {
  return (
    <View className="flex flex-row items-center gap-1.5">
      <DisLink href={`/api/documents/${id}`} title={`${title} — indir`} aria-label={`${title} PDF indir`} className="items-center justify-center rounded-lg p-1.5 hover:bg-danger-soft">
        <View className="size-8 items-center justify-center rounded-md bg-danger">
          <Text className="text-[10px] font-bold text-white">PDF</Text>
        </View>
      </DisLink>
      <ViewButton src={`/api/documents/${id}/view`} title={title} downloadHref={`/api/documents/${id}`} />
    </View>
  );
}
