"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { guard, nul, pgMessage, validate } from "@/lib/form";
import { slugify, toTitleCase } from "@/lib/format";
import { isUuid } from "@/lib/lookups";
import { canOnProject } from "@/lib/project-access";
import { LOST_BUCKET, LOST_FOLDER } from "@/lib/lost-items";
import { lostDeliverSchema, lostItemSchema, trTimestamp, type LostDeliverValues, type LostItemValues } from "@/lib/schemas-kayip";
import { supabasePublicKey } from "@/lib/supabase/env";
import type { ActionState } from "@/lib/action-types";

/**
 * Kayıp ve Buluntu. Yazma kullanıcının kendi oturumuyla yapılır: veritabanı kuralı (lostfound.manage) asıl kapıdır;
 * burada ayrıca modül / proje denetlenir ki anlaşılır hata dönsün. Fotoğraf: imzalı adresle doğrudan Storage'a.
 */
const PERM = "lostfound.manage";
const MODULE = "kayip_buluntu";
const PHOTO_MAX = 15 * 1024 * 1024;

function refresh(id?: string) {
  revalidatePath("/kayip-buluntu");
  if (id) revalidatePath(`/kayip-buluntu/${id}`);
}

/** Fotoğraf yüklemesi 1. adım: imzalı yükleme adresi (yalnız görsel). */
export async function prepareLostPhoto(input: { projectId: string; fileName: string; size: number; type: string }) {
  const user = await getCurrentUser();
  if (!(await canOnProject(user, input.projectId, PERM, MODULE))) return { error: "Bu projede kayıt girme yetkiniz yok." };
  if (!/^image\/(jpe?g|png|webp|heic|heif)$/.test(input.type)) return { error: "Yalnız fotoğraf yüklenebilir (JPG, PNG, WEBP, HEIC)." };
  // telefonda boyut bilinmeyebilir (0); kova sınırı yine geçerli
  if (!(input.size >= 0 && input.size <= PHOTO_MAX)) return { error: "Fotoğraf 15 MB'tan büyük olamaz." };
  const dot = input.fileName.lastIndexOf(".");
  const ext = dot > 0 ? slugify(input.fileName.slice(dot + 1)).slice(0, 5) : "jpg";
  const path = `${input.projectId}/${LOST_FOLDER}/${randomUUID()}.${ext || "jpg"}`;
  const { data, error } = await createAdminClient().storage.from(LOST_BUCKET).createSignedUploadUrl(path);
  if (error || !data) return { error: error?.message ?? "Yükleme hazırlanamadı." };
  return { path, signedUrl: data.signedUrl, anonKey: supabasePublicKey() };
}

/** Yüklenen fotoğraf yolu bu projenin kayıp-buluntu klasöründe mi (istemciden gelen yol başka dosyayı göstermesin)? */
const photoOk = (projectId: string, path: string) =>
  path === "" || new RegExp(`^${projectId}/${LOST_FOLDER}/[0-9a-f-]{36}\\.[a-z0-9]{1,5}$`).test(path);

async function removePhoto(path: string | null | undefined) {
  if (path) await createAdminClient().storage.from(LOST_BUCKET).remove([path]);
}

/** Yeni kayıt ya da düzenleme. Yeni kayıtta kayda gidilir. */
export async function saveLostItem(values: LostItemValues): Promise<ActionState> {
  let createdId: string | null = null;
  const res = await guard(async () => {
    const user = await getCurrentUser();
    const v = validate(lostItemSchema, values);
    if (!v.ok) return v.state;
    const d = v.data;
    if (!(await canOnProject(user, d.project_id, PERM, MODULE))) return { error: "Bu projede kayıt girme yetkiniz yok." };
    if (!photoOk(d.project_id, d.photo_path)) return { error: "Fotoğraf geçersiz; yeniden yükleyin." };
    const foundAt = trTimestamp(d.found_date, d.found_time);
    if (new Date(foundAt).getTime() > Date.now() + 5 * 60_000) return { error: "Bulunma zamanı ileri bir tarih olamaz.", fieldErrors: { found_date: "İleri tarih olamaz" } };

    const row = {
      project_id: d.project_id,
      found_at: foundAt,
      item: d.item.trim(),
      location: d.location.trim(),
      found_by: d.found_by ? toTitleCase(d.found_by) : null,
      owner_name: d.owner_name ? toTitleCase(d.owner_name) : null,
      note: nul(d.note),
      photo_path: d.photo_path || null,
    };
    const supabase = await createClient();
    if (!d.id) {
      const { data, error } = await supabase.from("lost_items").insert({ ...row, created_by: user!.id }).select("id").single();
      if (error) return { error: pgMessage(error) };
      createdId = data.id as string;
      refresh();
      return { ok: true, message: "Kayıt eklendi." };
    }
    if (!isUuid(d.id)) return { error: "Kayıt bulunamadı." };
    const { data: cur } = await supabase.from("lost_items").select("photo_path, project_id").eq("id", d.id).maybeSingle();
    if (!cur) return { error: "Kayıt bulunamadı." };
    if (cur.project_id !== d.project_id && cur.photo_path && cur.photo_path === d.photo_path) {
      return { error: "Proje değişince fotoğrafı yeniden yükleyin.", fieldErrors: { photo_path: "Fotoğrafı yeniden yükleyin" } };
    }
    const { error } = await supabase.from("lost_items").update(row).eq("id", d.id);
    if (error) return { error: pgMessage(error) };
    if (cur.photo_path && cur.photo_path !== d.photo_path) await removePhoto(cur.photo_path);
    refresh(d.id);
    return { ok: true, message: "Kayıt güncellendi." };
  });
  if (createdId) redirect(`/kayip-buluntu/${createdId}?yeni=1`);
  return res;
}

