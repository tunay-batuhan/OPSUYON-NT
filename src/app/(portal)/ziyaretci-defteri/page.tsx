import type { Metadata } from "next";
import Link from "next/link";
import { DoorOpen } from "lucide-react";
import { VisitorDesk } from "@/components/visitors/visitor-desk";
import { cn } from "@/components/ui";
import { loadZiyaretciDefteri } from "@/lib/loaders/portal";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Ziyaretçi defteri" };

/**
 * Güvenlik / danışma personelinin ziyaretçi ve kargo defteri (telefon ya da kulübe tableti). Personel, aktif görevli
 * olduğu Güvenlik / Danışma projelerinde kayıt girer; birden çok proje varsa üstte seçer.
 */
export default async function GuardDeskPage({ searchParams }: PageProps<"/ziyaretci-defteri">) {
  const { project, projects, desk, myPersonnelId, ownDeleteSince } = await loadZiyaretciDefteri({ params: [], searchParams: toSearchParams(await searchParams) });

  if (!project || !desk) {
    return (
      <div className="rounded-2xl border border-dashed border-border bg-surface p-8 text-center">
        <DoorOpen className="mx-auto size-10 text-muted" aria-hidden />
        <p className="mt-3 font-semibold">Ziyaretçi defteri size açık değil</p>
        <p className="mt-1 text-sm text-muted">Defter, Güvenlik ya da Danışma projesinde görevli personele açılır.</p>
      </div>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Ziyaretçi defteri</h1>
      <p className="mt-1 text-sm text-muted">{project.name} · ziyaretçi ve kargo girişlerini buradan kaydedin.</p>
      {projects.length > 1 && (
        <nav aria-label="Proje" className="mt-4 flex flex-wrap gap-2">
          {projects.map((p) => (
            <Link
              key={p.id}
              href={`/ziyaretci-defteri?proje=${p.id}`}
              aria-current={p.id === project.id ? "page" : undefined}
              className={cn("rounded-full border px-4 py-2 text-sm font-semibold", p.id === project.id ? "border-brand bg-brand text-brand-fg" : "border-border bg-surface")}
            >
              {p.name}
            </Link>
          ))}
        </nav>
      )}
      <div className="mt-5">
        <VisitorDesk projectId={project.id} desk={desk} myPersonnelId={myPersonnelId} canDeleteAny={false} ownDeleteSince={ownDeleteSince} />
      </div>
    </>
  );
}
