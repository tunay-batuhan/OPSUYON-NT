/**
 * Projeler + Personel formları ve düğmeleri (eski panel: forms/admin-forms ProjectEditForm/AssignForm,
 * forms/ops-forms TimesheetForm/LeaveForm, end-assignment-button, delete-doc-button, personnel-account).
 * Aynı zod şemaları, aynı server action'lar (eylem köprüsü), aynı metinler ve erişilebilir adlar.
 */
import { useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";
import { Check, Copy, KeyRound, Loader2, Lock, LockOpen, MessageCircle, Smartphone, Trash2, UserMinus, UserPlus } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import type { AccountResult } from "@/app/actions/personnel-accounts";
import type { PersonnelAccountInfo } from "@/components/personnel-account";
import { MONTHS } from "@/lib/format";
import { assignSchema, leaveSchema, projectUpdateSchema, timesheetSchema } from "@/lib/schemas";
import { ConfirmDialog, ConfirmSubmit, type ConfirmText } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Box, Form, FormGrid, SelectField, SubmitButton, TextField, TextareaField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, btn, btnText, cn, inputCls } from "~/components/ui";
import { eylem, form } from "~/lib/api";
import { kopyala } from "~/lib/dosya";

type Option = { value: string; label: string };
const web = Platform.OS === "web";

/* ------------------------------------------------------------------ */
/* Projeyi düzenle                                                     */
/* ------------------------------------------------------------------ */
function PastEndDateWarning() {
  const { control } = useFormContext();
  const end = useWatch({ control, name: "end_date" }) as string | undefined;
  if (!end || end >= new Date().toLocaleDateString("sv-SE")) return null;
  return (
    <Text role="status" className="rounded-lg bg-warning-soft px-3 py-2.5 text-sm text-warning sm:col-span-full">
      Bitiş tarihi geçmişte. Bu proje kaydedilince (ve her gece) otomatik <Text className="font-bold text-warning">Pasif</Text> olur; müşteri hesapları projeyi göremez. Yeni bir dönem için bitiş tarihini ileri bir tarih yapın.
    </Text>
  );
}

/** Eylemden sonra ekranı yenileyen geri çağrı (eski: revalidatePath). */
export type Yenile = () => unknown;

/**
 * Başarılı eylemden sonra veriyi yeniler ve ancak ondan sonra sonucu döndürür: eski panelde sunucu eylemi
 * revalidatePath ile yenilenmiş sayfayla birlikte dönerdi, sonuç mesajı göründüğünde tablo zaten günceldi.
 */
async function sonraYenile(p: Promise<ActionState>, yenile?: Yenile): Promise<ActionState> {
  const res = await p;
  if (res?.ok) await yenile?.();
  return res;
}

