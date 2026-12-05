/**
 * Next.js köprüsüyle konuşma. Eski panelle AYNI loader'lar ve server action'lar çalışır (docs/expo-gecis/MIMARI.md).
 *  - veri("merkez/kullanicilar", { sayfa: "2" })  → GET  /api/v1/veri/merkez/kullanicilar?sayfa=2
 *  - eylem("users.createStaffUser", values)       → POST /api/v1/eylem/users.createStaffUser
 * Oturum: eski panelle aynı çerez (web aynı alan adında; telefon uygulaması çerezi kendi saklar).
 */
import { Platform } from "react-native";

/** Web'de aynı alan adı (göreli adres). Telefonda EXPO_PUBLIC_API_URL (ör. https://opsuyon.com). */
export const API_BASE = Platform.OS === "web" ? "" : (process.env.EXPO_PUBLIC_API_URL ?? "https://opsuyon.com");

export class Yonlendirme extends Error {
  constructor(public readonly yol: string) {
    super(`yönlendirme: ${yol}`);
  }
}
export class BulunamadiHatasi extends Error {
  constructor() {
    super("Bulunamadı.");
  }
}

type Yanit<T> = { veri?: T; sonuc?: T; yonlendir?: string; hata?: string };

async function oku<T>(res: Response): Promise<Yanit<T>> {
  const text = await res.text();
  try {
    return text ? (JSON.parse(text) as Yanit<T>) : {};
  } catch {
    return { hata: `Beklenmeyen yanıt (${res.status})` };
  }
}

export type Params = Record<string, string | string[] | undefined | null>;

export function queryString(params: Params = {}): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null) continue;
    for (const item of Array.isArray(v) ? v : [v]) sp.append(k, item);
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Ekran verisi. Loader redirect() ederse Yonlendirme, notFound() ederse BulunamadiHatasi fırlatır. */
export async function veri<T>(ekran: string, params: Params = {}): Promise<T> {
  const res = await fetch(`${API_BASE}/api/v1/veri/${ekran}${queryString(params)}`, { credentials: "include" });
  const j = await oku<T>(res);
  if (j.yonlendir) throw new Yonlendirme(j.yonlendir);
  if (res.status === 404) throw new BulunamadiHatasi();
  if (!res.ok || j.hata) throw new Error(j.hata ?? `Hata (${res.status})`);
  return j.veri as T;
}

/** Form alanları: server action FormData bekliyorsa bu sarmalayıcıyla gönderilir. */
export const form = (alanlar: Record<string, string | string[] | null | undefined>) => ({ __form: alanlar });

/** Server action çağrısı. Action redirect() ederse Yonlendirme fırlatır; dönen değer (ActionState vb.) aynen gelir. */
export async function eylem<T = unknown>(ad: string, ...args: unknown[]): Promise<T> {
  const res = await fetch(`${API_BASE}/api/v1/eylem/${ad}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ args }),
  });
  const j = await oku<T>(res);
  if (j.yonlendir) throw new Yonlendirme(j.yonlendir);
  if (res.status === 404) throw new BulunamadiHatasi();
  if (!res.ok || j.hata) throw new Error(j.hata ?? `Hata (${res.status})`);
  return j.sonuc as T;
}

/** Mevcut /api/* dosya adresleri (PDF, Excel, belge) için tam adres. */
export const apiUrl = (yol: string) => `${API_BASE}${yol}`;
