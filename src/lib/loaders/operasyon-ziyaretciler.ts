import "server-only";
import { requireAccess } from "@/lib/modules";
import { getAccessibleProjects } from "@/lib/lookups";
import { pagingFrom } from "@/lib/paging";
import { STATUS_OPTIONS, filterQuery, loadCounts, loadDesk, loadLogs, logFiltersFrom, recordableProjects } from "@/lib/visitors";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";

type Ctx = Parameters<Loader>[0];

/**
 * Ziyaretçi Takip: seçili projenin defteri (kayıt yetkisi olana), sayaçlar, süzgeç, kayıtlar.
 * Eski panel: ziyaretciler/page.tsx
 */
export async function loadZiyaretciler({ searchParams }: Ctx) {
  const user = await requireAccess("ziyaretci", "visitors.read");
  const sp = spRecord(searchParams);
  const f = logFiltersFrom(sp);
  const { from, to } = pagingFrom(sp);
  const [projects, recordable, counts, { rows, total }] = await Promise.all([
    getAccessibleProjects(),
    recordableProjects(user),
    loadCounts(f),
    loadLogs(f, { from, to }),
  ]);
  const multiProject = projects.length > 1;
  // defter: süzgeçte seçili proje (kayıt yetkisi varsa) ya da tek proje
  const deskProject =
    recordable.find((p) => p.id === f.projectId) ?? (user.kind === "customer" && recordable.length === 1 ? recordable[0] : undefined);
  const desk = deskProject ? await loadDesk(deskProject.id) : null;

  return {
    /** süzgeç değerleri (bas/bit her zaman dolu) */
    filters: f,
    multiProject,
    projectOptions: projects.map((p) => ({ value: p.id, label: p.name })),
    /** proje kimliği → adı (tablodaki "Proje" sütunu) */
    projectNames: Object.fromEntries(projects.map((p) => [p.id, p.name])) as Record<string, string>,
    deskProject: deskProject ?? null,
    desk,
    /** kayıt girebileceği proje sayısı (defter yoksa mavi bilgi) */
    recordableCount: recordable.length,
    counts,
    rows,
    total,
    /** süzgeç sorgusu ("?proje=…&bas=…&bit=…"): rapor ve sayaç bağlantıları */
    query: filterQuery(f),
    /** "Durum" süzgecinin seçenekleri */
    statusOptions: STATUS_OPTIONS,
    /** tıklanabilir sayaçların adresi: durum → bağlantı (seçiliyse süzgeci kaldırır) */
    statusHrefs: Object.fromEntries(
      ["iceride", "bekliyor", "reddedildi", "kargo_bekliyor"].map((s) => [s, `/ziyaretciler${filterQuery({ ...f, status: f.status === s ? undefined : s })}`]),
    ) as Record<string, string>,
  };
}
export type ZiyaretcilerData = Awaited<ReturnType<typeof loadZiyaretciler>>;

/** operasyon › ziyaretçiler ekranının loader'ı (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  ziyaretciler: (ctx) => loadZiyaretciler(ctx),
};
