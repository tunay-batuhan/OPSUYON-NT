import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, FileDown, Trash2 } from "lucide-react";
import { Badge, Card, CardHeader, Notice, btn } from "@/components/ui";
import { ConfirmSubmit } from "@/components/confirm-dialog";
import { AssetForm } from "@/components/assets/forms";
import { deleteAsset } from "@/app/actions/assets";
import { formatDate } from "@/lib/format";
import { assetCategory, assetStatus, lifeEnd } from "@/lib/schemas-demirbas";
import { loadDemirbas } from "@/lib/loaders/operasyon-demirbas";

export const metadata: Metadata = { title: "Demirbaş" };

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere]">{value || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

/** Demirbaş: bilgiler, zimmet tutanağı (zimmetliyse); yetkisi olana düzenleme ve silme. */
export default async function AssetPage({ params, searchParams }: PageProps<"/demirbas/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { asset: a, manage, projects, personnel, today } = await loadDemirbas(id);
  const s = assetStatus(a.status);
  const end = lifeEnd(a.purchase_date, a.useful_life_years);
  const s0 = (v: string | number | null) => (v === null ? "" : String(v));

  return (
    <div className="space-y-6">
      <Link href="/demirbas" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-hover hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Demirbaşlar
      </Link>
      {sp.yeni && <Notice tone="success">Demirbaş eklendi.</Notice>}

      <Card>
        <CardHeader title={a.name} description={a.projects?.name} action={<Badge tone={s.tone}>{s.label}</Badge>} />
        <dl className="grid gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-3">
          <Item label="Türü" value={assetCategory(a.category)} />
          <Item label="Demirbaş / seri no" value={a.asset_code && <span className="font-mono">{a.asset_code}</span>} />
          <Item label="Konum" value={a.location} />
          <Item label="Zimmetli personel" value={a.personnel && [a.personnel.full_name, a.assigned_at && `${formatDate(a.assigned_at)} tarihinden beri`].filter(Boolean).join(" · ")} />
          <Item label="Alış / giriş" value={a.purchase_date && formatDate(a.purchase_date)} />
          <Item
            label="Kullanım ömrü"
            value={a.useful_life_years && (
              <>
                {a.useful_life_years} yıl
                {end && <span className={end <= today ? "font-semibold text-danger" : "text-muted"}> · {end <= today ? "doldu" : "bitiş"} {formatDate(end)}</span>}
              </>
            )}
          />
          <Item label="Son bakım" value={a.last_maintenance_date && formatDate(a.last_maintenance_date)} />
          <Item
            label="Sonraki bakım"
            value={a.next_maintenance_date && <span className={a.next_maintenance_date < today && a.status !== "hurda" ? "font-semibold text-danger" : undefined}>{formatDate(a.next_maintenance_date)}</span>}
          />
          {a.note && <div className="sm:col-span-3"><Item label="Not" value={a.note} /></div>}
        </dl>
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-4">
          {a.personnel && (
            <a href={`/api/demirbas/${a.id}/zimmet`} target="_blank" rel="noreferrer" className={btn("secondary", "sm")}>
              <FileDown className="size-4" aria-hidden /> Zimmet tutanağı (PDF)
            </a>
          )}
          {manage && (
            <form action={deleteAsset} className="ml-auto">
              <input type="hidden" name="id" value={a.id} />
              <ConfirmSubmit
                title="Demirbaş silinsin mi?"
                description="Yanlış girilen kaydı silin. Kullanımdan kalkan demirbaş için durumu “Hurda / kayıttan düştü” yapmanız önerilir; geçmiş korunur."
                items={[a.name]}
                icon={<Trash2 className="size-4" aria-hidden />}
                className={btn("danger", "sm")}
              >
                Sil
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </Card>

      {manage && (
        <Card>
          <CardHeader title="Düzenle" />
          <AssetForm
            projects={projects}
            personnel={personnel}
            initial={{
              id: a.id, project_id: a.project_id, name: a.name, category: a.category, asset_code: s0(a.asset_code), location: s0(a.location),
              personnel_id: s0(a.personnel_id), assigned_at: s0(a.assigned_at), purchase_date: s0(a.purchase_date),
              useful_life_years: s0(a.useful_life_years), last_maintenance_date: s0(a.last_maintenance_date),
              next_maintenance_date: s0(a.next_maintenance_date), status: a.status, note: s0(a.note),
            }}
          />
        </Card>
      )}
    </div>
  );
}
