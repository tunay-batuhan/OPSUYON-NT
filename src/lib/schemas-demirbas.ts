// Demirbaş ve Varlık: tarayıcıda ve sunucuda AYNI şema.
import { z } from "zod";
import { date, decimal, opt, str } from "@/lib/schemas";
import { toNumber } from "@/lib/parse";

export const ASSET_CATEGORIES = [
  { value: "mobilya", label: "Mobilya" },
  { value: "bilgisayar", label: "Bilgisayar / tablet" },
  { value: "elektronik", label: "Elektronik" },
  { value: "cihaz", label: "Cihaz / makine" },
  { value: "ekipman", label: "Ekipman / alet" },
  { value: "arac", label: "Araç" },
  { value: "diger", label: "Diğer" },
] as const;

export const ASSET_STATUS = [
  { value: "kullanimda", label: "Kullanımda", tone: "success" },
  { value: "depoda", label: "Depoda", tone: "neutral" },
  { value: "arizali", label: "Arızalı", tone: "warning" },
  { value: "hurda", label: "Hurda / kayıttan düştü", tone: "danger" },
] as const;

export const assetCategory = (c: string) => ASSET_CATEGORIES.find((x) => x.value === c)?.label ?? "Diğer";
export const assetStatus = (s: string) => ASSET_STATUS.find((x) => x.value === s) ?? ASSET_STATUS[0];

const oneOf = (list: readonly { value: string }[], msg: string) => z.string().refine((v) => list.some((x) => x.value === v), msg);

/** Demirbaş (yeni: id boş). Zimmet: projede görevli personel; zimmet tarihi personel seçiliyse anlamlı. */
export const assetSchema = z
  .object({
    id: z.string(),
    project_id: z.string().min(1, "Proje seçin").regex(/^[0-9a-f-]{36}$/i, "Proje geçersiz"),
    name: str("Demirbaş adı", 160).refine((v) => v.length >= 2, "Adı en az 2 harf olmalı"),
    category: oneOf(ASSET_CATEGORIES, "Türü seçin"),
    asset_code: opt("Demirbaş / seri no", 60),
    location: opt("Konum", 160),
    personnel_id: z.string().refine((v) => v === "" || /^[0-9a-f-]{36}$/i.test(v), "Personel geçersiz"),
    assigned_at: date("Zimmet tarihi"),
    purchase_date: date("Alış tarihi"),
    useful_life_years: decimal("Kullanım ömrü", { min: 1, max: 50 }).refine((v) => v === "" || Number.isInteger(toNumber(v)), "Kullanım ömrü tam yıl olmalı"),
    last_maintenance_date: date("Son bakım"),
    next_maintenance_date: date("Sonraki bakım"),
    status: oneOf(ASSET_STATUS, "Durumu seçin"),
    note: opt("Not", 500),
  })
  .refine((v) => !v.last_maintenance_date || !v.next_maintenance_date || v.next_maintenance_date >= v.last_maintenance_date, {
    path: ["next_maintenance_date"], message: "Sonraki bakım, son bakımdan önce olamaz",
  });
export type AssetValues = z.infer<typeof assetSchema>;

/** Kullanım ömrünün dolduğu gün (alış + ömür); bilinmiyorsa null. */
export function lifeEnd(purchase: string | null, years: number | null): string | null {
  if (!purchase || !years) return null;
  const [y, m, d] = purchase.split("-").map(Number);
  return `${y + years}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
