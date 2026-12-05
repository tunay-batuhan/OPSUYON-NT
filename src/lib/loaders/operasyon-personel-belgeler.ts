import "server-only";
import { EGITIM_SCREEN } from "@/components/personnel-file";
import { hasPermission } from "@/lib/auth";
import { getLineNames } from "@/lib/lines";
import { requireAccess } from "@/lib/modules";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";
import { loadPersonnelDocs } from "./personel-belgeler";
import { loadPersonnelFileDetail, loadPersonnelFileList } from "./personel-dosya";

/*
 * Personel belgeleri ekranları: Savunmalar ve İhtarlar (/savunmalar), Eğitimler (/egitimler, /egitimler/[id]).
 * Veri adımları personel modülünün loader'larıyla ortak (personel-belgeler.ts, personel-dosya.ts).
 */

type Ctx = Parameters<Loader>[0];

/** Savunma tutanakları ve ihtarlar: personel listesi, adına tıklayınca belgeler. Eski panel: savunmalar/page.tsx */
export async function loadSavunmalar({ searchParams }: Ctx) {
  await requireAccess("personel_savunma", "defenses.read");
  return loadPersonnelDocs({ categories: ["savunma", "ihtar"], nameFilter: true, lineNames: await getLineNames(), searchParams: spRecord(searchParams) });
}
export type SavunmalarData = Awaited<ReturnType<typeof loadSavunmalar>>;

/**
 * Merkez: "Eğitim ekle" düğmesi (personel evrakı ekleme ekranı, kategori "Eğitim"). Müşteride ya da evrak yükleme
 * yetkisi olmayan merkez kullanıcısında görünmez. Eski panel: egitimler/add-training-button.tsx
 */
async function trainingAccess() {
  const user = await requireAccess("personel_egitim", "trainings.read");
  return user.kind !== "customer" && hasPermission(user, "documents.manage");
}

/** Aktif personel listesi (Hizmet + Ad soyad filtresi, eğitim sayısı). Eski panel: egitimler/page.tsx */
export async function loadEgitimler({ searchParams }: Ctx) {
  const canAdd = await trainingAccess();
  const list = await loadPersonnelFileList(EGITIM_SCREEN, spRecord(searchParams), await getLineNames());
  return { ...list, canAdd };
}
export type EgitimlerData = Awaited<ReturnType<typeof loadEgitimler>>;

/** Bir personelin katıldığı tüm eğitimler (PDF indir + Görüntüle). Eski panel: egitimler/[id]/page.tsx */
export async function loadEgitim({ params: [id], searchParams }: Ctx) {
  const canAdd = await trainingAccess();
  const detail = await loadPersonnelFileDetail(EGITIM_SCREEN, id, spRecord(searchParams), await getLineNames());
  return { ...detail, canAdd };
}
export type EgitimData = Awaited<ReturnType<typeof loadEgitim>>;

/** operasyon › savunmalar / eğitimler loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  savunmalar: (ctx) => loadSavunmalar(ctx),
  egitimler: (ctx) => loadEgitimler(ctx),
  "egitimler/:id": (ctx) => loadEgitim(ctx),
};
