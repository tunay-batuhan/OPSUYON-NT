import { Card, CardHeader } from "@/components/ui";
import { DeletePersonnelButton, PersonnelEditForm } from "@/components/forms/admin-forms";
import { formatDate } from "@/lib/format";
import { PanelAccountCard } from "@/components/panel-account";
import { PersonnelAccountCard } from "@/components/personnel-account";
import { loadPersonelKarti } from "@/lib/loaders/merkez";

const marital = { bekar: "Bekar", evli: "Evli" } as const;

/** Personel detayı › Personel kartı sekmesi (başlık ve sekmeler layout.tsx'te). */
export default async function PersonnelCardPage({ params }: PageProps<"/merkez/personel/[id]">) {
  const { id } = await params;
  const { p, priv, sensitive, manage, orgChange, sizes, lines, orgs, account, canManageAccount, panel, grantable, loginUrl } = await loadPersonelKarti({
    params: [id],
    searchParams: new URLSearchParams(),
  });

  const accountCard = (
    <>
      <PersonnelAccountCard
        personnelId={p.id}
        fullName={p.full_name}
        account={account}
        canManage={canManageAccount}
        loginUrl={loginUrl}
        terminated={p.status === "terminated"}
      />
      {canManageAccount && (
        <PanelAccountCard personnelId={p.id} fullName={p.full_name} panel={panel} grantable={grantable} loginUrl={loginUrl} terminated={p.status === "terminated"} />
      )}
    </>
  );

  if (!manage) {
    return (
      <div className="space-y-6">
      <Card>
        <CardHeader title="Bilgiler" />
        <dl className="grid gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-3">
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
        </dl>
      </Card>
      {accountCard}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {accountCard}
      <Card>
        <CardHeader title="Personel kartı" description="Bilgileri düzenleyebilirsiniz. Ayrılan personel için durumu 'Ayrıldı' yapın." />
        <PersonnelEditForm
          person={{ ...p, national_id: priv?.national_id ?? null, iban: priv?.iban ?? null }}
          lines={lines}
          orgs={orgs}
          canSensitive={sensitive}
          orgChange={orgChange}
        />
      </Card>
      <Card>
        <CardHeader title="Kartı sil" description="Puantaj, izin kaydı, vardiya, belge, maaş veya görev kaydı olmayan personel silinebilir; proje atamaları ve izin bakiyesi kartla birlikte silinir." />
        <div className="p-5">
          <DeletePersonnelButton id={p.id} name={p.full_name} />
        </div>
      </Card>
    </div>
  );
}

function Item({ label, value, mono }: { label: string; value?: string | null; mono?: boolean }) {
  return (
    <div>
      <dt className="text-muted">{label}</dt>
      <dd className={"mt-0.5 font-medium " + (mono ? "font-mono" : "")}>{value || "—"}</dd>
    </div>
  );
}
