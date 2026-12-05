/**
 * Kullanıcı detayı (eski panel src/app/(app)/merkez/kullanicilar/[id]/layout.tsx): başlık + sekmeler.
 *   Merkez kullanıcısı: Hesap · Kişiye özel yetkiler
 *   Müşteri kullanıcısı: Hesap · Proje erişimleri · Projeye erişim ver
 * Veri: merkez/kullanicilar/:id/_layout (geçersiz kimlik 404; personel hesabı personel kartına yönlenir).
 */
import { Slot } from "expo-router";
import { Text, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import type { KullaniciDuzen } from "@/lib/loaders/merkez";
import { Ikon } from "~/components/icon";
import { NotFound } from "~/components/not-found";
import { PageSkeleton } from "~/components/skeletons";
import { Tabs } from "~/components/tabs";
import { Badge, Notice, PageHeader } from "~/components/ui";
import { Lnk, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function UserDetailLayout() {
  const id = useParca("id");
  const v = useMerkezVeri<KullaniciDuzen>(`merkez/kullanicilar/${id}/_layout`);
  if (v.notFound) return <NotFound />;
  if (v.error && !v.data) {
    return (
      <Notice tone="danger">
        <Text className="text-sm text-danger">{v.error}</Text>
      </Notice>
    );
  }
  const d = v.data && v.data.user.id === id ? v.data : undefined;
  if (!d) return <PageSkeleton stats={false} />;
  const u = d.user;
  return (
    <>
      <PageHeader
        eyebrow={
          <Lnk href="/merkez/kullanicilar" className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
            <Ikon icon={ChevronLeft} className="size-4 text-muted" />
            <Text className="text-sm text-muted">Kullanıcılar</Text>
          </Lnk>
        }
        title={u.full_name}
        description={`@${u.username} · ${u.kind === "staff" ? (u.roleName ?? "Merkez") : (u.organizationName ?? "Müşteri")}`}
        actions={<Badge tone={u.is_active ? "success" : "danger"}>{u.is_active ? "Aktif" : "Kısıtlı"}</Badge>}
      />
      <Tabs items={d.tabs} />
      <View>
        <Slot />
      </View>
    </>
  );
}
