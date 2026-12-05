import "server-only";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { supabasePublicKey, supabaseUrl } from "@/lib/supabase/env";
import type { ServiceLine } from "@/lib/types";
import { FALLBACK_SERVICE_LINES, lineTitle } from "@/lib/lines-shared";

export { FALLBACK_SERVICE_LINES, lineTitle };

async function loadLines(activeOnly: boolean): Promise<ServiceLine[]> {
  try {
    const supabase = await createClient();
    let q = supabase.from("service_lines").select("*");
    if (activeOnly) q = q.eq("is_active", true);
    const { data, error } = await q.order("sort_order");
    if (error || !data?.length) return FALLBACK_SERVICE_LINES;
    return data as ServiceLine[];
  } catch {
    return FALLBACK_SERVICE_LINES;
  }
}

/** Aktif hizmet alanları: kartlar, yeni proje formu, filtreler. */
export async function getServiceLines(): Promise<ServiceLine[]> {
  return loadLines(true);
}

/**
 * Herkese açık tanıtım sayfası için: oturum çerezine BAKMADAN (anonim anahtarla) aktif hizmet alanları.
 * Çerez okunmadığı için sayfa statik üretilebilir (ISR); anonim okuma izni migration 07'de (yalnızca aktifler).
 */
export async function getPublicServiceLines(): Promise<ServiceLine[]> {
  try {
    const supabase = createAnonClient(supabaseUrl(), supabasePublicKey(), { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from("service_lines").select("*").eq("is_active", true).order("sort_order");
    if (error || !data?.length) return FALLBACK_SERVICE_LINES;
    return data as ServiceLine[];
  } catch {
    return FALLBACK_SERVICE_LINES;
  }
}

/** Pasifler dahil (ör. Kurumsal Tedarik): eski projelerin hat adını göstermek için. */
export async function getAllServiceLines(): Promise<ServiceLine[]> {
  return loadLines(false);
}

/** { guvenlik: "Güvenlik", … } */
export async function getLineNames(): Promise<Record<string, string>> {
  return Object.fromEntries((await getServiceLines()).map((l) => [l.code, l.name]));
}
