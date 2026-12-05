import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Badge, PageHeader } from "@/components/ui";
import { Tabs } from "@/components/tabs";
import { loadKullaniciDuzen } from "@/lib/loaders/merkez";

/**
 * Kullanıcı detayı: başlık + sekmeler (her sekme tek iş).
 *   Merkez kullanıcısı: Hesap · Kişiye özel yetkiler
 *   Müşteri kullanıcısı: Hesap · Proje erişimleri · Projeye erişim ver
 */
export default async function UserDetailLayout({ params, children }: LayoutProps<"/merkez/kullanicilar/[id]">) {
  const { id } = await params;
  const { user: u, tabs } = await loadKullaniciDuzen({ params: [id], searchParams: new URLSearchParams() });

  return (
    <>
      <PageHeader
        eyebrow={<Link href="/merkez/kullanicilar" className="inline-flex items-center gap-1 hover:text-fg"><ChevronLeft className="size-4" aria-hidden /> Kullanıcılar</Link>}
        title={u.full_name}
        description={`@${u.username} · ${u.kind === "staff" ? (u.roleName ?? "Merkez") : (u.organizationName ?? "Müşteri")}`}
        actions={<Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Aktif" : "Kısıtlı"}</Badge>}
      />
      <Tabs items={tabs} />
      {children}
    </>
  );
}
