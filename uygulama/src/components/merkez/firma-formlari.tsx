/**
 * Firma ve proje formları (eski panel src/components/forms/admin-forms.tsx: OrganizationForm, OrganizationEditForm,
 * LogoField, ProjectCreateForm). Aynı zod şemaları, aynı server action'lar (eylem köprüsü), aynı metinler.
 */
import { createElement, useEffect, useState } from "react";
import { Image, Platform, Pressable, Text, View } from "react-native";
import { File as FsFile } from "expo-file-system";
import { useFormContext, useFormState, useWatch } from "react-hook-form";
import type { ActionState } from "@/lib/action-types";
import { organizationSchema, organizationUpdateSchema, projectCreateSchema } from "@/lib/schemas";
import { Form, FormGrid, SelectField, SubmitButton, TextField } from "~/components/forms/form";
import { apiUrl, eylem } from "~/lib/api";
import { dosyaSec, telefonDosyasiMi } from "~/lib/dosya";
import { btn, btnText, cn } from "~/components/ui";
import { yenile } from "./ortak";

type Option = { value: string; label: string };
const web = Platform.OS === "web";
const LOGO_MAX = 500 * 1024;

/**
 * Firma logosu (PNG/JPG, en fazla 500 KB). Seçilen dosya formun "logo" alanına data URL olarak yazılır; kayıtta yüklenir.
 * Web: <input type="file">. Telefon: sistem dosya seçicisi (dosyaSec); dosya yerelden base64 okunup data URL yapılır.
 */
function LogoField({ current }: { current?: string | null }) {
  const { control, setValue, setError, clearErrors } = useFormContext();
  const value = (useWatch({ control, name: "logo" }) as string) ?? "";
  const [key, setKey] = useState(0);
  const { errors } = useFormState({ control, name: "logo" });
  const error = errors.logo?.message as string | undefined;
  const preview = value.startsWith("data:") ? value : value === "remove" ? null : (current ?? null);
  useEffect(() => {
    setValue("logo", "");
  }, [setValue]);

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setKey((k) => k + 1);
      return setError("logo", { message: "Logo PNG veya JPG olmalı" });
    }
    if (file.size > LOGO_MAX) {
      setKey((k) => k + 1);
      return setError("logo", { message: "Logo en fazla 500 KB olabilir" });
    }
    const yaz = (dataUrl: string) => {
      clearErrors("logo");
      setValue("logo", dataUrl, { shouldDirty: true, shouldValidate: true });
    };
    // telefon: seçilen dosya { uri } (FileReader yok); içerik yerel dosyadan base64 okunur
    if (telefonDosyasiMi(file)) {
      new FsFile(file.uri)
        .base64()
        .then((b64) => yaz(`data:${file.type};base64,${b64}`))
        .catch(() => setError("logo", { message: "Logo okunamadı" }));
      return;
    }
    const r = new FileReader();
    r.onload = () => yaz(String(r.result));
    r.readAsDataURL(file);
  }

  const pick = preview ? "Logoyu değiştir" : "Logo seç";
  return (
    <View className="sm:col-span-2">
      <Text className="mb-1.5 block text-sm font-medium text-fg">Firma logosu</Text>
      <View className="flex flex-row flex-wrap items-center gap-4">
        <View className="h-20 w-44 items-center justify-center overflow-hidden rounded-lg border border-dashed border-border bg-white p-2">
          {preview ? (
            web ? (
              createElement("img", { src: preview, alt: "Firma logosu önizleme", className: "max-h-full max-w-full object-contain" })
            ) : (
              <Image source={{ uri: preview.startsWith("/") ? apiUrl(preview) : preview }} alt="Firma logosu önizleme" aria-label="Firma logosu önizleme" resizeMode="contain" className="h-full w-full" />
            )
          ) : (
            <Text className="text-xs text-muted">Logo yok</Text>
          )}
        </View>
        <View className="gap-1.5">
          {web ? (
            createElement(
              "label",
              { className: btn("secondary", "sm", "cursor-pointer") },
              <Text key="t" className={btnText("secondary", "sm")}>{pick}</Text>,
              createElement("input", {
                key,
                type: "file",
                accept: "image/png,image/jpeg",
                "aria-label": pick,
                className: "sr-only",
                onChange: (e: { target: { files?: FileList | null } }) => onFile(e.target.files?.[0] ?? undefined),
              }),
            )
          ) : (
            <Pressable role="button" onPress={() => void dosyaSec("image/png,image/jpeg").then(onFile)} className={btn("secondary", "sm")}>
              <Text className={btnText("secondary", "sm")}>{pick}</Text>
            </Pressable>
          )}
          {preview && (
            <Pressable
              role="button"
              onPress={() => {
                setValue("logo", current ? "remove" : "", { shouldDirty: true });
                setKey((k) => k + 1);
              }}
              className="block"
            >
              <Text className="text-xs text-muted underline hover:text-fg">Logoyu kaldır</Text>
            </Pressable>
          )}
        </View>
      </View>
      <Text className={cn("mt-1.5 text-xs", error ? "text-danger" : "text-muted")} role={error ? "alert" : undefined}>
        {error ?? "PNG veya JPG, en fazla 500 KB. Personele basılan formların sol üstünde çıkar; şeffaf arka planlı yatay logo en iyi sonucu verir."}
      </Text>
    </View>
  );
}

