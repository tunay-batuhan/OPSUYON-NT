import Link from "next/link";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, Notice, Table, btn, cn, td, tdNum } from "@/components/ui";
import { RoleForm } from "@/components/role-form";
import type { RolDuzenle, RolListesi } from "@/lib/loaders/merkez";
import { SCOPE_PATH, type RoleScope } from "@/lib/permissions";

const TEXT: Record<RoleScope, { title: string; intro: string; usedBy: string; empty: string }> = {
  staff: {
    title: "Merkez rolleri",
    intro: "Merkez çalışanlarının (kendi ekibiniz) rolleri. Her merkez hesabının tek rolü vardır ve yetkisi TÜM firmalar ve projeler için geçerlidir.",
    usedBy: "Hesap",
    empty: "Merkez rolü yok.",
  },
  customer: {
    title: "Müşteri rolleri",
    intro: "Müşteri hesaplarının rolleri. Rol, hesaba PROJE BAZINDA verilir: aynı kişi bir projede yönetici, diğerinde yalnızca izleyici olabilir. Müşteri yalnızca görebilir; değiştirme yetkisi verilemez.",
    usedBy: "Proje erişimi",
    empty: "Müşteri rolü yok.",
  },
};

/** Rol listesi (bir kapsam): ad, açıklama, yetki sayısı, kaç hesapta kullanıldığı. Veri: loadRolListesi. */
export function RoleListPage({ data }: { data: RolListesi }) {
  const { scope, isSuper, list, permCount, usedCount } = data;
  const t = TEXT[scope];
  const base = SCOPE_PATH[scope];

  return (
    <Card>
      <CardHeader
        title={t.title}
        description={t.intro}
        action={isSuper ? <Link href={`${base}/yeni`} className={btn("primary", "sm")}><Plus className="size-4" aria-hidden /> Yeni rol</Link> : undefined}
      />
      {list.length === 0 ? (
        <EmptyState title={t.empty} />
      ) : (
        <Table head={["Rol", "Açıklama", "Yetki", t.usedBy, ""]} numeric={[2, 3]}>
          {list.map((r) => (
            <tr key={r.id} className="hover:bg-surface-2/60">
              <td className={cn(td, "whitespace-nowrap font-medium")}>
                <Link href={`${base}/${r.id}`} className="hover:text-brand">{r.name}</Link>
                <span className="ml-2 align-middle"><Badge tone={r.is_system ? "neutral" : "brand"}>{r.is_system ? "Hazır rol" : "Özel rol"}</Badge></span>
              </td>
              <td className={cn(td, "text-muted")}>{r.description ?? "—"}</td>
              <td className={tdNum}>{r.code === "super_admin" ? "Tümü" : (permCount[r.id] ?? 0)}</td>
              <td className={tdNum}>{usedCount[r.id] ?? 0}</td>
              <td className={cn(td, "text-right")}>
                <Link href={`${base}/${r.id}`} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand hover:underline">
                  {isSuper && r.code !== "super_admin" ? "Düzenle" : "Görüntüle"} <ChevronRight className="size-4" aria-hidden />
                </Link>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

/** Rol düzenleme / yeni rol (id = "yeni"). Altında bu rolle görünen menülerin önizlemesi. Veri: loadRolDuzenle. */
export function RoleEditPage({ data }: { data: RolDuzenle }) {
  const { scope, isSuper, isNew, role, locked, own, used, permissions, templates, menu } = data;
  const base = SCOPE_PATH[scope];

  return (
    <div className="space-y-6">
      <Link href={base} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft className="size-4" aria-hidden /> {TEXT[scope].title}
      </Link>
      <Card>
        <CardHeader
          title={isNew ? `Yeni ${scope === "staff" ? "merkez" : "müşteri"} rolü` : role!.name}
          description={
            isNew
              ? scope === "staff"
                ? "Merkez çalışanları için bir rol. Yetkiler tüm firmalar ve projeler için geçerli olur."
                : "Müşteri hesapları için bir rol. Hesaba proje bazında verilir; görme yetkileri ve site müdürüne açılan işlemler (görev atama, personel hesabı, avans, maaş hesaplama) seçilebilir."
              : `${role!.is_system ? "Hazır rol (silinemez)" : "Özel rol"} · ${used} ${scope === "staff" ? "hesapta" : "proje erişiminde"} kullanılıyor · değişiklik bu roldeki herkese hemen yansır`
          }
        />
        <RoleForm
          key={role?.id ?? "yeni"}
          scope={scope}
          role={role ? { id: role.id, name: role.name, description: role.description ?? "", permissions: own, isSystem: role.is_system } : null}
          permissions={permissions}
          templates={templates}
          readOnly={!isSuper}
          locked={locked}
          used={used}
        />
      </Card>

      {role && (
        <Card>
          <CardHeader
            title="Bu rolle görünen menüler"
            description={
              scope === "customer"
                ? "Kayıtlı yetkilere göre müşteri panelinde görünen ekranlar. Müşteri ekranları sekmesinde kapalı olan ekranlar, yetki olsa da görünmez."
                : "Kayıtlı yetkilere göre merkez menüsünde görünen ekranlar."
            }
          />
          {menu.length === 0 ? (
            <div className="p-5"><Notice tone="warning">Bu rol hiçbir menüyü görmüyor; en az bir görme yetkisi seçip kaydedin.</Notice></div>
          ) : (
            <ul className="flex flex-wrap gap-2 p-5">
              {menu.map((m) => (
                <li key={m.href + m.label} className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-sm">{m.group ? `${m.group} › ` : ""}{m.label}</li>
              ))}
            </ul>
          )}
        </Card>
      )}
    </div>
  );
}
