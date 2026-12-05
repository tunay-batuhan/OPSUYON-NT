/** /merkez — eski panel src/app/(app)/merkez/(ana)/page.tsx. Veri: merkez (loadMerkezAna) + merkez/_pano (Dashboard). */
import { Text, View } from "react-native";
import { ArrowRight, Check } from "lucide-react-native";
import type { MerkezAna, Pano } from "@/lib/loaders/merkez";
import { Card, CardHeader, Notice, PageHeader, btn, btnText, cn } from "~/components/ui";
import { Ikon } from "~/components/icon";
import { Dashboard } from "~/components/merkez/pano";
import { Ekran, Lnk, useArama, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

export default function MerkezHome() {
  useBaslik("Ana Sayfa");
  const v = useMerkezVeri<MerkezAna>("merkez", useArama());
  const pano = useMerkezVeri<Pano>("merkez/_pano");
  return (
    <Ekran v={v} header>
      {({ noAccess, steps, allDone, canManageUsers }) => (
        <>
          <PageHeader title="Ana Sayfa" description="Operasyonun anlık özeti." />
          {noAccess && (
            <View className="mb-6"><Notice tone="warning">Bu bölüme erişim yetkiniz bulunmuyor.</Notice></View>
          )}

          {pano.data && <Dashboard data={pano.data} />}

          {!allDone && steps.length > 0 && (
            <Card className="mt-6">
              <CardHeader
                title="Başlangıç adımları"
                description="Bir müşterinin sisteme girebilmesi için sırasıyla: firma → proje → hesap. Hesabı yalnızca merkez açar."
              />
              <View role="list" className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-4">
                {steps.map((s) => (
                  <View role="listitem" key={s.n}>
                    <Lnk
                      href={s.href}
                      className={cn(
                        "group flex h-full flex-col rounded-xl border p-4 transition hover:-translate-y-0.5",
                        s.done ? "border-success/40 bg-success-soft/50" : "border-border bg-surface-2/50 hover:border-brand",
                      )}
                    >
                      <View aria-hidden className={cn("size-8 items-center justify-center rounded-full", s.done ? "bg-success" : "bg-brand-soft")}>
                        {s.done ? <Ikon icon={Check} className="size-4 text-white" /> : <Text className="text-sm font-semibold text-brand">{s.n}</Text>}
                      </View>
                      <Text className="mt-3 font-medium text-fg">{s.title}</Text>
                      <Text className="mt-1 flex-1 text-sm text-muted">{s.text}</Text>
                      <View className="mt-3 flex flex-row items-center gap-1">
                        <Text className="text-sm font-medium text-brand">{s.done ? "Yönet" : "Başla"}</Text>
                        <Ikon icon={ArrowRight} className="size-4 text-brand transition-transform group-hover:translate-x-1" />
                      </View>
                    </Lnk>
                  </View>
                ))}
              </View>
            </Card>
          )}

          {canManageUsers && (
            <Card className="mt-6">
              <View className="flex flex-row flex-wrap items-center justify-between gap-4 p-5">
                <View className="shrink">
                  <Text className="font-semibold text-fg">Müşteriler nasıl giriş yapar?</Text>
                  <Text className="mt-1 max-w-2xl text-sm text-muted">
                    Müşteriler kendileri kayıt olamaz. Siz hesabı açar, kullanıcı adı ve parolayı iletirsiniz; müşteri opsuyon.com ana
                    sayfasındaki tek Giriş Yap düğmesiyle girer; yetkisi olan ekranlar kendiliğinden açılır.
                  </Text>
                </View>
                <Lnk href="/merkez/kullanicilar/musteri-ekle" className={btn("primary", "md")} textClassName={btnText("primary", "md")}>Hesap aç</Lnk>
              </View>
            </Card>
          )}
        </>
      )}
    </Ekran>
  );
}
