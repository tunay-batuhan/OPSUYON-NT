/**
 * Lacivert yan menü / mobil çekmece menüsü (eski panel src/components/nav.tsx). Öğeler kabuk loader'ından gelir
 * (src/lib/loaders/kabuk.ts → menuFor). Etkin öğede aria-current="page".
 * Not: eski paneldeki bağlantı bekleme simgesi (useLinkStatus) expo-router'da yok; görünmez yer tutucusu da çizilmez.
 */
import { Fragment, useState } from "react";
import { Link, usePathname, type Href } from "expo-router";
import { Platform, Pressable, Text, View } from "react-native";
import { LinkPressable } from "./link-pressable";
import {
  Armchair, Banknote, BarChart3, Bell, BookOpen, Building2, Calculator, DoorOpen, CalendarClock, CalendarOff, CalendarCheck, ChevronDown, ClipboardCheck, ClipboardList,
  FileSignature, FileStack, FolderKanban, Gavel, GraduationCap, History, Home, Inbox, MessageSquare, PackageSearch, Receipt, Route, ShieldAlert, Siren, SlidersHorizontal, UserCog, UserRound, Users,
  type LucideIcon,
} from "lucide-react-native";
import { cn } from "./cn";
import { Ikon } from "./icon";
import { UstMetin } from "~/components/ust-metin";

export const navIcons: Record<string, LucideIcon> = {
  home: Home,
  projects: FolderKanban,
  personnel: Users,
  timesheets: CalendarCheck,
  shifts: CalendarClock,
  leaves: CalendarOff,
  contracts: FileSignature,
  payroll: Banknote,
  invoices: Receipt,
  ledger: BookOpen,
  reports: BarChart3,
  messages: MessageSquare,
  organizations: Building2,
  users: UserCog,
  audit: History,
  bell: Bell,
  profile: UserRound,
  inspections: ClipboardCheck,
  modules: SlidersHorizontal,
  forms: FileStack,
  risk: ShieldAlert,
  patrol: Route,
  training: GraduationCap,
  defense: Gavel,
  inbox: Inbox,
  tasks: ClipboardList,
  visitors: DoorOpen,
  offers: Calculator,
  lostfound: PackageSearch,
  assets: Armchair,
  emergency: Siren,
};

export type NavChild = { href: string; label: string; exact?: boolean };
export type NavItem = {
  href: string;
  label: string;
  icon: keyof typeof navIcons;
  exact?: boolean;
  group?: string;
  /** Extra path prefixes that also mark this item active. */
  match?: string[];
  /** Alt menü (tıklayınca açılır). */
  children?: NavChild[];
  /** Etiketin yanında küçük rozet (örn. "Demo": henüz onaylanmamış bölüm). */
  badge?: string;
};

export function isActive(pathname: string, item: Pick<NavItem, "href" | "exact" | "match">) {
  if (item.exact) return pathname === item.href;
  return [item.href, ...(item.match ?? [])].some((p) => pathname === p || pathname.startsWith(p + "/"));
}

const linkCls = (active: boolean) =>
  cn(
    "flex flex-row items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
    active
      ? "bg-[var(--side-active)] text-[color:var(--side-active-fg)] shadow-sm"
      : "text-[color:var(--side-fg)] hover:bg-[var(--side-hover)] hover:text-[color:var(--side-fg-strong)]",
  );
const web = Platform.OS === "web";
/**
 * Metin sınıfı. Web'de renk bağlantıdan miras gelir (üzerine gelince rengi eski paneldeki gibi bağlantıyla değişir);
 * telefonda metin rengi Text'e verilir.
 */
const linkText = (active: boolean, extra?: string | false) =>
  cn("text-sm font-medium", !web && (active ? "text-[color:var(--side-active-fg)]" : "text-[color:var(--side-fg)]"), !web && extra);

function Badge({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <UstMetin className="rounded-full bg-[var(--tone-amber)] px-1.5 py-px text-[10px] font-bold uppercase leading-4 tracking-wide text-white">
      {text}
    </UstMetin>
  );
}

function NavGroup({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const pathname = usePathname();
  const Icon = navIcons[item.icon] ?? Home;
  const children = item.children ?? [];
  const childActive = children.some((c) => isActive(pathname, c));
  const parentActive = isActive(pathname, item) && !childActive;
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? (childActive || parentActive);

  return (
    <View>
      <View className="flex flex-row items-stretch gap-1">
        <Link href={item.href as Href} onPress={onNavigate} asChild>
          <LinkPressable
            aria-current={parentActive ? "page" : undefined}
            className={cn(linkCls(parentActive), "flex-1", childActive && "text-[color:var(--side-fg-strong)]")}
          >
            <Ikon icon={Icon} className={cn("size-[18px] shrink-0", !web && linkText(parentActive))} />
            <Text className={linkText(parentActive, childActive && "text-[color:var(--side-fg-strong)]")}>{item.label}</Text>
            <Badge text={item.badge} />
          </LinkPressable>
        </Link>
        <Pressable
          role="button"
          onPress={() => setManual(!open)}
          aria-expanded={open}
          aria-label={`${item.label} alt menüsü`}
          className="flex w-9 items-center justify-center rounded-lg text-[color:var(--side-fg)] hover:bg-[var(--side-hover)] hover:text-white"
        >
          <Ikon icon={ChevronDown} className={cn("size-4 transition-transform", open && "rotate-180", !web && "text-[color:var(--side-fg)]")} />
        </Pressable>
      </View>
      {open && (
        <View className="ml-5 mt-1 gap-0.5 border-l border-[color:var(--side-border)] pl-3">
          {children.map((c) => {
            const active = isActive(pathname, c);
            return (
              <Link key={c.href} href={c.href as Href} onPress={onNavigate} asChild>
                <LinkPressable
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex flex-row items-center rounded-md px-3 py-2 text-[13px] font-medium transition-colors",
                    active ? "bg-[var(--side-active)] text-white" : "text-[color:var(--side-fg)] hover:bg-[var(--side-hover)] hover:text-white",
                  )}
                >
                  <Text className={cn("text-[13px] font-medium", !web && (active ? "text-white" : "text-[color:var(--side-fg)]"))}>{c.label}</Text>
                </LinkPressable>
              </Link>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Vertical navigation for the navy sidebar / mobile drawer. */
export function Nav({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();

  return (
    <View role="navigation" aria-label="Ana menü" className="flex flex-col gap-1">
      {items.map((item, i) => {
        const Icon = navIcons[item.icon] ?? Home;
        const showGroup = Boolean(item.group) && item.group !== items[i - 1]?.group;
        const active = isActive(pathname, item);
        return (
          <Fragment key={item.href + item.label}>
            {showGroup && (
              <UstMetin className="mt-4 px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[color:var(--side-fg)]/60">
                {item.group}
              </UstMetin>
            )}
            {item.children?.length ? (
              <NavGroup item={item} onNavigate={onNavigate} />
            ) : (
              <Link href={item.href as Href} onPress={onNavigate} asChild>
                <LinkPressable aria-current={active ? "page" : undefined} className={linkCls(active)}>
                  <Ikon icon={Icon} className={cn("size-[18px] shrink-0", !web && linkText(active))} />
                  <Text className={linkText(active)}>{item.label}</Text>
                  <Badge text={item.badge} />
                </LinkPressable>
              </Link>
            )}
          </Fragment>
        );
      })}
    </View>
  );
}
