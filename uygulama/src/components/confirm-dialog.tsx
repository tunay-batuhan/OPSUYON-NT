/**
 * Onay penceresi (eski panel src/components/confirm-dialog.tsx, Radix AlertDialog): role="alertdialog", adı başlık,
 * açıklaması açıklama metni; "Vazgeç" ve onay düğmesi (varsayılan "Sil"). Esc / Android geri tuşu vazgeçer.
 * `children` tetikleyicidir (tek öğe; `onPress`'i pencereyi açar), onaylanınca `onConfirm` çalışır.
 */
import { cloneElement, isValidElement, useId, useState, type ReactElement, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react-native";
import { Dialog } from "./dialog";
import { useFormBusy, useFormSubmit } from "./forms/form";
import { Ikon } from "./icon";
import { btn, btnText, cn } from "./ui";

export type ConfirmTone = "danger" | "warning";

export type ConfirmText = {
  /** Kısa soru: "“Bordro 10/2026” silinsin mi?" */
  title: string;
  /** Sonucu anlatan bir-iki cümle */
  description?: ReactNode;
  /** Silinecek/değişecek kalemler (kutuda listelenir) */
  items?: ReactNode[];
  /** Onay düğmesi metni (varsayılan "Sil") */
  confirmLabel?: string;
  tone?: ConfirmTone;
};

const TONE = {
  danger: { icon: Trash2, ring: "bg-danger-soft", iconColor: "text-danger", action: "bg-danger hover:brightness-110 focus-visible:ring-danger/40", actionText: "text-white" },
  warning: { icon: AlertTriangle, ring: "bg-warning-soft", iconColor: "text-warning", action: "bg-brand hover:bg-brand-hover focus-visible:ring-brand/40", actionText: "text-brand-fg" },
} as const;

/** Eski panelle aynı ad; web'de Radix'in takılı kalan `pointer-events` ayarını temizliyordu. Burada gerek yok. */
export function releaseBody() {}

export function ConfirmDialog({
  children, title, description, items, confirmLabel = "Sil", tone = "danger", onConfirm,
}: ConfirmText & { children: ReactNode; onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descId = useId();
  const t = TONE[tone];
  const trigger = isValidElement(children)
    ? cloneElement(children as ReactElement<{ onPress?: () => void }>, { onPress: () => setOpen(true) })
    : children;
  return (
    <>
      {trigger}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={descId}
        dismissOnOverlay={false}
        className="w-[calc(100vw-2rem)] max-w-md"
      >
        <View className="flex flex-row items-start gap-4">
          <View className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", t.ring)} aria-hidden>
            <Ikon icon={t.icon} className={cn("size-5", t.iconColor)} />
          </View>
          <View className="min-w-0 flex-1 pt-0.5">
            <Text nativeID={titleId} role="heading" aria-level={2} className="text-base font-semibold leading-snug text-balance text-fg [overflow-wrap:anywhere]">{title}</Text>
            {description ? (
              <View nativeID={descId} className="mt-1.5">
                {typeof description === "string" ? <Text className="text-sm leading-relaxed text-muted">{description}</Text> : description}
              </View>
            ) : (
              <Text nativeID={descId} className="sr-only">Onaylamak için {confirmLabel}, vazgeçmek için Vazgeç</Text>
            )}
            {items && items.length > 0 && (
              <View className="mt-3 gap-1 rounded-lg bg-surface-2 px-3 py-2.5">
                {items.map((it, i) => (
                  <View key={i} className="flex flex-row gap-2 [overflow-wrap:anywhere]">
                    <View className={cn("mt-2 size-1.5 shrink-0 rounded-full", tone === "danger" ? "bg-danger" : "bg-warning")} aria-hidden />
                    {typeof it === "string" ? <Text className="shrink text-sm text-fg">{it}</Text> : <View className="shrink">{it}</View>}
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>
        <View className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Pressable role="button" onPress={() => setOpen(false)} className={btn("secondary", "md", "sm:min-w-24")}>
            <Text className={btnText("secondary", "md")}>Vazgeç</Text>
          </Pressable>
          <Pressable
            role="button"
            onPress={() => {
              setOpen(false);
              onConfirm();
            }}
            className={cn(
              "inline-flex h-10 flex-row items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition sm:min-w-24 focus-visible:outline-none focus-visible:ring-4",
              t.action,
            )}
          >
            {tone === "danger" && <Ikon icon={Trash2} className="size-4 text-white" />}
            <Text className={cn("text-sm font-semibold", t.actionText)}>{confirmLabel}</Text>
          </Pressable>
        </View>
      </Dialog>
    </>
  );
}

/**
 * Form içindeki gönder düğmesi: önce onay penceresi açılır, onaylanınca form gönderilir (eski: sunucu formu
 * requestSubmit). Expo'da `onConfirm` verilir ya da çevreleyen `<Form>` gönderilir. Gönderim sürerken `icon` yerine
 * döner simge görünür (`pending` ya da formun gönderim durumu).
 */
export function ConfirmSubmit({
  children, className, label, icon, onConfirm, pending, ...text
}: ConfirmText & { children?: ReactNode; className?: string; label?: string; icon?: ReactNode; onConfirm?: () => void; pending?: boolean }) {
  const submit = useFormSubmit();
  const formBusy = useFormBusy();
  const busy = pending ?? formBusy;
  return (
    <ConfirmDialog {...text} onConfirm={() => (onConfirm ? onConfirm() : submit?.())}>
      <Pressable role="button" disabled={busy} aria-label={label} className={className}>
        {busy ? <Ikon icon={Loader2} className="size-4 animate-spin" /> : icon}
        {typeof children === "string" ? <Text>{children}</Text> : children}
      </Pressable>
    </ConfirmDialog>
  );
}
