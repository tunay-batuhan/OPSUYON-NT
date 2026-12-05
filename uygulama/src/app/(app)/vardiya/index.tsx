/** Vardiya Planı (eski panel src/app/(app)/vardiya/page.tsx). Veri: "vardiya" loader'ı (müşteride modül kapalıysa 404). */
import { MONTHS } from "@/lib/format";
import type { VardiyaData } from "@/lib/loaders/operasyon-vardiya";
import { FilterBar, yearOptions } from "~/components/filter-bar";
import { Card, EmptyState, PageHeader } from "~/components/ui";
import { Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { ShiftGrid } from "~/components/operasyon/vardiya/shift-grid";
import { useVeri } from "~/lib/use-veri";

export default function VardiyaEkrani() {
  useBaslik("Vardiya Planı");
  const sp = useArama();
  const v = useVeri<VardiyaData>("vardiya", sp);
  const header = <PageHeader title="Vardiya Planı" description="Personelin aylık vardiya çizelgesi." />;
  return (
    <Ekran v={v} header>
      {(data) => {
        if (!data.project) {
          return (
            <>
              {header}
              <Card><EmptyState title="Görüntülenecek proje yok" /></Card>
            </>
          );
        }
        const { project, projectOptions, year, month, people, types, initial, canEdit, canApply } = data;
        return (
          <>
            {header}
            <FilterBar
              action="/vardiya"
              fields={[
                { name: "proje", label: "Proje", value: project.id, options: projectOptions },
                { name: "ay", label: "Ay", value: String(month), options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m })) },
                { name: "yil", label: "Yıl", value: String(year), options: yearOptions() },
              ]}
            />
            {people.length === 0 ? (
              <Card><EmptyState title="Bu projede bu ay görevli personel yok" description="Personeli proje sayfasından atayın." /></Card>
            ) : (
              <ShiftGrid
                key={`${project.id}-${year}-${month}`}
                projectId={project.id}
                year={year}
                month={month}
                people={people}
                types={types}
                initial={initial}
                canEdit={canEdit}
                canApplyToTimesheet={canApply}
              />
            )}
          </>
        );
      }}
    </Ekran>
  );
}
