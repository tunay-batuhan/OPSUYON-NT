/**
 * Müşteri ekranları (eski panel …/yetkiler/musteri-ekranlari/page.tsx): müşteri panelinde hangi ekranların BULUNDUĞUNU
 * belirler; tüm müşteriler için tek açma/kapama (modules.setModuleEnabled). Veri: merkez/yetkiler/musteri-ekranlari.
 */
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { MusteriEkranlari } from "@/lib/loaders/merkez";
import { Badge, Card, CardHeader, Notice, cn } from "~/components/ui";
import { eylem, form } from "~/lib/api";
import { Ekran, useBaslik, useMerkezVeri, yenile } from "~/components/merkez/ortak";

type Mod = MusteriEkranlari["groups"][number]["list"][number];

/** Eski: <form action={setModuleEnabled}><button role="switch" aria-checked …/></form> */
function ModuleSwitch({ m }: { m: Mod }) {
  const [busy, setBusy] = useState(false);
  return (
    <View className="flex flex-row items-center gap-3">
      <Badge tone={m.enabled ? "success" : "neutral"}>{m.enabled ? "Açık" : "Kapalı"}</Badge>
      <Pressable
        role="switch"
        aria-checked={m.enabled}
        aria-label={`${m.name} ${m.enabled ? "kapat" : "aç"}`}
        disabled={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await eylem("modules.setModuleEnabled", form({ code: m.code, enabled: m.enabled ? "0" : "1" }));
            yenile();
          } finally {
            setBusy(false);
          }
        }}
        className={cn("relative h-6 w-11 rounded-full transition-colors", m.enabled ? "bg-success" : "bg-border")}
      >
        <View className={cn("absolute top-0.5 size-5 rounded-full bg-white shadow transition-all", m.enabled ? "left-[1.375rem]" : "left-0.5")} />
      </Pressable>
    </View>
  );
}

export default function ModulesPage() {
  useBaslik("Müşteri ekranları");
  const v = useMerkezVeri<MusteriEkranlari>("merkez/yetkiler/musteri-ekranlari");
  return (
    <Ekran v={v}>
      {({ groups }) => (
        <>
          <View className="mb-5">
            <Notice tone="brand">
              <Text className="text-sm text-brand">
                Buradaki düğmeler <Text className="font-semibold">tüm müşteriler</Text> için geçerlidir: kapalı ekranı rolü ne olursa olsun hiçbir müşteri görmez.
                Açık bir ekranı kimin göreceğini ise kişinin projedeki rolü belirler (Müşteri rolleri sekmesi). Merkez tarafı her zaman tüm ekranlara erişir.
              </Text>
            </Notice>
          </View>
          <View className="space-y-6">
            {groups.map((g) => (
              <Card key={g.title}>
                <CardHeader title={g.title} description={g.hint} />
                <View role="list" className="divide-y divide-border">
                  {g.list.map((m) => (
                    <View role="listitem" key={m.code} className="flex flex-row flex-wrap items-center justify-between gap-4 px-5 py-3.5">
                      <View className="min-w-0 shrink">
                        <Text className="font-medium text-fg">{m.name}</Text>
                        {m.description && <Text className="text-sm text-muted">{m.description}</Text>}
                      </View>
                      {m.implemented ? <ModuleSwitch m={m} /> : <Badge tone="warning">Planlandı</Badge>}
                    </View>
                  ))}
                </View>
              </Card>
            ))}
          </View>
        </>
      )}
    </Ekran>
  );
}
