import { NextResponse, type NextRequest } from "next/server";
import { LOADERS } from "@/lib/loaders";
import { runWithRequestCache } from "@/lib/request-cache";

/**
 * Veri köprüsü (Expo istemcisi): eski panel sayfasının kullandığı AYNI loader'ı çalıştırıp JSON döner.
 *   GET /api/v1/veri/<ekran>[/<parametre>...]?<sayfanın arama parametreleri>
 * Yanıt: { veri } | { yonlendir: "/yol" } | { hata } (404: bulunamadı). Oturum: eski panelle aynı çerez.
 */

function digestOf(e: unknown): string | null {
  return typeof e === "object" && e !== null && "digest" in e && typeof (e as { digest: unknown }).digest === "string"
    ? (e as { digest: string }).digest
    : null;
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function GET(request: NextRequest, ctx: { params: Promise<{ ekran: string[] }> }) {
  const { ekran } = await ctx.params;
  // Anahtar = eski panelin adresi, dinamik parçalar ":" ile: "merkez/kullanicilar/:id/yetkiler".
  // Eşleşen dinamik parçalar sırayla params olur.
  let loader: (typeof LOADERS)[string] | undefined;
  let params: string[] = [];
  // sabit parçalar önce: "merkez/kullanicilar/musteri-ekle", "merkez/kullanicilar/:id"den önce denenir
  const entries = Object.entries(LOADERS).sort(([a], [b]) => a.split(":").length - b.split(":").length);
  for (const [key, fn] of entries) {
    const parts = key.split("/");
    if (parts.length !== ekran.length) continue;
    const found: string[] = [];
    if (parts.every((p, i) => (p.startsWith(":") ? (found.push(ekran[i]), true) : p === ekran[i]))) {
      loader = fn;
      params = found;
      break;
    }
  }
  if (!loader) return NextResponse.json({ hata: "Ekran bulunamadı." }, { status: 404, headers: NO_STORE });
  try {
    // getCurrentUser, getEnabledModules… istek boyunca bir kez (eski panelde bir çizim içinde React cache ile paylaşılır)
    const run = loader;
    const veri = await runWithRequestCache(async () => run({ params, searchParams: request.nextUrl.searchParams }));
    return NextResponse.json({ veri }, { headers: NO_STORE });
  } catch (e) {
    const digest = digestOf(e);
    if (digest?.startsWith("NEXT_REDIRECT")) return NextResponse.json({ yonlendir: digest.split(";")[2] }, { headers: NO_STORE });
    if (digest?.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return NextResponse.json({ hata: "Bulunamadı." }, { status: 404, headers: NO_STORE });
    const message = e instanceof Error ? e.message : "Beklenmeyen hata.";
    return NextResponse.json({ hata: message }, { status: 500, headers: NO_STORE });
  }
}
