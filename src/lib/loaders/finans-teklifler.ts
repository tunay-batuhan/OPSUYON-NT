import "server-only";
import { notFound, redirect } from "next/navigation";
import { hasPermission, requireStaff } from "@/lib/auth";
import { formatNumber } from "@/lib/format";
import { calcOffer, costTerms } from "@/lib/offer-calc";
import { pagingFrom } from "@/lib/paging";
import { paramsToForm } from "@/lib/schemas-offers";
import {
  hasFilters, loadCreatorNames, loadCreatorOptions, loadOffer, loadOfferSettings, loadOfferSummary, loadOffers, offerFilterQuery, offerFiltersFrom,
} from "@/app/(app)/teklifler/data";
import { editOfferDefaults, newOfferDefaults } from "@/app/(app)/teklifler/form-defaults";
import type { Loader } from "./types";
import { spRecord } from "./finans-ortak";

type Ctx = Parameters<Loader>[0];

/** Teklifler bölümü (yalnızca merkez, satış): erişim + sekmeler. Eski panel: teklifler/layout.tsx */
export async function loadTekliflerKabuk() {
  const user = await requireStaff();
  const manage = hasPermission(user, "offers.manage");
  if (!manage && !hasPermission(user, "offers.read")) redirect("/merkez?yetki=yok");
  return {
    manage,
    tabs: manage
      ? [
          { href: "/teklifler", label: "Teklifler", exact: true },
          { href: "/teklifler/yeni", label: "Yeni teklif" },
          { href: "/teklifler/ayarlar", label: "Ayarlar" },
        ]
      : [],
  };
}
export type TekliflerKabukData = Awaited<ReturnType<typeof loadTekliflerKabuk>>;

/** Teklif listesi ve raporu. Eski panel: teklifler/page.tsx */
export async function loadTeklifler({ searchParams }: Ctx) {
  const user = await requireStaff();
  const manage = hasPermission(user, "offers.manage");
  if (!manage && !hasPermission(user, "offers.read")) redirect("/merkez?yetki=yok");
  const sp = spRecord(searchParams);
  const f = offerFiltersFrom(sp);
  const { from, to } = pagingFrom(sp);

  const [{ rows, total }, summary, creators] = await Promise.all([loadOffers(f, { from, to }), loadOfferSummary(f), loadCreatorOptions()]);
  const names = await loadCreatorNames(rows.map((r) => r.created_by));
  return {
    manage,
    filters: f,
    rows,
    total,
    summary,
    creators,
    /** hazırlayan kimliği → adı */
    creatorNames: Object.fromEntries(names) as Record<string, string>,
    query: offerFilterQuery(f),
    filtered: hasFilters(f),
  };
}
export type TekliflerData = Awaited<ReturnType<typeof loadTeklifler>>;

/** Yeni teklif formu: varsayılanlar ayarlardan. Eski panel: teklifler/yeni/page.tsx */
export async function loadYeniTeklif() {
  const user = await requireStaff();
  if (!hasPermission(user, "offers.manage")) redirect("/teklifler");
  const settings = await loadOfferSettings();
  return { defaults: newOfferDefaults(settings), settings: settings.cost_params };
}
export type YeniTeklifData = Awaited<ReturnType<typeof loadYeniTeklif>>;

/** Teklif ayarları formu. Eski panel: teklifler/ayarlar/page.tsx */
export async function loadTeklifAyarlari() {
  const user = await requireStaff();
  if (!hasPermission(user, "offers.manage")) redirect("/teklifler");
  const s = await loadOfferSettings();
  return {
    defaults: {
      fee_per_person: formatNumber(s.fee_per_person),
      vat_rate: formatNumber(s.vat_rate),
      validity_days: String(s.validity_days),
      services: s.services.join("\n"),
      profit_pct: formatNumber(s.profit_pct),
      params: paramsToForm(s.cost_params),
      fund_severance: s.cost_params.severance > 0,
      fund_leave: s.cost_params.leave > 0,
      fund_holiday: s.cost_params.holiday > 0,
    },
  };
}
export type TeklifAyarlariData = Awaited<ReturnType<typeof loadTeklifAyarlari>>;

/** Maliyet karşılaştırma artık "Yeni teklif"in 2. adımı; eski adres oraya yönlenir. Eski panel: teklifler/maliyet/page.tsx */
export async function loadTeklifMaliyet(): Promise<never> {
  redirect("/teklifler/yeni");
}

/** Teklif sayfası: teklif, satırların yeniden hesabı, maliyet tabloları ve şartlar. Eski panel: teklifler/[id]/page.tsx */
export async function loadTeklif({ params }: Ctx) {
  const [id] = params;
  const user = await requireStaff();
  const manage = hasPermission(user, "offers.manage");
  if (!manage && !hasPermission(user, "offers.read")) redirect("/merkez?yetki=yok");
  const data = await loadOffer(id);
  if (!data) notFound();
  const { offer, creator } = data;
  // tablo, kayıtlı satırlarla yeniden çizilir (tutarlar kayıtla aynı fonksiyondan)
  const calc = calcOffer(data.lines, offer.vat_rate, offer.fee_per_person, offer.profit_pct, offer.cost_params);
  const costLines = offer.with_comparison ? calc.lines.filter((l) => l.cost) : [];
  return { manage, offer, creator, calc, costLines, terms: costTerms(offer.cost_params) };
}
export type TeklifData = Awaited<ReturnType<typeof loadTeklif>>;

/** Teklifi düzenle formu. Eski panel: teklifler/[id]/duzenle/page.tsx */
export async function loadTeklifDuzenle({ params }: Ctx) {
  const [id] = params;
  const user = await requireStaff();
  if (!hasPermission(user, "offers.manage")) redirect(`/teklifler/${id}`);
  const [data, settings] = await Promise.all([loadOffer(id), loadOfferSettings()]);
  if (!data) notFound();
  return {
    id,
    offerNo: data.offer.offer_no,
    customerName: data.offer.customer_name,
    defaults: editOfferDefaults(data.offer, data.lines),
    settings: settings.cost_params,
  };
}
export type TeklifDuzenleData = Awaited<ReturnType<typeof loadTeklifDuzenle>>;
