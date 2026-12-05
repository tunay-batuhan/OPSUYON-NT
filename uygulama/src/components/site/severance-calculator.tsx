/**
 * Ana sayfadaki kıdem ve ihbar tazminatı hesaplayıcısı (eski src/components/site/severance-calculator.tsx). Hesap
 * eski panelle AYNI saf modülde (@/lib/severance-calc); burada yalnız girdiler ve sonuç tablosu var. Sonuç yazdıkça
 * güncellenir; ekran okuyucuya toplam tutar kısa bir canlı bölgeden okunur.
 */
import { useId, useState, type ReactNode } from "react";
import { Platform, Text, View, type Role } from "react-native";
import { AlertCircle, Calculator, Info } from "lucide-react-native";
import {
  DAMGA_VERGISI_ORANI, IHBAR_GELIR_VERGISI_ORANI, KIDEM_TAVANI, calculateSeverance, formatService, formatTRY, parseMoney,
  validateSeverance, type SeveranceErrors,
} from "@/lib/severance-calc";
import { cn } from "../cn";
import { Ikon } from "../icon";
import { Alan, Kutu, OnayKutusu, TarihKutusu, alanAdi } from "./alan";

const web = Platform.OS === "web";

const pct = (r: number) => `%${(r * 100).toLocaleString("tr-TR", { maximumFractionDigits: 3 })}`;
const permille = (r: number) => `binde ${(r * 1000).toLocaleString("tr-TR", { maximumFractionDigits: 2 })}`;
const trDate = (iso: string) => iso.split("-").reverse().join(".");

type Field = keyof SeveranceErrors;

/** Sonuç satırı (eski <dt>/<dd>). */
function Row({ label, value, strong, negative, last }: { label: ReactNode; value: string; strong?: boolean; negative?: boolean; last?: boolean }) {
  return (
    <View className={cn("flex flex-row items-baseline justify-between gap-4 py-1.5", !last && "border-b border-border")}>
      <Text className={cn("min-w-0 shrink text-sm", strong ? "font-semibold text-navy" : "text-fg/80")}>{label}</Text>
      <Text className={cn("shrink-0 text-right text-sm tabular-nums", strong && "font-semibold text-navy", negative ? "text-danger" : !strong && "text-fg")}>
        {negative ? `− ${value}` : value}
      </Text>
    </View>
  );
}

/** <h4> */
function H4({ children }: { children: string }) {
  return (
    <Text role="heading" aria-level={4} className="text-xs font-semibold uppercase tracking-wider text-brand-hover">
      {children}
    </Text>
  );
}

