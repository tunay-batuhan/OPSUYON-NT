import Link from "next/link";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { AssignForm } from "@/components/forms/admin-forms";
import { FilterBar } from "@/components/filter-bar";
import { Pagination } from "@/components/pagination";
import { EndAssignmentButton } from "@/components/end-assignment-button";
import { formatDate } from "@/lib/format";
import { loadProjectPersonnel } from "@/lib/loaders/projeler";
import { toSearchParams } from "@/lib/loaders/types";

export default async function ProjectPersonnel({ params, searchParams }: PageProps<"/projeler/[id]/personel">) {
  const { id } = await params;
  const sp = await searchParams;
  const { path, filter, ad, filters, total, activeCount, leftCount, rows, manage, firmName, candidates, elsewhere } = await loadProjectPersonnel({
    params: [id],
    searchParams: toSearchParams(sp),
  });

  return (
    <div className="space-y-6">
      {manage && (
        <Card>
          <CardHeader title="Personel ata" description="Bu projenin firmasının kadrosundaki (veya henüz bir firmaya bağlanmamış) personeli görevlendirin." />
          <AssignForm projectId={id} candidates={candidates} />
          <p className="-mt-2 px-5 pb-4 text-xs text-muted">
            Listede yalnızca {firmName ? <>bu projenin firmasının (<span className="font-medium">{firmName}</span>)</> : "bu projenin firmasının"} kadrosundaki
            ve henüz bir firmaya bağlanmamış personel çıkar. Başka bir firmanın personeli doğrudan atanamaz: önce eski görevinden alınır, sonra Süper Yönetici personel kartından
            “Çalıştığı firma”yı bu firma yapar. Firmasız personel ilk atamada bu firmanın kadrosuna geçer.
          </p>
          <div className="border-t border-border px-5 py-4 text-sm">
            <p className="font-medium">Bir personel aynı anda yalnızca 1 projede görevli olabilir.</p>
            <p className="mt-0.5 text-muted">
              {elsewhere.length === 0
                ? "Bu firmanın kadrosunda başka bir projede görevli personel yok; boştaki kadronun tamamı yukarıdaki listede."
                : "Aşağıdakiler başka bir projede görevli olduğu için listede yok. Bu projeye almak için önce o projeden çıkarın (o projenin Personel sekmesinde ya da personel kartının Proje görevlendirmeleri sekmesinde \"Görevden al\")."}
            </p>
            {elsewhere.length > 0 && (
              <ul className="mt-2 list-disc space-y-0.5 pl-5">
                {elsewhere.map((p) => (
                  <li key={p.id}><span className="font-medium">{p.full_name}</span> <span className="text-muted">— {p.project}</span></li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      )}

      <div>
        <FilterBar action={path} fields={[{ name: "ad", label: "Ad soyad", kind: "text", value: ad, placeholder: "Personel ara…" }]}>
          <input type="hidden" name="durum" value={filter} />
        </FilterBar>
        <Card>
          <CardHeader
            title="Proje personeli"
            description={`${activeCount} aktif · ${leftCount} ayrılan`}
            action={
              <div className="flex gap-1.5" role="group" aria-label="Durum filtresi">
                {filters.map((f) => (
                  <Link
                    key={f.key}
                    href={f.href}
                    aria-current={filter === f.key ? "true" : undefined}
                    className={cn("rounded-full border px-3 py-1 text-sm", filter === f.key ? "border-brand bg-brand-soft text-brand" : "border-border text-muted hover:text-fg")}
                  >
                    {f.label}
                  </Link>
                ))}
              </div>
            }
          />
          {rows.length === 0 ? (
            <EmptyState
              title={
                ad ? "Aramaya uyan personel yok"
                  : filter === "aktif" ? "Bu projede aktif personel yok" : filter === "ayrildi" ? "Ayrılan personel yok" : "Bu projeye atanmış personel yok"
              }
            />
          ) : (
            <Table head={["Personel", "Ünvan / görev", "Başlangıç", "Bitiş", "Durum", manage ? "" : null].filter((h) => h !== null)}>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className={td}>
                    <p className="font-medium">
                      {manage && r.personnel ? (
                        <Link href={`/merkez/personel/${r.personnel.id}`} className="hover:text-brand">
                          {r.personnel.full_name}
                        </Link>
                      ) : (
                        r.personnel?.full_name
                      )}
                    </p>
                  </td>
                  <td className={td}>{r.position ?? r.personnel?.title ?? "—"}</td>
                  <td className={td}>{formatDate(r.start_date)}</td>
                  <td className={td}>{formatDate(r.end_date)}</td>
                  <td className={td}>
                    <Badge tone={r.end_date ? "neutral" : "success"}>{r.end_date ? "Ayrıldı" : "Aktif"}</Badge>
                  </td>
                  {manage && (
                    <td className={td}>
                      <EndAssignmentButton
                        id={r.id}
                        name={r.personnel?.full_name ?? "Bu personel"}
                        ended={Boolean(r.end_date)}
                        upcoming={r.upcoming}
                        startLabel={formatDate(r.start_date)}
                      />
                    </td>
                  )}
                </tr>
              ))}
            </Table>
          )}
          <Pagination path={path} searchParams={sp} total={total} />
        </Card>
      </div>
    </div>
  );
}
