/**
 * Bir ekranın verisini hazırlayan fonksiyon. Eski panel sayfası ve /api/v1/veri aynı fonksiyonu çağırır.
 * Kayıt anahtarı eski panelin adresidir, dinamik parçalar ":" ile: "merkez/kullanicilar/:id/yetkiler".
 * params: dinamik parçaların değerleri sırayla (ör. ["<id>"]), searchParams: sayfanın arama parametreleri.
 * Yetkisizlikte redirect()/notFound() fırlatabilir (eski sayfadaki gibi).
 */
export type Loader = (ctx: { params: string[]; searchParams: URLSearchParams }) => Promise<unknown>;

/** Next sayfasının searchParams nesnesini URLSearchParams'a çevirir (loader'ı sayfadan çağırırken). */
export function toSearchParams(sp: Record<string, string | string[] | undefined>): URLSearchParams {
  const out = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (v === undefined) continue;
    for (const item of Array.isArray(v) ? v : [v]) out.append(k, item);
  }
  return out;
}
