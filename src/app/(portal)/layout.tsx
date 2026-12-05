import type { Metadata } from "next";
import { PortalShell } from "@/components/portal-shell";
import { loadPortalShell } from "@/lib/loaders/portal";

// Personel ekranları da arama motoruna girmez.
export const metadata: Metadata = { robots: { index: false, follow: false, googleBot: { index: false, follow: false } } };

/**
 * Personel hesabının ekranları (telefon için): Görevlerim · Ziyaretçi (güvenlik / danışma projelerinde) · Hesabım. Personel bordro görmez.
 * Merkez ve müşteri hesapları buraya girmez; kendi ana sayfalarına döner (loadPortalShell).
 */
export default async function PortalLayout({ children }: LayoutProps<"/">) {
  const shell = await loadPortalShell();
  return <PortalShell {...shell}>{children}</PortalShell>;
}
