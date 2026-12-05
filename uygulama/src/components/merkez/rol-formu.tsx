/**
 * Rol düzenleme formu (eski panel src/components/role-form.tsx): ad, açıklama ve yetki kutuları (alanlara göre gruplu;
 * "Görme" ve "Değiştirme" ayrı sütunlarda). Aynı server action'lar (roles.saveRole / roles.deleteRole), aynı metinler.
 */
import { useMemo, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { AlertCircle, Check, CheckCircle2, ChevronLeft, ChevronRight, Eye, Loader2, Pencil, Plus, Trash2 } from "lucide-react-native";
import type { RolDuzenle, RolListesi } from "@/lib/loaders/merkez";
import type { ActionState } from "@/lib/action-types";
import type { RoleSaveState } from "@/app/actions/roles";
import { PERMISSION_GROUPS, SCOPE_PATH, isManagePermission, type PermissionRow, type RoleScope } from "@/lib/permissions";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { Ikon } from "~/components/icon";
import { Select } from "~/components/select";
import { Cell, Row } from "~/components/table";
import { Badge, Card, CardHeader, EmptyState, Notice, Table, btn, btnText, cn, inputCls, td, tdNum } from "~/components/ui";
import { eylem } from "~/lib/api";
import { git } from "~/lib/gezinme";
import { Ekran, Lnk, useBaslik, useMerkezVeri, useParca, yenile } from "./ortak";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";

type Template = { id: string; name: string; permissions: string[] };

/** Değiştirme yetkisi, ilgili görme yetkisi olmadan işe yaramaz (menü görme yetkisine bakar): birlikte işaretlenir. */
const EXTRA_READ: Record<string, string[]> = {
  "finance.manage": ["ledger.read", "invoices.read", "payments.read"],
  "messages.manage": ["messages.use"],
};
const readsFor = (code: string, known: Set<string>): string[] =>
  [code.replace(/.manage$/, ".read"), ...(EXTRA_READ[code] ?? [])].filter((c) => c !== code && known.has(c));

/**
 * Yeni rol oluşturulunca rol sayfasına geçilir; form yeniden kurulur. "Rol oluşturuldu." mesajı yeni sayfada da
 * görünsün diye (eski panelde gezinme sürerken görünürdü) bir kez taşınır.
 */
let flash: { id: string; text: string } | null = null;

function PermBox({ p, checked, disabled, onToggle }: { p: PermissionRow; checked: boolean; disabled: boolean; onToggle: (code: string) => void }) {
  return (
    <Pressable
      role="checkbox"
      aria-checked={checked}
      aria-label={p.description}
      aria-disabled={disabled || undefined}
      disabled={disabled}
      onPress={() => onToggle(p.code)}
      className={cn("flex flex-row items-start gap-2.5 rounded-lg px-2 py-1.5 text-sm", !disabled && "cursor-pointer hover:bg-surface-2")}
    >
      <View
        aria-hidden
        className={cn(
          "mt-0.5 size-4 shrink-0 items-center justify-center rounded-[3px] border",
          checked ? "border-brand bg-brand" : "border-[#767676] bg-white",
          disabled && "opacity-50",
        )}
      >
        {checked && <Ikon icon={Check} className="size-3 text-white" strokeWidth={3.5} />}
      </View>
      <Text className={cn("shrink text-sm", checked ? "text-fg" : "text-muted")}>{p.description}</Text>
    </Pressable>
  );
}

export function RoleForm({
  scope, role, permissions, templates, readOnly, locked, used,
}: {
  scope: RoleScope;
  role: { id: string; name: string; description: string; permissions: string[]; isSystem: boolean } | null;
  permissions: PermissionRow[];
  templates: Template[];
  readOnly: boolean;
  locked?: boolean;
  used: number;
}) {
  const [name, setName] = useState(role?.name ?? "");
  const [description, setDescription] = useState(role?.description ?? "");
  const [template, setTemplate] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set(role?.permissions ?? []));
  const [state, setState] = useState<{ ok: boolean; text: string } | null>(() => {
    if (flash && role && flash.id === role.id) {
      const f = flash;
      flash = null;
      return { ok: true, text: f.text };
    }
    return null;
  });
  const [pending, setPending] = useState(false);
  const disabled = Boolean(readOnly || locked || pending);

  const groups = useMemo(
    () =>
      PERMISSION_GROUPS.map((g) => {
        const list = permissions.filter((p) => p.module === g.module);
        return { ...g, read: list.filter((p) => !isManagePermission(p.code)), manage: list.filter((p) => isManagePermission(p.code)) };
      }).filter((g) => g.read.length + g.manage.length > 0),
    [permissions],
  );

  const known = useMemo(() => new Set(permissions.map((p) => p.code)), [permissions]);
  const toggle = (code: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else {
        next.add(code);
        if (isManagePermission(code)) readsFor(code, known).forEach((c) => next.add(c));
      }
      return next;
    });
  const setMany = (codes: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      codes.forEach((c) => {
        if (!on) return void next.delete(c);
        next.add(c);
        if (isManagePermission(c)) readsFor(c, known).forEach((r) => next.add(r));
      });
      return next;
    });

  async function submit() {
    if (disabled) return;
    setState(null);
    setPending(true);
    try {
      const res = await eylem<RoleSaveState>("roles.saveRole", { id: role?.id ?? "", scope, name, description, permissions: [...selected] });
      if (res?.ok) {
        const text = res.message ?? "Kaydedildi.";
        setState({ ok: true, text });
        if (!role && "id" in res && res.id) {
          flash = { id: res.id, text };
          git(`${SCOPE_PATH[scope]}/${res.id}`, { replace: false });
        } else yenile();
      } else setState({ ok: false, text: res?.fieldErrors?.name ?? res?.error ?? "Kaydedilemedi." });
    } catch (e) {
      setState({ ok: false, text: e instanceof Error ? e.message : "Kaydedilemedi." });
    } finally {
      setPending(false);
    }
  }

  async function remove(id: string) {
    setPending(true);
    try {
      const res = await eylem<ActionState>("roles.deleteRole", { id });
      if (res?.ok) git(SCOPE_PATH[scope], { replace: false });
      else setState({ ok: false, text: res?.error ?? "Silinemedi." });
    } catch (e) {
      setState({ ok: false, text: e instanceof Error ? e.message : "Silinemedi." });
    } finally {
      setPending(false);
    }
  }

  const tplLabel = "Yetkileri şu rolden kopyala (isteğe bağlı)";

  return (
    <View role="form" className="space-y-6">
      <View className={cn("gap-4 p-5", web && "grid sm:grid-cols-2")}>
        <View>
          <Text className="mb-1.5 block text-sm font-medium text-fg">
            Rol adı<Text aria-hidden className="ml-0.5 text-danger">*</Text>
          </Text>
          <TextInput
            aria-label="Rol adı"
            value={name}
            onChangeText={setName}
            onSubmitEditing={() => void submit()}
            maxLength={60}
            editable={!(readOnly || pending)}
            aria-disabled={readOnly || pending || undefined}
            placeholder="Örn. Saha Sorumlusu"
            className={cn(inputCls, "h-10")}
          />
        </View>
        <View>
          <Text className="mb-1.5 block text-sm font-medium text-fg">Açıklama</Text>
          <TextInput
            aria-label="Açıklama"
            value={description}
            onChangeText={setDescription}
            onSubmitEditing={() => void submit()}
            maxLength={200}
            editable={!(readOnly || pending)}
            aria-disabled={readOnly || pending || undefined}
            placeholder="Bu rol kimler için?"
            className={cn(inputCls, "h-10")}
          />
        </View>
        {!role && templates.length > 0 && (
          <View className="sm:col-span-2">
            <Text className="mb-1.5 block text-sm font-medium text-fg">{tplLabel}</Text>
            <Select
              aria-label={tplLabel}
              value={template}
              disabled={pending}
              placeholder="Boş başla…"
              options={templates.map((t) => ({ value: t.id, label: t.name }))}
              onValueChange={(v) => {
                setTemplate(v);
                const t = templates.find((x) => x.id === v);
                if (t) setSelected(new Set(t.permissions));
              }}
              className={cn(inputCls, "h-10 sm:max-w-sm")}
            />
            <Text className="mt-1.5 text-xs text-muted">Seçtiğiniz rolün yetkileri işaretlenir; sonra istediğinizi ekleyip çıkarabilirsiniz.</Text>
          </View>
        )}
      </View>

      {locked ? (
        <Text className="mx-5 rounded-lg bg-brand-soft px-4 py-3 text-sm text-brand">Süper Yönetici tüm yetkilere sahiptir; yetkileri seçilmez ve kısıtlanamaz.</Text>
      ) : (
        <View className="divide-y divide-border border-y border-border">
          {groups.map((g) => {
            const codes = [...g.read, ...g.manage].map((p) => p.code);
            const count = codes.filter((c) => selected.has(c)).length;
            return (
              <View key={g.module} role="group" aria-label={g.label} className="px-5 py-4">
                <View className="flex flex-row flex-wrap items-baseline justify-between gap-2">
                  <View className="shrink">
                    <Text aria-hidden className="font-semibold text-fg">
                      {g.label} <Text className="ml-1 text-xs font-normal text-muted">{count} / {codes.length}</Text>
                    </Text>
                    <Text className="text-xs text-muted">{g.hint}</Text>
                  </View>
                  {!disabled && (
                    <View className="flex flex-row gap-3">
                      <Pressable role="button" onPress={() => setMany(codes, true)} className="hover:underline">
                        <Text className="text-xs font-medium text-brand">Tümünü seç</Text>
                      </Pressable>
                      <Pressable role="button" onPress={() => setMany(codes, false)} className="hover:underline">
                        <Text className="text-xs font-medium text-muted">Temizle</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
                <View className={cn("mt-3 gap-x-6 gap-y-3", web && "grid", g.manage.length > 0 && "lg:grid-cols-2")}>
                  {g.read.length > 0 && (
                    <View>
                      <View className="mb-1 flex flex-row items-center gap-1.5">
                        <Ikon icon={Eye} className="size-3.5 text-muted" />
                        <UstMetin className="text-[11px] font-semibold uppercase tracking-wide text-muted">Görme</UstMetin>
                      </View>
                      <View className={cn("gap-x-4", web && "grid", g.manage.length === 0 && "sm:grid-cols-2")}>
                        {g.read.map((p) => <PermBox key={p.code} p={p} checked={selected.has(p.code)} disabled={disabled} onToggle={toggle} />)}
                      </View>
                    </View>
                  )}
                  {g.manage.length > 0 && (
                    <View>
                      <View className="mb-1 flex flex-row items-center gap-1.5">
                        <Ikon icon={Pencil} className="size-3.5 text-muted" />
                        <UstMetin className="text-[11px] font-semibold uppercase tracking-wide text-muted">Değiştirme</UstMetin>
                      </View>
                      <View>{g.manage.map((p) => <PermBox key={p.code} p={p} checked={selected.has(p.code)} disabled={disabled} onToggle={toggle} />)}</View>
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </View>
      )}

      <View className="flex flex-row flex-wrap items-center gap-3 px-5 pb-5">
        {!readOnly && !locked && (
          <Pressable role="button" disabled={pending} onPress={() => void submit()} className={btn("primary", "md")}>
            {pending && <Ikon icon={Loader2} className={cn("size-4 animate-spin", btnText("primary", "md"))} />}
            <Text className={btnText("primary", "md")}>{role ? "Rolü kaydet" : "Rolü oluştur"}</Text>
          </Pressable>
        )}
        {!readOnly && !locked && <Text className="text-sm text-muted">{selected.size} yetki seçili</Text>}
        {readOnly && <Text className="text-sm text-muted">Rolleri yalnızca Süper Yönetici düzenleyebilir.</Text>}
        {state && (
          <View role={state.ok ? "status" : "alert"} className="inline-flex flex-row items-center gap-1.5">
            <Ikon icon={state.ok ? CheckCircle2 : AlertCircle} className={cn("size-4", state.ok ? "text-success" : "text-danger")} />
            <Text className={cn("text-sm", state.ok ? "text-success" : "text-danger")}>{state.text}</Text>
          </View>
        )}
        {role && !role.isSystem && !readOnly && (
          <View className="ml-auto">
            <ConfirmDialog
              title={`“${role.name}” rolü silinsin mi?`}
              description={used > 0 ? `Bu rol ${used} hesapta kullanılıyor; silinemez. Önce o hesaplara başka rol verin.` : "Rol kalıcı olarak silinir. Bu işlem geri alınamaz."}
              confirmLabel="Rolü sil"
              onConfirm={() => void remove(role.id)}
            >
              <Pressable role="button" disabled={pending} className="inline-flex flex-row items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-danger hover:bg-danger-soft">
                <Ikon icon={Trash2} className="size-4 text-danger" />
                <Text className="text-sm font-medium text-danger">Rolü sil</Text>
              </Pressable>
            </ConfirmDialog>
          </View>
        )}
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Rol listesi / rol sayfası (eski panel src/app/(app)/merkez/yetkiler/role-pages.tsx)                         */
/* ------------------------------------------------------------------ */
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

/** Rol listesi (bir kapsam): ad, açıklama, yetki sayısı, kaç hesapta kullanıldığı. Veri: merkez/yetkiler/{merkez,musteri}-rolleri. */
export function RoleListPage({ data }: { data: RolListesi }) {
  const { scope, isSuper, list, permCount, usedCount } = data;
  const t = TEXT[scope];
  const base = SCOPE_PATH[scope];
  return (
    <Card>
      <CardHeader
        title={t.title}
        description={t.intro}
        action={
          isSuper ? (
            <Lnk href={`${base}/yeni`} className={btn("primary", "sm")}>
              <Ikon icon={Plus} className="size-4 text-brand-fg" />
              <Text className={btnText("primary", "sm")}>Yeni rol</Text>
            </Lnk>
          ) : undefined
        }
      />
      {list.length === 0 ? (
        <EmptyState title={t.empty} />
      ) : (
        <Table head={["Rol", "Açıklama", "Yetki", t.usedBy, ""]} numeric={[2, 3]}>
          {list.map((r) => (
            <Row key={r.id} className="hover:bg-surface-2/60">
              <Cell className={cn(td, "whitespace-nowrap")}>
                <View className="flex flex-row flex-wrap items-center gap-2">
                  <Lnk href={`${base}/${r.id}`} className="hover:text-brand" textClassName="font-medium text-fg hover:text-brand">{r.name}</Lnk>
                  <Badge tone={r.is_system ? "neutral" : "brand"}>{r.is_system ? "Hazır rol" : "Özel rol"}</Badge>
                </View>
              </Cell>
              <Cell className={td} textClassName="text-sm text-muted">{r.description ?? "—"}</Cell>
              <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{r.code === "super_admin" ? "Tümü" : String(permCount[r.id] ?? 0)}</Cell>
              <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{String(usedCount[r.id] ?? 0)}</Cell>
              <Cell className={cn(td, "text-right")}>
                <View className="flex-row justify-end">
                  <Lnk href={`${base}/${r.id}`} className="inline-flex flex-row items-center gap-1 whitespace-nowrap hover:underline">
                    <Text className="text-sm font-medium text-brand">{isSuper && r.code !== "super_admin" ? "Düzenle" : "Görüntüle"}</Text>
                    <Ikon icon={ChevronRight} className="size-4 text-brand" />
                  </Lnk>
                </View>
              </Cell>
            </Row>
          ))}
        </Table>
      )}
    </Card>
  );
}

/** Rol düzenleme / yeni rol (id = "yeni"). Altında bu rolle görünen menülerin önizlemesi. */
export function RoleEditPage({ data }: { data: RolDuzenle }) {
  const { scope, isSuper, isNew, role, locked, own, used, permissions, templates, menu } = data;
  const base = SCOPE_PATH[scope];
  return (
    <View className="space-y-6">
      <Lnk href={base} className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
        <Ikon icon={ChevronLeft} className="size-4 text-muted" />
        <Text className="text-sm text-muted">{TEXT[scope].title}</Text>
      </Lnk>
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
            <View className="p-5"><Notice tone="warning">Bu rol hiçbir menüyü görmüyor; en az bir görme yetkisi seçip kaydedin.</Notice></View>
          ) : (
            <View role="list" className="flex flex-row flex-wrap gap-2 p-5">
              {menu.map((m) => (
                <View role="listitem" key={m.href + m.label} className="rounded-full border border-border bg-surface-2 px-3 py-1.5">
                  <Text className="text-sm text-fg">{m.group ? `${m.group} › ` : ""}{m.label}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      )}
    </View>
  );
}

/** Rol listesi ekranı (merkez-rolleri / musteri-rolleri). */
export function RolListesiEkrani({ scope }: { scope: RoleScope }) {
  useBaslik(TEXT[scope].title);
  const v = useMerkezVeri<RolListesi>(scope === "staff" ? "merkez/yetkiler/merkez-rolleri" : "merkez/yetkiler/musteri-rolleri");
  return <Ekran v={v}>{(data) => <RoleListPage data={data} />}</Ekran>;
}

/** Rol sayfası ekranı ([id]; "yeni" ise yeni rol formu). */
export function RolEkrani({ scope }: { scope: RoleScope }) {
  useBaslik("Rol");
  const id = useParca("id");
  const v = useMerkezVeri<RolDuzenle>(`${scope === "staff" ? "merkez/yetkiler/merkez-rolleri" : "merkez/yetkiler/musteri-rolleri"}/${id}`);
  // başka bir rolün sayfasından gelindiyse eski veri gösterilmez
  const fresh = v.data && (id === "yeni" ? v.data.isNew : v.data.role?.id === id) ? v : { ...v, data: undefined };
  return <Ekran v={fresh}>{(data) => <RoleEditPage data={data} />}</Ekran>;
}
