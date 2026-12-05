import type { Metadata } from "next";
import { loadEgitim } from "@/lib/loaders/operasyon-personel-belgeler";
import { toSearchParams } from "@/lib/loaders/types";
import { PersonnelFileDetailView } from "../../personel/_gorunum/dosya";
import { AddTrainingButton } from "../add-training-button";

export const metadata: Metadata = { title: "Eğitimler" };

/** Bir personelin katıldığı tüm eğitimler satır satır (PDF indir + Görüntüle). Merkezde "Eğitim ekle" bu personel seçili açılır. */
export default async function TrainingDetailPage({ params, searchParams }: PageProps<"/egitimler/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const data = await loadEgitim({ params: [id], searchParams: toSearchParams(sp) });
  return (
    <PersonnelFileDetailView
      data={data}
      actions={<AddTrainingButton show={data.canAdd} personnelId={id} />}
    />
  );
}
