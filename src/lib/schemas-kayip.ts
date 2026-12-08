// Kayıp ve Buluntu: tarayıcıda ve sunucuda AYNI şemalar.
import { z } from "zod";
import { date, opt, phone, str, uuid } from "@/lib/schemas";

export const LOST_STATUS = [
  { value: "bekliyor", label: "Teslim bekliyor", tone: "warning" },
  { value: "teslim_edildi", label: "Sahibine teslim edildi", tone: "success" },
  { value: "elden_cikarildi", label: "Elden çıkarıldı", tone: "neutral" },
] as const;
export type LostStatus = (typeof LOST_STATUS)[number]["value"];
export const lostStatus = (s: string) => LOST_STATUS.find((x) => x.value === s) ?? LOST_STATUS[0];

const hhmm = z.string().trim().refine((v) => v === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Saat SS:DD biçiminde olmalı");

/** Bulunan eşya kaydı (yeni: id boş). Fotoğraf isteğe bağlı; Storage yolu photo_path'e yazılır. */
export const lostItemSchema = z.object({
  id: z.string(),
  project_id: uuid("Proje"),
  found_date: date("Bulunma tarihi", true),
  found_time: hhmm,
  item: str("Eşya", 200).refine((v) => v.length >= 2, "Eşyayı en az 2 harfle tanımlayın"),
  location: str("Bulunduğu yer", 200),
  found_by: opt("Bulan kişi", 120),
  owner_name: opt("Sahibi", 120),
  note: opt("Not", 500),
  photo_path: z.string().max(300),
});
export type LostItemValues = z.infer<typeof lostItemSchema>;

/** Sahibine teslim: teslim alan zorunlu; tarih/saat bugünden ileri olamaz (sunucu da denetler). */
export const lostDeliverSchema = z.object({
  id: uuid("Kayıt"),
  owner_name: opt("Sahibi", 120),
  receiver_name: str("Teslim alan", 120).refine((v) => v.length >= 2, "Teslim alanın adını yazın"),
  receiver_phone: phone,
  delivered_date: date("Teslim tarihi", true),
  delivered_time: hhmm,
  delivered_by: opt("Teslim eden", 120),
});
export type LostDeliverValues = z.infer<typeof lostDeliverSchema>;

/** "2026-12-08" + "14:30" → Türkiye saatiyle zaman damgası (saat boşsa 00:00). */
export const trTimestamp = (day: string, time: string) => `${day}T${time || "00:00"}:00+03:00`;
