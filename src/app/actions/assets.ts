"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { guard, nul, pgMessage, validate } from "@/lib/form";
import { isoDayInTurkey } from "@/lib/format";
import { isUuid } from "@/lib/lookups";
import { toNumber } from "@/lib/parse";
import { canOnProject } from "@/lib/project-access";
import { assetSchema, type AssetValues } from "@/lib/schemas-demirbas";
import type { ActionState } from "@/lib/action-types";

/**
 * Demirbaş ve Varlık. Yazma kullanıcının kendi oturumuyla (veritabanı kuralı: assets.manage); zimmetlenen personel
 * projede aktif görevli olmalı.
 */
const PERM = "assets.manage";
const MODULE = "demirbas";

function refresh(id?: string) {
  revalidatePath("/demirbas");
  if (id) revalidatePath(`/demirbas/${id}`);
}

export async function saveAsset(values: AssetValues): Promise<ActionState> {
  let createdId: string | null = null;
  const res = await guard(async () => {
    const user = await getCurrentUser();
    const v = validate(assetSchema, values);
    if (!v.ok) return v.state;
    const d = v.data;
    if (!(await canOnProject(user, d.project_id, PERM, MODULE))) return { error: "Bu projede demirbaş yönetme yetkiniz yok." };

    const supabase = await createClient();
    if (d.personnel_id) {
      const { count } = await supabase
        .from("personnel_assignments")
        .select("id", { count: "exact", head: true })
        .eq("personnel_id", d.personnel_id)
        .eq("project_id", d.project_id)
        .is("end_date", null);
      if (!count) return { error: "Zimmetlenen personel bu projede görevli değil.", fieldErrors: { personnel_id: "Bu projede görevli değil" } };
    }
    const row = {
      project_id: d.project_id,
      name: d.name.trim(),
      category: d.category,
      asset_code: nul(d.asset_code),
      location: nul(d.location),
      personnel_id: d.personnel_id || null,
      // personel seçili ve tarih boşsa bugün; personel yoksa zimmet tarihi tutulmaz
      assigned_at: d.personnel_id ? (nul(d.assigned_at) ?? isoDayInTurkey()) : null,
      purchase_date: nul(d.purchase_date),
      useful_life_years: toNumber(d.useful_life_years),
      last_maintenance_date: nul(d.last_maintenance_date),
      next_maintenance_date: nul(d.next_maintenance_date),
      status: d.status,
      note: nul(d.note),
    };
    if (!d.id) {
      const { data, error } = await supabase.from("assets").insert({ ...row, created_by: user!.id }).select("id").single();
      if (error) return { error: pgMessage(error) };
      createdId = data.id as string;
      refresh();
      return { ok: true, message: "Demirbaş eklendi." };
    }
    if (!isUuid(d.id)) return { error: "Kayıt bulunamadı." };
    const { error, count } = await supabase.from("assets").update(row, { count: "exact" }).eq("id", d.id);
    if (error) return { error: pgMessage(error) };
    if (!count) return { error: "Kayıt bulunamadı ya da değiştirme yetkiniz yok." };
    refresh(d.id);
    return { ok: true, message: "Demirbaş kaydedildi." };
  });
  if (createdId) redirect(`/demirbas/${createdId}?yeni=1`);
  return res;
}

export async function deleteAsset(fd: FormData): Promise<void> {
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: cur } = await supabase.from("assets").select("project_id").eq("id", id).maybeSingle();
  if (!cur || !(await canOnProject(user, cur.project_id as string, PERM, MODULE))) return;
  await supabase.from("assets").delete().eq("id", id);
  refresh();
  redirect("/demirbas");
}