export function SeveranceCalculator() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ids = { start: `${uid}-start`, end: `${uid}-end`, grossWage: `${uid}-wage`, extras: `${uid}-extras`, notice: `${uid}-notice` };

  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [wage, setWage] = useState("");
  const [extras, setExtras] = useState("");
  const [noticeApplies, setNoticeApplies] = useState(true);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});

  const grossWage = parseMoney(wage);
  const extrasValue = extras.trim() ? parseMoney(extras) : undefined;
  const errors = validateSeverance({ start, end, grossWage, extras: extrasValue });
  const result = calculateSeverance({ start, end, grossWage, extras: extrasValue, noticeApplies });

  // Hata, alana dokunulduktan (odaktan çıkınca) ya da bir değer girildikten sonra gösterilir.
  const values: Record<Field, string> = { start, end, grossWage: wage, extras };
  const shown = (f: Field) => (touched[f] || values[f].trim() !== "" ? errors[f] : undefined);
  const touch = (f: Field) => () => setTouched((t) => (t[f] ? t : { ...t, [f]: true }));
  const describe = (f: Field, hint?: boolean) => (shown(f) ? `${ids[f]}-err` : hint ? `${ids[f]}-hint` : undefined);

  const summary = result
    ? `Tahmini toplam net tazminat ${formatTRY(result.totalNet)}. Kıdem net ${formatTRY(result.kidemNet)}, ihbar net ${formatTRY(result.ihbarNet)}.`
    : "";

  const money = (f: "grossWage" | "extras", label: string, value: string, set: (v: string) => void, placeholder: string, optional?: boolean) => (
    <Kutu
      nativeID={ids[f]}
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      value={value}
      onChangeText={set}
      onBlur={touch(f)}
      aria-label={alanAdi(label, optional)}
      invalid={Boolean(shown(f))}
      aria-describedby={describe(f, true)}
      className="block h-11 min-w-0 appearance-none"
    />
  );

  return (
    <View className={cn("gap-6", web ? "grid lg:grid-cols-2" : "flex flex-col")}>
      {/* ---------------- Girdiler ---------------- */}
      <View role={"form" as Role} aria-label="Tazminat hesaplama bilgileri" className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
        <View className={cn("gap-4", web ? "grid sm:grid-cols-2" : "flex flex-col")}>
          <Alan id={ids.start} label="İşe giriş tarihi" error={shown("start")}>
            <TarihKutusu
              id={ids.start} label="İşe giriş tarihi" value={start} onChange={setStart} onBlur={touch("start")}
              invalid={Boolean(shown("start"))} describedBy={describe("start")} className="block h-11 min-w-0 appearance-none"
            />
          </Alan>
          <Alan id={ids.end} label="İşten çıkış tarihi" error={shown("end")} hint="Son çalışılan gün (hizmete dahil).">
            <TarihKutusu
              id={ids.end} label="İşten çıkış tarihi" value={end} min={start || undefined} onChange={setEnd} onBlur={touch("end")}
              invalid={Boolean(shown("end"))} describedBy={describe("end", true)} className="block h-11 min-w-0 appearance-none"
            />
          </Alan>
          <Alan id={ids.grossWage} label="Aylık brüt ücret (₺)" error={shown("grossWage")} hint="Ör. 50.000 ya da 50.000,50">
            {money("grossWage", "Aylık brüt ücret (₺)", wage, setWage, "50.000")}
          </Alan>
          <Alan id={ids.extras} label="Düzenli ek ödemeler (₺)" optional error={shown("extras")} hint="Yemek, yol vb. aylık brüt; giydirilmiş ücrete eklenir.">
            {money("extras", "Düzenli ek ödemeler (₺)", extras, setExtras, "0", true)}
          </Alan>
        </View>

        <View className="mt-5 flex flex-row items-start gap-3 rounded-xl bg-surface-2 px-4 py-3">
          <OnayKutusu
            id={ids.notice} checked={noticeApplies} onChange={setNoticeApplies} label="İhbar tazminatı hesaplansın"
            describedBy={`${ids.notice}-hint`} className="mt-0.5"
          />
          <View className="min-w-0 shrink">
            <Text className="text-sm font-medium text-fg" onPress={() => setNoticeApplies((v) => !v)}>İhbar tazminatı hesaplansın</Text>
            <Text nativeID={`${ids.notice}-hint`} className="mt-0.5 text-xs text-muted">
              İşveren iş sözleşmesini bildirim süresi tanımadan feshettiyse ödenir.
            </Text>
          </View>
        </View>

        <Text className="mt-4 text-xs leading-relaxed text-muted">
          Kıdem tazminatı tavanı: <Text className="font-medium text-fg">{formatTRY(KIDEM_TAVANI.amount)}</Text>{" "}
          ({trDate(KIDEM_TAVANI.from)} – {trDate(KIDEM_TAVANI.to)} dönemi).
        </Text>
      </View>

      {/* ---------------- Sonuç ---------------- */}
      <View role={"region" as Role} aria-labelledby={`${uid}-res`} className="min-w-0 rounded-2xl border border-border bg-surface p-5 shadow-card sm:p-6">
        <View className="flex flex-row items-center gap-2">
          <View aria-hidden className="flex size-9 items-center justify-center rounded-xl bg-brand-soft">
            <Ikon icon={Calculator} className="size-5 text-brand" />
          </View>
          <Text nativeID={`${uid}-res`} role="heading" aria-level={3} className="text-base font-semibold text-navy">Tahmini sonuç</Text>
        </View>

        {/* ekran okuyucu için kısa özet; tablo her tuşta baştan okunmasın */}
        <Text className="sr-only" aria-live="polite" {...(web ? ({ "aria-atomic": true } as object) : null)}>{summary}</Text>

        {!result ? (
          <View className="mt-4 rounded-xl border border-dashed border-border px-4 py-8">
            <Text className="text-center text-sm text-muted">Sonucu görmek için işe giriş ve çıkış tarihlerini ve aylık brüt ücreti girin.</Text>
          </View>
        ) : (
          <View className="mt-4 gap-5">
            <View className="rounded-xl bg-surface-2 px-4 py-2">
              <Row label="Hizmet süresi" value={formatService(result.service)} strong />
              <Row label="Giydirilmiş aylık brüt ücret" value={formatTRY(result.dressedWage)} last />
            </View>

            <View>
              <H4>Kıdem tazminatı</H4>
              {result.kidemEligible ? (
                <>
                  {result.capped && (
                    <View className="mt-1.5 flex flex-row items-start gap-1.5">
                      <Ikon icon={Info} className="mt-0.5 size-3.5 shrink-0 text-warning" />
                      <Text className="shrink text-xs text-warning">Ücret tavanı aştığı için kıdemde {formatTRY(result.kidemBaseWage)} esas alındı.</Text>
                    </View>
                  )}
                  <View className="mt-1">
                    <Row label="Kıdem brüt" value={formatTRY(result.kidemGross)} />
                    <Row label={`Damga vergisi (${permille(DAMGA_VERGISI_ORANI)})`} value={formatTRY(result.kidemStamp)} negative />
                    <Row label="Kıdem net" value={formatTRY(result.kidemNet)} strong last />
                  </View>
                </>
              ) : (
                <View className="mt-1.5 flex flex-row items-start gap-1.5">
                  <Ikon icon={Info} className="mt-0.5 size-4 shrink-0 text-muted" />
                  <Text className="shrink text-sm text-fg/80">
                    Kıdem tazminatı için aynı işverende en az 1 tam yıl çalışmış olmak gerekir; bu süre dolmadığı için kıdem tazminatı
                    doğmaz ({formatTRY(0)}).
                  </Text>
                </View>
              )}
            </View>

            <View>
              <H4>İhbar tazminatı</H4>
              {result.noticeApplies ? (
                <View className="mt-1">
                  <Row label="İhbar süresi" value={`${result.noticeWeeks} hafta`} />
                  <Row label="İhbar brüt" value={formatTRY(result.ihbarGross)} />
                  <Row label={`Gelir vergisi (tahmini ${pct(IHBAR_GELIR_VERGISI_ORANI)})`} value={formatTRY(result.ihbarIncomeTax)} negative />
                  <Row label={`Damga vergisi (${permille(DAMGA_VERGISI_ORANI)})`} value={formatTRY(result.ihbarStamp)} negative />
                  <Row label="İhbar net" value={formatTRY(result.ihbarNet)} strong last />
                </View>
              ) : (
                <Text className="mt-1.5 text-sm text-fg/80">
                  İhbar tazminatı hesaplanmadı (yasal ihbar süresi {result.noticeWeeks} hafta).
                </Text>
              )}
            </View>

            <View className="flex flex-row flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl bg-navy px-4 py-3">
              <Text className="text-sm font-semibold text-white">Toplam net</Text>
              <Text className="text-xl font-bold tabular-nums text-white">{formatTRY(result.totalNet)}</Text>
            </View>
          </View>
        )}

        <Text className="mt-4 text-xs leading-relaxed text-muted">
          Bu hesap yalnızca tahmindir. Gerçek tutarlar iş sözleşmesine, fesih şekline, yıl içindeki kümülatif gelir vergisi
          matrahına ve fesih tarihindeki güncel kıdem tazminatı tavanına göre değişir. Kesin hesap için bir mali müşavir ya da iş
          hukuku uzmanına danışın.
        </Text>
      </View>
    </View>
  );
}
