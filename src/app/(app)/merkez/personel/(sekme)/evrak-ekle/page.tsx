import Link from "next/link";
import type { Metadata } from "next";
import { Card, CardHeader, Notice } from "@/components/ui";
import { loadPersonelEvrakEkle } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelDocForm } from "./personnel-doc-form";

export const metadata: Metadata = { title: "Personel evrakı ekle" };

/** Personel evrakı yükleme: belge, personelin AKTİF atamasının projesine bağlanır (bir personel aynı anda tek projede). */
export default async function AddPersonnelDocPage({ searchParams }: PageProps<"/merkez/personel/evrak-ekle">) {
  const { people, categories, wantedCategory, wantedPerson, wantedUnassigned } = await loadPersonelEvrakEkle({
    params: [],
    searchParams: toSearchParams(await searchParams),
  });

  return (
    <>
      <Card>
        {wantedCategory === "egitim" ? (
          <CardHeader
            title="Eğitim ekle"
            description="Her eğitim ayrı belge olarak yüklenir; Eğitimler ekranında ve personel kartındaki Evraklar bölümünde görünür."
            action={
              <Link href={wantedPerson ? `/egitimler/${wantedPerson.id}` : "/egitimler"} className="text-sm font-medium text-brand hover:underline">
                ← Eğitimlere dön
              </Link>
            }
          />
        ) : (
          <CardHeader title="Evrak ekle" description="Yüklenen evrak personel kartındaki Evraklar bölümünde ve ilgili evrak sayfalarında görünür." />
        )}
        <div className="space-y-3 px-5 pt-5">
          {wantedUnassigned && wantedPerson && (
            <Notice tone="danger">
              <strong>{wantedPerson.full_name}</strong> için aktif proje ataması yok; evrak bir projeye bağlanarak saklandığı için önce personeli bir projeye atayın.{" "}
              <Link href={`/merkez/personel/${wantedPerson.id}`} className="font-medium underline">Personel kartına dön</Link>
            </Notice>
          )}
          <Notice>
            Listede yalnızca <strong>aktif proje ataması olan</strong> personel çıkar. Projeye atanmamış personele evrak eklemek için önce proje sayfasından atama yapın.
          </Notice>
        </div>
        {people.length === 0 || categories.length === 0 ? (
          <p className="px-5 py-6 text-sm text-muted">
            {people.length === 0 ? "Aktif proje ataması olan personel yok." : "Tanımlı personel evrakı kategorisi yok."}
          </p>
        ) : (
          <PersonnelDocForm
            people={people}
            categories={categories}
            defaultPerson={wantedUnassigned ? undefined : wantedPerson?.id}
            defaultCategory={wantedCategory ?? undefined}
          />
        )}
      </Card>
    </>
  );
}
