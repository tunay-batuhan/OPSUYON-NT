import type { Metadata } from "next";
import { Card, CardHeader, EmptyState, Notice } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { RatesRow } from "@/components/payroll/rates-row";
import { loadUcretTanimlari } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Ücret tanımları" };

/**
 * Ücret tanımları: projede görevli (aktif) personelin net maaş, aylık yol, aylık fazla mesai, aylık yemek kartı ve
 * ek ödemesi (hepsi net; maaş, yol, fazla mesai ve yemek kartı eksik gün kadar ÷ 30 orantılı düşer). Yalnızca merkez (payroll.manage) düzenler; müşteri görür.
 */
export default async function PayRatesPage({ searchParams }: PageProps<"/bordrolar/ucretler">) {
  const { staff, editable, projects, orgs, filters: { projectId, orgName, name, missingOnly }, rows, missing } = await loadUcretTanimlari({
    params: [],
    searchParams: toSearchParams(await searchParams),
  });

  return (
    <>
      <FilterBar
        action="/bordrolar/ucretler"
        fields={[
          { name: "proje", label: "Proje", value: projectId, all: "Tüm projeler", options: projects },
          ...(staff ? [{ name: "firma", label: "Firma", value: orgName, all: "Tüm firmalar", options: orgs }] : []),
          { name: "ad", label: "Personel", kind: "text" as const, value: name, placeholder: "Ad soyad…" },
          { name: "durum", label: "Tanım", value: missingOnly ? "eksik" : "", all: "Tümü", options: [{ value: "eksik", label: "Tanımı olmayanlar" }] },
        ]}
      />
      <div className="space-y-4">
        {!editable && <Notice tone="brand">Ücret tanımlarını merkez girer; değişiklik için merkezle iletişime geçin.</Notice>}
        <Card>
          <CardHeader
            title={`${rows.length} personel`}
            description={missing ? `${missing} personelin ücret tanımı yok; bordroda tutarları 0 hesaplanır.` : "Tutarların hepsi aylık ve nettir. Değişiklik taslak bordrolara hemen yansır; onaylı bordrolar değişmez."}
          />
          {rows.length === 0 ? (
            <EmptyState title="Personel bulunamadı" description="Seçilen projelerde görevli (aktif) personel yok ya da filtreye uyan yok." />
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-2/60 text-xs uppercase tracking-wide text-muted">
                    <th className="px-4 py-3 text-left font-medium">Personel</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Net maaş</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Yol (aylık)</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Destek</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Ticket</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">F. mesai</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">Ek ödeme</th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">BES</th>
                    {editable && <th className="px-4 py-3"><span className="sr-only">Düzenle</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((r) => <RatesRow key={`${r.personnel_id}-${r.rates?.updated_at ?? "yok"}`} row={r} editable={editable} />)}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
