/**
 * Dosya seçme ve imzalı adrese yükleme (eski panelde <input type="file"> + `fetch(signedUrl, { method: "PUT" })`).
 *
 * Web: görünmez gerçek <input type="file"> (erişilebilir adı `label`; testlerin `setInputFiles` adımı bununla çalışır),
 *      görünen kutuya basınca dosya penceresi açılır.
 * Telefon: kutuya basınca telefondaSec() (~/lib/dosya): görsel kabul ediliyorsa "Fotoğraf çek / Galeriden seç / Dosya seç" sorulur (iOS'ta dosya
 *      seçicisi Fotoğraflar arşivini göstermez), değilse doğrudan sistem dosya seçicisi açılır. Seçilen dosya
 *      { uri, name, type } olarak FormData'ya eklenir.
 *
 *   <DosyaSec label="Dosya" accept=".pdf" onFile={(f) => …}>{görünen kutu}</DosyaSec>
 *   await imzaliYukle(prep.signedUrl, prep.anonKey, f)   // supabase-js uploadToSignedUrl ile aynı istek
 */
import { createElement, useRef, type ReactNode } from "react";
import { Platform, Pressable } from "react-native";
import { telefondaSec, type SecilenDosya } from "~/lib/dosya";

export { telefondaSec };

const web = Platform.OS === "web";

export type { SecilenDosya };

export function DosyaSec({
  label, accept, disabled, multiple, onFile, onFiles, resetKey, className, children, id,
}: {
  /** gerçek dosya kutusunun erişilebilir adı (eski panelde <label htmlFor>) */
  label: string;
  accept?: string;
  disabled?: boolean;
  multiple?: boolean;
  onFile?: (f: SecilenDosya | undefined) => void;
  onFiles?: (f: SecilenDosya[]) => void;
  /** değişince kutu sıfırlanır (aynı dosya yeniden seçilebilsin) */
  resetKey?: number | string;
  className?: string;
  children: ReactNode;
  id?: string;
}) {
  const input = useRef<HTMLInputElement | null>(null);
  if (!web) {
    return (
      <Pressable
        role="button"
        aria-label={label}
        disabled={disabled}
        onPress={() =>
          void telefondaSec(accept, multiple).then((files) => {
            if (!files.length) return;
            onFile?.(files[0]);
            onFiles?.(files);
          })
        }
        className={className}
      >
        {children}
      </Pressable>
    );
  }
  return (
    <Pressable
      disabled={disabled}
      focusable={false}
      tabIndex={-1}
      onPress={() => input.current?.click()}
      className={className}
    >
      {children}
      {createElement("input", {
        key: resetKey,
        id,
        ref: input,
        type: "file",
        accept,
        multiple,
        disabled,
        "aria-label": label,
        className: "sr-only",
        style: { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden" },
        onClick: (e: { stopPropagation: () => void }) => e.stopPropagation(),
        onChange: (e: { target: { files: FileList | null } }) => {
          const files = Array.from(e.target.files ?? []).map(fromFile);
          onFile?.(files[0]);
          onFiles?.(files);
        },
      })}
    </Pressable>
  );
}

function fromFile(f: File): SecilenDosya {
  return { name: f.name, size: f.size, type: f.type, body: f };
}

/** İmzalı adrese yükleme (eski paneldeki istekle aynı: FormData, cacheControl 3600, apikey, x-upsert false). */
export async function imzaliYukle(signedUrl: string, anonKey: string, dosya: SecilenDosya, upsert = false): Promise<void> {
  const body = new FormData();
  body.append("cacheControl", "3600");
  body.append("", dosya.body as Blob);
  const res = await fetch(signedUrl, { method: "PUT", body, headers: { apikey: anonKey, "x-upsert": upsert ? "true" : "false" } });
  if (!res.ok) throw new Error("Dosya yüklenemedi");
}
