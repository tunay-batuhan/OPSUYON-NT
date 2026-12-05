import Link from "next/link";
import { ChevronLeft, FilePlus2 } from "lucide-react";
import { Badge, PageHeader, btn } from "@/components/ui";
import { Tabs } from "@/components/tabs";
import { loadPersonelDuzen } from "@/lib/loaders/merkez";

/**
 * Personel detayı: başlık + sekmeler (her sekme tek iş).
 *   Personel kartı · Proje görevlendirmeleri · Evraklar
 */
export default async function PersonnelDetailLayout({ params, children }: LayoutProps<"/merkez/personel/[id]">) {
  const { id } = await params;
  const { person: p, summary, canUpload, tabs } = await loadPersonelDuzen({ params: [id], searchParams: new URLSearchParams() });

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/merkez/personel" className="inline-flex items-center gap-1 hover:text-fg"><ChevronLeft className="size-4" aria-hidden /> Personel</Link>}
        title={p.full_name}
        description={summary}
        actions={
          <>
            {canUpload && (
              <Link href={`/merkez/personel/evrak-ekle?personel=${p.id}`} className={btn("secondary", "sm")}>
                <FilePlus2 className="size-4" aria-hidden /> Evrak ekle
              </Link>
            )}
            <Badge tone={p.status === "active" ? "success" : "neutral"}>{p.status === "active" ? "Aktif" : p.status === "passive" ? "Pasif" : "Ayrıldı"}</Badge>
          </>
        }
      />
      <Tabs items={tabs} />
      {children}
    </>
  );
}
