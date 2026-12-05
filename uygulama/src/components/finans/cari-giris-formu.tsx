/**
 * Cari Hesap → Fatura girişi / Tahsilat girişi formu (eski panel src/app/(app)/cari-hesap/entry-form.tsx):
 * Firma, tarih, saat, açıklama, tutar ve isteğe bağlı dosya. Tarih ve saat varsayılan olarak şu an (Türkiye saati);
 * loader'dan gelir. Kayıt: firm-ledger.createFirmLedgerEntry.
 */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import { Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { ledgerAmountLabel, ledgerEntrySchema, ledgerFileLabel, type LedgerEntryValues, type LedgerKind } from "@/lib/schemas-ledger";
import { Form, FormGrid, SelectField, TextField, useFormBusy, useFormSubmit } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState, btn, btnText } from "~/components/ui";
import type { CariGirisData } from "@/lib/loaders/finans-cari";
import { eylem } from "~/lib/api";
import { useVeri } from "~/lib/use-veri";
import { FileDrop, discardLedgerUpload, uploadLedgerFile } from "./cari-dosya";
import { TeklifEkran } from "./teklif-ortak";
import { TeklifTarihAlani } from "./teklif-tarih-alani";

/** İsteğe bağlı dosya (fatura PDF'i / görseli ya da dekont): seçilince firmanın klasörüne yüklenir, kayıtla birlikte bağlanır. */
function FileArea({ kind, onBusy }: { kind: LedgerKind; onBusy: (b: boolean) => void }) {
  const { control, getValues, setValue, setError, clearErrors } = useFormContext<LedgerEntryValues>();
  const { errors } = useFormState({ control, name: "file_path" });
  const fileName = useWatch({ control, name: "file_name" }) ?? "";
  const [busy, setBusy] = useState(false);
  const error = errors.file_path?.message;

  const clear = () => {
    const old = getValues("file_path");
    setValue("file_path", "");
    setValue("file_name", "");
    if (old) discardLedgerUpload(old);
  };

  async function onFile(file: File | undefined) {
    clear();
    if (!file) return;
    const org = getValues("organization_id");
    if (!org) return setError("file_path", { message: "Önce firmayı seçin" });
    clearErrors("file_path");
    setBusy(true);
    onBusy(true);
    try {
      const path = await uploadLedgerFile(org, file);
      setValue("file_path", path);
      setValue("file_name", file.name);
    } catch (e) {
      setError("file_path", { message: e instanceof Error ? e.message : "Dosya yüklenemedi" });
    } finally {
      setBusy(false);
      onBusy(false);
    }
  }

  return (
    <FileDrop
      id={`ledger-file-${kind}`}
      label={ledgerFileLabel(kind)}
      hint={kind === "fatura" ? "Fatura PDF'ini ya da fotoğrafını seçin (PDF, JPG, PNG — en fazla 50 MB)" : "Dekontu seçin (PDF, JPG, PNG — en fazla 50 MB)"}
      fileName={fileName}
      busy={busy}
      error={error}
      onFile={(f) => void onFile(f)}
      onClear={() => {
        clear();
        clearErrors("file_path");
      }}
    />
  );
}

