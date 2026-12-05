/**
 * Devriye QR etiketleri (eski panel src/app/(app)/devriye/noktalar/yazdir/page.tsx; bölüm başlığı/sekme yok):
 * önce projenin "Devriye başlat / bitir" etiketi, sonra aktif noktalar sırayla; `?nokta=<id>` ile tek etiket.
 * Veri: "devriye/noktalar/yazdir" loader'ı (QR SVG'leri sunucuda üretilir).
 * Telefon: "Yazdır" etiketleri kendi başına yeten HTML olarak (etiketHtml; QR'lar gömülü SVG) sistem yazdırma
 * penceresine verir.
 */
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import * as Print from "expo-print";
import { AlertTriangle, ChevronLeft, Printer } from "lucide-react-native";
import type { DevriyeYazdirData, PatrolLabel } from "@/lib/loaders/operasyon-devriye";
import { btn, btnText, cn } from "~/components/ui";
import { Ikon } from "~/components/icon";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { LabelSheets, NoPrint, etiketHtml, web } from "~/components/operasyon/devriye/etiket";
import { useVeri } from "~/lib/use-veri";

/** A4 yatay, 72 nokta/inç (iOS yazdırma görünümü @page'i yok sayar; kâğıt ölçüsü buradan verilir). */
const A4_YATAY = { width: 842, height: 595, orientation: Print.Orientation.landscape, margins: { left: 0, right: 0, top: 0, bottom: 0 } };

/** Telefonda yazdır düğmesi. */
function TelefonYazdir({ sheets }: { sheets: PatrolLabel[][] }) {
  const [busy, setBusy] = useState(false);
  return (
    <Pressable
      role="button"
      disabled={busy}
      onPress={async () => {
        setBusy(true);
        try {
          await Print.printAsync({ html: etiketHtml(sheets), ...A4_YATAY });
        } catch (e) {
          Alert.alert("Yazdırılamadı", e instanceof Error ? e.message : "Lütfen tekrar deneyin.");
        } finally {
          setBusy(false);
        }
      }}
      className={cn(btn("primary", "md"), busy && "opacity-60")}
    >
      <Ikon icon={Printer} className={cn("size-4", btnText("primary", "md"))} />
      <Text className={btnText("primary", "md")}>Yazdır</Text>
    </Pressable>
  );
}

export default function DevriyeEtiketleri() {
  useBaslik("Barkod Etiketleri");
  const v = useVeri<DevriyeYazdirData>("devriye/noktalar/yazdir", useArama());
  return (
    <Ekran v={v}>
      {({ projectId, origin, local, sheets, summary }) => (
        <>
          <NoPrint className="mb-5 flex flex-row flex-wrap items-center justify-between gap-3">
            <Bag href={`/devriye/noktalar/${projectId}`} className="inline-flex flex-row items-center gap-1 text-sm text-muted hover:text-fg">
              <Ikon icon={ChevronLeft} className="size-4 text-muted" />
              <Text className="text-sm text-muted">Projenin noktaları</Text>
            </Bag>
            <View className="text-sm text-muted">
              <Text className="text-sm text-muted">{summary}</Text>
              <Text className="text-sm text-muted">Yazdırırken ölçek %100 ve kenar boşluğu “Yok” seçin; kesik çizgilerden kesin.</Text>
            </View>
            {web ? (
              <Pressable role="button" onPress={() => window.print()} className={btn("primary", "md")}>
                <Ikon icon={Printer} className={cn("size-4", btnText("primary", "md"))} />
                <Text className={btnText("primary", "md")}>Yazdır</Text>
              </Pressable>
            ) : (
              <TelefonYazdir sheets={sheets} />
            )}
          </NoPrint>
          {local && (
            <NoPrint className="mb-5">
              <View role="alert" className="flex flex-row items-start gap-2 rounded-lg bg-warning-soft px-3 py-2.5 text-sm">
                <Ikon icon={AlertTriangle} className="mt-0.5 size-4 shrink-0 text-fg" />
                <Text className="shrink text-sm text-fg">
                  Bu etiketler yerel adresi ({origin}) içeriyor; sahadaki telefonlar açamaz. Sahaya asılacak etiketleri yayındaki siteden yazdırın.
                </Text>
              </View>
            </NoPrint>
          )}
          <LabelSheets sheets={sheets} />
        </>
      )}
    </Ekran>
  );
}
