/** Personel detayı › Personel kartı sekmesi (eski panel src/app/(app)/merkez/personel/[id]/page.tsx). Veri: merkez/personel/:id. */
import { Platform, Text, View } from "react-native";
import type { PersonelKarti } from "@/lib/loaders/merkez";
import { formatDate } from "@/lib/format";
import { Card, CardHeader, cn } from "~/components/ui";
import { PersonnelAccountCard } from "~/components/projeler/formlar";
import { PanelAccountCard } from "~/components/projeler/panel-hesabi";
import { DeletePersonnelButton, PersonnelEditForm } from "~/components/merkez/personel-formlari";
import { Ekran, useMerkezVeri, useParca, yenile } from "~/components/merkez/ortak";

const web = Platform.OS === "web";
const marital = { bekar: "Bekar", evli: "Evli" } as const;

export default function PersonnelCardPage() {
  const id = useParca("id");
  const v = useMerkezVeri<PersonelKarti>(`merkez/personel/${id}`);
  return (
    <Ekran v={v}>
      {({ p, priv, sensitive, manage, orgChange, sizes, lines, orgs, account, canManageAccount, loginUrl, panel, grantable }) => {
        const accountCard = (
          <>
            <PersonnelAccountCard
              personnelId={p.id}
              fullName={p.full_name}
              account={account}
              canManage={canManageAccount}
              loginUrl={loginUrl}
              terminated={p.status === "terminated"}
              onChanged={yenile}
            />
            {canManageAccount && (
              <PanelAccountCard
                personnelId={p.id}
                fullName={p.full_name}
                panel={panel}
                grantable={grantable}
                loginUrl={loginUrl}
                terminated={p.status === "terminated"}
                onChanged={yenile}
              />
            )}
          </>
        );

        if (!manage) {
          return (
            <View className="gap-6">
              <Card>
                <CardHeader title="Bilgiler" />
                <View role="list" className={cn("gap-x-6 gap-y-4 p-5 text-sm", web && "grid sm:grid-cols-3")}>
                  <Item label="Telefon" value={p.phone} />
                  <Item label="E-posta" value={p.email} />
                  <Item label="İşe giriş" value={formatDate(p.hire_date)} />
                  {p.status === "terminated" && (
                    <>
                      <Item label="Ayrılış tarihi" value={p.termination_date ? formatDate(p.termination_date) : null} />
                      <Item label="Ayrılış açıklaması" value={p.termination_note} />
                    </>
                  )}
                  <Item label="Doğum tarihi" value={formatDate(p.birth_date)} />
                  <Item label="Doğum yeri" value={p.birth_place} />
                  <Item label="Memleketi" value={p.hometown} />
                  <Item label="Medeni hali" value={p.marital_status ? marital[p.marital_status] : null} />
                  <Item label="Yedek telefon" value={[p.emergency_phone, p.emergency_contact_name].filter(Boolean).join(" — ")} />
                  <Item label="Adres" value={p.address} />
                  <Item label="Boy / kilo" value={[p.height_cm && `${p.height_cm} cm`, p.weight_kg && `${p.weight_kg} kg`].filter(Boolean).join(" · ")} />
                  <Item label="Beden ölçüleri" value={sizes} />
                  <Item label="Yemek kartı no" value={p.meal_card_no} mono />
                  <Item label="Sağlık raporu bitişi" value={p.health_report_until ? formatDate(p.health_report_until) : null} />
                  <Item label="Güvenlik kimlik kartı bitişi" value={p.security_card_until ? formatDate(p.security_card_until) : null} />
                  {sensitive && (
                    <>
                      <Item label="TC kimlik no" value={priv?.national_id} mono />
                      <Item label="IBAN" value={priv?.iban} mono />
                    </>
                  )}
                </View>
              </Card>
              {accountCard}
            </View>
          );
        }

        return (
          <View className="gap-6">
            {accountCard}
            <Card>
              <CardHeader title="Personel kartı" description="Bilgileri düzenleyebilirsiniz. Ayrılan personel için durumu 'Ayrıldı' yapın." />
              <PersonnelEditForm
                key={p.id}
                person={{ ...p, national_id: priv?.national_id ?? null, iban: priv?.iban ?? null }}
                lines={lines}
                orgs={orgs}
                canSensitive={sensitive}
                orgChange={orgChange}
                onSaved={yenile}
              />
            </Card>
            <Card>
              <CardHeader title="Kartı sil" description="Puantaj, izin kaydı, vardiya, belge, maaş veya görev kaydı olmayan personel silinebilir; proje atamaları ve izin bakiyesi kartla birlikte silinir." />
              <View className="p-5">
                <DeletePersonnelButton id={p.id} name={p.full_name} />
              </View>
            </Card>
          </View>
        );
      }}
    </Ekran>
  );
}

/** <dt>/<dd> (erişilebilir roller term / definition). */
function Item({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  return (
    <View>
      <Text role="term" className="text-sm text-muted">{label}</Text>
      <Text role="definition" className={cn("mt-0.5 text-sm font-medium text-fg", mono && "font-mono")}>{value || "—"}</Text>
    </View>
  );
}
