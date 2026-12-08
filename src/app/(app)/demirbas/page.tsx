import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, Boxes, UserCheck, Wrench } from "lucide-react";
import { Badge, Card, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import { assetCategory, assetStatus, lifeEnd } from "@/lib/schemas-demirbas";
import { loadDemirbaslar } from "@/lib/loaders/operasyon-demirbas";
import { toSearchParams } from "@/lib/loaders/types";
import { MAINTENANCE_SOON_DAYS } from "@/lib/assets";

export const metadata: Metadata = { title: "Demirbaş ve Varlık" };

const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Demirbaş listesi: sayaçlar (tıklanınca süzer), süzgeç, liste. Bakımı geçen kırmızı, yaklaşan turuncu. */
export default async function AssetsPage({ searchParams }: PageProps<"/demirbas">) {
  const sp = await searchParams;
  const { filters: f, multiProject, projectOptions, categoryOptions, statusOptions, counts, rows, total, today } =
    await loadDemirbaslar({ params: [], searchParams: toSearchParams(sp) });
  const soon = addDays(today, MAINTENANCE_SOON_DAYS);

  const href = (extra: Record<string, string>) => {
    const p = new URLSearchParams();
    if (f.projectId) p.set("proje", f.projectId);
    for (const [k, v] of Object.entries(extra)) p.set(k, v);
    const s = p.toString();
    return `/demirbas${s ? `?${s}` : ""}`;
  };
  const counters = [
    { n: counts.all, label: "Demirbaş", hint: "Hurdalar hariç", Icon: Boxes, tone: "blue", to: href({}), active: !f.zimmet && !f.bakim && f.status !== "arizali" },
    { n: counts.assigned, label: "Zimmetli", hint: "Personelde", Icon: UserCheck, tone: "teal", to: href(f.zimmet === "var" ? {} : { zimmet: "var" }), active: f.zimmet === "var" },
    { n: counts.maintenance, label: "Bakımı yaklaşan", hint: `${MAINTENANCE_SOON_DAYS} gün içinde ya da geçmiş`, Icon: Wrench, tone: "amber", to: href(f.bakim ? {} : { bakim: "yaklasan" }), active: Boolean(f.bakim) },
    { n: counts.broken, label: "Arızalı", hint: "Onarım bekliyor", Icon: AlertTriangle, tone: "rose", to: href(f.status === "arizali" ? {} : { durum: "arizali" }), active: f.status === "arizali" },
  ] as const;

  return (
    <Card className="overflow-hidden">
      <div className="grid gap-3 border-b border-border p-4 sm:grid-cols-2 xl:grid-cols-4">
        {counters.map((c) => (
          <Link
            key={c.label}
            href={c.to}
            aria-current={c.active ? "true" : undefined}
            className={cn("flex items-center gap-3 rounded-xl border p-3 hover:bg-surface-2", c.active ? "border-brand bg-brand-soft" : "border-border bg-surface")}
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full" style={{ background: `var(--tone-${c.tone}-soft)`, color: `var(--tone-${c.tone})` }}>
              <c.Icon className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block text-2xl font-bold tabular-nums">{c.n}</span>
              <span className="block font-semibold leading-tight">{c.label}</span>
              <span className="block truncate text-xs text-muted">{c.hint}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="p-4 pb-0">
        <FilterBar
          action="/demirbas"
          fields={[
            ...(multiProject ? [{ name: "proje", label: "Proje", value: f.projectId, all: "Tüm projeler", options: projectOptions }] : []),
            { name: "tur", label: "Türü", value: f.category, all: "Tümü", options: categoryOptions },
            { name: "durum", label: "Durum", value: f.status, all: "Tümü", options: statusOptions },
            { name: "zimmet", label: "Zimmet", value: f.zimmet, all: "Tümü", options: [{ value: "var", label: "Zimmetli" }, { value: "yok", label: "Zimmetsiz" }] },
            { name: "ara", label: "Ara", kind: "text" as const, value: f.q, placeholder: "Ad, demirbaş no, konum…" },
          ]}
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState title="Demirbaş yok" description="Bu süzgece uyan demirbaş kaydı yok." />
      ) : (
        <>
          <Table head={["Demirbaş", "Türü", "Konum", ...(multiProject ? ["Proje"] : []), "Zimmet", "Sonraki bakım", "Ömür sonu", "Durum"]}>
            {rows.map((a) => {
              const s = assetStatus(a.status);
              const end = lifeEnd(a.purchase_date, a.useful_life_years);
              const due = a.next_maintenance_date && a.status !== "hurda" ? (a.next_maintenance_date < today ? "late" : a.next_maintenance_date <= soon ? "soon" : null) : null;
              return (
                <tr key={a.id} className="hover:bg-surface-2">
                  <td className={td}>
                    <Link href={`/demirbas/${a.id}`} className="font-medium text-brand-hover hover:underline">{a.name}</Link>
                    {a.asset_code && <p className="font-mono text-xs text-muted">{a.asset_code}</p>}
                  </td>
                  <td className={cn(td, "text-sm")}>{assetCategory(a.category)}</td>
                  <td className={td}>{a.location ?? <span className="text-muted">—</span>}</td>
                  {multiProject && <td className={cn(td, "text-muted")}>{a.projects?.name}</td>}
                  <td className={td}>
                    {a.personnel ? (
                      <>
                        {a.personnel.full_name}
                        {a.assigned_at && <span className="block text-xs text-muted">{formatDate(a.assigned_at)}</span>}
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className={cn(td, "whitespace-nowrap tabular-nums", due === "late" && "font-semibold text-danger", due === "soon" && "font-semibold text-warning")}>
                    {a.next_maintenance_date ? formatDate(a.next_maintenance_date) : <span className="text-muted">—</span>}
                  </td>
                  <td className={cn(td, "whitespace-nowrap tabular-nums", end && end <= today && "font-semibold text-danger")}>
                    {end ? formatDate(end) : <span className="text-muted">—</span>}
                  </td>
                  <td className={td}><Badge tone={s.tone}>{s.label}</Badge></td>
                </tr>
              );
            })}
          </Table>
          <Pagination path="/demirbas" searchParams={sp} total={total} size={20} />
        </>
      )}
    </Card>
  );
}
