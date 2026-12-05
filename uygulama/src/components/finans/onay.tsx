/**
 * Onay isteyen satır düğmesi (eski panel ConfirmSubmit + action): ortak ~/components/confirm-dialog penceresini açar,
 * onaylanınca `onConfirm` çalışır; sürerken simge yerine döner simge. `label` düğmenin erişilebilir adı (ör. "Bordro — sil").
 */
import { useState, type ReactNode } from "react";
import { Pressable, Text } from "react-native";
import { Loader2 } from "lucide-react-native";
import { ConfirmDialog, type ConfirmText } from "~/components/confirm-dialog";
import { Ikon } from "~/components/icon";

export type OnayMetni = ConfirmText;

export function OnayDugmesi({
  label, icon, className, textClassName, children, onConfirm, ...metin
}: OnayMetni & {
  label?: string;
  icon?: ReactNode;
  className?: string;
  textClassName?: string;
  children?: ReactNode;
  onConfirm: () => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <ConfirmDialog
      {...metin}
      onConfirm={() => {
        setBusy(true);
        void Promise.resolve()
          .then(onConfirm)
          .finally(() => setBusy(false));
      }}
    >
      <Pressable role="button" aria-label={label} disabled={busy} className={className}>
        {busy ? <Ikon icon={Loader2} className="size-4 animate-spin" /> : icon}
        {typeof children === "string" ? <Text className={textClassName}>{children}</Text> : children}
      </Pressable>
    </ConfirmDialog>
  );
}
