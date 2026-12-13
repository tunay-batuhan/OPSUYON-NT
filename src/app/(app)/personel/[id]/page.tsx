import Link from "next/link";
import type { Metadata } from "next";
import { Check, ChevronLeft, ChevronRight, Minus } from "lucide-react";
import { Card, CardHeader, PageHeader, Table, cn, td, tdNum } from "@/components/ui";
import { DownloadLink } from "@/components/doc-ui";
import { formatDate, formatNumber } from "@/lib/format";
import { PanelAccountCard } from "@/components/panel-account";
import { PersonnelAccountCard } from "@/components/personnel-account";
import { loadPersonnelDetail, type PersonnelDetailData, type PersonnelDoc as Doc } from "@/lib/loaders/personel";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Personel" };

/**
 * Müşteri: bir personelin her şeyi tek sayfada — özlük evrak durumu, yıllık izin, eğitimler,
 * kıyafet ve ekipman, savunma ve ihtarlar. Her bölüm yalnızca modülü açıksa ve hesap yetkiliyse görünür.
 * Doğum tarihi, adres, telefon gibi kişisel bilgiler müşteriye gösterilmez.
 */
export default async function PersonnelDetailPage({ params, searchParams }: PageProps<"/personel/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const { backHref, fullName, description, facts, active, account, canManageAccount, panel, grantable, loginUrl, ozluk, leave, egitim, kiyafet, savunma } =
    await loadPersonnelDetail({ params: [id], searchParams: toSearchParams(sp) });

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={backHref} className="inline-flex items-center gap-1 hover:text-fg">
            <ChevronLeft className="size-4" aria-hidden /> Personel
          </Link>
        }
        title={fullName}
        description={description ?? undefined}
      />

      <Card className="mb-6">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 px-5 py-4 sm:grid-cols-3 lg:grid-cols-6">
          {facts.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="text-[11px] uppercase tracking-wide text-muted">{k}</dt>
              <dd className={cn("mt-0.5 truncate text-sm font-medium", k === "Durum" && (active ? "text-success" : "text-muted"))}>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {(canManageAccount || account) && (
        <div className="mb-6">
          <PersonnelAccountCard
            personnelId={id}
            fullName={fullName}
            account={account}
            canManage={canManageAccount}
            loginUrl={loginUrl}
            terminated={!active}
          />
        </div>
      )}
      {canManageAccount && (
        <div className="mb-6">
          <PanelAccountCard personnelId={id} fullName={fullName} panel={panel} grantable={grantable} loginUrl={loginUrl} terminated={!active} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {ozluk && <OzlukCard id={id} ozluk={ozluk} />}
        {leave && <LeaveCard leave={leave} />}
        {egitim && (
          <DocCard
            title="Eğitimler"
            docs={egitim}
            empty="Bu personel için yüklenmiş eğitim belgesi yok."
            more={{ href: `/egitimler/${id}`, label: "Eğitim sayfası" }}
          />
        )}
        {kiyafet && <DocCard title="Kıyafet ve Ekipman" docs={kiyafet} empty="Kıyafet ve ekipman teslim tutanağı yüklenmemiş." />}
        {savunma && <DocCard title="Savunmalar ve İhtarlar" docs={savunma} empty="Savunma tutanağı veya ihtar yok." />}
      </div>
    </>
  );
}

/** Özlük: hangi evrak türleri yüklü, hangileri eksik; ayrıntı için Özlük Evrakları sayfası. */
function OzlukCard({ id, ozluk }: { id: string; ozluk: NonNullable<PersonnelDetailData["ozluk"]> }) {
  const { items, done } = ozluk;
  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Özlük Evrakları"
        description={items.length ? `${done} / ${items.length} evrak türü yüklü` : "Hesabınızın özlük evraklarını görme yetkisi yok."}
        action={items.length ? <MoreLink href={`/personel/ozluk/${id}`} label="Evrakları aç" /> : undefined}
      />
      {items.length > 0 && (
        <ul className="grid gap-x-6 gap-y-2 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((s) => {
            const { ok } = s;
            return (
              <li key={s.code} className="flex items-center gap-2 text-sm">
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-full", ok ? "bg-success-soft text-success" : "bg-surface-2 text-muted")}>
                  {ok ? <Check className="size-3.5" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
                </span>
                <span className={cn(!ok && "text-muted")}>{s.label}</span>
                <span className="sr-only">{ok ? "yüklü" : "yüklenmemiş"}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Yıllık izin: işe girişten bu yana hak edilen / kullanılan / kalan, bu yılın izin kayıtları ve imzalı izin formları. */
function LeaveCard({ leave }: { leave: NonNullable<PersonnelDetailData["leave"]> }) {
  const { numbers: n, records, docs, year } = leave;
  return (
    <Card>
      <CardHeader title="Yıllık İzin" description={n ? `İşe girişten bu yana toplam; aşağıda ${year} izin kayıtları. Yalnızca yıllık izin bakiyeden düşer; babalık, evlilik gibi yasal izinler düşmez.` : "Bu yıl için izin bakiyesi henüz girilmemiş."} />
      {n && (
        <dl className="grid grid-cols-3 gap-4 border-b border-border px-5 py-4">
          <Stat label="Hak edilen" value={`${formatNumber(n.total)} gün`} />
          <Stat label="Kullanılan" value={`${formatNumber(n.used)} gün`} />
          <Stat label="Kalan" value={`${formatNumber(n.left)} gün`} strong danger={n.left < 0} />
        </dl>
      )}
      {records.length > 0 && (
        <Table head={["İzin türü", "Tarih", "Gün"]} numeric={[2]}>
          {records.map((r) => (
            <tr key={r.id}>
              <td className={td}>
                {r.label}
                {!r.deducts && <p className="text-xs text-muted">Yıllık izinden düşmez</p>}
              </td>
              <td className={cn(td, "whitespace-nowrap")}>{formatDate(r.start_date)}{r.end_date && r.end_date !== r.start_date ? ` – ${formatDate(r.end_date)}` : ""}</td>
              <td className={tdNum}>{formatNumber(r.days)}</td>
            </tr>
          ))}
        </Table>
      )}
      <DocList docs={docs} empty={records.length || n ? "İmzalı izin formu yüklenmemiş." : "İzin kaydı ve izin formu yok."} heading={docs.length ? "İzin formları" : undefined} />
    </Card>
  );
}

function DocCard({ title, docs, empty, more }: { title: string; docs: Doc[]; empty: string; more?: { href: string; label: string } }) {
  return (
    <Card>
      <CardHeader title={title} description={docs.length ? `${docs.length} belge` : undefined} action={more && docs.length > 0 ? <MoreLink {...more} /> : undefined} />
      <DocList docs={docs} empty={empty} />
    </Card>
  );
}

function DocList({ docs, empty, heading }: { docs: Doc[]; empty: string; heading?: string }) {
  if (docs.length === 0) return <p className="px-5 py-5 text-sm text-muted">{empty}</p>;
  return (
    <div className="px-5 py-2">
      {heading && <p className="pt-2 text-[11px] uppercase tracking-wide text-muted">{heading}</p>}
      <ul className="divide-y divide-border">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <span className="block font-medium">{d.title}</span>
              <span className="block text-xs text-muted">{formatDate(d.created_at)}</span>
            </span>
            <DownloadLink id={d.id} title={d.title} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MoreLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand hover:underline">
      {label} <ChevronRight className="size-4" aria-hidden />
    </Link>
  );
}

function Stat({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wide text-muted">{label}</dt>
      <dd className={cn("mt-0.5 text-sm tabular-nums", strong && "font-semibold", danger && "text-danger")}>{value}</dd>
    </div>
  );
}
