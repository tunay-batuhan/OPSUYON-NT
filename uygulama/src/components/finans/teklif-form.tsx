/**
 * Teklif hazırlama (eski panel src/components/offers/offer-form.tsx), iki adım:
 *  1. Teklif: müşteri ve bugün satın aldığı hizmetler (kişi sayısı, kişi başı bedel). Bu haliyle kaydedilip gönderilebilir.
 *  2. Maliyet karşılaştırma (isteğe bağlı): OPSUYON tutarı, KDV, şirket kâr payı, fonlar ve hizmet başına maliyet kalemleri.
 * Sonuç yazdıkça güncellenir (aynı saf hesap: @/lib/offer-calc, @/lib/schemas-offers); kaydedince aynı server action
 * (offers.saveOffer) çalışır ve teklifin sayfası açılır. Aynı metinler, sınıflar ve erişilebilir adlar.
 */
import { useEffect, useId, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  useController, useFieldArray, useFormContext, useWatch, type FieldArrayWithId, type FieldErrors, type Path,
} from "react-hook-form";
import { ArrowLeft, ArrowRight, Loader2, Plus, SlidersHorizontal, Trash2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { formatMoney } from "@/lib/format";
import {
  COST_INPUT_LABELS, COST_PARAM_LABELS, COST_RATE_KEYS, calcCost, calcOffer, formatRate, type CostParams, type OfferCalc,
} from "@/lib/offer-calc";
import {
  COST_FIELDS, EMPTY_LINE, STEP1_FIELDS, hasCost, lineCost, offerLines, offerNumbers, offerParams, offerSchema, paramsToForm, type OfferValues,
} from "@/lib/schemas-offers";
import { Dialog } from "~/components/dialog";
import { CheckboxField, Form, FormGrid, TextField, TextareaField, control, useFormSubmit } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btn, btnText, cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { CostTable, OfferResult } from "./teklif-sonuc";
import { TeklifAcilir } from "./teklif-ortak";
import { TeklifTarihAlani } from "./teklif-tarih-alani";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";

/** Tablette rahat dokunulan kutu (h-12, büyük yazı). */
const big = cn(control, "h-12 text-base");
const GRID = "md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_2.75rem]";
const card = "rounded-2xl border border-border bg-surface p-5 shadow-card";
/** Web'de CSS grid; telefonda sütun (eski paneldeki ızgara sınıfları web'de aynen). */
const grid = (cls: string) => (web ? cn("grid", cls) : "");
/** Hatalı kutu (telefonda aria-invalid: seçicisi yok; aynı görünüm sınıfla). */
const invalidCls = (invalid: boolean) => (invalid && !web ? "border-danger bg-danger-soft/40" : undefined);
/** Web'e özgü klavye olayı (react-native-web View iletir; RN tiplerinde yok). */
const webOnly = (props: Record<string, unknown>) => (web ? (props as object) : null);

/** Gizlenen adım (sınıfın yanında: her iki platformda kesin gizli; alanlar kayıtlı kalır). */
const HIDDEN = { display: "none" } as const;

type Rows = FieldArrayWithId<OfferValues, "lines", "id">[];

/** Formdaki güncel değerlerle canlı hesap (her tuşta): satırlar, teklife özel oranlar ve "fiyata dahil fonlar" işaretleri. */
function useLive() {
  const { control: ctl } = useFormContext<OfferValues>();
  const [lines, vat_rate, fee_per_person, profit_pct, compare, fs, fl, fh, rates] = useWatch({
    control: ctl,
    name: ["lines", "vat_rate", "fee_per_person", "profit_pct", "compare", "fund_severance", "fund_leave", "fund_holiday", "params"],
  });
  const n = offerNumbers({ vat_rate: vat_rate ?? "", fee_per_person: fee_per_person ?? "", profit_pct: profit_pct ?? "" });
  const params = offerParams({ params: rates ?? {}, fund_severance: Boolean(fs), fund_leave: Boolean(fl), fund_holiday: Boolean(fh) });
  const on = Boolean(compare);
  const rows = lines ?? [];
  const calc: OfferCalc = calcOffer(offerLines(rows, on), n.vat, n.fee, n.pct, params);
  return { lines: rows, compare: on, params, calc, ...n };
}

/**
 * Satır kutusu (eski: register(`lines.${i}.…`) ile <input>): erişilebilir ad `label`, hata altında role="alert".
 * Tek satırlı kutuda Enter formu gönderir (HTML formu gibi).
 */
function RowInput({
  name, label, className, inputMode, placeholder, suffix, suffixClassName = "text-sm text-muted",
}: {
  name: Path<OfferValues>; label: string; className: string; inputMode?: "numeric" | "decimal"; placeholder?: string;
  suffix?: string; suffixClassName?: string;
}) {
  const { field, fieldState } = useController<OfferValues>({ name });
  const submit = useFormSubmit();
  const invalid = Boolean(fieldState.error);
  const value = field.value === undefined || field.value === null ? "" : String(field.value);
  const input = (
    <TextInput
      ref={field.ref}
      value={value}
      onChangeText={field.onChange}
      onBlur={field.onBlur}
      onSubmitEditing={() => submit?.()}
      autoComplete="off"
      inputMode={inputMode}
      keyboardType={inputMode === "numeric" ? "number-pad" : inputMode === "decimal" ? "decimal-pad" : undefined}
      placeholder={placeholder}
      aria-label={label}
      aria-invalid={invalid || undefined}
      className={cn(className, invalidCls(invalid))}
    />
  );
  return (
    <>
      {suffix ? (
        <View className="relative block">
          {input}
          <View pointerEvents="none" className="absolute inset-y-0 right-3 items-center justify-center">
            <Text className={suffixClassName}>{suffix}</Text>
          </View>
        </View>
      ) : (
        input
      )}
      {fieldState.error?.message && <Text role="alert" className="mt-1 block text-xs text-danger">{fieldState.error.message}</Text>}
    </>
  );
}

/** Alan grubu (eski: <fieldset><legend>): role="group", adı başlık metni. */
function Group({ legend, legendClassName, className, children }: { legend: string; legendClassName: string; className?: string; children: ReactNode }) {
  const id = useId();
  return (
    <View role="group" aria-labelledby={id} className={className}>
      <Text nativeID={id} className={legendClassName}>{legend}</Text>
      {children}
    </View>
  );
}

/**
 * 1. adım: müşterinin bugün satın aldığı hizmetler. Hizmet, kişi sayısı, KİŞİ BAŞI BEDEL (yazılır) → aylık bedel.
 * 2. adımda brüt maaşı girilen hizmetin bedeli maliyet tablosundan hesaplanır; burada salt okunur görünür.
 */
function ServiceRows({ fields, append, remove }: { fields: Rows; append: () => void; remove: (i: number) => void }) {
  const { formState } = useFormContext<OfferValues>();
  const { lines, compare, calc } = useLive();
  const errs = formState.errors.lines;
  const rootError = (errs as { root?: { message?: string }; message?: string } | undefined)?.root?.message ?? (errs as { message?: string } | undefined)?.message;
  const label = "mb-1 block text-xs font-medium text-muted md:sr-only";

  return (
    <Group legend="Müşterinin bugün satın aldığı hizmetler" legendClassName="mb-3 text-base font-semibold text-fg">
      {web && (
        <View className={cn("hidden gap-3 px-1 pb-1.5 md:grid", GRID)}>
          <UstMetin className="text-xs font-medium uppercase tracking-wide text-muted">Hizmet</UstMetin>
          <UstMetin className="text-xs font-medium uppercase tracking-wide text-muted">Kişi sayısı</UstMetin>
          <UstMetin className="text-xs font-medium uppercase tracking-wide text-muted">Kişi başı bedel (KDV hariç)</UstMetin>
          <UstMetin className="text-right text-xs font-medium uppercase tracking-wide text-muted">Aylık bedel</UstMetin>
          <View />
        </View>
      )}
      <View className="gap-3">
        {fields.map((f, i) => {
          const row = calc.lines[i];
          const fromCost = compare && lines[i] !== undefined && hasCost(lines[i]);
          return (
            <View
              key={f.id}
              className={cn(
                "gap-3 rounded-xl border border-border bg-surface-2/40 p-3",
                web ? cn("grid grid-cols-2 md:items-start md:border-0 md:bg-transparent md:p-0", GRID) : "flex-row flex-wrap",
              )}
            >
              <View className={cn("col-span-2 md:col-span-1", !web && "w-full")}>
                <Text className={label}>Hizmet</Text>
                <RowInput name={`lines.${i}.service`} label="Hizmet" placeholder="Örn. Güvenlik" className={big} />
              </View>
              <View className={cn(!web && "min-w-24 flex-1")}>
                <Text className={label}>Kişi sayısı</Text>
                <RowInput name={`lines.${i}.people`} label="Kişi sayısı" inputMode="numeric" placeholder="0" className={cn(big, "text-center")} />
              </View>
              {fromCost ? (
                <View className={cn(!web && "min-w-32 flex-1")}>
                  <Text className={label}>Kişi başı bedel (KDV hariç)</Text>
                  <View className="flex h-12 flex-row items-center justify-end rounded-lg border border-dashed border-border bg-surface-2/60 px-3">
                    <Text className="text-base tabular-nums text-fg">{formatMoney(row?.unit_price ?? 0)}</Text>
                  </View>
                  <Text className="mt-1 block text-right text-xs text-muted">maliyet tablosundan</Text>
                </View>
              ) : (
                <View className={cn(!web && "min-w-32 flex-1")}>
                  <Text className={label}>Kişi başı bedel (KDV hariç)</Text>
                  <RowInput
                    name={`lines.${i}.unit_price`}
                    label="Kişi başı bedel (KDV hariç)"
                    inputMode="decimal"
                    placeholder="0"
                    className={cn(big, "pr-8 text-right")}
                    suffix="₺"
                    suffixClassName="text-base text-muted"
                  />
                </View>
              )}
              <View
                className={cn(
                  "col-span-2 flex h-12 flex-row items-center justify-between rounded-lg bg-surface px-3 md:col-span-1 md:justify-end md:bg-transparent",
                  !web && "w-full",
                )}
              >
                <Text className="text-xs text-muted md:hidden">Aylık bedel</Text>
                <Text className="text-sm font-semibold tabular-nums text-fg md:text-base">{row && row.people > 0 ? formatMoney(row.monthly_total) : "—"}</Text>
              </View>
              <Pressable
                role="button"
                onPress={() => remove(i)}
                disabled={fields.length <= 1}
                aria-disabled={fields.length <= 1}
                aria-label={`${lines[i]?.service || "Satırı"} kaldır`}
                className={cn(
                  "flex h-12 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger max-md:border max-md:border-border",
                  fields.length <= 1 && "opacity-40",
                  !web && "w-12 border border-border",
                )}
              >
                <Ikon icon={Trash2} className="size-5 text-muted" />
              </Pressable>
            </View>
          );
        })}
      </View>
      {rootError && <Text role="alert" className="mt-2 text-sm text-danger">{rootError}</Text>}
      <Pressable
        role="button"
        onPress={append}
        disabled={fields.length >= 30}
        aria-disabled={fields.length >= 30}
        className={btn("secondary", "lg", cn("mt-3 w-full sm:w-auto sm:self-start", fields.length >= 30 && "opacity-50"))}
      >
        <Ikon icon={Plus} className="size-5 text-fg" />
        <Text className={btnText("secondary", "lg")}>Hizmet ekle</Text>
      </Pressable>
      <Text className="mt-2 text-xs text-muted">
        Kişi başı bedeli müşterinin son ayki faturasından (KDV hariç) yazın; aylık bedel kendiliğinden hesaplanır. Kuruş için virgül: 58.333,33
      </Text>
    </Group>
  );
}

/**
 * 2. adım: her hizmetin maliyet kalemleri (kişi başı, aylık). Brüt maaş yazılan hizmetin kişi başı bedeli maliyet
 * tablosundan hesaplanır ve tablonun tamamı altında gösterilir.
 */
function CostCards({ fields }: { fields: Rows }) {
  const { lines, params, pct, calc } = useLive();
  const shown = fields.map((f, i) => ({ f, i })).filter(({ i }) => (lines[i]?.service ?? "").trim() !== "" && Number(lines[i]?.people || 0) > 0);

  return (
    <Group legend="Maliyet kalemleri (kişi başı, aylık)" legendClassName="mb-1 text-base font-semibold text-fg">
      <Text className="mb-3 text-xs text-muted">
        Brüt maaşı yazdığınız hizmette kişi başı bedel maliyet tablosundan (SGK, vergi, yol, giderler ve şirket kâr payı dahil) hesaplanır ve tablonun tamamı PDF&apos;e eklenir.
        Boş bıraktığınız hizmette 1. adımda yazdığınız bedel kullanılır.
      </Text>
      {shown.length === 0 && (
        <View className="rounded-xl bg-surface-2/60 px-4 py-3">
          <Text className="text-sm text-muted">Önce 1. adımda hizmetleri ve kişi sayılarını girin; maliyet kalemleri kişi sayısı yazılan hizmetler için açılır.</Text>
        </View>
      )}
      <View className="gap-3">
        {shown.map(({ f, i }) => {
          const line = lines[i] ?? EMPTY_LINE;
          const filled = hasCost(line);
          const cost = calcCost(lineCost(line), params, pct);
          const row = calc.lines[i];
          return (
            <View key={f.id} className="rounded-xl border border-border bg-surface-2/40 p-3 sm:p-4">
              <Text className="text-sm font-semibold text-fg">
                {line.service} <Text className="font-normal text-muted">· {Number(line.people || 0)} kişi</Text>
              </Text>
              <View className={cn("mt-3 gap-3", web ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : "flex-row flex-wrap")}>
                {COST_FIELDS.map((k) => (
                  <View key={k} className={cn(!web && "min-w-36 flex-1")}>
                    <Text className="mb-1 block text-xs font-medium text-muted">{COST_INPUT_LABELS[k]}</Text>
                    <RowInput
                      name={`lines.${i}.${k}`}
                      label={`${line.service}: ${COST_INPUT_LABELS[k]}`}
                      inputMode="decimal"
                      placeholder="0"
                      className={cn(control, "h-11 pr-8 text-right text-base")}
                      suffix={k === "ot_hours" ? "sa" : "₺"}
                      suffixClassName="text-xs text-muted"
                    />
                  </View>
                ))}
              </View>
              {filled ? (
                <>
                  <View className="mt-3 flex flex-row flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-lg bg-surface px-3 py-2.5">
                    <Text className="text-sm tabular-nums text-fg">
                      Kişi başı bedel: <Text className="text-base font-bold">{formatMoney(cost.unit)}</Text>{" "}
                      <Text className="text-xs text-muted">(kâr payı {formatMoney(cost.profit)} dahil)</Text>
                    </Text>
                    <Text className="text-sm tabular-nums text-fg">
                      Net ele geçen: <Text className="font-bold">{formatMoney(cost.take_home)}</Text>
                    </Text>
                    <Text className="text-sm tabular-nums text-fg">
                      Aylık bedel: <Text className="text-base font-bold">{row && row.people > 0 ? formatMoney(row.monthly_total) : "—"}</Text>
                    </Text>
                  </View>
                  <TeklifAcilir summary="Maliyet analiz tablosunu göster" summaryClassName="text-sm font-medium text-brand" className="mt-2">
                    <CostTable title={line.service} cost={cost} className="mt-2" />
                  </TeklifAcilir>
                </>
              ) : (
                <View className="mt-3 rounded-lg bg-surface px-3 py-2.5">
                  <Text className="text-sm text-muted">
                    Brüt maaş boş: bu hizmette 1. adımdaki kişi başı bedel ({row && row.unit_price > 0 ? formatMoney(row.unit_price) : "yazılmadı"}) kullanılır.
                  </Text>
                </View>
              )}
            </View>
          );
        })}
      </View>
    </Group>
  );
}

/**
 * "Oranlar" penceresi: bu teklifin maliyet oranları (OPSUYON KDV'si, kıdem fon oranı, SGK / vergi / asgari ücret / mesai).
 * Varsayılanı Ayarlar'dan gelir; burada değiştirilen yalnızca bu teklife kaydedilir. Alanlar formun parçasıdır;
 * kaydetmede oranlarda hata varsa pencere kendiliğinden açılır.
 */
function RatesDialog({ settings }: { settings: CostParams }) {
  const [open, setOpen] = useState(false);
  const { control: ctl, setValue, formState } = useFormContext<OfferValues>();
  const rates = (useWatch({ control: ctl, name: "params" }) ?? {}) as Record<string, string>;
  const base = paramsToForm(settings);
  const changed = Object.keys(base).filter((k) => (rates[k] ?? "") !== base[k]).length;
  const hasError = Boolean(formState.errors.params);

  useEffect(() => {
    if (formState.submitCount > 0 && formState.errors.params) setOpen(true);
  }, [formState.submitCount, formState.errors.params]);

  const field = (k: keyof CostParams, suffix?: string) => (
    <TextField key={k} name={`params.${k}`} label={COST_PARAM_LABELS[k]} required inputMode="decimal" suffix={suffix} />
  );

  return (
    <>
      <Pressable
        role="button"
        onPress={() => setOpen(true)}
        className={btn("secondary", "sm", cn(hasError && "border-danger text-danger"))}
      >
        <Ikon icon={SlidersHorizontal} className={cn("size-4", hasError ? "text-danger" : "text-fg")} />
        <Text className={btnText("secondary", "sm", hasError ? "text-danger" : undefined)}>Oranlar</Text>
        {hasError ? (
          <Text className="rounded-full bg-danger-soft px-2 py-0.5 text-xs font-semibold text-danger">hata</Text>
        ) : changed > 0 ? (
          <Text className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand">{changed} değişti</Text>
        ) : null}
      </Pressable>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        aria-label="Bu teklifin oranları"
        className="m-auto max-h-[88vh] w-[min(56rem,calc(100vw-2rem))]! max-w-none! overflow-hidden rounded-2xl bg-surface p-0! text-fg shadow-[0_24px_64px_rgb(12_31_69/0.28)] ring-1 ring-border"
      >
        {/* içindeki Enter formu (teklifi) göndermesin (eski: keydown preventDefault) */}
        <View
          className="flex max-h-[88vh] flex-col"
          {...webOnly({
            onKeyDownCapture: (e: { key: string; target: { tagName?: string }; preventDefault: () => void; stopPropagation: () => void }) => {
              if (e.key === "Enter" && e.target.tagName === "INPUT") {
                e.preventDefault();
                e.stopPropagation();
              }
            },
          })}
        >
          <View className="border-b border-border px-5 py-4">
            <Text role="heading" aria-level={2} className="text-lg font-semibold text-fg">Bu teklifin oranları</Text>
            <Text className="mt-1 text-sm text-muted">
              Varsayılanlar Teklifler → Ayarlar&apos;dan gelir. Burada değiştirdikleriniz yalnızca bu teklife uygulanır ve teklifle kaydedilir; Ayarlar değişmez.
            </Text>
          </View>
          <ScrollView className="shrink" contentContainerClassName="gap-5 px-5 py-4">
            <FormGrid cols={3}>
              {field("fee_vat", "%")}
              {field("severance_pct", "%")}
            </FormGrid>
            <Group legend="Maliyet tablosu oranları" legendClassName="mb-2 text-sm font-semibold text-fg">
              <FormGrid cols={3}>{COST_RATE_KEYS.map((k) => field(k))}</FormGrid>
            </Group>
          </ScrollView>
          <View className="flex flex-col-reverse gap-2 border-t border-border px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
            <Pressable
              role="button"
              disabled={changed === 0}
              aria-disabled={changed === 0}
              onPress={() => setValue("params", base, { shouldDirty: true, shouldValidate: true })}
              className={btn("ghost", "md", changed === 0 ? "opacity-50" : undefined)}
            >
              <Text className={btnText("ghost", "md")}>Ayarlardaki varsayılanlara dön</Text>
            </Pressable>
            <Pressable role="button" onPress={() => setOpen(false)} className={btn("primary", "md", "sm:min-w-28")}>
              <Text className={btnText("primary", "md")}>Tamam</Text>
            </Pressable>
          </View>
        </View>
      </Dialog>
    </>
  );
}

/** Hata hangi adımın alanlarında? (kaydetmeye basınca form o adıma döner) */
function stepOfErrors(errors: FieldErrors<OfferValues>): 1 | 2 | null {
  const keys = Object.keys(errors);
  if (!keys.length) return null;
  if (keys.some((k) => (STEP1_FIELDS as readonly string[]).includes(k))) return 1;
  const le = errors.lines as unknown;
  if (le) {
    const o = le as { message?: string; root?: unknown };
    if (o.message || o.root) return 1;
    if (Array.isArray(le) && le.some((r) => r && (r.service || r.people || r.unit_price))) return 1;
  }
  return 2;
}

function Steps({ settings, editing }: { settings: CostParams; editing: boolean }) {
  const { control: ctl, setValue, formState } = useFormContext<OfferValues>();
  const { fields, append, remove } = useFieldArray({ control: ctl, name: "lines" });
  const { compare, calc, vat, fee, pct, params } = useLive();
  const submit = useFormSubmit();
  const [step, setStep] = useState<1 | 2>(1);
  // kaydet denemesinde hata varsa hatanın olduğu adıma dön (render sırasında durum düzeltme: effect gerekmez)
  const [seen, setSeen] = useState(0);
  if (formState.submitCount !== seen) {
    setSeen(formState.submitCount);
    const s = stepOfErrors(formState.errors);
    if (s && s !== step) setStep(s);
  }
  const go = (s: 1 | 2) => {
    setStep(s);
    if (web && typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const addComparison = () => {
    if (!compare) setValue("compare", true, { shouldDirty: true });
    go(2);
  };

  const tab = (s: 1 | 2, title: string, sub: string) => (
    <Pressable
      role="button"
      onPress={() => go(s)}
      aria-current={step === s ? "step" : undefined}
      className={cn(
        "flex min-w-0 flex-1 flex-row items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors",
        step === s ? "border-brand bg-brand-soft" : "border-border bg-surface hover:bg-surface-2/60",
      )}
    >
      <View className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", step === s ? "bg-brand" : "bg-surface-2")}>
        <Text className={cn("text-sm font-bold", step === s ? "text-white" : "text-muted")}>{s}</Text>
      </View>
      <View className="min-w-0 shrink">
        <Text numberOfLines={1} className="block text-sm font-semibold text-fg">{title}</Text>
        <Text numberOfLines={1} className="block text-xs text-muted">{sub}</Text>
      </View>
    </Pressable>
  );

  return (
    <>
      <View role="navigation" aria-label="Teklif adımları" className="mb-5 flex flex-col gap-2 sm:flex-row">
        {tab(1, "Teklif", "Müşteri ve satın aldığı hizmetler")}
        {tab(2, "Maliyet karşılaştırma", compare ? "Teklife eklendi" : "İsteğe bağlı")}
      </View>

      {/* grid-cols-1 (minmax(0,1fr)): telefonda kutular sütunu içerik genişliğine itip sayfayı yana taşırmasın */}
      <View className={cn("gap-6", web && "grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]")}>
        {/* iki adım da çizili kalır (gizlenen adımın alanları kayıtlı kalsın, değerler kaybolmasın) */}
        <View className={cn("gap-6", step !== 1 && "hidden")} style={step !== 1 ? HIDDEN : undefined}>
          <View className={cn(card, "z-10")}>
            <Text role="heading" aria-level={2} className="mb-4 text-base font-semibold text-fg">Müşteri</Text>
            <FormGrid>
              <TextField name="customer_name" label="Müşteri / site adı" required large titleCase placeholder="Örn. Yıldız Sitesi Yönetimi" className="sm:col-span-2" />
              <TextField name="contact_name" label="Yetkili" large titleCase placeholder="Ad soyad" />
              <TextField name="phone" label="Telefon" type="tel" inputMode="tel" large placeholder="0532 123 45 67" />
              <TextField name="email" label="E-posta" type="email" inputMode="email" large />
              <TeklifTarihAlani name="valid_until" label="Teklif geçerlilik tarihi" />
              <TextField name="address" label="Adres" large className="sm:col-span-2" />
              <TextareaField name="notes" label="Not (isteğe bağlı)" rows={2} className="sm:col-span-2" />
            </FormGrid>
          </View>
          <View className={card}>
            <ServiceRows fields={fields} append={() => append({ ...EMPTY_LINE })} remove={remove} />
          </View>
        </View>

        <View className={cn("gap-6", step !== 2 && "hidden")} style={step !== 2 ? HIDDEN : undefined}>
          <View className={card}>
            <CheckboxField
              name="compare"
              label="Maliyet karşılaştırmasını teklife ekle"
              hint="İşaretliyse teklif sayfasında ve PDF'te kazanç kartları, “Bugün / OPSUYON ile” karşılaştırması ve maliyet dökümü yer alır. İşaretli değilse yalnızca teklif (hizmetler ve bedeller) gönderilir."
            />
          </View>
          <View className={cn("gap-6", !compare && "opacity-55")}>
            <View className={card}>
              <View className="mb-4 flex flex-row flex-wrap items-center justify-between gap-3">
                <Text role="heading" aria-level={2} className="text-base font-semibold text-fg">OPSUYON teklifi ve oranlar</Text>
                <RatesDialog settings={settings} />
              </View>
              <FormGrid cols={3}>
                <TextField
                  name="fee_per_person"
                  label="OPSUYON kişi başı tutar (aylık)"
                  required
                  large
                  inputMode="decimal"
                  suffix="₺"
                  hint={`KDV hariç. Toplam teklif = toplam kişi × bu tutar + %${formatRate(params.fee_vat)} KDV`}
                />
                <TextField
                  name="profit_pct"
                  label="Şirket kâr payı"
                  required
                  large
                  inputMode="decimal"
                  suffix="%"
                  hint="Maliyetin üstüne eklenen kâr; maliyet kalemi girilmeyen hizmette bedelin içinden ayrılır"
                />
                <TextField name="vat_rate" label="KDV oranı" required large inputMode="decimal" suffix="%" hint="Hizmet faturasındaki KDV" />
              </FormGrid>
              <Group legend="Fiyata dahil fonlar" legendClassName="mb-2 text-sm font-medium text-fg" className="mt-5">
                <View className={cn("gap-2", web && "grid sm:grid-cols-3")}>
                  <CheckboxField
                    name="fund_severance"
                    label={params.severance_pct < 100 ? `Kıdem tazminatı fonu (%${formatRate(params.severance_pct)})` : "Kıdem tazminatı fonu"}
                  />
                  <CheckboxField name="fund_leave" label="Yıllık izin fonu" />
                  <CheckboxField name="fund_holiday" label="Resmi tatil mesaisi fonu" />
                </View>
                <Text className="mt-2 text-xs text-muted">
                  İşaretlenen fon kişi başı maliyete eklenir; işaretlenmeyen PDF&apos;teki şartlarda “fiyata dahil değildir” olarak yazılır. SGK, vergi ve fon oranları yukarıdaki{" "}
                  <Text className="font-bold text-fg">Oranlar</Text> düğmesinden bu teklife özel değiştirilir.
                </Text>
              </Group>
            </View>
            <View className={card}>
              <CostCards fields={fields} />
            </View>
          </View>
        </View>

        <View className={cn("gap-4", web && "xl:sticky xl:top-20 xl:self-start")}>
          <OfferResult calc={calc} vatRate={vat} fee={fee} profitPct={pct} compare={compare} />
          <Pressable
            role="button"
            disabled={formState.isSubmitting}
            aria-disabled={formState.isSubmitting}
            onPress={() => submit?.()}
            className={btn("primary", "lg", "w-full text-lg")}
          >
            {formState.isSubmitting && <Ikon icon={Loader2} className="size-5 animate-spin text-brand-fg" />}
            <Text className={btnText("primary", "lg", "text-lg")}>
              {editing ? "Değişiklikleri kaydet" : compare ? "Teklifi karşılaştırmayla kaydet" : "Teklifi kaydet"}
            </Text>
          </Pressable>
          {step === 1 ? (
            <Pressable role="button" onPress={addComparison} className={btn("secondary", "lg", "w-full")}>
              <Text className={btnText("secondary", "lg")}>{compare ? "Maliyet karşılaştırmaya geç" : "Maliyet karşılaştırma ekle (isteğe bağlı)"}</Text>
              <Ikon icon={ArrowRight} className="size-5 text-fg" />
            </Pressable>
          ) : (
            <Pressable role="button" onPress={() => go(1)} className={btn("secondary", "lg", "w-full")}>
              <Ikon icon={ArrowLeft} className="size-5 text-fg" />
              <Text className={btnText("secondary", "lg")}>Teklife dön (1. adım)</Text>
            </Pressable>
          )}
        </View>
      </View>
    </>
  );
}

/**
 * Teklif formu: yeni teklifte Ayarlar'daki varsayılanlarla, düzenlemede kayıttaki değerlerle açılır (`defaults.id`).
 * `settings`: Ayarlar'daki oranlar ("Ayarlardaki varsayılanlara dön" için).
 */
export function OfferForm({ defaults, settings }: { defaults: OfferValues; settings: CostParams }) {
  return (
    <Form<OfferValues>
      schema={offerSchema}
      defaultValues={defaults}
      action={(v) => eylem<ActionState>("offers.saveOffer", v)}
      resetOnSuccess={false}
      autoComplete="off"
    >
      <Steps settings={settings} editing={Boolean(defaults.id)} />
    </Form>
  );
}
