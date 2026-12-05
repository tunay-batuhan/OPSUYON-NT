import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Tabs } from "@/components/tabs";
import { Badge, PageHeader, lineColor } from "@/components/ui";
import { loadProjectShell } from "@/lib/loaders/projeler";

const statusLabel = { active: "Aktif", paused: "Duraklatıldı", closed: "Pasif" } as const;
const statusTone = { active: "success", paused: "warning", closed: "neutral" } as const;

export default async function ProjectLayout({ children, params }: LayoutProps<"/projeler/[id]">) {
  const { id } = await params;
  const { project, line, tabs, backHref, backLabel } = await loadProjectShell({ params: [id], searchParams: new URLSearchParams() });

  return (
    <>
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <Link href={backHref} className="hover:text-fg">
              {backLabel}
            </Link>
            <ChevronRight className="size-3.5" aria-hidden />
            <span>{project.organizationName}</span>
          </span>
        }
        title={project.name}
        description={project.address ?? undefined}
        actions={
          <>
            {line && (
              <span
                className="rounded-full px-2.5 py-0.5 text-xs font-medium text-white"
                style={{ background: lineColor(line.code) }}
              >
                {line.name}
              </span>
            )}
            <Badge tone={statusTone[project.status]}>{statusLabel[project.status]}</Badge>
          </>
        }
      />
      <Tabs items={tabs} />
      {children}
    </>
  );
}
