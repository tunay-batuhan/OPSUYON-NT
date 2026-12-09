/**
 * Ziyaretçi defteri (eski panel src/components/visitors/visitor-desk.tsx): üstte Ziyaretçi / Kargo seçimi ve büyük,
 * az alanlı form; altında sakin onayı bekleyenler, içerideki ziyaretçiler (Çıkış yaptı), kulübedeki kargolar
 * (Teslim et) ve bugünün defteri. Aynı şemalar (istemcide safeParse), aynı server action'lar, aynı metinler.
 * Ekran sekme / uygulama görünürken dakikada bir kendiliğinden tazelenir (`onRefresh`; eski: router.refresh).
 * "Nereye" önerileri eski paneldeki <datalist> yerine role=listbox / option ile çizilir (kapsam-disi ZYR-18).
 */
import { useEffect, useMemo, useState, useTransition, type ReactNode } from "react";
import { AppState, Platform, Pressable, ScrollView, Text, TextInput, View, type Role, type TextInputProps } from "react-native";
import {
  Car, Check, CheckCircle2, Clock, Loader2, LogOut, Minus, Package, PackageCheck, Phone, Plus, Trash2, UserPlus, Users, X,
  type LucideIcon,
} from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { cargoSchema, firstErrors, visitorSchema } from "@/lib/schemas-visitors";
import { COURIERS, hhmm, logStatus, normalizePlate, type Approval, type VisitorLog } from "@/lib/visitor-shared";
import { matches } from "@/lib/text";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Badge, btn, btnText, cn } from "~/components/ui";
import { Yonlendirme, eylem } from "~/lib/api";
import { git } from "~/lib/gezinme";

export type DeskData = { inside: VisitorLog[]; pending: VisitorLog[]; cargo: VisitorLog[]; today: VisitorLog[]; destinations: string[] };

const web = Platform.OS === "web";
const big = "h-14 w-full rounded-xl border border-border bg-surface px-4 text-lg text-fg placeholder:text-muted/60 focus:border-brand focus:outline-none";
const bigInvalid = "border-danger";
const label = "mb-1.5 block text-sm font-semibold text-fg";
const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
/** Web'e özgü fare olayları (react-native-web iletir; RN tiplerinde yok). */
const webOnly = (props: Record<string, unknown>) => (web ? (props as object) : null);

/** Sunucu işlemi + sonuç mesajı + ekran tazeleme. */
function useRun(onRefresh: () => void) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionState>(null);
  const run = (ad: string, input: unknown, after?: () => void) =>
    start(async () => {
      let r: ActionState;
      try {
        r = await eylem<ActionState>(ad, input);
      } catch (e) {
        if (e instanceof Yonlendirme) return git(e.yol);
        r = { error: e instanceof Error ? e.message : "İşlem tamamlanamadı." };
      }
      setResult(r);
      if (r?.ok) {
        after?.();
        onRefresh();
      }
    });
  return { pending, result, setResult, run };
}

function Msg({ r }: { r: ActionState }) {
  if (!r?.message && !r?.error) return null;
  return (
    <View role={r.error ? "alert" : "status"} className={cn("rounded-xl px-4 py-3", r.error ? "bg-danger-soft" : "bg-success-soft")}>
      <Text className={cn("text-base font-medium", r.error ? "text-danger" : "text-success")}>{r.error ?? r.message}</Text>
    </View>
  );
}

function FieldError({ text }: { text?: string }) {
  return text ? <Text role="alert" className="mt-1 block text-sm text-danger">{text}</Text> : null;
}

/** Etiket (eski: <label htmlFor>); kutunun erişilebilir adı `aria-label` ile aynı metin. */
function Label({ children, required, optional }: { children: string; required?: boolean; optional?: string }) {
  return (
    <Text className={label}>
      {children}
      {required && <Text className="text-danger"> *</Text>}
      {optional && <Text className="font-normal text-muted"> {optional}</Text>}
    </Text>
  );
}

function BigInput({
  value, onChangeText, label: name, placeholder, invalid, className, autoCapitalize, inputMode, onSubmit,
}: {
  value: string; onChangeText: (v: string) => void; label: string; placeholder?: string; invalid?: boolean; className?: string;
  autoCapitalize?: TextInputProps["autoCapitalize"]; inputMode?: TextInputProps["inputMode"]; onSubmit?: () => void;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      aria-label={name}
      aria-invalid={invalid || undefined}
      placeholder={placeholder}
      autoCapitalize={autoCapitalize}
      autoComplete="off"
      autoCorrect={false}
      inputMode={inputMode}
      onSubmitEditing={onSubmit}
      className={cn(big, invalid && bigInvalid, className)}
    />
  );
}

