"use client";

import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { CalendarCheck, Download, FileUp, Loader2, Pencil } from "lucide-react";
import { attachLeaveDocument, createLeaveRecord } from "@/app/actions/leaves";
import { prepareUpload } from "@/app/actions/documents";
import { EMPTY_FILE, leaveRecordDocSchema } from "@/lib/schemas-ops";
import { LEAVE_TYPE_INFO } from "@/lib/leave-law";
import {
  CALENDAR_RULES, DEFAULT_WEEKLY_REST, WEEKLY_REST_OPTIONS, countLeaveDays, endDateFor, leaveRules, returnDateFor, skippedSummary,
  type Holiday, type LeaveRules,
} from "@/lib/leave-days";
import { Form, FormGrid, SelectField, SubmitButton, TextField } from "@/components/forms/form";
import { FileArea, OwnerSelect } from "@/components/forms/ops-upload-forms";
import { DateField, DateRangeFormField } from "@/components/forms/date-fields";
import { ViewButton } from "@/components/doc-viewer";

type Option = { value: string; label: string };

/** Personelin bu yılki yıllık izin durumu: bakiye satırı varsa sayılar, yoksa yasal hak tahmini. */
export type LeaveBalanceInfo =
  | { year: number; total: number; used: number; left: number }
  | { year: number; legal: { days: number; reason: string }; accrued: { total: number; detail: string }; hasHireDate: boolean };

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
      <div role="status" className="rounded-lg border border-border bg-surface-2/60 px-4 py-3 text-sm sm:col-span-6">
        <p className="font-medium">{b.year} yıllık izin bakiyesi henüz açılmamış</p>
        <p className="mt-0.5 text-muted">
          {b.hasHireDate
            ? `İşe girişten bu yana hak edilen: ${fmtDays(b.accrued.total)} (${b.accrued.detail}; ${b.legal.reason}). Yıllık izin kaydedilince bakiye bu hakla açılır${req ? `; bu izinle kalan ${fmtDays(b.accrued.total - req)}` : ""}.`
            : "Personel kartında işe giriş tarihi yok; kalan izin hesaplanamaz. Önce personel kartına işe giriş tarihini girin."}
        </p>
      </div>
    );
  }
  const after = b.left - req;
  return (
    <div role="status" className={`rounded-lg border px-4 py-3 text-sm sm:col-span-6 ${after < 0 ? "border-danger/40 bg-danger-soft/50" : "border-brand/30 bg-brand-soft/40"}`}>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <p>
          <span className="text-muted">Kalan yıllık izin ({b.year}): </span>
          <span className="text-base font-semibold">{fmtDays(b.left)}</span>
        </p>
        <p className="text-muted">Hak edilen {fmtDays(b.total)} · Kullanılan {fmtDays(b.used)}</p>
        {req > 0 && (
          <p className={after < 0 ? "font-semibold text-danger" : "font-medium"}>
            Bu izinle kalan: {fmtDays(after)}{after < 0 && " — kalan izinden fazla"}
          </p>
        )}
      </div>
      {!deducts && type && <p className="mt-1 text-xs text-muted">Seçilen izin türü yıllık izinden düşmez.</p>}
    </div>
  );
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const num = (v: string | undefined) => Number(String(v ?? "").replace(",", "."));
/** Form alanına yazılacak gün: 4.5 → "4,5" */
const dayStr = (n: number) => String(n).replace(".", ",");

/** Resmi tatil listesi (sunucudan gelir): gün önerisinde kullanılır. */
const HolidayContext = createContext<Holiday[]>([]);

/**
 * İzin türüne göre gün kuralı: bakiyeden düşen (yıllık) izinde hafta tatili ve resmi tatiller izinden sayılmaz
 * (İş K. md. 56); raporlu, babalık gibi diğer izinlerde takvim günü sayılır.
 */
function useRules(): { rules: LeaveRules; working: boolean } {
  const holidays = useContext(HolidayContext);
  const { control } = useFormContext();
  const [type, rest] = useWatch({ control, name: ["leave_type", "weekly_rest"] }) as string[];
  const working = LEAVE_TYPE_INFO.find((t) => t.code === type)?.deducts ?? false;
  const rules = useMemo(() => (working ? leaveRules(rest, holidays) : CALENDAR_RULES), [working, rest, holidays]);
  return { rules, working };
}

/**
 * Öneriler (elle girilen alan hiç ezilmez):
 *  - Gün: elle girilmediyse, son tarih elle girildiyse tarihlerden; değilse türün yasal süresinden; o da yoksa tarihlerden.
 *  - Son tarih: elle girilmediyse başlangıçtan itibaren "gün" kadar izin günü (sayılmayan günler atlanır).
 *  - İşe dönüş (izin bitince): elle girilmediyse son günden sonraki ilk çalışma günü.
 * Formda yalnızca Gün ve Başlangıç sorulur; son tarih ve işe dönüş bunlardan hesaplanıp özet olarak gösterilir.
 */
