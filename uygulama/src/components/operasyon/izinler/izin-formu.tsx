/**
 * İzin evrakı ekle formu (eski panel src/components/forms/leave-forms.tsx → LeaveRecordForm): izin kaydı ve
 * (isteğe bağlı) imzalı evrak tek seferde. Aynı şema (leaveRecordDocSchema), aynı öneri kuralları (src/lib/leave-days.ts),
 * aynı server action (leaves.createLeaveRecord). Dosya: documents.prepareUpload → imzalı adrese PUT.
 */
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { CalendarCheck, CheckCircle2, FileUp, Loader2, Pencil } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { EMPTY_FILE, leaveRecordDocSchema, type LeaveRecordDocValues } from "@/lib/schemas-ops";
import { LEAVE_TYPE_INFO } from "@/lib/leave-law";
import {
  CALENDAR_RULES, DEFAULT_WEEKLY_REST, WEEKLY_REST_OPTIONS, countLeaveDays, endDateFor, leaveRules, returnDateFor, skippedSummary,
  type Holiday, type LeaveRules,
} from "@/lib/leave-days";
import type { LeaveBalanceInfo } from "@/lib/loaders/operasyon-izinler";
import { Form, FormGrid, SelectField, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { DosyaSec, imzaliYukle, type SecilenDosya } from "~/components/operasyon/dosya";
import { DateField, DateRangeFormField } from "./tarih-alanlari";

type Option = { value: string; label: string };

const fmtDays = (n: number) => `${Number.isInteger(n) ? n : n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} gün`;

/** Personel seçilince kalan yıllık izin; yıllık izin girilirken "bu izinle kalan" da gösterilir. */
function BalanceBox({ balances }: { balances: Record<string, LeaveBalanceInfo> }) {
  const { control } = useFormContext();
  const [assignment, type, days] = useWatch({ control, name: ["assignment", "leave_type", "days"] }) as string[];
  const b = balances[(assignment ?? "").split("|")[0] ?? ""];
  if (!b) return null;
  const deducts = LEAVE_TYPE_INFO.find((t) => t.code === type)?.deducts ?? false;
  const n = Number(String(days ?? "").replace(",", "."));
  const req = deducts && Number.isFinite(n) && n > 0 ? n : 0;

  if (!("left" in b)) {
    return (
      <View role="status" className="rounded-lg border border-border bg-surface-2/60 px-4 py-3 text-sm sm:col-span-6">
        <Text className="text-sm font-medium text-fg">{b.year} yıllık izin bakiyesi henüz açılmamış</Text>
        <Text className="mt-0.5 text-sm text-muted">
          {b.hasHireDate
            ? `İşe girişten bu yana hak edilen: ${fmtDays(b.accrued.total)} (${b.accrued.detail}; ${b.legal.reason}). Yıllık izin kaydedilince bakiye bu hakla açılır${req ? `; bu izinle kalan ${fmtDays(b.accrued.total - req)}` : ""}.`
            : "Personel kartında işe giriş tarihi yok; kalan izin hesaplanamaz. Önce personel kartına işe giriş tarihini girin."}
        </Text>
      </View>
    );
  }
  const after = b.left - req;
  return (
    <View role="status" className={cn("rounded-lg border px-4 py-3 text-sm sm:col-span-6", after < 0 ? "border-danger/40 bg-danger-soft/50" : "border-brand/30 bg-brand-soft/40")}>
      <View className="flex flex-row flex-wrap items-baseline gap-x-6 gap-y-1">
        <Text className="text-sm text-fg">
          <Text className="text-sm text-muted">Kalan yıllık izin ({b.year}): </Text>
          <Text className="text-base font-semibold text-fg">{fmtDays(b.left)}</Text>
        </Text>
        <Text className="text-sm text-muted">Hak edilen {fmtDays(b.total)} · Kullanılan {fmtDays(b.used)}</Text>
        {req > 0 && (
          <Text className={cn("text-sm", after < 0 ? "font-semibold text-danger" : "font-medium text-fg")}>
            {`Bu izinle kalan: ${fmtDays(after)}${after < 0 ? " — kalan izinden fazla" : ""}`}
          </Text>
        )}
      </View>
      {!deducts && type ? <Text className="mt-1 text-xs text-muted">Seçilen izin türü yıllık izinden düşmez.</Text> : null}
    </View>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: string | undefined) => Number(String(v ?? "").replace(",", "."));
/** Form alanına yazılacak gün: 4.5 → "4,5" */
const dayStr = (n: number) => String(n).replace(".", ",");

/** Resmi tatil listesi (sunucudan gelir): gün önerisinde kullanılır. */
const HolidayContext = createContext<Holiday[]>([]);

/** İzin türüne göre gün kuralı (yıllık: hafta tatili ve resmi tatiller sayılmaz; diğerleri takvim günü). */
function useRules(): { rules: LeaveRules; working: boolean } {
  const holidays = useContext(HolidayContext);
  const { control } = useFormContext();
  const [type, rest] = useWatch({ control, name: ["leave_type", "weekly_rest"] }) as string[];
  const working = LEAVE_TYPE_INFO.find((t) => t.code === type)?.deducts ?? false;
  const rules = useMemo(() => (working ? leaveRules(rest, holidays) : CALENDAR_RULES), [working, rest, holidays]);
  return { rules, working };
}

/** Öneriler (elle girilen alan hiç ezilmez): Gün, Son tarih, İşe dönüş (eski paneldeki Suggest ile aynı). */
function Suggest() {
  const { control, setValue, getFieldState } = useFormContext();
  // Bağlamdaki formState kullanılmaz: React Compiler ortak Form'un FormProvider'ını ezberlediği için orada eski
  // (ilk) durum kalır ve "elle değişti mi" hep false okunur. useFormState kendi aboneliğiyle güncel kalır.
  const formState = useFormState({ control });
  const { rules } = useRules();
  const [type, start, end, days, ret] = useWatch({ control, name: ["leave_type", "start_date", "end_date", "days", "return_date"] }) as string[];

  useEffect(() => {
    const dirty = (n: string) => getFieldState(n, formState).isDirty;
    const legal = LEAVE_TYPE_INFO.find((t) => t.code === type)?.legalDays;
    const s = ISO.test(start ?? "") ? start : "";
    const fromDates = s && ISO.test(end ?? "") ? (countLeaveDays(s, end, rules)?.days ?? null) : null;

    let n = num(days);
    if (!dirty("days")) {
      const next = dirty("end_date") && fromDates ? fromDates : (legal ?? fromDates);
      if (next && dayStr(next) !== days) {
        setValue("days", dayStr(next));
        n = next;
      }
    }
    let e = end;
    if (!dirty("end_date") && s && Number.isFinite(n) && n > 0) {
      e = endDateFor(s, n, rules) ?? end;
      if (e !== end) setValue("end_date", e);
    }
    if (!dirty("return_date") && ISO.test(e ?? "") && (!s || e >= s)) {
      const r = returnDateFor(e, rules);
      if (r && r !== ret) setValue("return_date", r);
    }
  }, [type, start, end, days, ret, rules, setValue, getFieldState, formState]);
  return null;
}

const trDate = (iso: string) =>
  new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", weekday: "long", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

/** Gün alanı: yıllık izinde yarım gün (0,5) yazılabilir; öneri hafta tatili ve resmi tatilleri saymaz. */
function DaysField() {
  const { working } = useRules();
  return (
    <TextField
      name="days" label="Gün (izin süresi)" required inputMode="decimal" suffix="gün" className="sm:col-span-2"
      hint={working ? "Bakiyeden düşecek gün. Yarım gün için 0,5 yazın" : "İzin türünün yasal süresi önerilir (takvim günü)"}
    />
  );
}

/** Başlangıç + gün (otomatik) ya da elle aralık + işe dönüş. Tarihlerde hata varsa elle giriş kendiliğinden açılır. */
function LeaveDates() {
  const { control, setValue, resetField } = useFormContext();
  const { errors } = useFormState({ name: ["end_date", "return_date"] });
  const { rules } = useRules();
  const [start, end, ret] = useWatch({ control, name: ["start_date", "end_date", "return_date"] }) as string[];
  const [manual, setManual] = useState(false);
  const open = manual || Boolean(errors.end_date || errors.return_date);

  if (open) {
    return (
      <>
        <DateRangeFormField
          name="start_date"
          nameTo="end_date"
          label="İzin tarihleri"
          required
          className="sm:col-span-2"
          hint="Başlangıç ve son gün; gün sayısı buradan önerilir"
          onRange={(f, t) => {
            const c = countLeaveDays(f, t, rules);
            // tamamı tatile denk gelen aralıkta öneri 0 olur: gün alanı boş bırakılır, yönetici yazar
            setValue("days", c && c.days > 0 ? dayStr(c.days) : "", { shouldDirty: true, shouldValidate: true });
          }}
        />
        <View className="sm:col-span-2">
          <DateField name="return_date" label="İşe dönüş tarihi" required align="right" hint="Son günden sonraki ilk çalışma günü gelir; değiştirebilirsiniz" />
          <Pressable
            role="button"
            onPress={() => {
              resetField("end_date", { defaultValue: "" });
              resetField("return_date", { defaultValue: "" });
              setManual(false);
            }}
            className="mt-1 self-start"
          >
            <Text className="text-xs font-medium text-brand hover:underline">Otomatik hesaplamaya dön</Text>
          </Pressable>
        </View>
      </>
    );
  }
  const ready = ISO.test(start ?? "") && ISO.test(end ?? "") && ISO.test(ret ?? "");
  return (
    <>
      <DateField name="start_date" label="İzin başlangıç" required className="sm:col-span-2" />
      <View className="sm:col-span-2">
        <Text className="mb-1.5 block text-sm font-medium text-fg">İzin bitişi ve işe dönüş</Text>
        <View className="flex min-h-10 flex-row items-start gap-2 rounded-lg border border-dashed border-border bg-surface-2/50 px-3 py-2 text-sm">
          {ready ? (
            <>
              <Ikon icon={CalendarCheck} className="mt-0.5 size-4 shrink-0 text-success" />
              <Text className="shrink text-sm leading-relaxed text-fg">
                <Text className="text-sm text-muted">Son gün:</Text> <Text className="text-sm font-medium text-fg">{trDate(end)}</Text>
                {"\n"}
                <Text className="text-sm text-muted">İşe dönüş:</Text> <Text className="text-sm font-medium text-fg">{trDate(ret)}</Text>
              </Text>
            </>
          ) : (
            <Text className="py-0.5 text-sm text-muted">Gün ve başlangıç girilince otomatik hesaplanır</Text>
          )}
        </View>
        <View className="mt-1.5 flex flex-row flex-wrap items-center gap-1">
          <Text className="text-xs text-muted">Otomatik hesaplanır.</Text>
          <Pressable role="button" onPress={() => setManual(true)} className="inline-flex flex-row items-center gap-1">
            <Ikon icon={Pencil} className="size-3 text-brand" />
            <Text className="text-xs font-medium text-brand hover:underline">Tarihleri elle değiştir</Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}

/**
 * Yıllık izinde hafta tatili: gün ve tarihlerden ÖNCE seçilir (hangi günün izinden sayılmayacağı). Değişince son gün
 * öneriden yeniden hesaplanır; tarihler elle seçildiyse gün sayısı yeni kurala göre güncellenir.
 */
function WeeklyRestField() {
  const holidays = useContext(HolidayContext);
  const { control, getValues, setValue, getFieldState } = useFormContext();
  const formState = useFormState({ control, name: "end_date" }); // bağlamdaki formState bayat kalır
  const { working } = useRules();
  if (!working) return null;
  return (
    <SelectField
      name="weekly_rest" label="Hafta tatili" placeholder="" options={WEEKLY_REST_OPTIONS} className="sm:col-span-2"
      hint="Önce bunu seçin: bu gün izinden sayılmaz. Vardiyalı personelde kişinin tatil günü"
      onValueChange={(rest) => {
        const [s, e] = getValues(["start_date", "end_date"]) as string[];
        if (!getFieldState("end_date", formState).isDirty || !ISO.test(s ?? "") || !ISO.test(e ?? "")) return;
        const c = countLeaveDays(s, e, leaveRules(rest, holidays));
        setValue("days", c && c.days > 0 ? dayStr(c.days) : "", { shouldDirty: true, shouldValidate: true });
      }}
    />
  );
}

/** Yıllık izinde: hesabın dökümü (kaç takvim günü, hangi günler sayılmadı). */
function DayBreakdown() {
  const { control, setValue, getFieldState } = useFormContext();
  const formState = useFormState({ control, name: "end_date" }); // bkz. Suggest: bağlamdaki formState bayat kalır
  const { rules, working } = useRules();
  const [start, end, days] = useWatch({ control, name: ["start_date", "end_date", "days"] }) as string[];
  if (!working) return null;

  const c = ISO.test(start ?? "") && ISO.test(end ?? "") ? countLeaveDays(start, end, rules) : null;
  const n = num(days);
  const skipped = c ? skippedSummary(c, rules) : [];
  // Tarihler elle seçildiyse ve Gün alanı öneriden farklıysa uyar (otomatikte son gün zaten günden hesaplanır)
  const manualDates = getFieldState("end_date", formState).isDirty;
  const differs = Boolean(c && manualDates && Number.isFinite(n) && n > 0 && Math.abs(c.days - n) > 0.001);

  return (
    <>
      <View role="status" className="rounded-lg border border-border bg-surface-2/50 px-4 py-3 text-sm sm:col-span-4">
        {c ? (
          <>
            <Text className="text-sm font-medium text-fg">{`${c.calendar} takvim günü → ${fmtDays(c.days)} izin`}</Text>
            <Text className="mt-0.5 text-sm text-muted">
              {skipped.length ? `Sayılmayan: ${skipped.join(" · ")}` : "Bu aralıkta hafta tatili yok."}
            </Text>
            {differs && c && (
              <View className="mt-2 flex flex-row flex-wrap items-center gap-1 rounded-md bg-warning-soft px-2.5 py-1.5">
                <Text className="text-sm text-warning">
                  {`Gün alanında ${fmtDays(n)} yazıyor; tarihlere göre önerilen ${fmtDays(c.days)}. Kaydedilince bakiyeden ${fmtDays(n)} düşer.`}
                </Text>
                {c.days > 0 && (
                  <Pressable role="button" onPress={() => setValue("days", dayStr(c.days), { shouldDirty: true, shouldValidate: true })}>
                    <Text className="text-sm font-semibold text-warning underline">Öneriyi kullan</Text>
                  </Pressable>
                )}
              </View>
            )}
          </>
        ) : (
          <Text className="text-sm text-muted">Gün ve başlangıç girilince hangi günlerin izinden sayılmadığı burada görünür.</Text>
        )}
        <Text className="mt-2 text-xs text-muted">
          Bu bir öneridir (hafta tatili yıllık izinden sayılmaz). Resmi tatile denk gelen günler için gün sayısını elle değiştirebilirsiniz; bakiyeden Gün alanındaki sayı düşer.
        </Text>
      </View>
    </>
  );
}

/** İzin türü; altında seçilen türün yasal notu. */
function LeaveTypeField({ className }: { className?: string }) {
  const { control } = useFormContext();
  const type = useWatch({ control, name: "leave_type" }) as string;
  const info = LEAVE_TYPE_INFO.find((t) => t.code === type);
  const hint = info && (info.deducts || /düşmez/i.test(info.note) ? info.note : `${info.note}; yıllık izinden düşmez`);
  return (
    <SelectField
      name="leave_type" label="İzin türü" placeholder="" required className={className} hint={hint}
      options={LEAVE_TYPE_INFO.map((t) => ({ value: t.code, label: t.label }))}
    />
  );
}

const FILE_FIELDS = Object.keys(EMPTY_FILE) as (keyof typeof EMPTY_FILE)[];
const MAX = 50 * 1024 * 1024;
const UUID = /^[0-9a-f-]{36}$/i;

/** Personel seçimi ("personelId|projeId"): değişince yüklenmiş dosya temizlenir (dosya o projenin klasörüne yüklenir). */
function OwnerSelect({ options, onReset, className }: { options: Option[]; onReset: () => void; className?: string }) {
  const { getValues, setValue, clearErrors } = useFormContext();
  return (
    <SelectField
      name="assignment" label="Personel adı" options={options} required searchable className={className}
      onValueChange={() => {
        clearErrors("storage_path");
        if (!getValues("storage_path")) return;
        FILE_FIELDS.forEach((f) => setValue(f, ""));
        onReset();
      }}
    />
  );
}

/** İmzalı izin evrakı: seçilince imzalı adresle Storage'a yüklenir, gizli dosya alanları dolar (eski FileArea). */
function FileArea() {
  const { control, setValue, setError, clearErrors } = useFormContext();
  const { errors } = useFormState({ name: "storage_path" });
  const owner = (useWatch({ control, name: "assignment" }) as string | undefined) ?? "";
  const fileName = useWatch({ control, name: "file_name" }) as string;
  const projectId = owner.split("|")[1] ?? "";
  const ready = UUID.test(projectId);
  const [busy, setBusy] = useState(false);
  const [inputKey, setInputKey] = useState(0);
  const error = errors.storage_path?.message as string | undefined;

  async function onFile(file: SecilenDosya | undefined) {
    FILE_FIELDS.forEach((f) => setValue(f, ""));
    if (!file) return;
    if (!ready) return setError("storage_path", { message: "Önce personeli seçin" });
    if (file.size > MAX) return setError("storage_path", { message: "Dosya 50 MB'tan büyük olamaz" });
    clearErrors("storage_path");
    setBusy(true);
    // dosya adı yükleme bitmeden yazılır: storage_path boşken kaydetme engellenir (şemadaki kural)
    setValue("file_name", file.name);
    try {
      const prep = await eylem<{ error: string } | { path: string; signedUrl: string; anonKey: string }>("documents.prepareUpload", {
        projectId, category: "yillik_izin", fileName: file.name,
      });
      if ("error" in prep) throw new Error(prep.error);
      await imzaliYukle(prep.signedUrl, prep.anonKey, file);
      setValue("mime_type", file.type);
      setValue("size_bytes", String(file.size));
      setValue("storage_path", prep.path, { shouldValidate: true });
    } catch (e) {
      setValue("file_name", "");
      setError("storage_path", { message: e instanceof Error ? e.message : "Dosya yüklenemedi" });
      setInputKey((k) => k + 1);
    } finally {
      setBusy(false);
    }
  }

  const idle = ready ? "İsteğe bağlı: imzalı izin evrakını seçin (PDF veya fotoğraf — en fazla 50 MB)" : "Önce personeli seçin";

  return (
    <View className="sm:col-span-6">
      <Text className="mb-1.5 block text-sm font-medium text-fg">İmzalı izin evrakı</Text>
      <DosyaSec
        label="İmzalı izin evrakı"
        accept=".pdf,image/*"
        disabled={!ready || busy}
        resetKey={inputKey}
        onFile={onFile}
        className={cn(
          "flex flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors",
          ready ? "cursor-pointer hover:bg-surface-2" : "cursor-not-allowed opacity-60",
          error ? "border-danger bg-danger-soft/40" : "border-border",
        )}
      >
        {busy ? (
          <Ikon icon={Loader2} className="size-5 animate-spin text-muted" />
        ) : fileName ? (
          <Ikon icon={CheckCircle2} className="size-5 text-success" />
        ) : (
          <Ikon icon={FileUp} className="size-5 text-muted" />
        )}
        <Text numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">{busy ? "Yükleniyor…" : fileName ? `${fileName} yüklendi` : idle}</Text>
        {!busy && ready && (
          <Text className="shrink-0 rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-fg">Gözat</Text>
        )}
      </DosyaSec>
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}

/** İzin evrakı ekle: izin kaydı ve (isteğe bağlı) imzalı evrak tek seferde kaydedilir. */
export function LeaveRecordForm({
  people, balances = {}, holidays = [], onSaved,
}: { people: Option[]; balances?: Record<string, LeaveBalanceInfo>; holidays?: Holiday[]; onSaved?: () => void }) {
  const [fileKey, setFileKey] = useState(0);
  const reset = () => setFileKey((k) => k + 1);
  return (
    <Form
      schema={leaveRecordDocSchema}
      defaultValues={{ assignment: "", leave_type: "yillik", days: "", start_date: "", end_date: "", return_date: "", note: "", weekly_rest: DEFAULT_WEEKLY_REST, ...EMPTY_FILE }}
      action={(v: LeaveRecordDocValues) => eylem<ActionState>("leaves.createLeaveRecord", v)}
      onSuccess={() => {
        reset();
        onSaved?.();
      }}
      className="gap-4 p-5"
    >
      <HolidayContext.Provider value={holidays}>
        <Suggest />
        <FormGrid cols={6}>
          <OwnerSelect options={people} onReset={reset} className="sm:col-span-3" />
          <LeaveTypeField className="sm:col-span-3" />
          <BalanceBox balances={balances} />
          <WeeklyRestField />
          <DaysField />
          <LeaveDates />
          <DayBreakdown />
          <TextField name="note" label="Not (isteğe bağlı)" className="sm:col-span-6" />
          <FileArea key={fileKey} />
        </FormGrid>
      </HolidayContext.Provider>
      <SubmitButton className="self-start">Kaydet</SubmitButton>
    </Form>
  );
}