/**
 * "Nereye" kutusu: yazdıkça son kullanılan daire / firma adlarından eşleşenler kutunun ÜSTÜNDE listelenir (altındaki
 * düğmeleri örtmesin), dokununca / Enter ile seçilir, Esc kapatır.
 */
function DestinationInput({
  value, onChange, label: name, placeholder, invalid, options, onSubmit,
}: { value: string; onChange: (v: string) => void; label: string; placeholder: string; invalid?: boolean; options: string[]; onSubmit?: () => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const shown = useMemo(() => {
    const q = value.trim();
    if (!q) return [];
    return options.filter((o) => o !== value && matches(o, q)).slice(0, 8);
  }, [options, value]);
  const visible = open && shown.length > 0;
  const choose = (o: string) => {
    onChange(o);
    setOpen(false);
  };
  return (
    <View className="relative z-20">
      <TextInput
        value={value}
        onChangeText={(t) => {
          onChange(t);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        aria-label={name}
        aria-invalid={invalid || undefined}
        aria-autocomplete="list"
        aria-expanded={visible}
        placeholder={placeholder}
        autoComplete="off"
        autoCorrect={false}
        onKeyPress={(e) => {
          const key = e.nativeEvent.key;
          if (!visible) return;
          if (key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => Math.min(a + 1, shown.length - 1));
          } else if (key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (key === "Escape") {
            e.preventDefault();
            setOpen(false);
          }
        }}
        onSubmitEditing={() => (visible && shown[active] ? choose(shown[active]) : onSubmit?.())}
        submitBehavior={visible ? "submit" : undefined}
        className={cn(big, invalid && bigInvalid)}
      />
      {visible && (
        <ScrollView
          role={"listbox" as Role}
          aria-label="Öneriler"
          keyboardShouldPersistTaps="handled"
          {...webOnly({ onMouseDown: (e: { preventDefault: () => void }) => e.preventDefault() })}
          className="absolute inset-x-0 bottom-full z-30 mb-1 max-h-56 rounded-xl border border-border bg-surface py-1 shadow-lg"
        >
          {shown.map((o, i) => (
            <Pressable
              key={o}
              role="option"
              aria-selected={i === active}
              onHoverIn={() => setActive(i)}
              onPress={() => choose(o)}
              className={cn("px-4 py-2.5", i === active && "bg-brand-soft")}
            >
              <Text className="text-base text-fg">{o}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const APPROVALS: { value: Approval; label: string; Icon: LucideIcon; on: string }[] = [
  { value: "onaylandi", label: "Onayladı", Icon: Check, on: "border-success bg-success" },
  { value: "bekliyor", label: "Ulaşılamadı", Icon: Clock, on: "border-warning bg-warning" },
  { value: "reddedildi", label: "Reddetti", Icon: X, on: "border-danger bg-danger" },
];

function SubmitBig({ pending, icon, children, onPress }: { pending: boolean; icon: LucideIcon; children: string; onPress: () => void }) {
  return (
    <Pressable role="button" disabled={pending} aria-disabled={pending || undefined} onPress={onPress} className={btn("primary", "lg", "h-16 w-full text-lg")}>
      <Ikon icon={pending ? Loader2 : icon} className={cn("size-6 text-brand-fg", pending && "animate-spin")} />
      <Text className={btnText("primary", "lg", "text-lg")}>{children}</Text>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Ziyaretçi girişi                                                    */
/* ------------------------------------------------------------------ */
function VisitorForm({ projectId, destinations, onRefresh }: { projectId: string; destinations: string[]; onRefresh: () => void }) {
  const empty = { full_name: "", phone: "", plate: "", destination: "", approval: "" as Approval | "", note: "" };
  const [v, setV] = useState(empty);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const { pending, result, setResult, run } = useRun(onRefresh);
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
    run("visitors.recordVisitor", parsed.data, () => setV(empty));
  }
  return (
    <View role="form" className="gap-4">
      <View>
        <Label required>Ad soyad</Label>
        <BigInput value={v.full_name} onChangeText={(t) => set("full_name", t)} label="Ad soyad" autoCapitalize="words" placeholder="Örn. Ahmet Yılmaz" invalid={Boolean(errs.full_name)} onSubmit={submit} />
        <FieldError text={errs.full_name} />
      </View>
      <View className={cn("gap-4", web ? "grid grid-cols-1 sm:grid-cols-2" : "")}>
        <View>
          <Label>Telefon</Label>
          <BigInput value={v.phone} onChangeText={(t) => set("phone", t)} label="Telefon" inputMode="tel" placeholder="0532 123 45 67" invalid={Boolean(errs.phone)} onSubmit={submit} />
          <FieldError text={errs.phone} />
        </View>
        <View>
          <Label>Araç plakası</Label>
          <BigInput
            value={v.plate}
            onChangeText={(t) => set("plate", normalizePlate(t))}
            label="Araç plakası"
            autoCapitalize="characters"
            placeholder="Araçla geldiyse: 34ABC123"
            className="uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal"
            onSubmit={submit}
          />
        </View>
      </View>
      <View className="z-20">
        <Label required>Nereye geldi? (daire / firma)</Label>
        <DestinationInput
          value={v.destination}
          onChange={(t) => set("destination", t)}
          label="Nereye geldi? (daire / firma)"
          placeholder="Örn. A Blok 12 · Yılmaz ailesi"
          invalid={Boolean(errs.destination)}
          options={destinations}
          onSubmit={submit}
        />
        <FieldError text={errs.destination} />
      </View>
      <View role="group" aria-label="Daire sakini / firma ziyaretçiyi onayladı mı?">
        <Label required>Daire sakini / firma ziyaretçiyi onayladı mı?</Label>
        <View className="flex flex-row gap-2">
          {APPROVALS.map((a) => {
            const on = v.approval === a.value;
            return (
              <Pressable
                key={a.value}
                role="button"
                aria-pressed={on}
                onPress={() => set("approval", a.value)}
                className={cn(
                  "h-16 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border-2 transition-colors sm:flex-row sm:gap-2",
                  on ? a.on : "border-border bg-surface hover:bg-surface-2",
                )}
              >
                <Ikon icon={a.Icon} className={cn("size-5", on ? "text-white" : "text-fg")} />
                <Text className={cn("text-sm font-bold sm:text-base", on ? "text-white" : "text-fg")}>{a.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <FieldError text={errs.approval} />
      </View>
      <View>
        <Label optional="(isteğe bağlı)">Not</Label>
        <BigInput value={v.note} onChangeText={(t) => set("note", t)} label="Not (isteğe bağlı)" placeholder="Örn. tadilat ustası, 2 kişi" onSubmit={submit} />
      </View>
      <Msg r={result} />
      <SubmitBig pending={pending} icon={UserPlus} onPress={submit}>Girişi kaydet</SubmitBig>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Kargo / teslimat                                                     */
/* ------------------------------------------------------------------ */
function CargoForm({ projectId, destinations, onRefresh }: { projectId: string; destinations: string[]; onRefresh: () => void }) {
  const empty = { courier: "", other: "", destination: "", package_count: 1, full_name: "", note: "", delivered_now: false, delivered_to: "" };
  const [v, setV] = useState(empty);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const { pending, result, setResult, run } = useRun(onRefresh);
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
    run("visitors.recordCargo", parsed.data, () => setV(empty));
  }
  return (
    <View role="form" className="gap-4">
      <View role="group" aria-label="Kargo / teslimat firması">
        <Label required>Kargo / teslimat firması</Label>
        <View className={cn("gap-2", web ? "grid grid-cols-2 sm:grid-cols-4" : "flex-row flex-wrap")}>
          {[...COURIERS, "Diğer"].map((c) => (
            <Pressable
              key={c}
              role="button"
              aria-pressed={v.courier === c}
              onPress={() => set("courier", c)}
              className={cn(
                "h-12 items-center justify-center rounded-xl border-2 px-2 transition-colors",
                !web && "min-w-[47%] flex-1",
                v.courier === c ? "border-brand bg-brand" : "border-border bg-surface hover:bg-surface-2",
              )}
            >
              <Text className={cn("text-center text-sm font-semibold", v.courier === c ? "text-brand-fg" : "text-fg")}>{c}</Text>
            </Pressable>
          ))}
        </View>
        {v.courier === "Diğer" && (
          <BigInput value={v.other} onChangeText={(t) => set("other", t)} label="Firma adı" placeholder="Firma adını yazın" className="mt-2" onSubmit={submit} />
        )}
        <FieldError text={errs.courier} />
      </View>
      <View className="z-20">
        <Label required>Kime? (daire / firma)</Label>
        <DestinationInput
          value={v.destination}
          onChange={(t) => set("destination", t)}
          label="Kime? (daire / firma)"
          placeholder="Örn. B Blok 7"
          invalid={Boolean(errs.destination)}
          options={destinations}
          onSubmit={submit}
        />
        <FieldError text={errs.destination} />
      </View>
      <View className={cn("gap-4", web ? "grid grid-cols-1 sm:grid-cols-2" : "")}>
        <View>
          <Label>Paket sayısı</Label>
          <View className="flex h-14 flex-row items-center gap-2" role="group" aria-label="Paket sayısı">
            <Pressable role="button" onPress={() => set("package_count", Math.max(1, v.package_count - 1))} aria-label="Bir azalt" className="size-14 items-center justify-center rounded-xl border border-border bg-surface hover:bg-surface-2">
              <Ikon icon={Minus} className="size-5 text-fg" />
            </Pressable>
            <View role="status" aria-live="polite" className="w-14 items-center">
              <Text className="text-center text-2xl font-bold tabular-nums text-fg">{v.package_count}</Text>
            </View>
            <Pressable role="button" onPress={() => set("package_count", Math.min(99, v.package_count + 1))} aria-label="Bir artır" className="size-14 items-center justify-center rounded-xl border border-border bg-surface hover:bg-surface-2">
              <Ikon icon={Plus} className="size-5 text-fg" />
            </Pressable>
          </View>
        </View>
        <View>
          <Label optional="(isteğe bağlı)">Kurye adı</Label>
          <BigInput value={v.full_name} onChangeText={(t) => set("full_name", t)} label="Kurye adı (isteğe bağlı)" autoCapitalize="words" onSubmit={submit} />
        </View>
      </View>
      <Pressable
        role="checkbox"
        aria-checked={v.delivered_now}
        aria-label={`Kurye doğrudan sahibine teslim etti İşaretlemezseniz kargo "kulübede bekliyor" olarak kaydedilir`}
        onPress={() => set("delivered_now", !v.delivered_now)}
        className="flex min-h-14 cursor-pointer flex-row items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3"
      >
        <View aria-hidden className={cn("size-6 items-center justify-center rounded border", v.delivered_now ? "border-brand bg-brand" : "border-[#767676] bg-white")}>
          {v.delivered_now && <Ikon icon={Check} className="size-4 text-white" strokeWidth={3.5} />}
        </View>
        <View className="shrink">
          <Text className="text-base font-medium text-fg">Kurye doğrudan sahibine teslim etti</Text>
          <Text className="block text-sm font-normal text-muted">İşaretlemezseniz kargo &quot;kulübede bekliyor&quot; olarak kaydedilir</Text>
        </View>
      </Pressable>
      {v.delivered_now && (
        <View>
          <Label optional="(isteğe bağlı)">Teslim alan</Label>
          <BigInput value={v.delivered_to} onChangeText={(t) => set("delivered_to", t)} label="Teslim alan (isteğe bağlı)" autoCapitalize="words" onSubmit={submit} />
        </View>
      )}
      <Msg r={result} />
      <SubmitBig pending={pending} icon={Package} onPress={submit}>Kargoyu kaydet</SubmitBig>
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
        {hint && <Text className="ml-auto hidden text-xs text-muted sm:flex">{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

/** <ul className="divide-y divide-border"> */
function Liste({ children }: { children: ReactNode[] }) {
  return (
    <View role="list" className="divide-y divide-border">
      {children}
    </View>
  );
}
const li = (i: number) => cn(!web && i > 0 && "border-t border-border");

function InsideRow({ l, i, onRefresh }: { l: VisitorLog; i: number; onRefresh: () => void }) {
  const { pending, result, run } = useRun(onRefresh);
  return (
    <View role="listitem" className={cn("flex flex-row flex-wrap items-center gap-3 px-4 py-3", li(i))}>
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
      <Pressable role="button" disabled={pending} onPress={() => run("visitors.markExit", { id: l.id })} className={btn("secondary", "lg", "h-12 shrink-0")} aria-label={`${l.full_name} çıkış yaptı`}>
        <Ikon icon={pending ? Loader2 : LogOut} className={cn("size-5 text-fg", pending && "animate-spin")} />
        <Text className={btnText("secondary", "lg")}>Çıkış yaptı</Text>
      </Pressable>
    </View>
  );
}

function PendingRow({ l, i, onRefresh }: { l: VisitorLog; i: number; onRefresh: () => void }) {
  const { pending, result, run } = useRun(onRefresh);
  return (
    <View role="listitem" className={cn("flex flex-row flex-wrap items-center gap-3 px-4 py-3", li(i))}>
      <View className="min-w-[180px] flex-1">
        <Text className="text-base font-semibold text-fg">{l.full_name}</Text>
        <View className="flex flex-row flex-wrap items-center">
          <Text className="text-sm text-muted">{l.destination} · {hhmm(l.entered_at)}</Text>
          {l.phone && (
            <>
              <Text className="text-sm text-muted"> · </Text>
              <DisLink href={tel(l.phone)} textClassName="text-sm text-brand-hover">{l.phone}</DisLink>
            </>
          )}
        </View>
        {result?.error && <Text role="alert" className="text-sm text-danger">{result.error}</Text>}
      </View>
      <View className="flex shrink-0 flex-row gap-2">
        <Pressable role="button" disabled={pending} onPress={() => run("visitors.setApproval", { id: l.id, approval: "onaylandi" })} className={cn(btn("primary", "lg", "h-12"), "bg-success hover:bg-success")} aria-label={`${l.full_name} onaylandı`}>
          <Ikon icon={Check} className="size-5 text-white" />
          <Text className={btnText("primary", "lg", "text-white")}>Onayladı</Text>
        </Pressable>
        <Pressable role="button" disabled={pending} onPress={() => run("visitors.setApproval", { id: l.id, approval: "reddedildi" })} className={btn("danger", "lg", "h-12")} aria-label={`${l.full_name} reddedildi`}>
          <Ikon icon={X} className="size-5 text-danger" />
          <Text className={btnText("danger", "lg")}>Reddetti</Text>
        </Pressable>
      </View>
    </View>
  );
}

function CargoRow({ l, i, onRefresh }: { l: VisitorLog; i: number; onRefresh: () => void }) {
  const { pending, result, run } = useRun(onRefresh);
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState("");
  const deliver = () => run("visitors.deliverCargo", { id: l.id, delivered_to: to });
  return (
    <View role="listitem" className={cn("px-4 py-3", li(i))}>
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
            <Text className="mb-1 block text-sm font-medium text-fg">
              Teslim alan <Text className="text-muted">(isteğe bağlı)</Text>
            </Text>
            <BigInput value={to} onChangeText={setTo} label="Teslim alan (isteğe bağlı)" autoCapitalize="words" placeholder="Ad soyad" className="h-12 text-base" onSubmit={deliver} />
          </View>
          <Pressable role="button" disabled={pending} onPress={deliver} className={btn("primary", "lg", "h-12")}>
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

function TodayRow({ l, i, canDelete, onRefresh }: { l: VisitorLog; i: number; canDelete: boolean; onRefresh: () => void }) {
  const { pending, result, run } = useRun(onRefresh);
  const s = logStatus(l);
  const who = l.kind === "kargo" ? `${l.courier} kargo · ${l.package_count} paket` : l.full_name;
  return (
    <View role="listitem" className={cn("flex flex-row items-start gap-3 px-4 py-2.5", li(i))}>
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
        <View className="mt-1"><Badge tone={s.tone}>{s.label}</Badge></View>
        {result?.error && <Text role="alert" className="text-xs text-danger">{result.error}</Text>}
      </View>
      {canDelete && (
        <ConfirmDialog
          title="Kayıt silinsin mi?"
          description="Yanlış girilen kaydı siler. Silme işlemi işlem geçmişinde kalır."
          items={[`${hhmm(l.entered_at)} · ${who} · ${l.destination}`]}
          confirmLabel="Sil"
          onConfirm={() => run("visitors.deleteLog", { id: l.id })}
        >
          <Pressable role="button" disabled={pending} className="size-9 shrink-0 items-center justify-center rounded-lg hover:bg-danger-soft" aria-label={`${who} kaydını sil`}>
            <Ikon icon={Trash2} className="size-4 text-muted" />
          </Pressable>
        </ConfirmDialog>
      )}
    </View>
  );
}

/** Sekme / uygulama görünür mü. */
function visible() {
  if (web) return typeof document === "undefined" || document.visibilityState === "visible";
  return AppState.currentState === "active";
}

export function VisitorDesk({ projectId, desk, myPersonnelId, canDeleteAny, ownDeleteSince, onRefresh }: {
  projectId: string; desk: DeskData; myPersonnelId: string | null; canDeleteAny: boolean;
  /** bu andan (ISO) sonra girilen kendi kayıtları silinebilir (personel) */
  ownDeleteSince: string;
  /** defter verisini yeniden yükler (eski: router.refresh) */
  onRefresh: () => void;
}) {
  const [tab, setTab] = useState<"ziyaretci" | "kargo">("ziyaretci");
  useEffect(() => {
    const t = setInterval(() => {
      if (visible()) onRefresh();
    }, 60_000);
    return () => clearInterval(t);
  }, [onRefresh]);
  // personel: yalnız kendi girdiği ve 30 dakikadan yeni kayıtlar silinebilir (sunucu da denetler)
  const deletable = (l: VisitorLog) =>
    canDeleteAny || (Boolean(myPersonnelId) && l.by_personnel === myPersonnelId && l.entered_at >= ownDeleteSince);

  return (
    <View className="gap-5">
      <View className="z-10 rounded-2xl border border-border bg-surface p-4 shadow-card sm:p-5">
        <View role="tablist" aria-label="Kayıt türü" className="mb-5 flex flex-row gap-2 rounded-2xl bg-surface-2 p-1.5">
          {([["ziyaretci", "Ziyaretçi", "Ziyaretçi girişi", UserPlus], ["kargo", "Kargo", "Kargo / teslimat", Package]] as const).map(([k, short, l, Icon]) => {
            const on = tab === k;
            return (
              <Pressable
                key={k}
                role="tab"
                aria-label={l}
                aria-selected={on}
                onPress={() => setTab(k)}
                className={cn("h-14 flex-1 flex-row items-center justify-center gap-2 rounded-xl transition-colors", on ? "bg-navy shadow" : "hover:text-fg")}
              >
                <Ikon icon={Icon} className={cn("size-5", on ? "text-white" : "text-muted")} />
                {web ? (
                  <>
                    <Text className={cn("text-base font-bold sm:hidden", on ? "text-white" : "text-muted")}>{short}</Text>
                    <Text className={cn("hidden text-base font-bold sm:flex", on ? "text-white" : "text-muted")}>{l}</Text>
                  </>
                ) : (
                  <Text className={cn("text-base font-bold", on ? "text-white" : "text-muted")}>{short}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
        {tab === "ziyaretci" ? (
          <VisitorForm key={`v-${projectId}`} projectId={projectId} destinations={desk.destinations} onRefresh={onRefresh} />
        ) : (
          <CargoForm key={`c-${projectId}`} projectId={projectId} destinations={desk.destinations} onRefresh={onRefresh} />
        )}
      </View>

      {desk.pending.length > 0 && (
        <Section title="Sakin onayı bekleyen" count={desk.pending.length} hint="Sakine ulaşınca işaretleyin" Icon={Phone}>
          <Liste>{desk.pending.map((l, i) => <PendingRow key={l.id} l={l} i={i} onRefresh={onRefresh} />)}</Liste>
        </Section>
      )}

      <Section title="İçerideki ziyaretçiler" count={desk.inside.length} hint="Çıkarken işaretleyin" Icon={Users}>
        {desk.inside.length ? (
          <Liste>{desk.inside.map((l, i) => <InsideRow key={l.id} l={l} i={i} onRefresh={onRefresh} />)}</Liste>
        ) : (
          <Text className="px-4 py-5 text-sm text-muted">Şu an içeride kayıtlı ziyaretçi yok.</Text>
        )}
      </Section>

      <Section title="Kulübede bekleyen kargolar" count={desk.cargo.length} hint="Sahibi alınca teslim edin" Icon={Package}>
        {desk.cargo.length ? (
          <Liste>{desk.cargo.map((l, i) => <CargoRow key={l.id} l={l} i={i} onRefresh={onRefresh} />)}</Liste>
        ) : (
          <Text className="px-4 py-5 text-sm text-muted">Bekleyen kargo yok.</Text>
        )}
      </Section>

      <Section title="Bugünün defteri" count={desk.today.length} Icon={CheckCircle2}>
        {desk.today.length ? (
          <Liste>{desk.today.map((l, i) => <TodayRow key={l.id} l={l} i={i} canDelete={deletable(l)} onRefresh={onRefresh} />)}</Liste>
        ) : (
          <Text className="px-4 py-5 text-sm text-muted">Bugün henüz kayıt yok.</Text>
        )}
      </Section>
    </View>
  );
}
