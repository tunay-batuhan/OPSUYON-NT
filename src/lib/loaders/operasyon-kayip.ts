import "server-only";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/modules";
import { getAccessibleProjects } from "@/lib/lookups";
import { pagingFrom } from "@/lib/paging";
import { projectsWith } from "@/lib/project-access";
import { getLostItem, loadLostCounts, loadLostItems, lostFiltersFrom, lostPhotoUrl } from "@/lib/lost-items";
import { isoDayInTurkey } from "@/lib/format";
import { LOST_STATUS } from "@/lib/schemas-kayip";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";

/*
 * Kayıp ve Buluntu: web paneli ve telefon uygulaması aynı loader'ları kullanır (/api/v1/veri/kayip-buluntu…).
 */
type Ctx = Parameters<Loader>[0];
const PERM = "lostfound.manage";
const MODULE = "kayip_buluntu";

/** Bölüm kabuğu: sekmeler yalnız kayıt girebilene. */
export async function loadKayipKabuk() {
  const user = await requireAccess(MODULE, "lostfound.read");
  const manage = (await projectsWith(user, PERM, MODULE)).length > 0;
  return { customer: user.kind === "customer", manage };
}

/** Liste: sayaçlar, süzgeç (proje, durum, arama), kayıtlar. */
export async function loadKayipBuluntu({ searchParams }: Ctx) {
  await requireAccess(MODULE, "lostfound.read");
  const sp = spRecord(searchParams);
  const f = lostFiltersFrom(sp);
  const { from, to } = pagingFrom(sp, 20);
  const [projects, counts, { rows, total }] = await Promise.all([getAccessibleProjects(), loadLostCounts(f.projectId), loadLostItems(f, { from, to })]);
  return {
    filters: f,
    multiProject: projects.length > 1,
    projectOptions: projects.map((p) => ({ value: p.id, label: p.name })),
    statusOptions: LOST_STATUS.map((s) => ({ value: s.value, label: s.label })),
    counts,
    rows,
    total,
  };
}

/** Yeni kayıt: kayıt girebileceği projeler; tarih bugün. */
export async function loadKayipEkle() {
  const user = await requireAccess(MODULE, "lostfound.read");
  const projects = await projectsWith(user, PERM, MODULE);
  if (!projects.length) notFound();
  return { projects: projects.map((p) => ({ value: p.id, label: p.name })), today: isoDayInTurkey() };
}

/** Kayıt sayfası: bilgiler, düzenleme ve teslim (yetkisi olana). */
export async function loadKayipKayit(id: string) {
  const user = await requireAccess(MODULE, "lostfound.read");
  const item = await getLostItem(id);
  if (!item) notFound();
  const [projects, photoUrl] = await Promise.all([projectsWith(user, PERM, MODULE), item.photo_path ? lostPhotoUrl(item.photo_path) : null]);
  const manage = projects.some((p) => p.id === item.project_id);
  return {
    item,
    photoUrl,
    manage,
    projects: projects.map((p) => ({ value: p.id, label: p.name })),
    today: isoDayInTurkey(),
    me: user.full_name,
  };
}

export type KayipKabukData = Awaited<ReturnType<typeof loadKayipKabuk>>;
export type KayipBuluntuData = Awaited<ReturnType<typeof loadKayipBuluntu>>;
export type KayipEkleData = Awaited<ReturnType<typeof loadKayipEkle>>;
export type KayipKayitData = Awaited<ReturnType<typeof loadKayipKayit>>;

/** operasyon › kayıp ve buluntu loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  "kayip-buluntu-kabuk": () => loadKayipKabuk(),
  "kayip-buluntu": (ctx) => loadKayipBuluntu(ctx),
  "kayip-buluntu/ekle": () => loadKayipEkle(),
  "kayip-buluntu/:id": ({ params }) => loadKayipKayit(params[0] ?? ""),
};
