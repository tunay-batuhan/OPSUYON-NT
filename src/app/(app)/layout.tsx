import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import { loadShell } from "@/lib/loaders/kabuk";

// Giriş arkasındaki hiçbir ekran arama motoruna girmez (SITE_INDEXABLE açık olsa da).
export const metadata: Metadata = { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } };

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const shell = await loadShell();
  return <AppShell {...shell}>{children}</AppShell>;
}
