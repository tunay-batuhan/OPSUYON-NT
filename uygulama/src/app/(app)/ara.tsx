/**
 * Arama (eski panel src/app/(app)/ara/page.tsx): proje, personel ve belge (RLS). Kutuda Enter → /ara?q=… (eski: NavForm GET).
 * Veri: "ara" loader'ı (src/lib/loaders/operasyon-genel.ts → loadAra).
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, TextInput, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { FileText, FolderKanban, Search, Users } from "lucide-react-native";
import type { AraData } from "@/lib/loaders/operasyon-genel";
import { useKabukGorunur } from "~/components/app-shell";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState, PageHeader, cn } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik } from "~/components/operasyon/ortak";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

/** Arama kutusu (eski: <input name="q" autoFocus>; Enter formu gönderir). */
function AramaKutusu({ q }: { q: string }) {
  const [text, setText] = useState(q);
  // Kabuk gizliyken bağlanırsa autoFocus boşa gider; kabuk görünür olunca odaklanır.
  const gorunur = useKabukGorunur();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (gorunur) input.current?.focus();
  }, [gorunur]);
  return (
    <View className="relative mb-6 max-w-xl">
      <Ikon icon={Search} className="pointer-events-none absolute inset-y-0 left-3.5 z-10 my-auto size-4 text-muted" />
      <TextInput
        ref={input}
        value={text}
        onChangeText={setText}
        autoFocus
        placeholder="En az 2 karakter…"
        aria-label="Arama"
        autoComplete="off"
        onSubmitEditing={() => router.push(`/ara?${new URLSearchParams({ q: text })}` as Href)}
        className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 py-0 text-sm text-fg focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
      />
    </View>
  );
}

function Results({ title, icon, items }: { title: string; icon: ReactNode; items: { id: string; href: string; label: string; sub?: string }[] }) {
  return (
    <Card>
      <CardHeader title={title} description={`${items.length} sonuç`} action={icon} />
      {items.length === 0 ? (
        <Text className="px-5 py-6 text-sm text-muted">Sonuç yok</Text>
      ) : (
        <View role="list" className="divide-y divide-border">
          {items.map((i, n) => (
            <View role="listitem" key={i.id} className={cn(!web && n > 0 && "border-t border-border")}>
              <Bag href={i.href} className="block px-5 py-3 hover:bg-surface-2">
                <Text className="text-sm font-medium text-fg">{i.label}</Text>
                {i.sub && <Text className="block text-xs text-muted">{i.sub}</Text>}
              </Bag>
            </View>
          ))}
        </View>
      )}
    </Card>
  );
}

export default function Ara() {
  useBaslik("Ara");
  const sp = useArama();
  const v = useVeri<AraData>("ara", sp);
  return (
    <Ekran v={v} header>
      {({ user, q, pr, pe, dc }) => (
        <>
          <PageHeader title="Ara" description="Proje, personel ve belge arayın." />
          <AramaKutusu key={q} q={q} />

          {q.length < 2 ? (
            <Card><EmptyState title="Aramaya başlayın" description="Proje adı, personel adı veya belge başlığı yazın." /></Card>
          ) : pr.length + pe.length + dc.length === 0 ? (
            <Card><EmptyState title={`"${q}" için sonuç yok`} /></Card>
          ) : (
            <View className={cn("gap-6", web && "grid lg:grid-cols-3")}>
              <Results title="Projeler" icon={<Ikon icon={FolderKanban} className="size-4 text-muted" />} items={pr.map((p) => ({ id: p.id, href: `/projeler/${p.id}`, label: p.name, sub: p.organizations?.name }))} />
              <Results
                title="Personel"
                icon={<Ikon icon={Users} className="size-4 text-muted" />}
                items={pe.map((p) => ({ id: p.id, href: user.kind === "staff" ? `/merkez/personel/${p.id}` : `/personel/${p.id}`, label: p.full_name, sub: p.title ?? undefined }))}
              />
              <Results title="Belgeler" icon={<Ikon icon={FileText} className="size-4 text-muted" />} items={dc.map((d) => ({ id: d.id, href: `/projeler/${d.project_id}/belgeler`, label: d.title, sub: d.projects?.name }))} />
            </View>
          )}
        </>
      )}
    </Ekran>
  );
}
