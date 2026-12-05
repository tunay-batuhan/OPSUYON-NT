/**
 * "Giriş Yap" / "Panele git" (eski panel src/components/site/auth-button.tsx). Varsayılan "Giriş Yap" (/giris);
 * oturum çerezi varsa /api/session sorulur ve oturum geçerliyse düğme kişinin paneline gider. Web'de oturum çerezi
 * olmayan ziyaretçi için sunucuya hiç istek gitmez (eski panelle aynı). Telefonda çerez okunamadığı için her zaman sorulur.
 */
import { useEffect, useState } from "react";
import { Platform, Text } from "react-native";
import { Link, type Href } from "expo-router";
import { ArrowRight, LogIn } from "lucide-react-native";
import { apiUrl } from "~/lib/api";
import { cn } from "../cn";
import { Ikon } from "../icon";
import { LinkPressable } from "../link-pressable";
import { btn, btnText } from "../ui";

const web = Platform.OS === "web";

/** Supabase oturum çerezi (sb-<proje>-auth-token, parçalıysa .0/.1). İçeriği okunmaz; yalnızca var mı diye bakılır. */
const SESSION_COOKIE = /(?:^|;\s*)sb-[^=;]*-auth-token(?:\.\d+)?=/;
const SESSION_COOKIE_NAME = /^sb-.*-auth-token(?:\.\d+)?$/;
type CookieStoreLike = { getAll(): Promise<{ name: string }[]> };

async function hasSessionCookie(): Promise<boolean> {
  if (!web) return true;
  const store = (globalThis as { cookieStore?: CookieStoreLike }).cookieStore;
  if (store?.getAll) {
    try {
      return (await store.getAll()).some((c) => SESSION_COOKIE_NAME.test(c.name));
    } catch {
      // erişim engellenmiş: aşağıdaki yola düş
    }
  }
  return SESSION_COOKIE.test(document.cookie);
}

/** `textClassName`: metne eklenen sınıflar (ör. ana sayfadaki büyük düğme: "sm:text-base"; eski panelde Link'in sınıfı metne de geçerdi). */
export function AuthButton({ className, size = "md", textClassName }: { className?: string; size?: "sm" | "md" | "lg"; textClassName?: string }) {
  const [href, setHref] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    hasSessionCookie()
      .then((has) => (has && !ctrl.signal.aborted ? fetch(apiUrl("/api/session"), { cache: "no-store", credentials: "include", signal: ctrl.signal }) : null))
      .then((r) => (r?.ok ? r.json() : null))
      .then((d: { href?: unknown } | null) => {
        if (typeof d?.href === "string" && d.href.startsWith("/")) setHref(d.href);
      })
      .catch(() => {
        // ağ hatası / iptal: "Giriş Yap" kalır (giriş sayfası oturum açıksa zaten panele yönlendirir)
      });
    return () => ctrl.abort();
  }, []);

  const icon = cn(size === "lg" ? "size-5" : "size-4", btnText("primary", size));
  const text = btnText("primary", size, textClassName);
  return (
    <Link href={(href ?? "/giris") as Href} asChild>
      <LinkPressable className={cn(btn("primary", size, "whitespace-nowrap shadow-card"), className)}>
        {href ? (
          <>
            <Text className={text}>Panele git</Text>
            <Ikon icon={ArrowRight} className={icon} />
          </>
        ) : (
          <>
            <Ikon icon={LogIn} className={icon} />
            <Text className={text}>Giriş Yap</Text>
          </>
        )}
      </LinkPressable>
    </Link>
  );
}
