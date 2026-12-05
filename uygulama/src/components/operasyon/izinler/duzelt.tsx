/**
 * İzin gününü / yıllık izin bakiyesini elle düzeltme pencereleri (eski panel src/components/leave-edit.tsx).
 * Kaydedince pencere kapanır ve liste yenilenir (`onSaved`; eski panelde revalidatePath).
 */
import { useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Loader2, Pencil, X } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { Dialog } from "~/components/dialog";
import { Ikon } from "~/components/icon";
import { btn, btnText, cn, inputCls } from "~/components/ui";
import { Yonlendirme, eylem } from "~/lib/api";
import { git } from "~/lib/gezinme";

const num = (v: string) => Number(v.replace(",", "."));
const fmt = (n: number) => (Number.isFinite(n) ? n.toLocaleString("tr-TR", { maximumFractionDigits: 2 }) : "—");
const toField = (n: number) => String(n).replace(".", ",");

/** Küçük düzeltme penceresi: başlık, ✕ Kapat, alanlar, hata, Vazgeç / Kaydet. */
function EditDialog({
  trigger, triggerLabel, title, description, children, onSave, onOpen, onSaved,
}: {
  trigger: ReactNode; triggerLabel: string; title: string; description?: ReactNode; children: ReactNode;
  onSave: () => Promise<ActionState>; onOpen?: () => void; onSaved?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const close = () => setOpen(false);
  const save = async () => {
    setError(null);
    setPending(true);
    try {
      const res = await onSave();
      if (res?.ok) {
        close();
        onSaved?.();
      } else setError(res?.error ?? "Kaydedilemedi.");
    } catch (e) {
      if (e instanceof Yonlendirme) return git(e.yol);
      setError(e instanceof Error ? e.message : "Kaydedilemedi.");
    } finally {
      setPending(false);
    }
  };
  return (
    <>
      <Pressable
        role="button"
        aria-label={triggerLabel}
        {...({ title: triggerLabel } as object)}
        onPress={() => {
          setError(null);
          onOpen?.();
          setOpen(true);
        }}
        className="inline-flex flex-row items-center gap-1 rounded-md px-1.5 py-1 text-xs font-medium text-brand hover:bg-brand-soft"
      >
        {trigger}
      </Pressable>
      <Dialog open={open} onClose={close} aria-label={title} className="w-[calc(100vw-2rem)] max-w-md p-6">
        <View className="flex flex-row items-start justify-between gap-4">
          <Text role="heading" aria-level={2} className="shrink text-base font-semibold leading-snug text-fg">{title}</Text>
          <Pressable role="button" onPress={close} aria-label="Kapat" className="grid size-8 shrink-0 place-items-center items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg">
            <Ikon icon={X} className="size-4 text-muted" />
          </Pressable>
        </View>
        {description ? (
          <View className="mt-1">{typeof description === "string" ? <Text className="text-sm leading-relaxed text-muted">{description}</Text> : description}</View>
        ) : null}
        <View className="mt-4 gap-3">{children}</View>
        {error && (
          <View role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2">
            <Text className="text-sm text-danger">{error}</Text>
          </View>
        )}
        <View className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Pressable role="button" onPress={close} className={btn("secondary", "md", "sm:min-w-24")}>
            <Text className={btnText("secondary", "md")}>Vazgeç</Text>
          </Pressable>
          <Pressable role="button" disabled={pending} onPress={() => void save()} className={btn("primary", "md", "sm:min-w-24")}>
            {pending && <Ikon icon={Loader2} className="size-4 animate-spin text-brand-fg" />}
            <Text className={btnText("primary", "md")}>Kaydet</Text>
          </Pressable>
        </View>
      </Dialog>
    </>
  );
}

function NumberInput({
  label, value, onChange, hint, autoFocus, onSubmit,
}: { label: string; value: string; onChange: (v: string) => void; hint?: string; autoFocus?: boolean; onSubmit?: () => void }) {
  return (
    <View>
      <Text className="mb-1 block text-sm font-medium text-fg">{label}</Text>
      <View className="relative">
        <TextInput
          aria-label={label}
          inputMode="decimal"
          autoComplete="off"
          autoFocus={autoFocus}
          value={value}
          onChangeText={onChange}
          onSubmitEditing={onSubmit}
          className={cn(inputCls, "h-10 pr-12 tabular-nums")}
        />
        <View pointerEvents="none" className="absolute inset-y-0 right-3 justify-center">
          <Text className="text-sm text-muted">gün</Text>
        </View>
      </View>
      {hint && <Text className="mt-1 text-xs text-muted">{hint}</Text>}
    </View>
  );
}

/** İzin kaydının gün sayısını elle düzelt (yarım gün, resmi tatil, vardiya gibi durumlar). */
export function LeaveDaysEdit({ id, days, name, onSaved }: { id: string; days: number; name: string; onSaved?: () => void }) {
  const [value, setValue] = useState(toField(days));
  return (
    <EditDialog
      trigger={<Ikon icon={Pencil} className="size-3.5 text-brand" />}
      triggerLabel={`${name} — izin gününü düzelt`}
      title="İzin gününü düzelt"
      description={`${name} için bu izinde bakiyeden düşecek gün. Yarım gün için 0,5 yazabilirsiniz; tarihler değişmez.`}
      onOpen={() => setValue(toField(days))}
      onSave={() => eylem<ActionState>("leaves.updateLeaveDays", { id, days: value })}
      onSaved={onSaved}
    >
      <NumberInput label="Gün (izin süresi)" value={value} onChange={setValue} autoFocus />
    </EditDialog>
  );
}

/**
 * Yıllık izin bakiyesini elle düzelt. "Kalan izin" doğrudan yazılabilir: yazılınca Hak edilen ona göre ayarlanır.
 * `recorded`: o yıl kaydedilmiş yıllık izin günleri (kayıtlardan gelir, buradan değişmez).
 */
export function LeaveBalanceEdit({
  id, name, year, entitled, carried, used, recorded, onSaved,
}: { id: string; name: string; year: number; entitled: number; carried: number; used: number; recorded: number; onSaved?: () => void }) {
  const [e, setE] = useState(toField(entitled));
  const [c, setC] = useState(toField(carried));
  const [u, setU] = useState(toField(used));
  const [note, setNote] = useState("");
  const left = num(e) + num(c) - num(u) - recorded;
  const [leftText, setLeftText] = useState<string | null>(null); // yazılırken ham metin

  const reset = () => { setE(toField(entitled)); setC(toField(carried)); setU(toField(used)); setNote(""); setLeftText(null); };

  return (
    <EditDialog
      trigger={
        <>
          <Ikon icon={Pencil} className="size-3.5 text-brand" />
          <Text className="text-xs font-medium text-brand">Düzelt</Text>
        </>
      }
      triggerLabel={`${name} — izin bakiyesini düzelt`}
      title={`${year} izin bakiyesini düzelt`}
      description={`${name}. Kalan = hak edilen + devreden − elle düşülen − kayıtlı yıllık izinler (${fmt(recorded)} gün).`}
      onOpen={reset}
      onSave={() => eylem<ActionState>("leaves.updateLeaveBalance", { id, entitled: e, carried: c, used: u, note })}
      onSaved={onSaved}
    >
      <NumberInput
        label="Kalan izin hakkı" autoFocus
        value={leftText ?? (Number.isFinite(left) ? toField(Math.round(left * 100) / 100) : "")}
        onChange={(v) => {
          setLeftText(v);
          const want = num(v);
          // Kalan'ı yazınca Hak edilen ayarlanır: hak = kalan + elle düşülen + kayıtlı − devreden
          if (v.trim() !== "" && Number.isFinite(want)) setE(toField(Math.round((want + num(u) + recorded - num(c)) * 100) / 100));
        }}
        hint="Buraya yazarsanız “Hak edilen” buna göre ayarlanır"
      />
      <View className="gap-3 sm:grid sm:grid-cols-3">
        <NumberInput label="Hak edilen" value={e} onChange={(v) => { setE(v); setLeftText(null); }} />
        <NumberInput label="Devreden" value={c} onChange={(v) => { setC(v); setLeftText(null); }} />
        <NumberInput label="Elle düşülen" value={u} onChange={(v) => { setU(v); setLeftText(null); }} />
      </View>
      <View className={cn("rounded-lg px-3 py-2", left < 0 ? "bg-danger-soft" : "bg-surface-2")}>
        <Text className={cn("text-sm", left < 0 ? "text-danger" : "text-fg")}>
          Kaydedince kalan: <Text className="text-sm font-semibold">{fmt(left)} gün</Text>
          {num(e) < 0 ? " — hak edilen eksi olamaz; elle düşüleni azaltın" : ""}
        </Text>
      </View>
      <View>
        <Text className="mb-1 block text-sm font-medium text-fg">Not (isteğe bağlı)</Text>
        <TextInput
          aria-label="Not (isteğe bağlı)"
          value={note}
          maxLength={200}
          onChangeText={setNote}
          placeholder="Örn. sözleşmeyle +2 gün, 2025'ten devir"
          className={cn(inputCls, "h-10")}
        />
      </View>
    </EditDialog>
  );
}
