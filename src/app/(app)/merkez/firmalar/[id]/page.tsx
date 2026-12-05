import { Card, CardHeader } from "@/components/ui";
import { OrganizationEditForm } from "@/components/forms/admin-forms";
import { setOrganizationStatus } from "@/app/actions/projects";
import { loadFirma } from "@/lib/loaders/merkez";

/** Firma detayı › Firma bilgileri sekmesi (başlık ve sekmeler layout.tsx'te). */
export default async function OrganizationInfoPage({ params }: PageProps<"/merkez/firmalar/[id]">) {
  const { id } = await params;
  const { org: o, manage } = await loadFirma({ params: [id], searchParams: new URLSearchParams() });

  if (!manage) {
    return (
      <Card>
        <CardHeader title="Firma bilgileri" />
        <dl className="grid gap-4 p-5 text-sm sm:grid-cols-2">
          {([["Yetkili", o.contact_name], ["Vergi dairesi", o.tax_office], ["Vergi no", o.tax_no], ["Telefon", o.phone], ["E-posta", o.email], ["Adres", o.address]] as const).map(([k, v]) => (
            <div key={k}><dt className="text-muted">{k}</dt><dd className="font-medium">{v || "—"}</dd></div>
          ))}
        </dl>
      </Card>
    );
  }
  return (
    <Card>
      <CardHeader
        title="Firma bilgileri"
        description="Yetkili, vergi dairesi, vergi no, adres ve telefon zorunludur."
        action={
          <form action={setOrganizationStatus} className="flex gap-3 text-sm">
            <input type="hidden" name="id" value={o.id} />
            {o.status !== "active" && <button name="status" value="active" className="font-medium text-brand hover:underline">Aktifleştir</button>}
            {o.status === "active" && <button name="status" value="suspended" className="font-medium text-warning hover:underline">Askıya al</button>}
            {o.status !== "archived" && <button name="status" value="archived" className="text-muted hover:underline">Arşivle</button>}
          </form>
        }
      />
      <OrganizationEditForm org={o} />
    </Card>
  );
}
