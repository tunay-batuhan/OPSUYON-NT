/**
 * Dosya seçimi (eski panelde <input type="file">). Web: gerçek, görünmez (sr-only) dosya kutusu; erişilebilir adı
 * `label` (testler getByLabel(/^Dosya/).setInputFiles(...) ile dosya verir). Telefon: görünür öğe yok; `open()` sistem
 * dosya seçicisini açar (~/lib/dosya dosyaSec), seçilen dosya onFile'a File gibi verilir (FormData'ya eklenebilir).
 */
import { createElement, forwardRef, useImperativeHandle, useRef } from "react";
import { Platform } from "react-native";
import { dosyaSec } from "~/lib/dosya";

const web = Platform.OS === "web";

export type DosyaSeciciRef = { open: () => void; clear: () => void };

export const DosyaSecici = forwardRef<DosyaSeciciRef, {
  id?: string;
  label: string;
  accept?: string;
  disabled?: boolean;
  onFile: (file: File | undefined) => void;
  /** erişilebilirlik ağacından gizle (düğmeyle açılan kutu; eski: aria-hidden + tabIndex -1) */
  hidden?: boolean;
}>(function DosyaSecici({ id, label, accept, disabled, onFile, hidden }, ref) {
  const input = useRef<HTMLInputElement | null>(null);
  useImperativeHandle(ref, () => ({
    open: () => {
      if (web) input.current?.click();
      else if (!disabled) void dosyaSec(accept).then((f) => f && onFile(f));
    },
    clear: () => {
      if (input.current) input.current.value = "";
    },
  }));
  if (!web) return null;
  return createElement("input", {
    ref: input,
    id,
    type: "file",
    accept,
    disabled,
    "aria-label": hidden ? undefined : label,
    "aria-hidden": hidden || undefined,
    tabIndex: hidden ? -1 : undefined,
    className: "sr-only",
    onChange: (e: { target: { files: FileList | null } }) => onFile(e.target.files?.[0] ?? undefined),
  });
});

/** Dosyayı imzalı adrese yükler (supabase-js `uploadToSignedUrl` ile aynı istek; eski panelle aynı). */
export async function imzaliAdreseYukle(signedUrl: string, anonKey: string, file: File) {
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", file);
  const res = await fetch(signedUrl, { method: "PUT", body, headers: { apikey: anonKey, "x-upsert": "false" } });
  if (!res.ok) throw new Error("Dosya yüklenemedi");
}
