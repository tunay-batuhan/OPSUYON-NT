/**
 * Personel detayı: başlık + sekmeler (eski panel src/app/(app)/merkez/personel/[id]/layout.tsx).
 *   Personel kartı · Proje görevlendirmeleri · Evraklar. Veri: merkez/personel/:id/_layout (geçersiz kimlik 404).
 */
import { Slot } from "expo-router";
import { Text } from "react-native";
import { ChevronLeft, FilePlus2 } from "lucide-react-native";
import type { PersonelDuzen } from "@/lib/loaders/merkez";
import { Ikon } from "~/components/icon";
import { NotFound } from "~/components/not-found";
import { Tabs } from "~/components/tabs";
import { Badge, PageHeader, btn, btnText } from "~/components/ui";
import { Lnk, useMerkezVeri, useParca } from "~/components/merkez/ortak";

export default function PersonnelDetailLayout() {
  const id = useParca("id");
  const v = useMerkezVeri<PersonelDuzen>(`merkez/personel/${id}/_layout`);
  if (v.notFound) return <NotFound />;
  const d = v.data;
  return (
    <>
      {d && (
        <>
          <PageHeader
            eyebrow={
              <Lnk href="/merkez/personel" className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
                <Ikon icon={ChevronLeft} className="size-4 text-muted" />
                <Text className="text-sm text-muted">Personel</Text>
              </Lnk>
            }
            title={d.person.full_name}
            description={d.summary}
            actions={
              <>
                {d.canUpload && (
                  <Lnk href={`/merkez/personel/evrak-ekle?personel=${d.person.id}`} className={btn("secondary", "sm")}>
                    <Ikon icon={FilePlus2} className="size-4 text-fg" />
                    <Text className={btnText("secondary", "sm")}>Evrak ekle</Text>
                  </Lnk>
                )}
                <Badge tone={d.person.status === "active" ? "success" : "neutral"}>
                  {d.person.status === "active" ? "Aktif" : d.person.status === "passive" ? "Pasif" : "Ayrıldı"}
                </Badge>
              </>
            }
          />
          <Tabs items={d.tabs} />
        </>
      )}
      <Slot />
    </>
  );
}
