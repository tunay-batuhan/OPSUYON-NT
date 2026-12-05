import "server-only";
import { redirect } from "next/navigation";
import { getCurrentUser, homePathFor } from "@/lib/auth";
import type { Loader } from "./types";

/**
 * Giriş sayfası (src/app/giris/page.tsx ile aynı kural): oturum açıksa rolün ana sayfasına yönlenir, değilse boş veri.
 * Expo /giris ekranı bunu çağırır; eski sayfa kendi denetimini yapar (davranış aynı).
 */
export async function loadLogin() {
  const user = await getCurrentUser().catch(() => null);
  if (user) redirect(homePathFor(user));
  return {};
}

export const LOADERS: Record<string, Loader> = {
  giris: () => loadLogin(),
};
