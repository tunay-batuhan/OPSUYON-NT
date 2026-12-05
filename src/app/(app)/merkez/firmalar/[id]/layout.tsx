import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Badge, PageHeader, btn } from "@/components/ui";
import { Tabs } from "@/components/tabs";
import { loadFirmaDuzen } from "@/lib/loaders/merkez";

const tone = { active: "success", suspended: "warning", archived: "neutral" } as const;
const label = { active: "Aktif", suspended: "Askıda", archived: "Arşiv" } as const;

/** Firma detayı: başlık + sekmeler — Firma bilgileri · Projeler · Hesaplar (her sekme tek iş). */
export default async function OrganizationLayout({ params, children }: LayoutProps<"/merkez/firmalar/[id]">) {
  const { id } = await params;
  const { org: o, manage, tabs } = await loadFirmaDuzen({ params: [id], searchParams: new URLSearchParams() });

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/merkez/firmalar" className="inline-flex items-center gap-1 hover:text-fg"><ChevronLeft className="size-4" aria-hidden /> Firmalar</Link>}
        title={o.name}
        description={o.legal_name ?? undefined}
        actions={
          <>
            <Badge tone={tone[o.status]}>{label[o.status]}</Badge>
            {manage && (
              <>
                <Link href={`/merkez/projeler/ekle?firma=${o.id}`} className={btn("secondary", "sm")}>+ Proje</Link>
                <Link href={`/merkez/kullanicilar/musteri-ekle?firma=${o.id}`} className={btn("primary", "sm")}>+ Hesap aç</Link>
              </>
            )}
          </>
        }
      />
      <Tabs items={tabs} />
      {children}
    </>
  );
}
