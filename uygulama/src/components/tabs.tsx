/**
 * Sayfa sekmeleri (eski panel src/components/tabs.tsx; her sekme tek iş). Seçili sekme dolu mavi; "Evraklar (14)"
 * gibi sayılar rozet olur. Sığmazsa yatay kayar ama kaydırma çubuğu gösterilmez.
 * Not: eski paneldeki bağlantı bekleme simgesi (useLinkStatus) expo-router'da yok.
 */
import { useEffect, useRef, useState } from "react";
import { Link, usePathname, type Href } from "expo-router";
import { Platform, ScrollView, Text, View, type ScrollViewInstance } from "react-native";
import { LinkPressable } from "./link-pressable";
import { cn } from "./cn";

const web = Platform.OS === "web";

export type TabItem = { href: string; label: string; exact?: boolean };

export function Tabs({ items }: { items: TabItem[] }) {
  const pathname = usePathname();
  const scroll = useRef<ScrollViewInstance>(null);
  // telefonda seçili sekmenin konumu (şerit ekrandan genişse ona kaydırılır)
  const [aktifX, setAktifX] = useState<number | null>(null);
  useEffect(() => {
    if (!web && aktifX != null) scroll.current?.scrollTo({ x: Math.max(0, aktifX - 24), animated: false });
  }, [aktifX]);
  const links = items.map((item) => {
    const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
    const m = item.label.match(/^(.*) \((\d+)\)$/);
    const text = m ? m[1] : item.label;
    return (
      <Link key={item.href} href={item.href as Href} asChild>
        <LinkPressable
          aria-current={active ? "page" : undefined}
          onLayout={!web && active ? (e) => setAktifX(e.nativeEvent.layout.x) : undefined}
          className={cn(
            "inline-flex shrink-0 flex-row items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-[15px] font-semibold transition-colors",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
            active ? "bg-brand text-brand-fg shadow-sm" : "text-muted hover:bg-surface-2 hover:text-fg",
          )}
        >
          <Text className={cn("text-[15px] font-semibold", !web && (active ? "text-brand-fg" : "text-muted"))}>{text}</Text>
          {m && (
            <Text className={cn("rounded-full px-2 py-0.5 text-xs font-bold tabular-nums", active ? "bg-white/20 text-brand-fg" : "bg-surface-2 text-muted")}>
              {m[2]}
            </Text>
          )}
        </LinkPressable>
      </Link>
    );
  });
  const cls = "mb-6 w-fit max-w-full self-start rounded-2xl border border-border bg-surface p-1.5 shadow-card";
  if (web) {
    return (
      <View role="navigation" aria-label="Bölümler" className={cn("no-scrollbar flex flex-row gap-1 overflow-x-auto", cls)}>
        {links}
      </View>
    );
  }
  return (
    <View role="navigation" aria-label="Bölümler" className={cls}>
      {/* yatay ScrollView telefonda dikeyde de büyür (flexGrow 1): sekme şeridi ekranı kaplıyordu */}
      <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        {links}
      </ScrollView>
    </View>
  );
}
