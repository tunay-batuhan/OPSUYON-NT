/**
 * Merkez › Personel formları (eski panel src/components/forms/admin-forms.tsx: PersonnelForm, PersonnelEditForm,
 * PersonnelFields, PersonnelSummary, MealCardFormLink, DeletePersonnelButton). Aynı zod şemaları, aynı server action'lar
 * (eylem köprüsü), aynı metinler, sınıflar ve erişilebilir adlar.
 */
import { createElement, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";
import { Loader2, Printer, Trash2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { accruedAnnualLeave, ageOf, legalAnnualLeaveDays, tenureLabel } from "@/lib/leave-law";
import { MARITAL_OPTIONS, personnelCreateSchema, personnelEditSchema } from "@/lib/schemas-personnel";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { Form, FormGrid, SelectField, SubmitButton, TextField, TextareaField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { Yonlendirme, eylem } from "~/lib/api";
import { git } from "~/lib/gezinme";
import { dosyaGoster } from "~/lib/dosya";

type Option = { value: string; label: string };
const web = Platform.OS === "web";

const isIsoDate = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** İşe giriş ve doğum tarihinden canlı özet: yaş, çalışma süresi, yasal yıllık izin hakkı (İş K. md. 53). */
function PersonnelSummary() {
  const { control } = useFormContext();
  const [hire, birth] = useWatch({ control, name: ["hire_date", "birth_date"] }) as unknown[];
  const h = isIsoDate(hire) ? hire : null;
  const b = isIsoDate(birth) ? birth : null;
  const age = ageOf(b);
  const leave = legalAnnualLeaveDays(h, b);
  const acc = accruedAnnualLeave(h, b);
  return (
    <View
      role="status"
      aria-live="polite"
      className={cn("gap-3 rounded-xl border border-border bg-surface-2/60 px-4 py-3 text-sm", web && "grid sm:grid-cols-3")}
    >
      <View>
        <Text className="text-xs text-muted">Yaş</Text>
        <Text className="mt-0.5 text-sm font-semibold text-fg">{age === null ? "—" : age}</Text>
      </View>
      <View>
        <Text className="text-xs text-muted">Çalışma süresi</Text>
        <Text className="mt-0.5 text-sm font-semibold text-fg">{tenureLabel(h) ?? "—"}</Text>
      </View>
      <View>
        <Text className="text-xs text-muted">Yasal yıllık izin hakkı</Text>
        <Text className="mt-0.5 text-sm font-semibold text-fg">{h ? `${leave.days} gün / yıl` : "—"}</Text>
        <Text className="mt-0.5 text-xs text-muted">{leave.reason}</Text>
        {h && acc.years > 0 && (
          <Text className="mt-1 text-xs font-medium text-fg">
            İşe girişten bu yana: {acc.total} gün ({acc.detail})
          </Text>
        )}
      </View>
    </View>
  );
}

/** <fieldset><legend> */
function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View role="group" aria-label={title}>
      <Text className="text-sm font-semibold text-fg">{title}</Text>
      <View className="mt-3 gap-4">{children}</View>
    </View>
  );
}

export type OrgChange = "free" | "active" | "super" | "locked";
const ORG_HINT: Record<OrgChange, string> = {
  free: "Henüz projeye atanmadı; firmayı değiştirebilirsiniz.",
  active: "Aktif görevi var. Başka firmaya geçirmek için önce görevden alın.",
  super: "Başka firmaya geçirebilirsiniz (Süper Yönetici). Eski firmadaki geçmiş görev ve evrak kayıtları yerinde kalır.",
  locked: "Daha önce projede çalıştığı için firmasını yalnızca Süper Yönetici değiştirebilir.",
};

/**
 * "Yemek kartı teslim formu bas": formdaki (henüz kaydedilmemiş olsa da) kart numarasıyla PDF'i yeni sekmede açar.
 * Numara boşken bağlantı pasif (aria-disabled="true").
 */
function MealCardFormLink({ personnelId }: { personnelId: string }) {
  const { control } = useFormContext();
  const no = ((useWatch({ control, name: "meal_card_no" }) as string) ?? "").trim();
  const href = `/api/personel/${personnelId}/form/yemek-karti${no ? `?no=${encodeURIComponent(no)}` : ""}`;
  const cls = cn("mt-1.5 inline-flex flex-row items-center gap-1.5 self-start text-xs font-medium", no ? "text-brand hover:underline" : "cursor-not-allowed text-muted");
  const body = (
    <>
      <Ikon icon={Printer} className={cn("size-3.5", no ? "text-brand" : "text-muted")} />
      <Text className={cn("text-xs font-medium", no ? "text-brand" : "text-muted")}>Yemek kartı teslim formu bas</Text>
    </>
  );
  if (web) {
    return createElement(
      "a",
      {
        href,
        target: "_blank",
        rel: "noopener",
        "aria-disabled": no ? "false" : "true",
        onClick: (e: { preventDefault: () => void }) => {
          if (!no) e.preventDefault();
        },
        className: cls,
      },
      body,
    );
  }
  return (
    <Pressable role="link" aria-disabled={!no} disabled={!no} onPress={() => dosyaGoster(href)} className={cls}>
      {body}
    </Pressable>
  );
}

function PersonnelFields({
  lines, orgs, canSensitive, edit, orgChange = "free", personnelId,
}: { lines: Option[]; orgs: Option[]; canSensitive: boolean; edit?: boolean; orgChange?: OrgChange; personnelId?: string }) {
  return (
    <>
      <FormSection title="İş bilgileri">
        <FormGrid cols={3}>
          <TextField name="first_name" label="Ad" required titleCase />
          <TextField name="last_name" label="Soyad" required titleCase />
          <TextField name="title" label="Ünvan" placeholder="Örn. Güvenlik Görevlisi" titleCase />
          <SelectField name="service_line" label="Hizmet alanı" options={lines} />
          <SelectField
            name="organization_id" label="Çalıştığı firma" options={orgs}
            disabled={edit && (orgChange === "active" || orgChange === "locked")}
            hint={edit ? ORG_HINT[orgChange] : "Personelin kadrosunda olduğu müşteri. Boşsa ilk atandığı projenin firması yazılır."}
          />
          <TextField name="hire_date" type="date" label="İşe giriş" />
          {edit && (
            <SelectField
              name="status" label="Durum" placeholder=""
              options={[{ value: "active", label: "Aktif" }, { value: "passive", label: "Pasif" }, { value: "terminated", label: "Ayrıldı" }]}
            />
          )}
          {edit && <TerminationFields />}
        </FormGrid>
      </FormSection>

      <FormSection title="Kişisel bilgiler">
        <FormGrid cols={3}>
          <TextField name="birth_date" type="date" label="Doğum tarihi" />
          <TextField name="birth_place" label="Doğum yeri" titleCase />
          <TextField name="hometown" label="Memleketi" titleCase />
          <SelectField name="marital_status" label="Medeni hali" options={MARITAL_OPTIONS} />
          <TextField name="phone" type="tel" label="Telefon" placeholder="0532 000 00 00" />
          <TextField name="email" type="email" label="E-posta" autoComplete="off" />
          <TextField name="emergency_phone" type="tel" label="Yedek telefon" placeholder="0532 000 00 00" />
          <TextField name="emergency_contact_name" label="Yedek telefon kime ait" placeholder="Örn. Eşi Ayşe Yılmaz" titleCase className="sm:col-span-2" />
          <TextareaField name="address" label="Adres" rows={2} className="sm:col-span-3" />
          {canSensitive && (
            <>
              <TextField name="national_id" label="TC kimlik no" inputMode="numeric" maxLength={11} hint="Algoritma ile doğrulanır; yalnızca yetkili merkez kullanıcıları görür" />
              <TextField name="iban" label="IBAN" placeholder="TR00 0000 0000 0000 0000 0000 00" className="sm:col-span-2" />
            </>
          )}
        </FormGrid>
        <PersonnelSummary />
      </FormSection>

      <FormSection title="Kartlar ve süreli belgeler">
        <FormGrid cols={3}>
          <View>
            <TextField name="meal_card_no" label="Yemek kartı no" inputMode="numeric" autoComplete="off" placeholder="Örn. 6036 8190 7668 5328 184" />
            {personnelId ? (
              <MealCardFormLink personnelId={personnelId} />
            ) : (
              <Text className="mt-1.5 text-xs text-muted">Kart kaydedilince teslim formu basılabilir.</Text>
            )}
          </View>
          <TextField name="health_report_until" type="date" label="Sağlık raporu geçerlilik bitişi" hint="Bitişe 6 ay kala her gün uyarı verilir" />
          <TextField name="security_card_until" type="date" label="Güvenlik kimlik kartı geçerlilik bitişi" hint="Bitişe 6 ay kala her gün uyarı verilir" />
        </FormGrid>
      </FormSection>

      <FormSection title="Beden ölçüleri">
        <FormGrid cols={6}>
          <TextField name="height_cm" label="Boy" inputMode="numeric" suffix="cm" maxLength={3} />
          <TextField name="weight_kg" label="Kilo" inputMode="numeric" suffix="kg" maxLength={3} />
          <TextField name="pants_size" label="Pantolon ölçüsü" placeholder="Örn. 42" maxLength={10} />
          <TextField name="shirt_size" label="Gömlek ölçüsü" placeholder="Örn. L" maxLength={10} />
          <TextField name="coat_size" label="Mont ölçüsü" placeholder="Örn. XL" maxLength={10} />
          <TextField name="shoe_size" label="Ayakkabı no" inputMode="numeric" placeholder="Örn. 43" maxLength={10} />
        </FormGrid>
      </FormSection>
    </>
  );
}

const emptyCard = {
  first_name: "", last_name: "", title: "", service_line: "", organization_id: "", hire_date: "", phone: "", email: "", national_id: "", iban: "",
  birth_date: "", birth_place: "", hometown: "", address: "", marital_status: "", height_cm: "", weight_kg: "",
  pants_size: "", shirt_size: "", coat_size: "", shoe_size: "", emergency_phone: "", emergency_contact_name: "",
  meal_card_no: "", health_report_until: "", security_card_until: "",
};

export function PersonnelForm({ lines, orgs, canSensitive, onSaved }: { lines: Option[]; orgs: Option[]; canSensitive: boolean; onSaved?: () => void }) {
  return (
    <Form
      schema={personnelCreateSchema}
      defaultValues={emptyCard}
      action={(v) => eylem<ActionState>("personnel.createPersonnel", v)}
      onSuccess={onSaved}
      className="space-y-6 p-5"
    >
      <View className="gap-6">
        <PersonnelFields lines={lines} orgs={orgs} canSensitive={canSensitive} />
        <View className="flex-row">
          <SubmitButton>Personeli kaydet</SubmitButton>
        </View>
      </View>
    </Form>
  );
}

/** Durum "Ayrıldı" seçilince: ayrılış tarihi (boşsa bugün) ve açıklaması. */
function TerminationFields() {
  const { control } = useFormContext();
  const status = useWatch({ control, name: "status" }) as string | undefined;
  if (status !== "terminated") return null;
  return (
    <>
      <TextField name="termination_date" type="date" label="Ayrılış tarihi" hint="Boş bırakılırsa bugünün tarihi yazılır" />
      <TextareaField name="termination_note" label="Ayrılış açıklaması" rows={2} placeholder="Örn. Kendi isteğiyle ayrıldı" className="sm:col-span-2" />
    </>
  );
}

type Val = string | number | null | undefined;
export type EditablePerson = {
  id: string; status: "active" | "passive" | "terminated"; first_name: string; last_name: string;
  title: Val; service_line: Val; organization_id: Val; hire_date: Val; phone: Val; email: Val; national_id: Val; iban: Val;
  birth_date: Val; birth_place: Val; hometown: Val; address: Val; marital_status: Val; height_cm: Val; weight_kg: Val;
  pants_size: Val; shirt_size: Val; coat_size: Val; shoe_size: Val; emergency_phone: Val; emergency_contact_name: Val;
  meal_card_no: Val; health_report_until: Val; security_card_until: Val; termination_date: Val; termination_note?: Val;
};

export function PersonnelEditForm({
  person, lines, orgs, canSensitive, orgChange, onSaved,
}: { person: EditablePerson; lines: Option[]; orgs: Option[]; canSensitive: boolean; orgChange: OrgChange; onSaved?: () => void }) {
  const s = (v: Val) => (v === null || v === undefined ? "" : String(v));
  return (
    <Form
      schema={personnelEditSchema}
      defaultValues={{
        id: person.id, status: person.status,
        first_name: person.first_name, last_name: person.last_name, title: s(person.title), service_line: s(person.service_line),
        organization_id: s(person.organization_id), hire_date: s(person.hire_date), phone: s(person.phone), email: s(person.email),
        national_id: s(person.national_id), iban: s(person.iban),
        birth_date: s(person.birth_date), birth_place: s(person.birth_place), hometown: s(person.hometown), address: s(person.address),
        marital_status: s(person.marital_status), height_cm: s(person.height_cm), weight_kg: s(person.weight_kg),
        pants_size: s(person.pants_size), shirt_size: s(person.shirt_size), coat_size: s(person.coat_size), shoe_size: s(person.shoe_size),
        emergency_phone: s(person.emergency_phone), emergency_contact_name: s(person.emergency_contact_name),
        meal_card_no: s(person.meal_card_no), health_report_until: s(person.health_report_until), security_card_until: s(person.security_card_until),
        termination_date: s(person.termination_date), termination_note: s(person.termination_note),
      }}
      action={(v) => eylem<ActionState>("personnel.updatePersonnel", v)}
      resetOnSuccess={false}
      onSuccess={onSaved}
      className="space-y-6 p-5"
    >
      <View className="gap-6">
        <PersonnelFields lines={lines} orgs={orgs} canSensitive={canSensitive} edit orgChange={orgChange} personnelId={person.id} />
        <View className="flex-row">
          <SubmitButton>Kartı kaydet</SubmitButton>
        </View>
      </View>
    </Form>
  );
}

/** Personel kartını sil (onaylı). Başarıda action listeye yönlendirir; işlem kaydı varsa hata gösterilir. */
export function DeletePersonnelButton({ id, name }: { id: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <View>
      <ConfirmDialog
        title={`${name} personel kartı silinsin mi?`}
        description="Kart, proje atamaları ve izin bakiyesiyle birlikte kalıcı olarak silinir; geri alınamaz. Puantaj, izin kaydı, vardiya, belge veya maaş kaydı olan personel silinmez; onun durumunu “Ayrıldı” yapın."
        confirmLabel="Kartı sil"
        onConfirm={async () => {
          setBusy(true);
          setError(null);
          try {
            const res = await eylem<ActionState>("personnel.deletePersonnel", { id });
            if (res?.error) setError(res.error);
          } catch (e) {
            if (e instanceof Yonlendirme) git(e.yol);
            else setError(e instanceof Error ? e.message : "Silinemedi.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Pressable
          role="button"
          disabled={busy}
          className="inline-flex h-10 flex-row items-center gap-2 self-start rounded-lg bg-danger-soft px-4 text-sm font-medium text-danger hover:brightness-95 disabled:opacity-50"
        >
          <Ikon icon={busy ? Loader2 : Trash2} className={cn("size-4 text-danger", busy && "animate-spin")} />
          <Text className="text-sm font-medium text-danger">Personel kartını sil</Text>
        </Pressable>
      </ConfirmDialog>
      {error && <Text role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</Text>}
    </View>
  );
}
