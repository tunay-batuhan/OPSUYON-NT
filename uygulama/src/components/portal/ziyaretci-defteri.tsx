/**
 * Ziyaretçi defteri (eski panel src/components/visitors/visitor-desk.tsx): üstte Ziyaretçi / Kargo seçimi ve büyük,
 * az alanlı form; altında içerideki ziyaretçiler (Çıkış yaptı), sakin onayı bekleyenler, kulübedeki kargolar
 * (Teslim et) ve bugünün defteri. Ekran dakikada bir kendiliğinden tazelenir (yalnız ekran görünürken).
 * Eylemler aynı server action'lar (visitors.*), doğrulama aynı zod şemaları (@/lib/schemas-visitors).
 */
import { createElement, useEffect, useId, useState, type ReactNode } from "react";
import { AppState, Platform, Pressable, Text, TextInput, View } from "react-native";
import {
  Car, Check, CheckCircle2, Clock, Loader2, LogOut, Minus, Package, PackageCheck, Phone, Plus, Trash2, UserPlus, Users, X,
  type LucideIcon,
} from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { cargoSchema, firstErrors, visitorSchema } from "@/lib/schemas-visitors";
import { COURIERS, hhmm, logStatus, normalizePlate, type Approval, type VisitorLog } from "@/lib/visitor-shared";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Badge, btn, btnText, cn } from "~/components/ui";
import { Yonlendirme, eylem } from "~/lib/api";
import { git } from "~/lib/gezinme";

const web = Platform.OS === "web";

/** loadDesk (src/lib/visitors.ts) sonucu. */
export type DeskData = { inside: VisitorLog[]; pending: VisitorLog[]; cargo: VisitorLog[]; today: VisitorLog[]; destinations: string[] };

const big =
  "h-14 w-full rounded-xl border border-border bg-surface px-4 text-lg text-fg placeholder:text-muted/60 focus:border-brand focus:outline-none aria-[invalid=true]:border-danger";
const bigInvalid = (invalid: boolean) => (invalid && !web ? "border-danger" : undefined);
const label = "mb-1.5 block text-sm font-semibold text-fg";

/** Eski paneldeki `list={listId}` (datalist önerileri): yalnız web'de kutuya bağlanır. */
const listRef = (listId: string) => (r: unknown) => {
  if (web && r) (r as HTMLElement).setAttribute?.("list", listId);
};

/** Sunucu işlemi + sonuç mesajı + veri tazeleme (eski: router.refresh()). */
function useRun(onChanged: () => void) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ActionState>(null);
  const run = async (fn: () => Promise<ActionState>, after?: () => void) => {
    setPending(true);
    try {
      let r: ActionState;
      try {
        r = await fn();
      } catch (e) {
        if (e instanceof Yonlendirme) return git(e.yol);
        r = { error: e instanceof Error ? e.message : "İşlem tamamlanamadı." };
      }
      setResult(r);
      if (r?.ok) {
        after?.();
        onChanged();
      }
    } finally {
      setPending(false);
    }
  };
  return { pending, result, setResult, run };
}

