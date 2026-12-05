/**
 * Onay penceresi (eski panelde Radix AlertDialog / ConfirmSubmit): role="alertdialog"; başlık Radix'teki gibi
 * başlık öğesi (h2), açıklama; "Vazgeç" + onay düğmesi. Eski panelin onay penceresiyle aynı metin ve sınıflar.
 * Ortak ~/components/confirm-dialog başlığı başlık rolü taşımadığı için (testler `getByRole("heading")` ile arıyor)
 * operasyon ekranları bunu kullanır.
 */
import { cloneElement, isValidElement, useId, useState, type ReactElement, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { AlertTriangle, Trash2 } from "lucide-react-native";
import { Dialog } from "~/components/dialog";
import { Ikon } from "~/components/icon";
import { btn, btnText, cn } from "~/components/ui";

const TONE = {
  danger: { icon: Trash2, ring: "bg-danger-soft", iconColor: "text-danger", action: "bg-danger hover:brightness-110", actionText: "text-white" },
  warning: { icon: AlertTriangle, ring: "bg-warning-soft", iconColor: "text-warning", action: "bg-brand hover:bg-brand-hover", actionText: "text-brand-fg" },
} as const;

export function OnayPenceresi({
  children, title, description, confirmLabel = "Sil", tone = "danger", onConfirm,
}: {
  /** tetikleyici (tek öğe; onPress'i pencereyi açar) */
  children: ReactNode;
  title: string;
  description?: string;
  confirmLabel?: string;
  tone?: "danger" | "warning";
  onConfirm: () => void;
}) {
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
            <Text nativeID={titleId} role="heading" aria-level={2} className="text-base font-semibold leading-snug text-fg">{title}</Text>
            {description ? (
              <Text nativeID={descId} className="mt-1.5 text-sm leading-relaxed text-muted">{description}</Text>
            ) : (
              <Text nativeID={descId} className="sr-only">Onaylamak için {confirmLabel}, vazgeçmek için Vazgeç</Text>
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
            className={cn("inline-flex h-10 flex-row items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition sm:min-w-24", t.action)}
          >
            {tone === "danger" && <Ikon icon={Trash2} className="size-4 text-white" />}
            <Text className={cn("text-sm font-semibold", t.actionText)}>{confirmLabel}</Text>
          </Pressable>
        </View>
      </Dialog>
    </>
  );
}
