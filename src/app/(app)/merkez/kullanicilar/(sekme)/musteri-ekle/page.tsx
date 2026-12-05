import Link from "next/link";
import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui";
import { CustomerUserForm } from "@/components/forms/user-forms";
import { loadMusteriKullaniciEkle } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Müşteri hesabı aç" };

export default async function CustomerUserAddPage({ searchParams }: PageProps<"/merkez/kullanicilar/musteri-ekle">) {
  const { orgs, projects, customerRoles, defaultRoleId, defaultOrgId } = await loadMusteriKullaniciEkle({
    params: [],
    searchParams: toSearchParams(await searchParams),
  });

  return (
    <>
      <Card>
        <CardHeader
          title="Müşteri hesabı aç"
          description="1) Firmayı seçin  2) Erişeceği projeleri işaretleyin  3) Oluşan kullanıcı adı ve parolayı müşteriye iletin."
        />
        {orgs.length === 0 ? (
          <div className="p-5">
            <p className="rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning">
              Müşteri hesabı açmadan önce bir firma eklemelisiniz.{" "}
              <Link href="/merkez/firmalar/ekle" className="font-medium underline">Firma ekle</Link>
            </p>
          </div>
        ) : (
          <CustomerUserForm
            orgs={orgs}
            projects={projects}
            customerRoles={customerRoles}
            defaultRoleId={defaultRoleId ?? undefined}
            defaultOrgId={defaultOrgId ?? undefined}
          />
        )}
      </Card>
    </>
  );
}