function Suggest() {
  const { control, setValue, getFieldState, formState } = useFormContext();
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

/**
 * Normalde başlangıç (takvim) + gün girilir; son gün ve işe dönüş hesaplanıp özet olarak görünür. "Tarihleri elle
 * değiştir" denince başlangıç–son gün tek aralık seçiciden (gün sayısı ondan hesaplanır), işe dönüş ayrı tarihten
 * seçilir. Tarihlerde hata varsa elle giriş kendiliğinden açılır.
 */
function LeaveDates() {
  const { control, formState, setValue, resetField } = useFormContext();
  const { rules } = useRules();
  const [start, end, ret] = useWatch({ control, name: ["start_date", "end_date", "return_date"] }) as string[];
  const [manual, setManual] = useState(false);
  const open = manual || Boolean(formState.errors.end_date || formState.errors.return_date);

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
        <div className="sm:col-span-2">
          <DateField name="return_date" label="İşe dönüş tarihi" required align="right" hint="Son günden sonraki ilk çalışma günü gelir; değiştirebilirsiniz" />
          <button
            type="button"
            onClick={() => {
              resetField("end_date", { defaultValue: "" });
              resetField("return_date", { defaultValue: "" });
              setManual(false);
            }}
            className="mt-1 text-xs font-medium text-brand hover:underline"
          >
            Otomatik hesaplamaya dön
          </button>
        </div>
      </>
    );
  }
  const ready = ISO.test(start ?? "") && ISO.test(end ?? "") && ISO.test(ret ?? "");
  return (
    <>
      <DateField name="start_date" label="İzin başlangıç" required className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <span className="mb-1.5 block text-sm font-medium">İzin bitişi ve işe dönüş</span>
        <div className="flex min-h-10 items-start gap-2 rounded-lg border border-dashed border-border bg-surface-2/50 px-3 py-2 text-sm">
          {ready ? (
            <>
              <CalendarCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
              <p className="leading-relaxed">
                <span className="text-muted">Son gün:</span> <span className="font-medium">{trDate(end)}</span>
                <br />
                <span className="text-muted">İşe dönüş:</span> <span className="font-medium">{trDate(ret)}</span>
              </p>
            </>
          ) : (
            <p className="py-0.5 text-muted">Gün ve başlangıç girilince otomatik hesaplanır</p>
          )}
        </div>
        <p className="mt-1.5 text-xs text-muted">
          Otomatik hesaplanır.{" "}
          <button type="button" onClick={() => setManual(true)} className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
            <Pencil className="size-3" aria-hidden /> Tarihleri elle değiştir
          </button>
        </p>
      </div>
    </>
  );
}

/**
 * Yıllık izinde hafta tatili: gün ve tarihlerden ÖNCE seçilir (hangi günün izinden sayılmayacağı). Değişince son gün
 * öneriden yeniden hesaplanır; tarihler elle seçildiyse gün sayısı yeni kurala göre güncellenir.
 */
function WeeklyRestField() {
  const holidays = useContext(HolidayContext);
  const { getValues, setValue, getFieldState, formState } = useFormContext();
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

/**
 * Yıllık izinde: hesabın dökümü (kaç takvim günü, hangi günler sayılmadı). Sistem yalnızca
 * önerir; Gün alanına yazılan sayı geçerlidir ve bakiyeden o düşer.
 */
function DayBreakdown() {
  const { control, setValue, getFieldState, formState } = useFormContext();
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
      <div role="status" className="rounded-lg border border-border bg-surface-2/50 px-4 py-3 text-sm sm:col-span-4">
        {c ? (
          <>
            <p className="font-medium">
              {c.calendar} takvim günü → {fmtDays(c.days)} izin
            </p>
            <p className="mt-0.5 text-muted">
              {skipped.length ? `Sayılmayan: ${skipped.join(" · ")}` : "Bu aralıkta hafta tatili yok."}
            </p>
            {differs && c && (
              <p className="mt-2 rounded-md bg-warning-soft px-2.5 py-1.5 text-warning">
                Gün alanında {fmtDays(n)} yazıyor; tarihlere göre önerilen {fmtDays(c.days)}. Kaydedilince bakiyeden {fmtDays(n)} düşer.{" "}
                {c.days > 0 && (
                  <button
                    type="button"
                    onClick={() => setValue("days", dayStr(c.days), { shouldDirty: true, shouldValidate: true })}
                    className="font-semibold underline"
                  >
                    Öneriyi kullan
                  </button>
                )}
              </p>
            )}
          </>
        ) : (
          <p className="text-muted">Gün ve başlangıç girilince hangi günlerin izinden sayılmadığı burada görünür.</p>
        )}
        <p className="mt-2 text-xs text-muted">
          Bu bir öneridir (hafta tatili yıllık izinden sayılmaz). Resmi tatile denk gelen günler için gün sayısını elle değiştirebilirsiniz; bakiyeden Gün alanındaki sayı düşer.
        </p>
      </div>
    </>
  );
}

