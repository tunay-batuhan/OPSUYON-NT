/**
 * Pencere (eski panelde <dialog>, Radix Dialog / AlertDialog). role="dialog" ya da "alertdialog", aria-label ya da
 * başlık ile adlandırılır. React Native Modal: web'de belgenin üstüne (portal) çizilir, Esc ve Android geri tuşu
 * `onClose`'u çağırır, odak pencerede kalır. Telefonda klavye açılınca pencere klavyenin üstüne kayar
 * (KeyboardAvoidingView; içinde kutu olan pencerelerde yazılan alan klavyenin altında kalmaz).
 *
 *   <Dialog open={open} onClose={() => setOpen(false)} aria-label="Tarih aralığı seçin">…</Dialog>
 */
import { useEffect, type ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, View } from "react-native";
import { cn } from "./cn";

const web = Platform.OS === "web";

export function Dialog({
  open,
  onClose,
  children,
  role = "dialog",
  "aria-label": label,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
  className,
  overlayClassName,
  dismissOnOverlay = true,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  role?: "dialog" | "alertdialog";
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  /** Pencere kutusunun sınıfları (varsayılan: ortada beyaz kart) */
  className?: string;
  overlayClassName?: string;
  /** Karartılmış arka plana dokununca kapansın mı (AlertDialog'da hayır) */
  dismissOnOverlay?: boolean;
}) {
  // web: Esc kapatır (react-native-web Modal onRequestClose'u Esc'te çağırmıyor)
  useEffect(() => {
    if (!open || !web) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  const overlay = (
    <>
      <Pressable
        aria-hidden
        focusable={false}
        tabIndex={-1}
        onPress={dismissOnOverlay ? onClose : undefined}
        className={cn("confirm-overlay absolute inset-0 bg-slate-950/45", web && "backdrop-blur-[2px]", overlayClassName)}
      />
      <View
        role={role}
        aria-modal
        aria-label={label}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        className={cn(
          "confirm-content w-full max-w-md rounded-2xl bg-surface p-6 text-left text-fg shadow-[0_24px_64px_rgb(12_31_69/0.28)] ring-1 ring-border",
          className,
        )}
      >
        {children}
      </View>
    </>
  );
  return (
    <Modal visible={open} transparent animationType={web ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent>
      {web ? (
        <View className="flex-1 items-center justify-center p-4">{overlay}</View>
      ) : (
        // telefon: klavye açılınca alt boşluk klavye kadar büyür, pencere yukarı kayar (iOS ve Android kenardan kenara)
        <KeyboardAvoidingView behavior="padding" className="flex-1 items-center justify-center p-4">
          {overlay}
        </KeyboardAvoidingView>
      )}
    </Modal>
  );
}
