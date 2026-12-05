import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicServiceLines } from "@/lib/lines";
import { issueFormStamp } from "@/lib/contact";
import { normalizeCode } from "@/lib/patrol";
import type { Loader } from "./types";

/**
 * Herkese açık sayfaların (oturumsuz) verileri. Expo tanıtım sitesi ve /d/<kod> bunları /api/v1/veri ile okur;
 * eski Next sayfaları aynı işi kendi içinde yapar (davranış aynı).
 */

/** Ana sayfa hizmet kartları (eski src/app/(site)/page.tsx: getPublicServiceLines; oturum çerezine bakılmaz). */
export async function loadSiteServiceLines() {
  return { lines: await getPublicServiceLines() };
}

/** İletişim formu damgası (eski src/app/(site)/(sayfalar)/iletisim/page.tsx: issueFormStamp, istek anında). */
export async function loadContactStamp() {
  return { stamp: issueFormStamp() };
}

/**
 * Devriye QR sayfası (eski src/app/d/[code]/page.tsx ile aynı kural): kod normalize edilir, biçim dışıysa sorgu
 * yapılmaz; yalnızca aktif nokta döner. Hiçbir şey kaydetmez (GET).
 */
export async function loadPatrolPoint(raw: string) {
  const code = normalizeCode(decodeURIComponent(raw)).slice(0, 40);
  const { data } = /^[A-Z0-9-]{6,32}$/.test(code)
    ? await createAdminClient().from("patrol_points").select("name, kind, projects(name)").eq("code", code).eq("is_active", true).maybeSingle()
    : { data: null };
  const point = data as unknown as { name: string; kind: "nokta" | "tur"; projects: { name: string } | null } | null;
  return { code, point: point ? { name: point.name, kind: point.kind, project: point.projects?.name ?? null } : null };
}

export const LOADERS: Record<string, Loader> = {
  "site/hizmet-alanlari": () => loadSiteServiceLines(),
  iletisim: () => loadContactStamp(),
  "d/:code": ({ params }) => loadPatrolPoint(params[0]),
};
