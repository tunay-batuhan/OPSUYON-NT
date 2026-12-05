import Link from "next/link";
import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Table, cn, td } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { fmtDateTime } from "@/lib/patrol";
import { loadDevriyeNoktalar } from "@/lib/loaders/operasyon-devriye";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Devriye Noktaları" };

const PATH = "/devriye/noktalar";

/**
 * Merkez: devriye yapılabilen projeler. Her satır projenin nokta sayısını, PIN durumunu ve son okutmayı gösterir;
 * proje açılınca noktalar (ekle, adlandır, sırala, etiket), PIN ve konumlar tek ekranda yönetilir.
 */
export default async function PatrolProjectsPage({ searchParams }: PageProps<"/devriye/noktalar">) {
  const { showFilter, araValue, ara, rows } = await loadDevriyeNoktalar({ params: [], searchParams: toSearchParams(await searchParams) });

  return (
    <>
      {showFilter && <FilterBar action={PATH} fields={[{ name: "ara", label: "Proje", kind: "text", value: araValue || undefined, placeholder: "Proje veya firma adı…" }]} />}
      <Card>
        <CardHeader title={`${rows.length} proje`} description="Bir projeyi açın: noktalarını ekleyip adlandırın, başlat / bitir etiketiyle birlikte etiketlerini yazdırın ve projeye PIN verin (PIN yalnızca devriye başlatılırken sorulur)." />
        {rows.length === 0 ? (
          <EmptyState
            title={ara ? "Aramaya uyan proje yok" : "Devriye için uygun proje yok"}
            description={ara ? undefined : "Devriye; aktif Güvenlik, Danışma ve Tesis Yönetimi projelerinde kullanılır. Pasif projeler burada görünmez."}
          />
        ) : (
          <Table head={["Proje", "Firma", "Noktalar", "PIN", "Son okutma", ""]}>
            {rows.map((p) => {
              const { active: a, passive: ps, pin, last, href } = p;
              return (
                <tr key={p.id} className="group">
                  <td className={cn(td, "font-medium")}>
                    <Link href={href} className="hover:text-brand hover:underline">{p.name}</Link>
                    {p.status === "paused" && <span className="ml-2"><Badge tone="warning">Duraklatıldı</Badge></span>}
                  </td>
                  <td className={cn(td, "text-muted")}>{p.orgName ?? "—"}</td>
                  <td className={td}>
                    {a + ps === 0 ? (
                      <span className="text-muted">Nokta yok</span>
                    ) : (
                      <span className="tabular-nums">
                        {a} aktif{ps > 0 && <span className="text-muted"> · {ps} pasif</span>}
                      </span>
                    )}
                  </td>
                  <td className={td}>
                    {pin ? <span className="font-mono font-semibold tracking-[0.25em] tabular-nums">{pin}</span> : <Badge tone="warning">PIN yok</Badge>}
                  </td>
                  <td className={cn(td, "whitespace-nowrap tabular-nums", !last && "text-muted")}>{last ? fmtDateTime(last) : "—"}</td>
                  <td className={cn(td, "text-right")}>
                    <Link href={href} className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft">
                      Noktaları yönet <ChevronRight className="size-4" aria-hidden />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </>
  );
}
