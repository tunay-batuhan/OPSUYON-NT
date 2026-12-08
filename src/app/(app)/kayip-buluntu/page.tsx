import Link from "next/link";
import type { Metadata } from "next";
import { Camera, PackageCheck, PackageOpen, PackageX } from "lucide-react";
import { Badge, Card, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDateTime } from "@/lib/format";
import { lostStatus } from "@/lib/schemas-kayip";
import { loadKayipBuluntu } from "@/lib/loaders/operasyon-kayip";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Kayıp ve Buluntu" };

/** Bulunan eşyalar: sayaçlar (tıklanınca süzer), süzgeç, liste. Satıra tıklayınca kayıt (fotoğraf, teslim, tutanak). */
export default async function LostFoundPage({ searchParams }: PageProps<"/kayip-buluntu">) {
  const sp = await searchParams;
  const { filters: f, multiProject, projectOptions, statusOptions, counts, rows, total } = await loadKayipBuluntu({ params: [], searchParams: toSearchParams(sp) });

  const href = (status?: string) => {
    const p = new URLSearchParams();
    if (f.projectId) p.set("proje", f.projectId);
    if (status) p.set("durum", status);
    if (f.q) p.set("ara", f.q);
    const s = p.toString();
    return `/kayip-buluntu${s ? `?${s}` : ""}`;
  };
  const counters = [
    { n: counts.waiting, label: "Teslim bekliyor", Icon: PackageOpen, tone: "amber", status: "bekliyor" },
    { n: counts.delivered, label: "Sahibine teslim edildi", Icon: PackageCheck, tone: "emerald", status: "teslim_edildi" },
    { n: counts.disposed, label: "Elden çıkarıldı", Icon: PackageX, tone: "violet", status: "elden_cikarildi" },
  ] as const;

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-3">
        {counters.map((c) => {
          const active = f.status === c.status;
          return (
            <Link
              key={c.status}
              href={href(active ? undefined : c.status)}
              aria-current={active ? "true" : undefined}
              className={cn("flex items-center gap-3 rounded-xl border p-3 hover:bg-surface-2", active ? "border-brand bg-brand-soft" : "border-border bg-surface")}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `var(--tone-${c.tone}-soft)`, color: `var(--tone-${c.tone})` }}>
                <c.Icon className="size-5" aria-hidden />
              </span>
              <span>
                <span className="block text-2xl font-bold tabular-nums">{c.n}</span>
                <span className="block font-semibold leading-tight">{c.label}</span>
              </span>
            </Link>
          );
        })}
      </div>

      <div className="p-4 pb-0">
        <FilterBar
          action="/kayip-buluntu"
          fields={[
            ...(multiProject ? [{ name: "proje", label: "Proje", value: f.projectId, all: "Tüm projeler", options: projectOptions }] : []),
            { name: "durum", label: "Durum", value: f.status, all: "Tümü", options: statusOptions },
            { name: "ara", label: "Ara", kind: "text" as const, value: f.q, placeholder: "Eşya, yer, sahibi, teslim alan…" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Kayıt yok" description="Bu süzgece uyan bulunan eşya kaydı yok." />
      ) : (
        <>
          <Table head={["Bulunma", "Eşya", "Bulunduğu yer", ...(multiProject ? ["Proje"] : []), "Durum", "Teslim alan"]}>
            {rows.map((r) => {
              const s = lostStatus(r.status);
              return (
                <tr key={r.id} className="hover:bg-surface-2">
                  <td className={cn(td, "whitespace-nowrap tabular-nums")}>{formatDateTime(r.found_at)}</td>
                  <td className={td}>
                    <Link href={`/kayip-buluntu/${r.id}`} className="inline-flex items-center gap-1.5 font-medium text-brand-hover hover:underline">
                      {r.photo_path && <Camera className="size-4 shrink-0 text-muted" aria-label="Fotoğraflı" />}
                      {r.item}
                    </Link>
                    {r.owner_name && <p className="text-xs text-muted">Sahibi: {r.owner_name}</p>}
                  </td>
                  <td className={td}>{r.location}</td>
                  {multiProject && <td className={cn(td, "text-muted")}>{r.projects?.name}</td>}
                  <td className={td}><Badge tone={s.tone}>{s.label}</Badge></td>
                  <td className={td}>
                    {r.receiver_name ? (
                      <>
                        {r.receiver_name}
                        {r.delivered_at && <span className="block text-xs text-muted">{formatDateTime(r.delivered_at)}</span>}
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
          <Pagination path="/kayip-buluntu" searchParams={sp} total={total} size={20} />
        </>
      )}
    </Card>
  );
}
