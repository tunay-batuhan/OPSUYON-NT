import type { Loader } from "./types";

/** Loader bağlamı: params = dinamik parçalar sırayla, searchParams = sayfanın arama parametreleri. */
export type Ctx = Parameters<Loader>[0];

/** Next sayfasının searchParams nesnesi biçimi (eski sayfa kodu str1/pagingFrom/pageHref ile bunu okur). */
export type SP = Record<string, string | string[] | undefined>;

/**
 * URLSearchParams → Next sayfasının searchParams nesnesi (toSearchParams'ın tersi): tek değer string,
 * aynı anahtar birden çok kez geçiyorsa dizi. Anahtar sırası korunur (pageHref aynı adresi üretir).
 */
export function spRecord(usp: URLSearchParams): SP {
  const out: SP = {};
  for (const k of new Set(usp.keys())) {
    const all = usp.getAll(k);
    out[k] = all.length === 1 ? all[0] : all;
  }
  return out;
}

/** PostgREST `ilike` / `.or()` içinde anlamı olan karakterleri temizler. */
export const likeTerm = (s: string | undefined) => (s ?? "").replace(/[%_*,()\\"]/g, "").trim();
