import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, FileDown, PackageX, RotateCcw, Trash2 } from "lucide-react";
import { Badge, Card, CardHeader, Notice, btn } from "@/components/ui";
import { ConfirmSubmit } from "@/components/confirm-dialog";
import { DeliverForm, LostItemForm } from "@/components/lost-items/forms";
import { deleteLostItem, setLostItemStatus } from "@/app/actions/lost-items";
import { formatDateTime } from "@/lib/format";
import { lostStatus } from "@/lib/schemas-kayip";
import { loadKayipKayit } from "@/lib/loaders/operasyon-kayip";

export const metadata: Metadata = { title: "Kayıt · Kayıp ve Buluntu" };

const trDay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
const trTime = (iso: string) => new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

function Item({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-0.5 [overflow-wrap:anywhere]">{value || <span className="text-muted">—</span>}</dd>
    </div>
  );
}

/** Bulunan eşya: fotoğraf ve bilgiler; yetkisi olana teslim, durum, düzenleme ve silme. Tutanak PDF herkese. */
export default async function LostItemPage({ params, searchParams }: PageProps<"/kayip-buluntu/[id]">) {
  const { id } = await params;
  const sp = await searchParams;
  const { item: r, photoUrl, manage, projects, today, me } = await loadKayipKayit(id);
  const s = lostStatus(r.status);

  return (
    <div className="space-y-6">
      <Link href="/kayip-buluntu" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-hover hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> Kayıtlar
      </Link>
      {sp.yeni && r.status === "bekliyor" && <Notice tone="success">Kayıt eklendi. Sahibi gelince aşağıdan “Sahibine teslim et” ile teslim edin.</Notice>}

      <Card>
        <CardHeader
          title={r.item}
          description={r.projects?.name}
          action={<Badge tone={s.tone}>{s.label}</Badge>}
        />
        <div className="flex flex-col gap-6 p-5 sm:flex-row">
          {photoUrl ? (
            <a href={photoUrl} target="_blank" rel="noreferrer" className="shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element -- imzalı Storage adresi */}
              <img src={photoUrl} alt={`${r.item} fotoğrafı`} className="h-56 w-56 rounded-xl border border-border object-cover" />
            </a>
          ) : (
            <div className="grid h-56 w-56 shrink-0 place-items-center rounded-xl border border-dashed border-border text-sm text-muted">Fotoğraf yok</div>
          )}
          <dl className="grid flex-1 content-start gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
            <Item label="Bulunma" value={formatDateTime(r.found_at)} />
            <Item label="Bulunduğu yer" value={r.location} />
            <Item label="Bulan kişi" value={r.found_by} />
            <Item label="Sahibi" value={r.owner_name} />
            {r.status === "teslim_edildi" && (
              <>
                <Item label="Teslim alan" value={[r.receiver_name, r.receiver_phone].filter(Boolean).join(" · ")} />
                <Item label="Teslim" value={[r.delivered_at && formatDateTime(r.delivered_at), r.delivered_by && `Teslim eden: ${r.delivered_by}`].filter(Boolean).join(" · ")} />
              </>
            )}
            {r.note && <div className="sm:col-span-2"><Item label="Not" value={r.note} /></div>}
          </dl>
        </div>
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-4">
          <a href={`/api/kayip-buluntu/${r.id}/tutanak`} target="_blank" rel="noreferrer" className={btn("secondary", "sm")}>
            <FileDown className="size-4" aria-hidden /> Teslim tutanağı (PDF)
          </a>
          {manage && r.status === "bekliyor" && (
            <form action={setLostItemStatus}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="elden_cikarildi" />
              <ConfirmSubmit
                title="Eşya elden çıkarıldı mı?"
                description="Sahibi bulunamayan eşya bağışlandı, imha edildi ya da emniyete teslim edildiyse işaretleyin. Nedenini Not alanına yazabilirsiniz."
                confirmLabel="Elden çıkarıldı"
                tone="warning"
                icon={<PackageX className="size-4" aria-hidden />}
                className={btn("secondary", "sm")}
              >
                Elden çıkarıldı
              </ConfirmSubmit>
            </form>
          )}
          {manage && r.status !== "bekliyor" && (
            <form action={setLostItemStatus}>
              <input type="hidden" name="id" value={r.id} />
              <input type="hidden" name="status" value="bekliyor" />
              <ConfirmSubmit
                title="Teslim bekliyor durumuna alınsın mı?"
                description={r.status === "teslim_edildi" ? "Teslim bilgileri (teslim alan, tarih) silinir." : undefined}
                confirmLabel="Geri al"
                tone="warning"
                icon={<RotateCcw className="size-4" aria-hidden />}
                className={btn("secondary", "sm")}
              >
                Teslim bekliyor durumuna al
              </ConfirmSubmit>
            </form>
          )}
          {manage && (
            <form action={deleteLostItem} className="ml-auto">
              <input type="hidden" name="id" value={r.id} />
              <ConfirmSubmit
                title="Kayıt silinsin mi?"
                description="Kayıt ve fotoğrafı kalıcı olarak silinir."
                items={[r.item]}
                icon={<Trash2 className="size-4" aria-hidden />}
                className={btn("danger", "sm")}
              >
                Sil
              </ConfirmSubmit>
            </form>
          )}
        </div>
      </Card>

      {manage && r.status === "bekliyor" && (
        <Card>
          <CardHeader title="Sahibine teslim et" description="Teslim alanın bilgilerini yazın; ardından teslim tutanağını yazdırıp imzalatın." />
          <DeliverForm id={r.id} ownerName={r.owner_name ?? ""} today={today} me={me} />
        </Card>
      )}

      {manage && (
        <Card>
          <CardHeader title="Kaydı düzenle" />
          <LostItemForm
            projects={projects}
            photoUrl={photoUrl}
            initial={{
              id: r.id, project_id: r.project_id, found_date: trDay(r.found_at), found_time: trTime(r.found_at),
              item: r.item, location: r.location, found_by: r.found_by ?? "", owner_name: r.owner_name ?? "",
              note: r.note ?? "", photo_path: r.photo_path ?? "",
            }}
          />
        </Card>
      )}
    </div>
  );
}
