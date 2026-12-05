import type { Metadata } from "next";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { FilterBar, yearOptions } from "@/components/filter-bar";
import { MONTHS } from "@/lib/format";
import { loadVardiya } from "@/lib/loaders/operasyon-vardiya";
import { toSearchParams } from "@/lib/loaders/types";
import { ShiftGrid } from "./shift-grid";

export const metadata: Metadata = { title: "Vardiya Planı" };

export default async function ShiftsPage({ searchParams }: PageProps<"/vardiya">) {
  const sp = await searchParams;
  const data = await loadVardiya({ params: [], searchParams: toSearchParams(sp) });

  const header = <PageHeader title="Vardiya Planı" description="Personelin aylık vardiya çizelgesi." />;
  if (!data.project) {
    return (
      <>
        {header}
        <Card><EmptyState title="Görüntülenecek proje yok" /></Card>
      </>
    );
  }

  const { project, projectOptions, year, month, people: peopleList, types, initial, canEdit, canApply } = data;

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
      {peopleList.length === 0 ? (
        <Card><EmptyState title="Bu projede bu ay görevli personel yok" description="Personeli proje sayfasından atayın." /></Card>
      ) : (
        <ShiftGrid
          key={`${project.id}-${year}-${month}`}
          projectId={project.id}
          year={year}
          month={month}
          people={peopleList}
          types={types}
          initial={initial}
          canEdit={canEdit}
          canApplyToTimesheet={canApply}
        />
      )}
    </>
  );
}
