import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Check } from "lucide-react";
import { Card, CardHeader, Notice, PageHeader, btn, cn } from "@/components/ui";
import { Dashboard } from "@/components/dashboard";
import { loadMerkezAna } from "@/lib/loaders/merkez";
import { toSearchParams } from "@/lib/loaders/types";

export const metadata: Metadata = { title: "Ana Sayfa" };

export default async function MerkezHome({ searchParams }: PageProps<"/merkez">) {
  const { user, noAccess, steps, allDone, canManageUsers } = await loadMerkezAna({ params: [], searchParams: toSearchParams(await searchParams) });

  return (
    <>
      <PageHeader title="Ana Sayfa" description="Operasyonun anlık özeti." />
      {noAccess && (
        <div className="mb-6"><Notice tone="warning">Bu bölüme erişim yetkiniz bulunmuyor.</Notice></div>
      )}

      <Dashboard user={user} />

      {!allDone && steps.length > 0 && (
        <Card className="mt-6">
          <CardHeader
            title="Başlangıç adımları"
            description="Bir müşterinin sisteme girebilmesi için sırasıyla: firma → proje → hesap. Hesabı yalnızca merkez açar."
          />
          <ol className="grid gap-3 p-5 md:grid-cols-2 xl:grid-cols-4">
            {steps.map((s) => (
              <li key={s.n}>
                <Link
                  href={s.href}
                  className={cn(
                    "group flex h-full flex-col rounded-xl border p-4 transition hover:-translate-y-0.5",
                    s.done ? "border-success/40 bg-success-soft/50" : "border-border bg-surface-2/50 hover:border-brand",
                  )}
                >
                  <span className={cn("grid size-8 place-items-center rounded-full text-sm font-semibold", s.done ? "bg-success text-white" : "bg-brand-soft text-brand")} aria-hidden>
                    {s.done ? <Check className="size-4" /> : s.n}
                  </span>
                  <p className="mt-3 font-medium">{s.title}</p>
                  <p className="mt-1 flex-1 text-sm text-muted">{s.text}</p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand">
                    {s.done ? "Yönet" : "Başla"} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {canManageUsers && (
        <Card className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <p className="font-semibold">Müşteriler nasıl giriş yapar?</p>
              <p className="mt-1 max-w-2xl text-sm text-muted">
                Müşteriler kendileri kayıt olamaz. Siz hesabı açar, kullanıcı adı ve parolayı iletirsiniz; müşteri opsuyon.com ana
                sayfasındaki tek Giriş Yap düğmesiyle girer; yetkisi olan ekranlar kendiliğinden açılır.
              </p>
            </div>
            <Link href="/merkez/kullanicilar/musteri-ekle" className={btn("primary", "md")}>Hesap aç</Link>
          </div>
        </Card>
      )}
    </>
  );
}
