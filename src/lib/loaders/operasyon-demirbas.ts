import "server-only";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/modules";
import { getAccessibleProjects } from "@/lib/lookups";
import { pagingFrom } from "@/lib/paging";
import { projectsWith } from "@/lib/project-access";
import { assetFiltersFrom, getAsset, loadAssetCounts, loadAssets, personnelByProject } from "@/lib/assets";
import { isoDayInTurkey } from "@/lib/format";
import { ASSET_CATEGORIES, ASSET_STATUS } from "@/lib/schemas-demirbas";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";

/*
 * Demirbaş ve Varlık: web paneli ve telefon uygulaması aynı loader'ları kullanır (/api/v1/veri/demirbas…).
 */
type Ctx = Parameters<Loader>[0];
const PERM = "assets.manage";
const MODULE = "demirbas";

export async function loadDemirbasKabuk() {
  const user = await requireAccess(MODULE, "assets.read");
  const manage = (await projectsWith(user, PERM, MODULE)).length > 0;
  return { manage };
}

export async function loadDemirbaslar({ searchParams }: Ctx) {
  await requireAccess(MODULE, "assets.read");
  const sp = spRecord(searchParams);
  const f = assetFiltersFrom(sp);
  const { from, to } = pagingFrom(sp, 20);
  const [projects, counts, { rows, total }] = await Promise.all([getAccessibleProjects(), loadAssetCounts(f.projectId), loadAssets(f, { from, to })]);
  return {
    filters: f,
    multiProject: projects.length > 1,
    projectOptions: projects.map((p) => ({ value: p.id, label: p.name })),
    categoryOptions: ASSET_CATEGORIES.map((c) => ({ value: c.value, label: c.label })),
    statusOptions: ASSET_STATUS.map((s) => ({ value: s.value, label: s.label })),
    counts,
    rows,
    total,
    today: isoDayInTurkey(),
  };
}

/** Form seçenekleri: yönetebildiği projeler ve her projenin görevli personeli (zimmet). */
async function formOptions(user: Awaited<ReturnType<typeof requireAccess>>) {
  const projects = await projectsWith(user, PERM, MODULE);
  const personnel = await personnelByProject(projects.map((p) => p.id));
  return { projects: projects.map((p) => ({ value: p.id, label: p.name })), personnel };
}

export async function loadDemirbasEkle() {
  const user = await requireAccess(MODULE, "assets.read");
  const opts = await formOptions(user);
  if (!opts.projects.length) notFound();
  return opts;
}

export async function loadDemirbas(id: string) {
  const user = await requireAccess(MODULE, "assets.read");
  const asset = await getAsset(id);
  if (!asset) notFound();
  const opts = await formOptions(user);
  const manage = opts.projects.some((p) => p.value === asset.project_id);
  return { asset, manage, ...opts, today: isoDayInTurkey() };
}

export type DemirbasKabukData = Awaited<ReturnType<typeof loadDemirbasKabuk>>;
export type DemirbaslarData = Awaited<ReturnType<typeof loadDemirbaslar>>;
export type DemirbasEkleData = Awaited<ReturnType<typeof loadDemirbasEkle>>;
export type DemirbasData = Awaited<ReturnType<typeof loadDemirbas>>;

/** operasyon › demirbaş loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  "demirbas-kabuk": () => loadDemirbasKabuk(),
  demirbas: (ctx) => loadDemirbaslar(ctx),
  "demirbas/ekle": () => loadDemirbasEkle(),
  "demirbas/:id": ({ params }) => loadDemirbas(params[0] ?? ""),
};