export function OrganizationForm() {
  return (
    <Form
      schema={organizationSchema}
      defaultValues={{ name: "", legal_name: "", contact_name: "", tax_office: "", tax_no: "", email: "", phone: "", address: "", logo: "" }}
      action={(v) => eylem<ActionState>("projects.createOrganization", v)}
      onSuccess={() => yenile()}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <TextField name="name" label="Firma adı" required placeholder="Örn. Atlas Plaza" />
        <TextField name="legal_name" label="Ticari unvan" placeholder="Örn. Atlas Plaza Yönetimi A.Ş." />
        <TextField name="contact_name" label="Yetkili adı soyadı" required titleCase autoComplete="off" placeholder="Örn. Ahmet Yılmaz" className="sm:col-span-2" />
        <TextField name="tax_office" label="Vergi dairesi" required />
        <TextField name="tax_no" label="Vergi no / TC" required inputMode="numeric" maxLength={11} hint="10 haneli vergi no veya 11 haneli TC kimlik no" />
        <TextField name="email" type="email" label="E-posta" autoComplete="off" placeholder="ornek@firma.com" />
        <TextField name="phone" type="tel" label="Telefon" required placeholder="0532 000 00 00" />
        <TextField name="address" label="Adres" required className="sm:col-span-2" />
        <LogoField />
      </FormGrid>
      <View className="flex-row">
        <SubmitButton>Firmayı kaydet</SubmitButton>
      </View>
    </Form>
  );
}

export type OrgEdit = {
  id: string; name: string; legal_name: string | null; contact_name: string | null; tax_office: string | null; tax_no: string | null;
  address: string | null; phone: string | null; email: string | null; logo_path?: string | null; updated_at?: string;
};

export function OrganizationEditForm({ org }: { org: OrgEdit }) {
  return (
    <Form
      schema={organizationUpdateSchema}
      defaultValues={{
        id: org.id, name: org.name, legal_name: org.legal_name ?? "", contact_name: org.contact_name ?? "", tax_office: org.tax_office ?? "", tax_no: org.tax_no ?? "",
        email: org.email ?? "", phone: org.phone ?? "", address: org.address ?? "", logo: "",
      }}
      action={(v) => eylem<ActionState>("projects.updateOrganization", v)}
      resetOnSuccess={false}
      onSuccess={() => yenile()}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <TextField name="name" label="Firma adı" required />
        <TextField name="legal_name" label="Ticari unvan" />
        <TextField name="contact_name" label="Yetkili adı soyadı" required titleCase autoComplete="off" className="sm:col-span-2" />
        <TextField name="tax_office" label="Vergi dairesi" required />
        <TextField name="tax_no" label="Vergi no / TC" required inputMode="numeric" maxLength={11} />
        <TextField name="email" type="email" label="E-posta" autoComplete="off" />
        <TextField name="phone" type="tel" label="Telefon" required />
        <TextField name="address" label="Adres" required className="sm:col-span-2" />
        <LogoField key={org.logo_path ?? "none"} current={org.logo_path ? `/api/firma-logo/${org.id}?v=${encodeURIComponent(org.logo_path.slice(-12))}` : null} />
      </FormGrid>
      <View className="flex-row">
        <SubmitButton>Değişiklikleri kaydet</SubmitButton>
      </View>
    </Form>
  );
}

/** Bitiş tarihi geçmişse: proje otomatik "Pasif" olur ve müşteri erişimi kapanır. */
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

export function ProjectCreateForm({ orgs, lines, defaultOrg }: { orgs: Option[]; lines: Option[]; defaultOrg?: string }) {
  return (
    <Form
      schema={projectCreateSchema}
      defaultValues={{ organization_id: defaultOrg ?? "", service_line: "", name: "", code: "", address: "", start_date: "", end_date: "" }}
      action={(v) => eylem<ActionState>("projects.createProject", v)}
      className="space-y-4 p-5"
    >
      <FormGrid>
        <SelectField name="organization_id" label="Firma" options={orgs} required />
        <SelectField name="service_line" label="Hizmet alanı" options={lines} required />
        <TextField name="name" label="Proje adı" required titleCase placeholder="Örn. Atlas Plaza Güvenlik" />
        <TextField name="code" label="Proje kodu" hint="İsteğe bağlı; benzersiz olmalı" />
        <TextField name="address" label="Adres" titleCase className="sm:col-span-2" />
        <TextField name="start_date" type="date" label="Başlangıç" />
        <TextField name="end_date" type="date" label="Bitiş" />
        <PastEndDateWarning />
      </FormGrid>
      <Text className="text-xs text-muted">Firmanın mevcut “Firma Yöneticisi” hesaplarına bu projeye erişim otomatik verilir; diğer hesaplara Kullanıcılar sayfasından erişim verin.</Text>
      <View className="flex-row">
        <SubmitButton>Projeyi oluştur</SubmitButton>
      </View>
    </Form>
  );
}
