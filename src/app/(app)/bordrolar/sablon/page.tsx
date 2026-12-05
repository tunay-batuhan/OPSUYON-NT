import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { TemplateEditor } from "@/components/payroll/template-editor";
import { loadBordroSablonu } from "@/lib/loaders/finans";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Bordro şablonu" };

/**
 * Bordro şablonu (yalnızca merkez, payroll.manage): maaş tablosunun sütunları ve formülleri. "Varsayılan" şablon özel
 * şablonu olmayan tüm projelerde geçerlidir; bir proje seçilirse o projeye özel şablon kaydedilir.
 */
export default async function PayrollTemplatePage({ searchParams }: PageProps<"/bordrolar/sablon">) {
  const { projects, searchable, project, columns, source } = await loadBordroSablonu({ params: [], searchParams: toSearchParams(await searchParams) });
  return (
    <>
      <FilterBar
        action="/bordrolar/sablon"
        fields={[
          {
            name: "proje", label: "Şablon", value: project?.id, all: "Varsayılan (tüm projeler)",
            options: projects, searchable,
          },
        ]}
      />
      <Card>
        <CardHeader title="Maaş tablosu sütunları ve formüller" description="Sütun ekleyin, sırasını değiştirin, formülleri düzenleyin. Kaydedilen şablon yeni başlatılan dönemlerde kullanılır; açık taslakta “Şablonu yenile”ye basın." />
        <TemplateEditor key={project?.id ?? "varsayilan"} projectId={project?.id ?? null} projectName={project?.name ?? null} initial={columns} source={source} />
      </Card>
    </>
  );
}
