/**
 * Yeni tekliflerin varsayılanları ve maliyet tablosu oranları (eski panel src/components/offers/offer-settings-form.tsx;
 * mevcut teklifler değişmez). Aynı şema, aynı server action (offers.saveOfferSettings).
 */
import type { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import type { ActionState } from "@/lib/action-types";
import { COST_PARAM_LABELS, COST_RATE_KEYS } from "@/lib/offer-calc";
import { offerSettingsSchema, type OfferSettingsValues } from "@/lib/schemas-offers";
import { CheckboxField, Form, FormGrid, SubmitButton, TextField, TextareaField } from "~/components/forms/form";
import { cn } from "~/components/ui";
import { eylem } from "~/lib/api";

const web = Platform.OS === "web";

/** Alan grubu (eski: <fieldset className="rounded-xl border …"><legend>): role="group", adı başlık metni. */
function Fieldset({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <View role="group" aria-label={legend} className="rounded-xl border border-border p-4">
      <Text className="mb-2 px-1 text-sm font-semibold text-fg">{legend}</Text>
      {children}
    </View>
  );
}

export function OfferSettingsForm({ defaults }: { defaults: OfferSettingsValues }) {
  return (
    <Form<OfferSettingsValues>
      schema={offerSettingsSchema}
      defaultValues={defaults}
      action={(v) => eylem<ActionState>("offers.saveOfferSettings", v)}
      resetOnSuccess={false}
      className="gap-5 p-5"
    >
      <FormGrid cols={3}>
        <TextField name="fee_per_person" label="OPSUYON kişi başı tutar (aylık)" required inputMode="decimal" suffix="₺" hint="KDV hariç" />
        <TextField name="params.fee_vat" label="OPSUYON bedeli KDV oranı" required inputMode="decimal" suffix="%" hint="OPSUYON bedeline eklenir" />
        <TextField name="profit_pct" label="Şirket kâr payı" required inputMode="decimal" suffix="%" hint="Teklifte ayrıca değiştirilebilir" />
        <TextField name="vat_rate" label="KDV oranı (hizmet faturası)" required inputMode="decimal" suffix="%" />
        <TextField name="validity_days" label="Teklif geçerlilik süresi" required inputMode="numeric" suffix="gün" />
      </FormGrid>
      <TextareaField
        name="services"
        label="Hizmet satırları"
        rows={5}
        hint="Her satıra bir hizmet adı. Yeni teklif bu satırlarla açılır; teklifte satır eklenip silinebilir."
      />
      <Fieldset legend="Fiyata dahil fonlar">
        <Text className="mb-3 text-xs text-muted">
          Yeni teklifte bu kutular işaretli gelir; her teklifte ayrıca değiştirilebilir. İşaretlenmeyen fon PDF&apos;teki şartlarda “fiyata dahil değildir” olarak yazılır.
        </Text>
        <View className={cn("gap-4", web && "grid sm:grid-cols-3")}>
          <View className="gap-3">
            <CheckboxField name="fund_severance" label="Kıdem tazminatı fonu" />
            <TextField name="params.severance_pct" label="Kıdem fon oranı" required inputMode="decimal" suffix="%" hint="Fonun fiyata yansıyan kısmı (ör. 70)" />
          </View>
          <CheckboxField name="fund_leave" label="Yıllık izin fonu" />
          <CheckboxField name="fund_holiday" label="Resmi tatil mesaisi fonu" />
        </View>
      </Fieldset>
      <Fieldset legend="Maliyet tablosu oranları">
        <Text className="mb-3 text-xs text-muted">
          Maliyet karşılaştırma ekranındaki hesap bu oranları kullanır (asgari ücret, SGK, vergi oranları değişince buradan güncelleyin). Kayıtlı teklifler kendi oranlarını korur.
        </Text>
        <FormGrid cols={3}>
          {COST_RATE_KEYS.map((k) => (
            <TextField key={k} name={`params.${k}`} label={COST_PARAM_LABELS[k]} required inputMode="decimal" />
          ))}
        </FormGrid>
      </Fieldset>
      <View className="flex-row">
        <SubmitButton>Varsayılanları kaydet</SubmitButton>
      </View>
    </Form>
  );
}