export function ProjectEditForm({
  project, onSaved,
}: {
  project: { id: string; name: string; code: string | null; status: "active" | "paused" | "closed"; address: string | null; start_date: string | null; end_date: string | null; notes: string | null };
  onSaved?: Yenile;
}) {
  return (
    <Form
      schema={projectUpdateSchema}
      defaultValues={{
        id: project.id,
        name: project.name,
        code: project.code ?? "",
        status: project.status,
        address: project.address ?? "",
        start_date: project.start_date ?? "",
        end_date: project.end_date ?? "",
        notes: project.notes ?? "",
      }}
      action={(v) => sonraYenile(eylem<ActionState>("projects.updateProject", v), onSaved)}
      resetOnSuccess={false}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <TextField name="name" label="Proje adı" required titleCase />
        <TextField name="code" label="Proje kodu" />
        <SelectField
          name="status"
          label="Durum"
          placeholder=""
          options={[
            { value: "active", label: "Aktif" },
            { value: "paused", label: "Duraklatıldı" },
            { value: "closed", label: "Pasif (proje bitti; müşteri erişimi kapanır)" },
          ]}
        />
        <TextField name="address" label="Adres" titleCase />
        <TextField name="start_date" type="date" label="Başlangıç" />
        <TextField name="end_date" type="date" label="Bitiş" />
        <TextareaField name="notes" label="Notlar" className="sm:col-span-2" />
        <PastEndDateWarning />
      </FormGrid>
      <SubmitButton className="self-start">Kaydet</SubmitButton>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Personel ata / puantaj / izin bakiyesi                              */
/* ------------------------------------------------------------------ */
export function AssignForm({ projectId, candidates, onSaved }: { projectId: string; candidates: Option[]; onSaved?: Yenile }) {
  return (
    <Form
      schema={assignSchema}
      defaultValues={{ project_id: projectId, personnel_id: "", position: "", start_date: "" }}
      action={(v) => sonraYenile(eylem<ActionState>("personnel.assignPersonnel", v), onSaved)}
      className="space-y-4 p-5"
    >
      <FormGrid cols={3}>
        <SelectField name="personnel_id" label="Personel" options={candidates} required searchable />
        <TextField name="position" label="Görev" placeholder="Örn. Güvenlik görevlisi" />
        <TextField name="start_date" type="date" label="Başlangıç" hint="Boşsa bugün" />
      </FormGrid>
      <SubmitButton className="self-start">Ata</SubmitButton>
    </Form>
  );
}

export function TimesheetForm({
  projectId, year, month, people, onSaved,
}: { projectId: string; year: number; month: number; people: Option[]; onSaved?: Yenile }) {
  return (
    <Form
      schema={timesheetSchema}
      defaultValues={{
        project_id: projectId, personnel_id: "", period_year: String(year), period_month: String(month),
        worked_days: "", leave_days: "", absence_days: "", overtime_hours: "", note: "",
      }}
      action={(v) => sonraYenile(eylem<ActionState>("personnel.upsertTimesheet", v), onSaved)}
      className="space-y-4 p-5"
    >
      <FormGrid cols={6}>
        <SelectField name="personnel_id" label="Personel" options={people} required searchable className="sm:col-span-2" />
        <TextField name="worked_days" label="Çalışılan gün" inputMode="decimal" placeholder="0" suffix="gün" />
        <TextField name="leave_days" label="İzin" inputMode="decimal" placeholder="0" suffix="gün" />
        <TextField name="absence_days" label="Devamsızlık" inputMode="decimal" placeholder="0" suffix="gün" />
        <TextField name="overtime_hours" label="Fazla mesai" inputMode="decimal" placeholder="0" suffix="sa" />
        <TextField name="note" label="Not" className="sm:col-span-6" />
      </FormGrid>
      <Text className="text-xs text-muted">Dönem: {MONTHS[month - 1]} {year}. Aynı personel ve dönem için kayıt varsa güncellenir.</Text>
      <SubmitButton className="self-start">Kaydet</SubmitButton>
    </Form>
  );
}

export function LeaveForm({ projectId, year, people, onSaved }: { projectId: string; year: number; people: Option[]; onSaved?: Yenile }) {
  return (
    <Form
      schema={leaveSchema}
      defaultValues={{ project_id: projectId, personnel_id: "", year: String(year), entitled_days: "", carried_days: "", used_days: "" }}
      action={(v) => sonraYenile(eylem<ActionState>("personnel.upsertLeaveBalance", v), onSaved)}
      className="space-y-4 p-5"
    >
      <FormGrid cols={6}>
        <SelectField name="personnel_id" label="Personel" options={people} required searchable className="sm:col-span-2" />
        <TextField name="entitled_days" label="Hak edilen" inputMode="decimal" suffix="gün" />
        <TextField name="carried_days" label="Devreden" inputMode="decimal" suffix="gün" />
        <TextField name="used_days" label="Kullanılan" inputMode="decimal" suffix="gün" />
      </FormGrid>
      <SubmitButton className="self-start">Kaydet</SubmitButton>
    </Form>
  );
}

/* ------------------------------------------------------------------ */
/* Görevden al                                                         */
/* ------------------------------------------------------------------ */
/**
 * "Görevden al": onay penceresi açar, aktif atamayı sonlandırır (görev henüz başlamadıysa iptal eder) ve sonucu
 * satırın altında gösterir. Başarıdan sonra `onDone` listeyi yeniler (eski: revalidatePath).
 */
export function EndAssignmentButton({
  id, name, project, upcoming = false, startLabel, ended = false, onDone,
}: {
  id: string; name: string; project?: string; upcoming?: boolean; startLabel?: string; ended?: boolean; onDone?: Yenile;
}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const message = result && (
    <Text
      role={result.ok ? "status" : "alert"}
      className={result.ok ? "mt-1.5 rounded-lg bg-success-soft px-2.5 py-1.5 text-xs text-success" : "mt-1.5 rounded-lg bg-danger-soft px-2.5 py-1.5 text-xs text-danger"}
    >
      {result.text}
    </Text>
  );
  if (ended) return message ? <View className="max-w-xs">{message}</View> : null;

  return (
    <View className="max-w-xs">
      <ConfirmDialog
        title={project ? `${name} adlı personel “${project}” projesinden çıkarılsın mı?` : `${name} adlı personel bu projeden çıkarılsın mı?`}
        description={
          upcoming
            ? `Görev henüz başlamadı${startLabel ? ` (başlangıç ${startLabel})` : ""}; atama kaydı iptal edilir (silinir). Personel kendi firmasının başka bir projesine atanabilir.`
            : "Görev bugünün tarihiyle sonlandırılır, kayıt geçmişte “Ayrıldı” olarak kalır. Personel kendi firmasının başka bir projesine atanabilir."
        }
        confirmLabel={upcoming ? "Atamayı iptal et" : "Görevden al"}
        tone="warning"
        onConfirm={async () => {
          setBusy(true);
          setResult(null);
          try {
            const res = await eylem<ActionState>("personnel.endAssignment", { id });
            if (res?.error) setResult({ ok: false, text: res.error });
            else {
              await onDone?.();
              setResult({ ok: true, text: res?.message ?? "Görevden alındı." });
            }
          } catch (e) {
            setResult({ ok: false, text: e instanceof Error ? e.message : "Görevden alınamadı. Bağlantınızı kontrol edip tekrar deneyin." });
          } finally {
            setBusy(false);
          }
        }}
      >
        <Pressable role="button" disabled={busy} className="inline-flex flex-row items-center gap-1.5 self-start whitespace-nowrap text-sm font-medium text-danger hover:underline disabled:opacity-60">
          <Ikon icon={busy ? Loader2 : UserMinus} className={cn("size-4 text-danger", busy && "animate-spin")} />
          <Text className="text-sm font-medium text-danger">Görevden al</Text>
        </Pressable>
      </ConfirmDialog>
      {message}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Sil (onaylı)                                                        */
/* ------------------------------------------------------------------ */
/** Eski DeleteDocButton: onay penceresi → server action (FormData: id, back, ekler) → `onDone`. */
export function DeleteDocButton({
  id, title, back, className, action = "documents.deleteDocument", confirm, extra, onDone,
}: {
  id: string; title: string; back: string; className?: string;
  /** eylem adı (<dosya>.<fonksiyon>) */
  action?: string;
  confirm?: Partial<ConfirmText>;
  extra?: Record<string, string>;
  onDone?: Yenile;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <View className={cn("flex-row", className)}>
      <ConfirmSubmit
        title={`“${title}” silinsin mi?`}
        description="Kayıt ve yüklenen dosya kalıcı olarak silinir. Bu işlem geri alınamaz."
        {...confirm}
        label={`${title} — sil`}
        pending={busy}
        icon={<Ikon icon={Trash2} className="size-4 text-danger" />}
        onConfirm={async () => {
          setBusy(true);
          try {
            await eylem(action, form({ id, back, ...extra }));
            await onDone?.();
          } finally {
            setBusy(false);
          }
        }}
        className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-danger hover:bg-danger-soft disabled:opacity-60"
      >
        <Text className="text-sm font-medium text-danger">Sil</Text>
      </ConfirmSubmit>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Personel hesabı                                                     */
/* ------------------------------------------------------------------ */
const fmt = (iso: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(iso));

/**
 * Personel kartındaki "Personel hesabı" kutusu: hesap aç, parolayı sıfırla, hesabı kapat/aç.
 * Hesap açılınca / parola sıfırlanınca kullanıcı adı ve geçici parola BİR KEZ gösterilir; WhatsApp ile gönderilebilir.
 */
export function PersonnelAccountCard({
  personnelId, fullName, account, canManage, loginUrl, terminated, onChanged,
}: {
  personnelId: string; fullName: string; account: PersonnelAccountInfo; canManage: boolean; loginUrl: string; terminated?: boolean;
  /** İşlemden sonra hesap özetini yeniler (eski: revalidatePath) */
  onChanged?: () => Promise<void> | void;
}) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AccountResult | null>(null);
  const [copied, setCopied] = useState(false);
  /** elle yazılan geçici parola (boşsa sunucu üretir) */
  const [password, setPassword] = useState("");

  const run = async (fn: () => Promise<AccountResult>) => {
    setPending(true);
    setCopied(false);
    try {
      let r: AccountResult;
      try {
        r = await fn();
      } catch (e) {
        r = { ok: false, error: e instanceof Error ? e.message : "İşlem tamamlanamadı." };
      }
      setResult(r);
      if (r.ok) setPassword("");
      await onChanged?.();
    } finally {
      setPending(false);
    }
  };
  const call = (ad: string, ...args: unknown[]) => () => eylem<AccountResult>(`personnel-accounts.${ad}`, ...args);

  const creds = result?.ok && result.password ? { username: result.username, password: result.password } : null;
  const message = creds
    ? `Merhaba ${fullName}, OPSUYON personel hesabınız açıldı.\nKullanıcı adı: ${creds.username}\nGeçici parola: ${creds.password}\nGiriş: ${loginUrl}\nİlk girişte kendi parolanızı belirleyeceksiniz. Görevlerinizi ve bordrolarınızı buradan görebilirsiniz.`
    : "";

  return (
    <Card>
      <CardHeader
        title="Personel hesabı"
        description="Personel kendi telefonundan giriş yapar: kendisine atanan görevleri görür, kabul eder ya da sorun bildirir; onaylanan bordrolarını görür."
        action={
          account ? (
            <Badge tone={!account.is_active ? "neutral" : account.must_change_password ? "warning" : "success"}>
              {!account.is_active ? "Kapalı" : account.must_change_password ? "İlk giriş bekleniyor" : "Aktif"}
            </Badge>
          ) : undefined
        }
      />
      <View className="gap-4 p-5">
        {account ? (
          <View className={cn("gap-x-6 gap-y-3", web ? "grid sm:grid-cols-3" : "")}>
            <View>
              <Text className="text-sm text-muted">Kullanıcı adı</Text>
              <Text className="mt-0.5 font-mono text-sm font-medium text-fg">{account.username}</Text>
            </View>
            <View>
              <Text className="text-sm text-muted">Son giriş</Text>
              <Text className="mt-0.5 text-sm font-medium text-fg">{account.last_login_at ? fmt(account.last_login_at) : "Henüz giriş yapmadı"}</Text>
            </View>
            <View>
              <Text className="text-sm text-muted">Giriş adresi</Text>
              <Text className="mt-0.5 text-sm font-medium text-fg">{loginUrl.replace(/^https?:\/\//, "")}</Text>
            </View>
          </View>
        ) : (
          <View className="flex flex-row items-start gap-2">
            <Ikon icon={Smartphone} className="mt-0.5 size-4 shrink-0 text-muted" />
            <Text className="shrink text-sm text-muted">{terminated ? "Ayrılmış personele hesap açılmaz." : "Bu personelin henüz hesabı yok."}</Text>
          </View>
        )}

        {canManage && !terminated && (!account || account.is_active) && (
          <View className={cn("gap-3", web ? "grid sm:grid-cols-2" : "")}>
            <View>
              <Text className="mb-1.5 text-sm font-medium text-fg">{account ? "Yeni geçici parola (isteğe bağlı)" : "Geçici parola (isteğe bağlı)"}</Text>
              <TextInput
                aria-label={account ? "Yeni geçici parola (isteğe bağlı)" : "Geçici parola (isteğe bağlı)"}
                className={inputCls}
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                value={password}
                onChangeText={setPassword}
                placeholder="Otomatik üretilsin"
              />
              <Text className="mt-1 text-xs text-muted">Boş bırakırsanız otomatik üretilir. En az 8 karakter, boşluksuz. Personel ilk girişte kendi parolasını belirler.</Text>
            </View>
          </View>
        )}

        {canManage && (
          <View className="flex flex-row flex-wrap gap-2">
            {!account && !terminated && (
              <Pressable role="button" disabled={pending} onPress={() => run(call("createPersonnelAccount", personnelId, { password }))} className={btn("primary", "md")}>
                <Ikon icon={pending ? Loader2 : UserPlus} className={cn("size-4 text-brand-fg", pending && "animate-spin")} />
                <Text className={btnText("primary", "md")}>Hesap aç</Text>
              </Pressable>
            )}
            {account && (
              <>
                <ConfirmDialog
                  title={`${fullName} için yeni geçici parola ${password.trim() ? "kaydedilsin" : "oluşturulsun"} mi?`}
                  description={`Eski parola hemen geçersiz olur. ${password.trim() ? "Yazdığınız parola" : "Otomatik üretilen parola"} geçici paroladır; personel bununla girip kendi parolasını belirler.`}
                  confirmLabel="Parolayı sıfırla"
                  tone="warning"
                  onConfirm={() => run(call("resetPersonnelPassword", personnelId, password))}
                >
                  <Pressable role="button" disabled={pending || !account.is_active} aria-disabled={pending || !account.is_active} className={btn("secondary", "md")}>
                    <Ikon icon={KeyRound} className="size-4 text-fg" />
                    <Text className={btnText("secondary", "md")}>Parolayı sıfırla</Text>
                  </Pressable>
                </ConfirmDialog>
                {account.is_active ? (
                  <ConfirmDialog
                    title={`${fullName} hesabı kapatılsın mı?`}
                    description="Personel artık giriş yapamaz; görev ve bordro kayıtları silinmez. Hesabı istediğiniz zaman yeniden açabilirsiniz."
                    confirmLabel="Hesabı kapat"
                    tone="warning"
                    onConfirm={() => run(call("setPersonnelAccountActive", personnelId, false))}
                  >
                    <Pressable role="button" disabled={pending} className={btn("ghost", "md")}>
                      <Ikon icon={Lock} className="size-4 text-muted" />
                      <Text className={btnText("ghost", "md")}>Hesabı kapat</Text>
                    </Pressable>
                  </ConfirmDialog>
                ) : (
                  !terminated && (
                    <Pressable role="button" disabled={pending} onPress={() => run(call("setPersonnelAccountActive", personnelId, true))} className={btn("secondary", "md")}>
                      <Ikon icon={LockOpen} className="size-4 text-fg" />
                      <Text className={btnText("secondary", "md")}>Hesabı yeniden aç</Text>
                    </Pressable>
                  )
                )}
                {pending && <Ikon icon={Loader2} className="size-4 animate-spin self-center text-muted" />}
              </>
            )}
          </View>
        )}

        {result && !result.ok && (
          <Text role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{result.error}</Text>
        )}
        {result?.ok && !creds && <Text role="status" className="rounded-lg bg-success-soft px-3 py-2.5 text-sm text-success">{result.message}</Text>}

        {creds && (
          <View role="status" className="rounded-xl border border-success/30 bg-success-soft/60 p-4">
            <Text className="text-sm font-medium text-success">{result?.ok ? result.message : ""}</Text>
            <View className={cn("mt-3 gap-2", web ? "grid sm:grid-cols-2" : "")}>
              <View className="rounded-lg bg-surface px-3 py-2">
                <Text className="text-xs text-muted">Kullanıcı adı</Text>
                <Text selectable className="select-all font-mono text-base font-semibold text-fg">{creds.username}</Text>
              </View>
              <View className="rounded-lg bg-surface px-3 py-2">
                <Text className="text-xs text-muted">Geçici parola</Text>
                <Text selectable className="select-all font-mono text-base font-semibold tracking-wider text-fg">{creds.password}</Text>
              </View>
            </View>
            <Text className="mt-2 text-xs text-muted">Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun.</Text>
            <View className="mt-3 flex flex-row flex-wrap gap-2">
              <DisLink
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={btn("primary", "md", "bg-[#1f9d55] hover:bg-[#178a49]")}
              >
                <Ikon icon={MessageCircle} className="size-4 text-brand-fg" />
                <Text className={btnText("primary", "md")}>WhatsApp’ta gönder</Text>
              </DisLink>
              {/* web: navigator.clipboard; telefon: sistem panosu (~/lib/dosya kopyala) */}
              <Pressable
                role="button"
                onPress={async () => {
                  try {
                    await kopyala(message);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
                className={btn("secondary", "md")}
              >
                <Ikon icon={copied ? Check : Copy} className={cn("size-4", copied ? "text-success" : "text-fg")} />
                <Text className={btnText("secondary", "md")}>{copied ? "Kopyalandı" : "Mesajı kopyala"}</Text>
              </Pressable>
            </View>
          </View>
        )}
        {!canManage && !account && !terminated && <Text className="text-xs text-muted">Hesabı merkez ya da yetkili site müdürü açar.</Text>}
      </View>
    </Card>
  );
}
