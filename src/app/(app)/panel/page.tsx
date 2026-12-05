import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { Dashboard } from "@/components/dashboard";
import { loadPanelTemel } from "@/lib/loaders/operasyon-genel";

export const metadata: Metadata = { title: "Ana Sayfa" };

export default async function PanelPage() {
  const { user, orgName } = await loadPanelTemel();
  const org = { name: orgName ?? undefined };

  return (
    <>
      <PageHeader eyebrow={org?.name} title="Ana Sayfa" description="Projeleriniz ve operasyonunuzun anlık özeti." />
      <Dashboard user={user} />
    </>
  );
}
