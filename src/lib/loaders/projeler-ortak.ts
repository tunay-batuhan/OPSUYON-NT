import "server-only";
import { getProjectContext, type ProjectContext } from "@/lib/project";
import { requireModule } from "@/lib/modules";

/** Next sayfasının searchParams nesnesiyle aynı biçim. */
export type SP = Record<string, string | string[] | undefined>;

/**
 * URLSearchParams → Next'in searchParams nesnesi (tekrarlanan anahtar dizi olur, tek değer string).
 * Sayfalardaki `typeof sp.x === "string"`, str1(), pagingFrom(), pageHref() denetimleri böylece aynen çalışır.
 */
export function spRecord(sp: URLSearchParams): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of sp) {
    const prev = out[k];
    out[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
  }
  return out;
}

/**
 * projeler/[id] alt sayfaları: layout'un modül denetimi + proje bağlamı (RLS ile görünmüyorsa 404).
 * Eski panelde layout aynı denetimi zaten yapar (önbellekli; ek sorgu yok); /api/v1/veri'den alt ekran
 * tek başına çağrılınca da modül kapısı atlanmasın diye burada tekrar edilir.
 */
export async function projectGate(id: string): Promise<ProjectContext> {
  await requireModule("projeler");
  return getProjectContext(id);
}
