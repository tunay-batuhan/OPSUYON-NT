/**
 * Devriye QR etiketleri (eski panel src/app/(app)/devriye/noktalar/yazdir/page.tsx): A7 etiket, A4 yatay sayfada 8 tane.
 *
 * Web: eski paneldeki HTML ve yazdırma CSS'i aynen (etiket içi ölçüler kâğıtta milimetre; yazdırırken yalnız etiketler
 *      kalır: `aside, header, nav, .no-print` gizlenir). QR, loader'ın ürettiği SVG.
 * Telefon: etiketler sırayla önizlenir (SvgXml); "Yazdır" etiketHtml() ile aynı düzeni kendi başına yeten bir HTML
 *      belgesi olarak sistem yazdırma penceresine verir (QR ve logo SVG olarak gömülü; yazdırma görünümünün oturum
 *      çerezi yoktur, dışarıdan bir şey yüklenmez).
 */
import { createElement as h, type ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { BRAND, BRAND_WORD } from "@/lib/brand";
import { LOGO_VIEWBOX, logoMarkSvgInner } from "@/lib/logo-art";
import type { PatrolLabel } from "@/lib/loaders/operasyon-devriye";
import { LogoMark } from "~/components/logo";
import { cn } from "~/components/ui";
import { UstMetin } from "~/components/ust-metin";

export const web = Platform.OS === "web";

/** Nokta adı uzadıkça küçülen yazı (en fazla 2 satır; daha uzunu "…" ile kesilir). 80 karaktere kadar. */
function nameSize(name: string): string {
  const n = [...name].length;
  if (n <= 14) return "nm-1";
  if (n <= 26) return "nm-2";
  if (n <= 44) return "nm-3";
  return "nm-4";
}

/** Bir A4 yatay sayfaya sığan etiket sayısı: 4 sütun × 2 satır. */
const COLS = 4;
const PER_SHEET = 8;

export const PRINT_CSS = `
@page { size: A4 landscape; margin: 0 }
.sheet { width: 100%; max-width: 297mm; aspect-ratio: 297 / 210; display: grid; grid-template-columns: repeat(${COLS}, calc(100% * 74 / 297)); grid-auto-rows: auto; justify-content: center; align-content: start; overflow: hidden; background: #fff; print-color-adjust: exact; -webkit-print-color-adjust: exact }
.lbl { position: relative; aspect-ratio: 74 / 105; overflow: hidden; container-type: inline-size; break-inside: avoid; page-break-inside: avoid; background: #fff; color: #0f172a }
.lbl.cut-r::after, .lbl.cut-b::before { content: ""; position: absolute; pointer-events: none }
.lbl.cut-r::after { top: 0; bottom: 0; right: 0; border-right: 1px dashed #94a3b8 }
.lbl.cut-b::before { left: 0; right: 0; bottom: 0; border-bottom: 1px dashed #94a3b8 }
.lbl-in { --u: calc(100cqw / 74); position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; text-align: center; padding: 0 calc(var(--u) * 5) calc(var(--u) * 5) }

/* Başlık bandı: tüm etiketlerde aynı (ortada logo, altında etiket türü) */
.lbl-band { display: flex; flex-direction: column; align-items: center; justify-content: center; width: calc(100% + var(--u) * 10); height: calc(var(--u) * 19); margin: 0 calc(var(--u) * -5); padding-top: calc(var(--u) * 1.5); background: #0a2a63; color: #fff; border-bottom: calc(var(--u) * 1) solid #1f6fe5; flex-shrink: 0 }
.logo { display: flex; align-items: center; justify-content: center; font-weight: 800; letter-spacing: -0.02em; line-height: 1 }
.logo-mark { display: grid; place-items: center; width: calc(var(--u) * 7); height: calc(var(--u) * 7); border-radius: 9999px; background: #fff }
.logo-mark svg { width: 100%; height: 100% }
.logo-mark > div { width: 100%; height: 100% }
.logo-word { margin-left: calc(var(--u) * 0.4); font-size: calc(var(--u) * 4.6); color: #fff }
.lbl-kind { margin-top: calc(var(--u) * 1.6); padding-left: 0.22em; font-size: calc(var(--u) * 2.5); font-weight: 700; letter-spacing: 0.22em; line-height: 1; text-transform: uppercase; opacity: 0.9 }

.lbl-proj { width: 100%; margin-top: calc(var(--u) * 2.4); overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: calc(var(--u) * 2.6); font-weight: 600; line-height: 1.2; color: #475569 }
.lbl-name { display: flex; width: 100%; height: calc(var(--u) * 13); margin-top: calc(var(--u) * 0.6); align-items: center; justify-content: center }
.lbl-name > span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; font-weight: 800; overflow-wrap: anywhere; text-wrap: balance }
.nm-1 { font-size: calc(var(--u) * 6); line-height: 1.08 }
.nm-2 { font-size: calc(var(--u) * 4.8); line-height: 1.1 }
.nm-3 { font-size: calc(var(--u) * 3.9); line-height: 1.12 }
.nm-4 { font-size: calc(var(--u) * 3.1); line-height: 1.15 }
.tour .lbl-name > span { color: #1f6fe5; letter-spacing: 0.01em }
.lbl-qr { width: calc(var(--u) * 54); height: calc(var(--u) * 54); margin-top: calc(var(--u) * 0.6); flex-shrink: 0 }
.lbl-qr svg { display: block; width: 100%; height: 100% }
.lbl-foot { display: flex; width: 100%; flex: 1; align-items: center; justify-content: center; font-size: calc(var(--u) * 2.5); font-weight: 600; line-height: 1.2; color: #334155; text-wrap: balance }

@media print {
  html, body { background: #fff !important }
  aside, header, nav, .no-print { display: none !important }
  .min-h-screen { display: block !important; min-height: 0 !important }
  main { padding: 0 !important }
  main > div { max-width: none !important; margin: 0 !important }
  .sheets { display: block !important; gap: 0 !important }
  /* 209,9 mm: yuvarlama farkı yüzünden sona boş sayfa eklenmesin (alt 0,1 mm kâğıt kenarı) */
  .sheet { width: 297mm !important; height: 209.9mm !important; max-width: none !important; aspect-ratio: auto !important; margin: 0 !important; box-shadow: none !important; border-radius: 0 !important; break-inside: avoid; page-break-inside: avoid }
  .sheet + .sheet { break-before: page; page-break-before: always }
  .lbl { width: 74mm; height: 105mm; aspect-ratio: auto }
}
/* Logo halkası gradyanı düz lacivert (yazdırmada gradyan tanımı çözülemeyebilir) */
.sheet svg circle[stroke^="url("] { stroke: #0a2a63 }
`;

/** Web: yalnız yazdırma görünümünde gizlenen kutu (eski paneldeki `no-print` sınıflı <div>). */
export function NoPrint({ className, children, role }: { className?: string; children: ReactNode; role?: string }) {
  if (!web) return <View className={className}>{children}</View>;
  return h("div", { className: cn("no-print", className), role }, children);
}

/** Etiket başlığındaki logo (lacivert bantta beyaz). */
function LabelLogo() {
  return h(
    "div",
    { className: "logo" },
    h("span", { className: "logo-mark" }, <LogoMark gradientId="lm-ring-etiket" />),
    h("span", { "aria-hidden": true, className: "logo-word" }, BRAND_WORD),
    h("span", { className: "sr-only" }, BRAND),
  );
}

/** Tüm etiketler aynı, ortalanmış düzendedir: lacivert başlık (logo + tür) · proje · ad · QR · alt satır. */
function LabelCard({ l, index }: { l: PatrolLabel; index: number }) {
  const col = index % COLS;
  const row = Math.floor((index % PER_SHEET) / COLS);
  const cut = cn(col < COLS - 1 && "cut-r", row === 0 && "cut-b");
  const tour = l.kind === "tur";
  const title = tour ? "BAŞLAT / BİTİR" : l.name;
  const foot = tour ? "Devriyeye başlarken ve bitirirken okutun" : l.no != null ? `Nokta ${l.no}` : "Devriye noktası";
  return h(
    "article",
    { className: cn("lbl", tour && "tour", cut), "aria-label": tour ? "Devriye başlat / bitir etiketi" : `${l.name} etiketi` },
    h(
      "div",
      { className: "lbl-in" },
      h("div", { className: "lbl-band" }, <LabelLogo />, h("p", { className: "lbl-kind" }, tour ? "Devriye turu" : "Devriye noktası")),
      h("p", { className: "lbl-proj" }, l.projects?.name),
      h("h2", { className: "lbl-name" }, h("span", { className: nameSize(title) }, title)),
      // kütüphanenin ürettiği SVG; içerik yalnızca sistemin ürettiği kod
      h("div", { className: "lbl-qr", dangerouslySetInnerHTML: { __html: l.svg }, "aria-label": `${l.name} QR kodu`, role: "img" }),
      h("p", { className: "lbl-foot" }, foot),
    ),
  );
}

/* ------------------------------------------------------------------ */
/* Telefon: yazdırılacak HTML                                          */
/* ------------------------------------------------------------------ */
const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string | null | undefined) => (s ?? "").replace(/[&<>"']/g, (c) => ESC[c]);

/**
 * Web'deki Tailwind temeli olmadan gerekenler + sayfa ölçüleri her zaman kâğıt ölçüsünde (yazdırma görünümü
 * @media print'i uygulamasa da): etiket 74 × 105 mm olduğundan birim (--u) doğrudan 1 mm.
 */
const NATIVE_CSS = `
*, ::before, ::after { box-sizing: border-box; margin: 0; padding: 0 }
html, body { background: #fff; font-family: -apple-system, system-ui, "Segoe UI", Roboto, sans-serif; -webkit-text-size-adjust: 100% }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap }
.sheet { width: 297mm; height: 209.9mm; max-width: none; aspect-ratio: auto; break-inside: avoid; page-break-inside: avoid }
.sheet + .sheet { break-before: page; page-break-before: always }
.lbl { width: 74mm; height: 105mm; aspect-ratio: auto }
.lbl-in { --u: 1mm }
`;

/** Logo işareti (lacivert bantta beyaz daire içinde). */
const logoHtml = () =>
  `<div class="logo"><span class="logo-mark"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_VIEWBOX} ${LOGO_VIEWBOX}" aria-hidden="true">${logoMarkSvgInner("lm-ring-etiket")}</svg></span><span aria-hidden="true" class="logo-word">${esc(BRAND_WORD)}</span><span class="sr-only">${esc(BRAND)}</span></div>`;

/** LabelCard'ın HTML karşılığı (aynı sınıflar, aynı metinler). */
function labelHtml(l: PatrolLabel, index: number): string {
  const col = index % COLS;
  const row = Math.floor((index % PER_SHEET) / COLS);
  const tour = l.kind === "tur";
  const title = tour ? "BAŞLAT / BİTİR" : l.name;
  const foot = tour ? "Devriyeye başlarken ve bitirirken okutun" : l.no != null ? `Nokta ${l.no}` : "Devriye noktası";
  const cls = cn("lbl", tour && "tour", col < COLS - 1 && "cut-r", row === 0 && "cut-b");
  return (
    `<article class="${cls}" aria-label="${esc(tour ? "Devriye başlat / bitir etiketi" : `${l.name} etiketi`)}"><div class="lbl-in">` +
    `<div class="lbl-band">${logoHtml()}<p class="lbl-kind">${/* yazdırma web görünümü Türkçe büyük harf kuralını uygulamayabilir */ (tour ? "Devriye turu" : "Devriye noktası").toLocaleUpperCase("tr-TR")}</p></div>` +
    `<p class="lbl-proj">${esc(l.projects?.name)}</p>` +
    `<h2 class="lbl-name"><span class="${nameSize(title)}">${esc(title)}</span></h2>` +
    // QR: loader'ın ürettiği SVG (yalnızca sistemin ürettiği kod), gömülü
    `<div class="lbl-qr" role="img" aria-label="${esc(`${l.name} QR kodu`)}">${l.svg}</div>` +
    `<p class="lbl-foot">${esc(foot)}</p>` +
    `</div></article>`
  );
}

/** Telefonda yazdırılacak, kendi başına yeten HTML belgesi: A4 yatay sayfa başına 8 etiket (web'deki çıktıyla aynı). */
export function etiketHtml(sheets: PatrolLabel[][]): string {
  const body = sheets.map((sheet) => `<div class="sheet">${sheet.map(labelHtml).join("")}</div>`).join("");
  return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Devriye QR etiketleri</title><style>${PRINT_CSS}${NATIVE_CSS}</style></head><body><div class="sheets">${body}</div></body></html>`;
}

/** Etiket sayfaları (web: A4 yatay sayfa başına 8 etiket; telefon: alt alta önizleme). */
export function LabelSheets({ sheets }: { sheets: PatrolLabel[][] }) {
  if (web) {
    return h(
      "div",
      { className: "sheets flex flex-col items-center gap-8" },
      sheets.map((sheet, s) =>
        h(
          "div",
          { key: s, className: "sheet rounded-lg shadow-card ring-1 ring-border", "aria-label": `Sayfa ${s + 1}` },
          sheet.map((l, i) => <LabelCard key={l.id} l={l} index={i} />),
        ),
      ),
      h("style", { key: "css" }, PRINT_CSS),
    );
  }
  return (
    <View className="gap-4">
      {sheets.flat().map((l) => {
        const tour = l.kind === "tur";
        const title = tour ? "BAŞLAT / BİTİR" : l.name;
        return (
          <View
            key={l.id}
            role="article"
            aria-label={tour ? "Devriye başlat / bitir etiketi" : `${l.name} etiketi`}
            className="items-center self-center overflow-hidden rounded-lg border border-border bg-white"
            style={{ width: 280 }}
          >
            <View className="w-full items-center py-3" style={{ backgroundColor: "#0a2a63", borderBottomWidth: 4, borderBottomColor: "#1f6fe5" }}>
              <View className="flex-row items-center">
                <View className="size-7 items-center justify-center rounded-full bg-white">
                  <LogoMark gradientId="lm-ring-etiket" className="size-7" />
                </View>
                <Text className="ml-0.5 text-lg font-extrabold text-white">{BRAND_WORD}</Text>
              </View>
              <UstMetin className="mt-1 text-[10px] font-bold uppercase tracking-widest text-white">{tour ? "Devriye turu" : "Devriye noktası"}</UstMetin>
            </View>
            <Text numberOfLines={1} className="mt-2 px-4 text-xs font-semibold text-slate-600">{l.projects?.name}</Text>
            <Text role="heading" aria-level={2} numberOfLines={2} className={cn("mt-1 px-4 text-center text-xl font-extrabold", tour ? "text-brand" : "text-slate-900")}>{title}</Text>
            <View role="img" aria-label={`${l.name} QR kodu`} className="mt-2" style={{ width: 200, height: 200 }}>
              <SvgXml xml={l.svg} width="100%" height="100%" />
            </View>
            <Text className="mb-4 mt-2 px-4 text-center text-xs font-semibold text-slate-700">
              {tour ? "Devriyeye başlarken ve bitirirken okutun" : l.no != null ? `Nokta ${l.no}` : "Devriye noktası"}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
