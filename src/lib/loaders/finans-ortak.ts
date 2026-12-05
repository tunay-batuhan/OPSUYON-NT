import "server-only";
import type { ProjectLite } from "@/lib/lookups";

/** Next sayfasının searchParams nesnesi biçimi (tekrar eden anahtar → dizi); eski sayfadaki str1()/pagingFrom() ile aynı sonuç için. */
export type SpRecord = Record<string, string | string[] | undefined>;

/** URLSearchParams → sayfanın searchParams nesnesi (toSearchParams'ın tersi). */
export function spRecord(sp: URLSearchParams): SpRecord {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of sp) {
    const prev = out[k];
    out[k] = prev === undefined ? v : Array.isArray(prev) ? [...prev, v] : [prev, v];
  }
  return out;
}

export type Option = { value: string; label: string };

export const projectOptions = (projects: ProjectLite[]): Option[] => projects.map((p) => ({ value: p.id, label: p.name }));