function Msg({ r }: { r: ActionState }) {
  if (!r?.message && !r?.error) return null;
  return (
    <Text
      role={r.error ? "alert" : "status"}
      className={cn("rounded-xl px-4 py-3 text-base font-medium", r.error ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}
    >
      {r.error ?? r.message}
    </Text>
  );
}

function Req() {
  return <Text className="text-danger"> *</Text>;
}
function Optional() {
  return <Text className="font-normal text-muted"> (isteğe bağlı)</Text>;
}
function FieldError({ text }: { text?: string }) {
  return text ? <Text role="alert" className="mt-1 block text-sm text-danger">{text}</Text> : null;
}

const APPROVALS: { value: Approval; label: string; Icon: LucideIcon; on: string; onText: string }[] = [
  { value: "onaylandi", label: "Onayladı", Icon: Check, on: "border-success bg-success text-white", onText: "text-white" },
  { value: "bekliyor", label: "Ulaşılamadı", Icon: Clock, on: "border-warning bg-warning text-white", onText: "text-white" },
  { value: "reddedildi", label: "Reddetti", Icon: X, on: "border-danger bg-danger text-white", onText: "text-white" },
];

/* ------------------------------------------------------------------ */
/* Ziyaretçi girişi                                                    */
/* ------------------------------------------------------------------ */
function VisitorForm({ projectId, listId, onChanged }: { projectId: string; listId: string; onChanged: () => void }) {
  const empty = { full_name: "", phone: "", plate: "", destination: "", approval: "" as Approval | "", note: "" };
  const [v, setV] = useState(empty);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const { pending, result, setResult, run } = useRun(onChanged);
  const set = (k: keyof typeof empty, val: string) => {
    setV((o) => ({ ...o, [k]: val }));
    setErrs((e) => ({ ...e, [k]: "" }));
  };
  function submit() {
    const parsed = visitorSchema.safeParse({ ...v, project_id: projectId });
    if (!parsed.success) {
      const f = firstErrors(parsed.error);
      setErrs(f.fields);
      setResult({ error: f.message });
      return;
    }
    void run(() => eylem<ActionState>("visitors.recordVisitor", parsed.data), () => setV(empty));
  }
  return (
    <View className="gap-4">
      <View>
        <Text className={label}>Ad soyad<Req /></Text>
        <TextInput
          value={v.full_name}
          onChangeText={(t) => set("full_name", t)}
          autoCapitalize="words"
          autoComplete="off"
          placeholder="Örn. Ahmet Yılmaz"
          aria-label="Ad soyad"
          aria-invalid={Boolean(errs.full_name) || undefined}
          onSubmitEditing={submit}
          className={cn(big, bigInvalid(Boolean(errs.full_name)))}
        />
        <FieldError text={errs.full_name} />
      </View>
      <View className={cn("gap-4", web ? "grid grid-cols-1 sm:grid-cols-2" : "")}>
        <View>
          <Text className={label}>Telefon</Text>
          <TextInput
            value={v.phone}
            onChangeText={(t) => set("phone", t)}
            inputMode="tel"
            keyboardType="phone-pad"
            autoComplete="off"
            placeholder="0532 123 45 67"
            aria-label="Telefon"
            aria-invalid={Boolean(errs.phone) || undefined}
            onSubmitEditing={submit}
            className={cn(big, bigInvalid(Boolean(errs.phone)))}
          />
          <FieldError text={errs.phone} />
        </View>
        <View>
          <Text className={label}>Araç plakası</Text>
          <TextInput
            value={v.plate}
            onChangeText={(t) => set("plate", normalizePlate(t))}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="Araçla geldiyse: 34ABC123"
            aria-label="Araç plakası"
            onSubmitEditing={submit}
            className={cn(big, "uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal")}
          />
        </View>
      </View>
      <View>
        <Text className={label}>Nereye geldi? (daire / firma)<Req /></Text>
        <TextInput
          ref={listRef(listId)}
          value={v.destination}
          onChangeText={(t) => set("destination", t)}
          autoComplete="off"
          placeholder="Örn. A Blok 12 · Yılmaz ailesi"
          aria-label="Nereye geldi? (daire / firma)"
          aria-invalid={Boolean(errs.destination) || undefined}
          onSubmitEditing={submit}
          className={cn(big, bigInvalid(Boolean(errs.destination)))}
        />
        <FieldError text={errs.destination} />
      </View>
      <View role="group" aria-label="Daire sakini / firma ziyaretçiyi onayladı mı?">
        <Text className={label}>Daire sakini / firma ziyaretçiyi onayladı mı?<Req /></Text>
        <View className={cn("gap-2", web ? "grid grid-cols-3" : "flex-row")}>
          {APPROVALS.map((a) => {
            const on = v.approval === a.value;
            return (
              <Pressable
                key={a.value}
                role="button"
                aria-pressed={on}
                onPress={() => set("approval", a.value)}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-0.5 rounded-xl border-2 text-sm font-bold transition-colors sm:flex-row sm:gap-2 sm:text-base",
                  on ? a.on : "border-border bg-surface text-fg hover:bg-surface-2",
                  !web && "flex-1",
                )}
              >
                <Ikon icon={a.Icon} className={cn("size-5", on ? a.onText : "text-fg")} />
                <Text className={cn("text-sm font-bold sm:text-base", on ? a.onText : "text-fg")}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <FieldError text={errs.approval} />
      </View>
      <View>
        <Text className={label}>Not<Optional /></Text>
        <TextInput
          value={v.note}
          onChangeText={(t) => set("note", t)}
          autoComplete="off"
          placeholder="Örn. tadilat ustası, 2 kişi"
          aria-label="Not (isteğe bağlı)"
          onSubmitEditing={submit}
          className={big}
        />
      </View>
      <Msg r={result} />
      <Pressable role="button" disabled={pending} onPress={submit} className={btn("primary", "lg", "h-16 w-full text-lg")}>
        <Ikon icon={pending ? Loader2 : UserPlus} className={cn("size-6 text-brand-fg", pending && "animate-spin")} />
        <Text className={btnText("primary", "lg", "text-lg")}>Girişi kaydet</Text>
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Kargo / teslimat                                                     */
/* ------------------------------------------------------------------ */
function CargoForm({ projectId, listId, onChanged }: { projectId: string; listId: string; onChanged: () => void }) {
  const empty = { courier: "", other: "", destination: "", package_count: 1, full_name: "", note: "", delivered_now: false, delivered_to: "" };
  const [v, setV] = useState(empty);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const { pending, result, setResult, run } = useRun(onChanged);
  const set = <K extends keyof typeof empty>(k: K, val: (typeof empty)[K]) => {
    setV((o) => ({ ...o, [k]: val }));
    setErrs((e) => ({ ...e, [k === "other" ? "courier" : k]: "" }));
  };
  const courier = v.courier === "Diğer" ? v.other.trim() : v.courier;
  function submit() {
    const parsed = cargoSchema.safeParse({ ...v, courier, project_id: projectId });
    if (!parsed.success) {
      const f = firstErrors(parsed.error);
      setErrs(f.fields);
      setResult({ error: f.message });
      return;
    }
    void run(() => eylem<ActionState>("visitors.recordCargo", parsed.data), () => setV(empty));
  }
  return (
    <View className="gap-4">
      <View role="group" aria-label="Kargo / teslimat firması">
        <Text className={label}>Kargo / teslimat firması<Req /></Text>
        <View className={cn("gap-2", web ? "grid grid-cols-2 sm:grid-cols-4" : "flex-row flex-wrap")}>
          {[...COURIERS, "Diğer"].map((c) => {
            const on = v.courier === c;
            return (
              <Pressable
                key={c}
                role="button"
                aria-pressed={on}
                onPress={() => set("courier", c)}
                className={cn(
                  "h-12 items-center justify-center rounded-xl border-2 px-2 text-sm font-semibold transition-colors",
                  on ? "border-brand bg-brand text-brand-fg" : "border-border bg-surface hover:bg-surface-2",
                  !web && "w-[48%]",
                )}
              >
                <Text className={cn("text-center text-sm font-semibold", on ? "text-brand-fg" : "text-fg")}>{c}</Text>
              </Pressable>
            );
          })}
        </View>
        {v.courier === "Diğer" && (
          <TextInput
            value={v.other}
            onChangeText={(t) => set("other", t)}
            aria-label="Firma adı"
            placeholder="Firma adını yazın"
            autoComplete="off"
            onSubmitEditing={submit}
            className={cn(big, "mt-2")}
          />
        )}
        <FieldError text={errs.courier} />
      </View>
      <View>
        <Text className={label}>Kime? (daire / firma)<Req /></Text>
        <TextInput
          ref={listRef(listId)}
          value={v.destination}
          onChangeText={(t) => set("destination", t)}
          autoComplete="off"
          placeholder="Örn. B Blok 7"
          aria-label="Kime? (daire / firma)"
          aria-invalid={Boolean(errs.destination) || undefined}
          onSubmitEditing={submit}
          className={cn(big, bigInvalid(Boolean(errs.destination)))}
        />
        <FieldError text={errs.destination} />
      </View>
      <View className={cn("gap-4", web ? "grid grid-cols-1 sm:grid-cols-2" : "")}>
        <View>
          <Text className={label}>Paket sayısı</Text>
          <View role="group" aria-label="Paket sayısı" className="flex h-14 flex-row items-center gap-2">
            <Pressable
              role="button"
              onPress={() => set("package_count", Math.max(1, v.package_count - 1))}
              aria-label="Bir azalt"
              className="size-14 items-center justify-center rounded-xl border border-border bg-surface hover:bg-surface-2"
            >
              <Ikon icon={Minus} className="size-5 text-fg" />
            </Pressable>
            <Text role="status" aria-live="polite" className="w-14 text-center text-2xl font-bold tabular-nums text-fg">{v.package_count}</Text>
            <Pressable
              role="button"
              onPress={() => set("package_count", Math.min(99, v.package_count + 1))}
              aria-label="Bir artır"
              className="size-14 items-center justify-center rounded-xl border border-border bg-surface hover:bg-surface-2"
            >
              <Ikon icon={Plus} className="size-5 text-fg" />
            </Pressable>
          </View>
        </View>
        <View>
          <Text className={label}>Kurye adı<Optional /></Text>
          <TextInput
            value={v.full_name}
            onChangeText={(t) => set("full_name", t)}
            autoCapitalize="words"
            autoComplete="off"
            aria-label="Kurye adı (isteğe bağlı)"
            onSubmitEditing={submit}
            className={big}
          />
        </View>
      </View>
      <Pressable
        role="checkbox"
        aria-checked={v.delivered_now}
        aria-label={'Kurye doğrudan sahibine teslim etti İşaretlemezseniz kargo "kulübede bekliyor" olarak kaydedilir'}
        onPress={() => set("delivered_now", !v.delivered_now)}
        className="flex min-h-14 cursor-pointer flex-row items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3"
      >
        <View
          aria-hidden
          className={cn("size-6 items-center justify-center rounded-[4px] border", v.delivered_now ? "border-brand bg-brand" : "border-[#767676] bg-white")}
        >
          {v.delivered_now && <Ikon icon={Check} className="size-4 text-white" strokeWidth={3.5} />}
        </View>
        <View className="shrink">
          <Text className="text-base font-medium text-fg">Kurye doğrudan sahibine teslim etti</Text>
          <Text className="block text-sm font-normal text-muted">İşaretlemezseniz kargo &quot;kulübede bekliyor&quot; olarak kaydedilir</Text>
        </View>
      </Pressable>
      {v.delivered_now && (
        <View>
          <Text className={label}>Teslim alan<Optional /></Text>
          <TextInput
            value={v.delivered_to}
            onChangeText={(t) => set("delivered_to", t)}
            autoCapitalize="words"
            autoComplete="off"
            aria-label="Teslim alan (isteğe bağlı)"
            onSubmitEditing={submit}
            className={big}
          />
        </View>
      )}
      <Msg r={result} />
      <Pressable role="button" disabled={pending} onPress={submit} className={btn("primary", "lg", "h-16 w-full text-lg")}>
        <Ikon icon={pending ? Loader2 : Package} className={cn("size-6 text-brand-fg", pending && "animate-spin")} />
        <Text className={btnText("primary", "lg", "text-lg")}>Kargoyu kaydet</Text>
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Listeler                                                            */
/* ------------------------------------------------------------------ */
function Section({ title, count, hint, children, Icon }: { title: string; count: number; hint?: string; children: ReactNode; Icon: LucideIcon }) {
  return (
    <View role="region" aria-label={title} className="rounded-2xl border border-border bg-surface shadow-card">
      <View className="flex flex-row items-center gap-2 border-b border-border px-4 py-3">
        <Ikon icon={Icon} className="size-5 text-brand" />
        <Text role="heading" aria-level={2} className="text-base font-bold text-fg">{title}</Text>
        <Text className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-semibold tabular-nums text-fg">{count}</Text>
        {hint && web && <Text className="ml-auto hidden text-xs text-muted sm:flex">{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

/** <ul className="divide-y divide-border"> (telefonda ayraç her satırın üstünde). */
function List({ children }: { children: ReactNode }) {
  return <View role="list" className={web ? "divide-y divide-border" : undefined}>{children}</View>;
}
const rowSep = (i: number) => (!web && i > 0 ? "border-t border-border" : undefined);

function InsideRow({ l, i, onChanged }: { l: VisitorLog; i: number; onChanged: () => void }) {
  const { pending, result, run } = useRun(onChanged);
  return (
    <View role="listitem" className={cn("flex flex-row flex-wrap items-center gap-3 px-4 py-3", rowSep(i))}>
      <View className="min-w-[180px] flex-1">
        <Text className="text-base font-semibold text-fg">{l.full_name}</Text>
        <View className="flex flex-row flex-wrap items-center">
          <Text className="text-sm text-muted">{l.destination} · giriş {hhmm(l.entered_at)}</Text>
          {l.plate && (
            <View className="ml-1 flex flex-row items-center gap-1 rounded bg-surface-2 px-1.5">
              <Ikon icon={Car} className="size-3 text-fg" />
              <Text className="font-mono text-xs text-fg">{l.plate}</Text>
            </View>
          )}
        </View>
        {result?.error && <Text role="alert" className="text-sm text-danger">{result.error}</Text>}
      </View>
      <Pressable
        role="button"
        disabled={pending}
        onPress={() => void run(() => eylem<ActionState>("visitors.markExit", { id: l.id }))}
        className={btn("secondary", "lg", "h-12 shrink-0")}
        aria-label={`${l.full_name} çıkış yaptı`}
      >
        <Ikon icon={pending ? Loader2 : LogOut} className={cn("size-5 text-fg", pending && "animate-spin")} />
        <Text className={btnText("secondary", "lg")}>Çıkış yaptı</Text>
      </Pressable>
    </View>
  );
}

function PendingRow({ l, i, onChanged }: { l: VisitorLog; i: number; onChanged: () => void }) {
  const { pending, result, run } = useRun(onChanged);
  return (
    <View role="listitem" className={cn("flex flex-row flex-wrap items-center gap-3 px-4 py-3", rowSep(i))}>
      <View className="min-w-[180px] flex-1">
        <Text className="text-base font-semibold text-fg">{l.full_name}</Text>
        <View className="flex flex-row flex-wrap items-center">
          <Text className="text-sm text-muted">{l.destination} · {hhmm(l.entered_at)}</Text>
          {l.phone && (
            <>
              <Text className="text-sm text-muted"> · </Text>
              <DisLink href={`tel:${l.phone.replace(/[^\d+]/g, "")}`} textClassName="text-sm text-brand-hover">{l.phone}</DisLink>
            </>
          )}
        </View>
        {result?.error && <Text role="alert" className="text-sm text-danger">{result.error}</Text>}
      </View>
      <View className="flex shrink-0 flex-row gap-2">
        <Pressable
          role="button"
          disabled={pending}
          onPress={() => void run(() => eylem<ActionState>("visitors.setApproval", { id: l.id, approval: "onaylandi" }))}
          className={cn(btn("primary", "lg", "h-12"), "bg-success hover:bg-success")}
          aria-label={`${l.full_name} onaylandı`}
        >
          <Ikon icon={Check} className="size-5 text-white" />
          <Text className={btnText("primary", "lg")}>Onayladı</Text>
        </Pressable>
        <Pressable
          role="button"
          disabled={pending}
          onPress={() => void run(() => eylem<ActionState>("visitors.setApproval", { id: l.id, approval: "reddedildi" }))}
          className={btn("danger", "lg", "h-12")}
          aria-label={`${l.full_name} reddedildi`}
        >
          <Ikon icon={X} className="size-5 text-danger" />
          <Text className={btnText("danger", "lg")}>Reddetti</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CargoRow({ l, i, onChanged }: { l: VisitorLog; i: number; onChanged: () => void }) {
  const { pending, result, run } = useRun(onChanged);
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  return (
    <View role="listitem" className={cn("px-4 py-3", rowSep(i))}>
      <View className="flex flex-row flex-wrap items-center gap-3">
        <View className="min-w-[180px] flex-1">
          <Text className="text-base font-semibold text-fg">{l.destination}</Text>
          <Text className="text-sm text-muted">{l.courier} · {l.package_count} paket · {hhmm(l.entered_at)}</Text>
        </View>
        {!open && (
          <Pressable role="button" onPress={() => setOpen(true)} className={btn("secondary", "lg", "h-12 shrink-0")} aria-label={`${l.destination} kargosunu teslim et`}>
            <Ikon icon={PackageCheck} className="size-5 text-fg" />
            <Text className={btnText("secondary", "lg")}>Teslim et</Text>
          </Pressable>
        )}
      </View>
      {open && (
        <View className="mt-3 flex flex-row flex-wrap items-end gap-2">
          <View className="min-w-48 flex-1">
            <Text className="mb-1 block text-sm font-medium text-fg">Teslim alan<Text className="text-muted"> (isteğe bağlı)</Text></Text>
            <TextInput
              value={to}
              onChangeText={setTo}
              autoCapitalize="words"
              autoComplete="off"
              placeholder="Ad soyad"
              aria-label="Teslim alan (isteğe bağlı)"
              className={cn(big, "h-12 text-base")}
            />
          </View>
          <Pressable
            role="button"
            disabled={pending}
            onPress={() => void run(() => eylem<ActionState>("visitors.deliverCargo", { id: l.id, delivered_to: to }))}
            className={btn("primary", "lg", "h-12")}
          >
            <Ikon icon={pending ? Loader2 : Check} className={cn("size-5 text-brand-fg", pending && "animate-spin")} />
            <Text className={btnText("primary", "lg")}>Teslim edildi</Text>
          </Pressable>
          <Pressable role="button" onPress={() => setOpen(false)} className={btn("ghost", "lg", "h-12")}>
            <Text className={btnText("ghost", "lg")}>Vazgeç</Text>
          </Pressable>
        </View>
      )}
      {result?.error && <Text role="alert" className="mt-1 text-sm text-danger">{result.error}</Text>}
    </View>
  );
}

function TodayRow({ l, i, canDelete, onChanged }: { l: VisitorLog; i: number; canDelete: boolean; onChanged: () => void }) {
  const { pending, result, run } = useRun(onChanged);
  const s = logStatus(l);
  const who = l.kind === "kargo" ? `${l.courier} kargo · ${l.package_count} paket` : (l.full_name ?? "");
  return (
    <View role="listitem" className={cn("flex flex-row items-start gap-3 px-4 py-2.5", rowSep(i))}>
      <Text className="w-12 shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-muted">{hhmm(l.entered_at)}</Text>
      <View className="size-8 shrink-0 items-center justify-center rounded-full bg-surface-2" aria-hidden>
        <Ikon icon={l.kind === "kargo" ? Package : Users} className="size-4 text-muted" />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="font-medium text-fg [overflow-wrap:anywhere]">{who}</Text>
        <Text className="text-xs text-muted [overflow-wrap:anywhere]">
          {l.destination}
          {l.plate ? ` · ${l.plate}` : ""}
          {l.exited_at ? ` · çıkış ${hhmm(l.exited_at)}` : ""}
          {l.delivered_at ? ` · teslim ${hhmm(l.delivered_at)}${l.delivered_to ? ` (${l.delivered_to})` : ""}` : ""}
        </Text>
        <View className="mt-1 flex-row">
          <Badge tone={s.tone}>{s.label}</Badge>
        </View>
        {result?.error && <Text role="alert" className="text-xs text-danger">{result.error}</Text>}
      </View>
      {canDelete && (
        <ConfirmDialog
          title="Kayıt silinsin mi?"
          description="Yanlış girilen kaydı siler. Silme işlemi işlem geçmişinde kalır."
          items={[`${hhmm(l.entered_at)} · ${who} · ${l.destination}`]}
          confirmLabel="Sil"
          onConfirm={() => void run(() => eylem<ActionState>("visitors.deleteLog", { id: l.id }))}
        >
          <Pressable
            role="button"
            disabled={pending}
            className="size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-danger-soft hover:text-danger"
            aria-label={`${who} kaydını sil`}
          >
            <Ikon icon={Trash2} className="size-4 text-muted" />
          </Pressable>
        </ConfirmDialog>
      )}
    </View>
  );
}

/** Ekran görünürken dakikada bir veriyi tazeler (eski: document.visibilityState === "visible" iken router.refresh()). */
function useAutoRefresh(onChanged: () => void) {
  useEffect(() => {
    const t = setInterval(() => {
      const visible = web ? typeof document !== "undefined" && document.visibilityState === "visible" : AppState.currentState === "active";
      if (visible) onChanged();
    }, 60_000);
    return () => clearInterval(t);
  }, [onChanged]);
}

export function VisitorDesk({ projectId, desk, myPersonnelId, canDeleteAny, ownDeleteSince, onChanged }: {
  projectId: string; desk: DeskData; myPersonnelId: string | null; canDeleteAny: boolean;
  /** bu andan (ISO) sonra girilen kendi kayıtları silinebilir (personel) */
  ownDeleteSince: string;
  /** eylemden sonra ve dakikada bir veriyi yeniden yükler (eski: router.refresh()) */
  onChanged: () => void;
}) {
  const [tab, setTab] = useState<"ziyaretci" | "kargo">("ziyaretci");
  const listId = useId();
  useAutoRefresh(onChanged);
  // personel: yalnız kendi girdiği ve 30 dakikadan yeni kayıtlar silinebilir (sunucu da denetler)
  const deletable = (l: VisitorLog) =>
    canDeleteAny || (Boolean(myPersonnelId) && l.by_personnel === myPersonnelId && l.entered_at >= ownDeleteSince);

  return (
    <View className="gap-5">
      {web && createElement("datalist", { id: listId }, desk.destinations.map((d) => createElement("option", { key: d, value: d })))}

      <View className="rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
        <View role="tablist" aria-label="Kayıt türü" className={cn("mb-5 gap-2 rounded-2xl bg-surface-2 p-1.5", web ? "grid grid-cols-2" : "flex-row")}>
          {([["ziyaretci", "Ziyaretçi", "Ziyaretçi girişi", UserPlus], ["kargo", "Kargo", "Kargo / teslimat", Package]] as const).map(([k, short, l, Icon]) => {
            const on = tab === k;
            const color = on ? "text-white" : "text-muted";
            return (
              <Pressable
                key={k}
                role="tab"
                aria-label={l}
                aria-selected={on}
                onPress={() => setTab(k)}
                className={cn(
                  "flex h-14 flex-row items-center justify-center gap-2 rounded-xl text-base font-bold transition-colors",
                  on ? "bg-[var(--navy)] text-white shadow" : "text-muted hover:text-fg",
                  !web && "flex-1",
                  !web && on && "bg-navy",
                )}
              >
                <Ikon icon={Icon} className={cn("size-5", color)} />
                <Text className={cn("text-base font-bold sm:hidden", color)}>{short}</Text>
                {web && <Text className={cn("hidden text-base font-bold sm:flex", color)}>{l}</Text>}
              </Pressable>
            );
          })}
        </View>
        {tab === "ziyaretci" ? (
          <VisitorForm key={`v-${projectId}`} projectId={projectId} listId={listId} onChanged={onChanged} />
        ) : (
          <CargoForm key={`c-${projectId}`} projectId={projectId} listId={listId} onChanged={onChanged} />
        )}
      </View>

      {desk.pending.length > 0 && (
        <Section title="Sakin onayı bekleyen" count={desk.pending.length} hint="Sakine ulaşınca işaretleyin" Icon={Phone}>
          <List>{desk.pending.map((l, i) => <PendingRow key={l.id} l={l} i={i} onChanged={onChanged} />)}</List>
        </Section>
      )}

      <Section title="İçerideki ziyaretçiler" count={desk.inside.length} hint="Çıkarken işaretleyin" Icon={Users}>
        {desk.inside.length ? (
          <List>{desk.inside.map((l, i) => <InsideRow key={l.id} l={l} i={i} onChanged={onChanged} />)}</List>
        ) : (
          <Text className="px-4 py-5 text-sm text-muted">Şu an içeride kayıtlı ziyaretçi yok.</Text>
        )}
      </Section>

      <Section title="Kulübede bekleyen kargolar" count={desk.cargo.length} hint="Sahibi alınca teslim edin" Icon={Package}>
        {desk.cargo.length ? (
          <List>{desk.cargo.map((l, i) => <CargoRow key={l.id} l={l} i={i} onChanged={onChanged} />)}</List>
        ) : (
          <Text className="px-4 py-5 text-sm text-muted">Bekleyen kargo yok.</Text>
        )}
      </Section>

      <Section title="Bugünün defteri" count={desk.today.length} Icon={CheckCircle2}>
        {desk.today.length ? (
          <List>{desk.today.map((l, i) => <TodayRow key={l.id} l={l} i={i} canDelete={deletable(l)} onChanged={onChanged} />)}</List>
        ) : (
          <Text className="px-4 py-5 text-sm text-muted">Bugün henüz kayıt yok.</Text>
        )}
      </Section>
    </View>
  );
}