function Fields({ kind, firms }: { kind: LedgerKind; firms: { value: string; label: string }[] }) {
  const { getValues, setValue, setError } = useFormContext<LedgerEntryValues>();
  const submit = useFormSubmit();
  const submitting = useFormBusy();
  const [uploading, setUploading] = useState(false);
  const prefix = kind === "fatura" ? "Fatura" : "Tahsilat";
  const busy = submitting || uploading;

  // Dosya seçilen firmanın klasörüne yüklenir; firma değişirse dosya yeniden seçtirilir.
  function onFirm(id: string) {
    const path = getValues("file_path");
    if (path && !path.startsWith(`ledger/${id.toLowerCase()}/`)) {
      setValue("file_path", "");
      setValue("file_name", "");
      discardLedgerUpload(path);
      if (id) setError("file_path", { message: "Firma değişti; dosyayı yeniden seçin" });
    }
  }

  return (
    <>
      <FormGrid cols={6}>
        <SelectField name="organization_id" label="Firma" required searchable options={firms} onValueChange={onFirm} className="sm:col-span-6" />
        <TeklifTarihAlani name="entry_date" label={`${prefix} tarihi`} required className="sm:col-span-3" />
        <TextField name="entry_time" label={`${prefix} saati`} type="time" required className="sm:col-span-3" />
        <TextField name="description" label="Açıklama" maxLength={500} placeholder={kind === "fatura" ? "Örn. Ekim 2026 güvenlik hizmeti" : "Örn. Havale / EFT"} className="sm:col-span-6" />
        <TextField
          name="amount" label={ledgerAmountLabel(kind)} required inputMode="decimal" suffix="₺" placeholder="0,00"
          hint="Kuruş için virgül kullanın (ör. 12.500,75)" className="sm:col-span-3"
        />
        <FileArea kind={kind} onBusy={setUploading} />
      </FormGrid>
      <View className="mt-5 flex flex-row justify-end">
        <Pressable role="button" disabled={busy} aria-disabled={busy} onPress={() => submit?.()} className={btn("primary", "md")}>
          {busy && <Ikon icon={Loader2} className="size-4 animate-spin text-brand-fg" />}
          <Text className={btnText("primary", "md")}>{uploading ? "Dosya yükleniyor…" : kind === "fatura" ? "Faturayı kaydet" : "Tahsilatı kaydet"}</Text>
        </Pressable>
      </View>
    </>
  );
}

export function LedgerEntryForm({
  kind, firms, today, now,
}: { kind: LedgerKind; firms: { value: string; label: string }[]; today: string; now: string }) {
  const [resetKey, setResetKey] = useState(0);
  return (
    <Form<LedgerEntryValues>
      schema={ledgerEntrySchema(kind)}
      defaultValues={{ kind, organization_id: "", entry_date: today, entry_time: now, description: "", amount: "", file_path: "", file_name: "" }}
      action={(v) => eylem<ActionState>("firm-ledger.createFirmLedgerEntry", v)}
      onSuccess={() => setResetKey((k) => k + 1)}
      className="p-5"
    >
      <Fields key={resetKey} kind={kind} firms={firms} />
    </Form>
  );
}

/** Fatura girişi ve Tahsilat girişi ekranlarının ortak gövdesi (eski panel cari-hesap/entry-page.tsx). Veri: "cari-hesap/<sekme>". */
export function CariGirisEkrani({ kind }: { kind: LedgerKind }) {
  const v = useVeri<CariGirisData>(kind === "fatura" ? "cari-hesap/fatura-ekle" : "cari-hesap/tahsilat-ekle");
  const fatura = kind === "fatura";
  return (
    <TeklifEkran v={v} stats={false}>
      {({ firms, today, now }) => (
        <Card>
          <CardHeader
            title={fatura ? "Fatura girişi" : "Tahsilat girişi"}
            description={
              fatura
                ? "Firmayı seçin; fatura tarihi, saati, açıklaması ve genel toplamı girin, isterseniz fatura PDF’ini ya da görselini ekleyin. Fatura firmanın cari bakiyesini artırır."
                : "Firmayı seçin; tahsilat tarihi, saati, açıklaması ve tutarı girin, isterseniz dekontu ekleyin. Tahsilat firmanın cari bakiyesini düşürür."
            }
          />
          {firms.length === 0 ? (
            <EmptyState title="Aktif firma yok" description="Önce Firmalar ekranından bir firma ekleyin." />
          ) : (
            <LedgerEntryForm kind={kind} firms={firms} today={today} now={now} />
          )}
        </Card>
      )}
    </TeklifEkran>
  );
}
