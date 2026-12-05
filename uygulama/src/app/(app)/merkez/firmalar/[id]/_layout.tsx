/**
 * Firma detayı (eski panel …/firmalar/[id]/layout.tsx): başlık + sekmeler — Firma bilgileri · Projeler · Hesaplar.
 * Veri: merkez/firmalar/:id/_layout (geçersiz kimlik 404).
 */
import { Slot } from "expo-router";
import { Text, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import type { FirmaDuzen } from "@/lib/loaders/merkez";
import { Ikon } from "~/components/icon";
import { NotFound } from "~/components/not-found";
import { PageSkeleton } from "~/components/skeletons";
import { Tabs } from "~/components/tabs";
import { Badge, Notice, PageHeader, btn, btnText } from "~/components/ui";
import { Lnk, useMerkezVeri, useParca } from "~/components/merkez/ortak";

const tone = { active: "success", suspended: "warning", archived: "neutral" } as const;
const label = { active: "Aktif", suspended: "Askıda", archived: "Arşiv" } as const;

export default function OrganizationLayout() {
  const id = useParca("id");
  const v = useMerkezVeri<FirmaDuzen>(`merkez/firmalar/${id}/_layout`);
  if (v.notFound) return <NotFound />;
  if (v.error && !v.data) {
    return (
      <Notice tone="danger">
        <Text className="text-sm text-danger">{v.error}</Text>
      </Notice>
    );
  }
  const d = v.data && v.data.org.id === id ? v.data : undefined;
  if (!d) return <PageSkeleton stats={false} />;
  const { org: o, manage, tabs } = d;
  return (
    <>
      <PageHeader
        eyebrow={
          <Lnk href="/merkez/firmalar" className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
            <Ikon icon={ChevronLeft} className="size-4 text-muted" />
            <Text className="text-sm text-muted">Firmalar</Text>
          </Lnk>
        }
        title={o.name}
        description={o.legal_name ?? undefined}
        actions={
          <>
            <Badge tone={tone[o.status]}>{label[o.status]}</Badge>
            {manage && (
              <>
                <Lnk href={`/merkez/projeler/ekle?firma=${o.id}`} className={btn("secondary", "sm")} textClassName={btnText("secondary", "sm")}>+ Proje</Lnk>
                <Lnk href={`/merkez/kullanicilar/musteri-ekle?firma=${o.id}`} className={btn("primary", "sm")} textClassName={btnText("primary", "sm")}>+ Hesap aç</Lnk>
              </>
            )}
          </>
        }
      />
      <Tabs items={tabs} />
      <View>
        <Slot />
      </View>
    </>
  );
}
