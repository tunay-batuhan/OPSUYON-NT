/**
 * Merkez › Personel › Evrak ekle (eski panel src/app/(app)/merkez/personel/(sekme)/evrak-ekle/page.tsx).
 * Belge, personelin AKTİF atamasının projesine bağlanır. Veri: merkez/personel/evrak-ekle.
 */
import { Link, type Href } from "expo-router";
import { Text, View } from "react-native";
import type { PersonelEvrakEkle } from "@/lib/loaders/merkez";
import { Card, CardHeader, Notice } from "~/components/ui";
import { PersonnelDocForm } from "~/components/merkez/personel-evrak-formu";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri, yenile } from "~/components/merkez/ortak";

export default function AddPersonnelDocPage() {
  useBaslik("Personel evrakı ekle");
  const v = useMerkezVeri<PersonelEvrakEkle>("merkez/personel/evrak-ekle", useArama());
  return (
    <Ekran v={v}>
      {({ people, categories, wantedCategory, wantedPerson, wantedUnassigned }) => (
        <Card>
          {wantedCategory === "egitim" ? (
            <CardHeader
              title="Eğitim ekle"
              description="Her eğitim ayrı belge olarak yüklenir; Eğitimler ekranında ve personel kartındaki Evraklar bölümünde görünür."
              action={
                <Lnk href={wantedPerson ? `/egitimler/${wantedPerson.id}` : "/egitimler"} className="hover:underline" textClassName="text-sm font-medium text-brand">
                  ← Eğitimlere dön
                </Lnk>
              }
            />
          ) : (
            <CardHeader title="Evrak ekle" description="Yüklenen evrak personel kartındaki Evraklar bölümünde ve ilgili evrak sayfalarında görünür." />
          )}
          <View className="gap-3 px-5 pt-5">
            {wantedUnassigned && wantedPerson && (
              <Notice tone="danger">
                <Text className="text-sm text-danger">
                  <Text className="font-bold text-danger">{wantedPerson.full_name}</Text> için aktif proje ataması yok; evrak bir projeye bağlanarak saklandığı için önce personeli bir projeye atayın.{" "}
                  <Link href={`/merkez/personel/${wantedPerson.id}` as Href} className="font-medium text-danger underline">Personel kartına dön</Link>
                </Text>
              </Notice>
            )}
            <Notice>
              <Text className="text-sm text-warning">
                Listede yalnızca <Text className="font-bold text-warning">aktif proje ataması olan</Text> personel çıkar. Projeye atanmamış personele evrak eklemek için önce proje sayfasından atama yapın.
              </Text>
            </Notice>
          </View>
          {people.length === 0 || categories.length === 0 ? (
            <Text className="px-5 py-6 text-sm text-muted">
              {people.length === 0 ? "Aktif proje ataması olan personel yok." : "Tanımlı personel evrakı kategorisi yok."}
            </Text>
          ) : (
            <PersonnelDocForm
              people={people}
              categories={categories}
              defaultPerson={wantedUnassigned ? undefined : wantedPerson?.id}
              defaultCategory={wantedCategory ?? undefined}
              onSaved={yenile}
            />
          )}
        </Card>
      )}
    </Ekran>
  );
}