/** Sahibine teslim: teslim alan, telefon, tarih, teslim eden görevli. */
export async function deliverLostItem(values: LostDeliverValues): Promise<ActionState> {
  return guard(async () => {
    const user = await getCurrentUser();
    const v = validate(lostDeliverSchema, values);
    if (!v.ok) return v.state;
    const d = v.data;
    const supabase = await createClient();
    const { data: cur } = await supabase.from("lost_items").select("project_id, status, found_at").eq("id", d.id).maybeSingle();
    if (!cur || !(await canOnProject(user, cur.project_id as string, PERM, MODULE))) return { error: "Bu kaydı değiştirme yetkiniz yok." };
    if (cur.status === "teslim_edildi") return { error: "Bu eşya zaten teslim edilmiş." };
    const at = trTimestamp(d.delivered_date, d.delivered_time);
    if (new Date(at).getTime() > Date.now() + 5 * 60_000) return { error: "Teslim zamanı ileri bir tarih olamaz.", fieldErrors: { delivered_date: "İleri tarih olamaz" } };
    if (new Date(at) < new Date(cur.found_at as string)) return { error: "Teslim zamanı bulunma zamanından önce olamaz.", fieldErrors: { delivered_date: "Bulunma zamanından önce" } };
    const { error } = await supabase
      .from("lost_items")
      .update({
        status: "teslim_edildi",
        owner_name: d.owner_name ? toTitleCase(d.owner_name) : null,
        receiver_name: toTitleCase(d.receiver_name),
        receiver_phone: nul(d.receiver_phone),
        delivered_at: at,
        delivered_by: d.delivered_by ? toTitleCase(d.delivered_by) : toTitleCase(user!.full_name),
      })
      .eq("id", d.id);
    if (error) return { error: pgMessage(error) };
    refresh(d.id);
    return { ok: true, message: "Teslim kaydedildi. Teslim tutanağını yazdırıp imzalatabilirsiniz." };
  });
}

/** Durum: "Elden çıkarıldı" (bağış, imha, emniyete teslim…) ya da "Teslim bekliyor"a geri al (teslim bilgisi silinir). */
export async function setLostItemStatus(fd: FormData): Promise<void> {
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!isUuid(id) || !["bekliyor", "elden_cikarildi"].includes(status)) return;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: cur } = await supabase.from("lost_items").select("project_id").eq("id", id).maybeSingle();
  if (!cur || !(await canOnProject(user, cur.project_id as string, PERM, MODULE))) return;
  await supabase
    .from("lost_items")
    .update({ status, receiver_name: null, receiver_phone: null, delivered_at: null, delivered_by: null })
    .eq("id", id);
  refresh(id);
}

export async function deleteLostItem(fd: FormData): Promise<void> {
  const id = String(fd.get("id") ?? "");
  if (!isUuid(id)) return;
  const user = await getCurrentUser();
  const supabase = await createClient();
  const { data: cur } = await supabase.from("lost_items").select("project_id, photo_path").eq("id", id).maybeSingle();
  if (!cur || !(await canOnProject(user, cur.project_id as string, PERM, MODULE))) return;
  const { error } = await supabase.from("lost_items").delete().eq("id", id);
  if (!error) await removePhoto(cur.photo_path as string | null);
  refresh();
  redirect("/kayip-buluntu");
}
