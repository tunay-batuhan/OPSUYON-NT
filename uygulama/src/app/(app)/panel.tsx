/**
 * Müşteri ana sayfası (eski panel src/app/(app)/panel/page.tsx). Veri: "panel" loader'ı (src/lib/loaders/operasyon-genel.ts
 * → loadPanel: firma adı + pano). Merkez kullanıcısı loader'da /merkez'e yönlendirilir. Pano: merkez ana sayfasıyla ortak
 * Dashboard (~/components/merkez/pano).
 */
import type { PanelData } from "@/lib/loaders/operasyon-genel";
import { PageHeader } from "~/components/ui";
import { Dashboard } from "~/components/merkez/pano";
import { Ekran, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

export default function Panel() {
  useBaslik("Ana Sayfa");
  const v = useVeri<PanelData>("panel");
  return (
    <>
      {/* başlık veriyi beklemez (eski panelde sunucuda hazır gelirdi); firma adı veri gelince */}
      {!v.notFound && <PageHeader eyebrow={v.data?.orgName ?? undefined} title="Ana Sayfa" description="Projeleriniz ve operasyonunuzun anlık özeti." />}
      <Ekran v={v} stats>
        {({ pano }) => <Dashboard data={pano} />}
      </Ekran>
    </>
  );
}
