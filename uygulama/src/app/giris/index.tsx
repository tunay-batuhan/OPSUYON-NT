/**
 * Giriş (eski panel src/app/giris/page.tsx + components/forms/auth-forms.tsx LoginForm). Panel kabuğu yok: sitenin üst
 * çubuğu ve alt bilgisi. Solda panelde neler olduğu (lacivert kart), sağda giriş formu; dar ekranda form önce gelir.
 * Oturum açıksa "giris" loader'ı rolün ana sayfasına yönlendirir (eski sayfadaki redirect ile aynı).
 * Gönderim: auth.loginAction (aynı server action; doğrulama, kısıtlı hesap / projesiz müşteri mesajları onda).
 * Başarılı girişte action'ın yönlendirdiği adrese uygulama içinde gidilir (eski: server action redirect = push).
 */
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, type Role } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowRight, CalendarCheck, FolderOpen, LockKeyhole, QrCode, ShieldCheck, UserRound, Users } from "lucide-react-native";
import { BRAND_SLOGAN } from "@/lib/brand";
import { loginSchema, type LoginValues } from "@/lib/schemas";
import type { ActionState } from "@/lib/action-types";
import { cn } from "~/components/cn";
import { DisLink } from "~/components/dis-link";
import { Form, PasswordField, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { Logo } from "~/components/logo";
import { SiteFooter } from "~/components/site/site-footer";
import { SiteHeader } from "~/components/site/site-header";
import { Yonlendirme, eylem } from "~/lib/api";
import { cikisYap } from "~/lib/cikis";
import { git } from "~/lib/gezinme";
import { useVeri } from "~/lib/use-veri";
import { girisMeta } from "~/lib/site-meta";

/** <head> etiketleri (yalnız derlemede, statik HTML'e yazılır). */
export function generateMetadata() {
  return girisMeta();
}

const web = Platform.OS === "web";

const inside = [
  { icon: Users, title: "Projeler ve personel", text: "Size açık projeler, personel listesi ve evraklar" },
  { icon: CalendarCheck, title: "Puantaj, izin ve bordro", text: "Aylık puantaj dosyaları, izinler ve bordrolar" },
  { icon: FolderOpen, title: "Fatura ve cari hesap", text: "Faturalar, tahsilatlar, güncel bakiye ve ekstre" },
  { icon: QrCode, title: "QR devriye raporları", text: "Tur kayıtları, atlanan noktalar, PDF rapor" },
];

/** Telefon uygulaması merkez ve müşteri hesapları içindir; personel hesapları web'i (portal) kullanır. */
export const TELEFON_PERSONEL_YOK = "Personel hesapları telefon uygulamasında kullanılamaz. Lütfen opsuyon.com üzerinden giriş yapın.";

/** Personel portalının adresleri (giriş sonrası personel bunlardan birine yönlenir). */
const PERSONEL_YOLU = /^\/(gorevlerim|hesabim)(\/|\?|$)/;

async function login(values: LoginValues): Promise<ActionState> {
  try {
    return await eylem<ActionState>("auth.loginAction", values);
  } catch (e) {
    if (e instanceof Yonlendirme) {
      if (!web && PERSONEL_YOLU.test(e.yol)) {
        // personel: oturum hemen kapatılır, giriş ekranında kalınır
        await eylem("auth.logoutAction").catch(() => undefined);
        return { error: TELEFON_PERSONEL_YOK };
      }
      git(e.yol, { replace: !web });
      return null;
    }
    throw e;
  }
}

function LoginForm() {
  return (
    <Form schema={loginSchema} defaultValues={{ username: "", password: "" }} action={login} resetOnSuccess={false} className="mt-7 gap-5">
      <TextField name="username" label="Kullanıcı adı" autoComplete="username" placeholder="ornek.kullanici" icon={UserRound} large required />
      <PasswordField name="password" label="Parola" autoComplete="current-password" placeholder="••••••••" icon={LockKeyhole} large required />
      <SubmitButton size="lg" className="w-full rounded-xl shadow-[0_8px_20px_-8px_color-mix(in_oklab,var(--brand)_70%,transparent)]">Giriş yap</SubmitButton>
    </Form>
  );
}

/**
 * Telefon uygulamasının giriş ekranı: tanıtım sitesinin üst çubuğu / alt bilgisi yok (telefonda site yok). Aynı form
 * ve aynı server action; uygulama merkez ve müşteri hesapları içindir (login() personel hesaplarını geri çevirir).
 */
function TelefonGiris() {
  const insets = useSafeAreaInsets();
  useGelistirmeGirisi();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} className="flex-1 bg-bg">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        className="px-5"
      >
        <View className="items-center">
          <Logo size="lg" href="/giris" />
          <Text className="mt-3 text-center text-sm text-muted">{BRAND_SLOGAN}</Text>
        </View>
        <View className="mt-8 rounded-2xl border border-border bg-surface p-6 shadow-card">
          <View className="flex-row items-center gap-2">
            <Ikon icon={ShieldCheck} className="size-5 text-brand" />
            <Text role="heading" aria-level={1} className="text-xl font-bold tracking-tight text-navy">Hesabınıza giriş yapın</Text>
          </View>
          <Text className="mt-1.5 text-sm text-muted">Kullanıcı adınız ve parolanızla giriş yapın.</Text>
          <LoginForm />
        </View>
        <Text className="mt-6 text-center text-xs text-muted">Hesaplar OPSUYON tarafından açılır; hesabınız yoksa yöneticinize başvurun. Personel hesapları opsuyon.com üzerinden giriş yapar.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/**
 * YALNIZ geliştirme sürümü (__DEV__): simülatörde ekran denetimi için bağlantıyla giriş —
 * exp://…/--/giris?k=<kullanıcı>&p=<parola>; çıkış için ?cikis=1. Mağaza derlemesinde __DEV__ false olduğundan hiç çalışmaz; kodda parola yok.
 */
function useGelistirmeGirisi() {
  const { k, p } = useLocalSearchParams<{ k?: string; p?: string }>();
  const [hata, setHata] = useState<string | null>(null);
  useEffect(() => {
    if (!__DEV__ || !k || !p) return;
    void login({ username: String(k), password: String(p) }).then((r) => {
      if (r && "error" in r && r.error) setHata(r.error);
    });
  }, [k, p]);
  useEffect(() => {
    if (hata) console.warn("[geliştirme girişi]", hata);
  }, [hata]);
}

/** YALNIZ geliştirme: ?cikis=1 oturumu kapatır (oturum açıkken giris loader'ı yönlendirmeden önce çalışır). */
function useGelistirmeCikisi() {
  const { cikis } = useLocalSearchParams<{ cikis?: string }>();
  useEffect(() => {
    if (__DEV__ && cikis) void cikisYap();
  }, [cikis]);
}

/** <section aria-labelledby> karşılığı (bölge). */
function Section({ labelledBy, className, children }: { labelledBy: string; className?: string; children: ReactNode }) {
  return (
    <View role={"region" as Role} aria-labelledby={labelledBy} className={className}>
      {children}
    </View>
  );
}

function LoginCard() {
  return (
    <Section labelledBy="giris-baslik" className="site-rise lg:order-2">
      <View className="h-full rounded-3xl border border-border bg-surface p-7 shadow-[0_2px_4px_rgb(12_31_69/0.05),0_24px_48px_-16px_rgb(12_31_69/0.22)] sm:p-9">
        <View aria-hidden className="flex size-12 items-center justify-center rounded-2xl bg-brand-soft">
          <Ikon icon={LockKeyhole} className="size-6 text-brand-hover" />
        </View>
        <Text nativeID="giris-baslik" role="heading" aria-level={1} className="mt-5 text-2xl font-bold tracking-tight text-navy sm:text-[1.7rem]">
          Panele giriş
        </Text>
        <Text className="mt-1.5 text-sm leading-relaxed text-muted">
          Size tanımlanan kullanıcı adı ve parola ile giriş yapın. Hesabınıza tanımlı ekranlar otomatik açılır.
        </Text>
        <LoginForm />
        <View className="mt-6 rounded-xl bg-surface-2 px-4 py-3">
          <Text className="text-sm text-fg/80">
            Parolanızı mı unuttunuz?{" "}
            <Text
              role="link"
              className="font-medium text-brand-hover underline underline-offset-2 hover:text-navy"
              {...(web ? ({ href: "/iletisim?konu=destek" } as object) : { onPress: () => git("/iletisim?konu=destek") })}
            >
              Merkeze yazın
            </Text>
            , parolanız sıfırlansın.
          </Text>
        </View>
        <View className="mt-5 flex flex-row items-center justify-center gap-1.5">
          <Ikon icon={ShieldCheck} className="size-4 text-success" />
          <Text className="text-xs text-muted">Bağlantınız şifreli (HTTPS)</Text>
        </View>
      </View>
    </Section>
  );
}

function InsideItem({ icon, title, text }: { icon: ComponentType; title: string; text: string }) {
  return (
    <View role="listitem" className="flex flex-row gap-3 rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10">
      <View aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
        <Ikon icon={icon as typeof Users} className="size-5 text-accent" />
      </View>
      <View className="min-w-0 shrink">
        <Text className="font-semibold text-white">{title}</Text>
        <Text className="mt-0.5 text-sm text-white/75">{text}</Text>
      </View>
    </View>
  );
}

function PanelCard() {
  return (
    <Section labelledBy="panel-baslik" className="site-rise-2 lg:order-1">
      <View className="site-navy relative flex h-full flex-col overflow-hidden rounded-3xl bg-navy p-7 shadow-card sm:p-10">
        {web && <View aria-hidden className="site-grid-dark pointer-events-none absolute inset-0" />}
        <View className="relative">
          <Text className="text-sm font-semibold uppercase tracking-wider text-accent">Müşteri ve merkez paneli</Text>
          <Text nativeID="panel-baslik" role="heading" aria-level={2} className="mt-3 max-w-md text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
            Operasyonunuz tek ekranda, her an yanınızda
          </Text>
          <Text className="mt-3 max-w-md text-white/80">
            Bilgisayar, tablet ya da telefondan; kurulum gerekmeden. Yalnızca hesabınıza açık olan bilgileri görürsünüz.
          </Text>
          <View role="list" className={cn("mt-8 gap-3", web ? "grid sm:grid-cols-2" : "flex flex-col")}>
            {inside.map((it) => (
              <InsideItem key={it.title} icon={it.icon} title={it.title} text={it.text} />
            ))}
          </View>
        </View>
        <View className="relative mt-auto flex flex-row flex-wrap items-center justify-between gap-4 pt-10">
          <Text className="text-lg font-semibold italic text-white/90">{BRAND_SLOGAN}</Text>
          <DisLink href="/iletisim?konu=demo" className="inline-flex flex-row items-center gap-1.5 rounded-lg bg-accent px-4 py-2 hover:brightness-105">
            <Text className="text-sm font-semibold text-accent-fg">Hesabınız yok mu? Demo isteyin</Text>
            <Ikon icon={ArrowRight} className="size-4 text-accent-fg" />
          </DisLink>
        </View>
      </View>
    </Section>
  );
}

export default function GirisSayfasi() {
  useGelistirmeCikisi();
  // oturum açıksa loader rolün ana sayfasına yönlendirir; o sırada form gösterilmez
  const { data, error } = useVeri<Record<string, never>>("giris");
  if (!data && !error) return <View className="min-h-screen flex-1 bg-bg" />;
  if (!web) return <TelefonGiris />;

  return (
    <View className="flex min-h-screen flex-1 flex-col bg-bg">
      {web && (
        <DisLink
          href="#icerik"
          className="sr-only z-50 rounded-lg bg-navy px-4 py-2 focus:not-sr-only focus:fixed focus:left-4 focus:top-3"
        >
          <Text className="text-sm font-semibold text-white">İçeriğe geç</Text>
        </DisLink>
      )}
      <SiteHeader auth={false} />

      <View role="main" nativeID="icerik" tabIndex={-1} className="hero-glow relative flex-1 focus:outline-none">
        {web && <View aria-hidden className="site-grid pointer-events-none absolute inset-0" />}
        <View
          className={cn(
            "relative mx-auto w-full max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:gap-8 lg:py-16",
            web ? "grid items-stretch lg:grid-cols-[1fr_27rem]" : "flex flex-col",
          )}
        >
          <LoginCard />
          <PanelCard />
        </View>
      </View>

      <SiteFooter />
    </View>
  );
}