/** İzin türü; altında seçilen türün yasal notu (ör. "Yasal hak: 3 gün ücretli; yıllık izinden düşmez"). */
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

/** İzin evrakı ekle: izin kaydı ve (isteğe bağlı) imzalı evrak tek seferde kaydedilir. */
export function LeaveRecordForm({
  people, balances = {}, holidays = [],
}: { people: Option[]; balances?: Record<string, LeaveBalanceInfo>; /** resmi tatiller (gün önerisi için) */ holidays?: Holiday[] }) {
  const [fileKey, setFileKey] = useState(0);
  const reset = () => setFileKey((k) => k + 1);
  return (
    <Form
      schema={leaveRecordDocSchema}
      defaultValues={{ assignment: "", leave_type: "yillik", days: "", start_date: "", end_date: "", return_date: "", note: "", weekly_rest: DEFAULT_WEEKLY_REST, ...EMPTY_FILE }}
      action={createLeaveRecord}
      onSuccess={reset}
      className="space-y-4 p-5"
    >
      <HolidayContext.Provider value={holidays}>
      <Suggest />
      <FormGrid cols={6}>
        <OwnerSelect name="assignment" label="Personel adı" options={people} onReset={reset} className="sm:col-span-3" />
        <LeaveTypeField className="sm:col-span-3" />
        <BalanceBox balances={balances} />
        <WeeklyRestField />
        <DaysField />
        <LeaveDates />
        <DayBreakdown />
        <TextField name="note" label="Not (isteğe bağlı)" className="sm:col-span-6" />
        <FileArea
          key={fileKey}
          category="yillik_izin"
          projectField="assignment"
          label="İmzalı izin evrakı"
          required={false}
          accept=".pdf,image/*"
          hint="İsteğe bağlı: imzalı izin evrakını seçin (PDF veya fotoğraf — en fazla 50 MB)"
        />
      </FormGrid>
      </HolidayContext.Provider>
      <SubmitButton>Kaydet</SubmitButton>
    </Form>
  );
}

/** Satır yanında: evrakı göster / yükle. */
export function LeaveDocCell({
  recordId, projectId, documentId, canManage,
}: { recordId: string; projectId: string | null; documentId: string | null; canManage: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<string | null>(documentId);
  const input = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file || !projectId) return;
    if (file.size > 50 * 1024 * 1024) return setError("Dosya 50 MB'tan büyük olamaz.");
    setBusy(true);
    setError(null);
    try {
      const prep = await prepareUpload({ projectId, category: "yillik_izin", fileName: file.name });
      if ("error" in prep) throw new Error(prep.error);
      const body = new FormData();
      body.append("cacheControl", "3600");
      body.append("", file);
      const res = await fetch(prep.signedUrl, { method: "PUT", body, headers: { apikey: prep.anonKey, "x-upsert": "false" } });
      if (!res.ok) throw new Error("Dosya yüklenemedi");
      const saved = await attachLeaveDocument({ recordId, path: prep.path, fileName: file.name, mimeType: file.type, size: file.size });
      if (saved?.error) throw new Error(saved.error);
      setDoc("yeni");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yüklenemedi");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {doc && doc !== "yeni" && (
        <>
          <ViewButton src={`/api/documents/${doc}/view`} title="İzin evrakı" downloadHref={`/api/documents/${doc}`} label="Evrak görüntüle" />
          <a href={`/api/documents/${doc}`} className="inline-flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm hover:bg-surface-2">
            <Download className="size-4" aria-hidden /> İndir
          </a>
        </>
      )}
      {doc === "yeni" && <span className="text-sm text-success">Evrak yüklendi · sayfayı yenileyin</span>}
      {canManage && projectId && (
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-brand hover:bg-brand-soft">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileUp className="size-4" aria-hidden />}
          {doc ? "Değiştir" : "Evrak yükle"}
          <input ref={input} type="file" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
      )}
      {!doc && !canManage && <span className="text-sm text-muted">—</span>}
      {error && <span role="alert" className="w-full text-xs text-danger">{error}</span>}
    </div>
  );
}
