/**
 * Görev dosyaları: dosya seçici (eski panelde gizli <input type="file"> + "Fotoğraf ekle" / "Fotoğraf / belge ekle"
 * düğmeleri) ve yükleme (eski src/components/tasks/upload.ts ile aynı kurallar ve hata metinleri).
 * Telefon: `ac()` galeri / dosya seçicisini açar (telefondaSec, bkz. ~/components/operasyon/dosya); `girdi` yoktur.
 */
import { createElement, useRef, useState } from "react";
import { Platform } from "react-native";
import { TASK_FILE_ACCEPT, TASK_FILE_MAX, taskFileExt } from "@/lib/schemas-tasks";
import type { ActionState } from "@/lib/action-types";
import { eylem } from "~/lib/api";
import { imzaliYukle, telefondaSec, type SecilenDosya } from "~/components/operasyon/dosya";

const web = Platform.OS === "web";

/** Gizli dosya kutusu + açıcı. `girdi` sayfaya konur, `ac()` dosya penceresini açar. */
export function useDosyaSecici(onFiles: (files: SecilenDosya[]) => void, { multiple = true, accept = TASK_FILE_ACCEPT, label }: { multiple?: boolean; accept?: string; label?: string } = {}) {
  const input = useRef<HTMLInputElement | null>(null);
  const [key, setKey] = useState(0);
  const girdi = web
    ? createElement("input", {
        key,
        ref: input,
        type: "file",
        multiple,
        accept,
        tabIndex: -1,
        "aria-hidden": label ? undefined : true,
        "aria-label": label,
        className: "sr-only",
        style: { position: "absolute", width: 1, height: 1, opacity: 0, overflow: "hidden", pointerEvents: "none" },
        onChange: (e: { target: { files: FileList | null } }) => {
          // dosyalar kutu temizlenmeden ÖNCE kopyalanır
          const picked = Array.from(e.target.files ?? []).map((f) => ({ name: f.name, size: f.size, type: f.type, body: f }) as SecilenDosya);
          setKey((k) => k + 1);
          onFiles(picked);
        },
      })
    : null;
  const ac = () => {
    if (web) input.current?.click();
    else void telefondaSec(accept, multiple).then((picked) => picked.length && onFiles(picked));
  };
  return { girdi, ac };
}

/** Görev dosyasını imzalı adresle doğrudan Storage'a yükler ve göreve bağlar. Hata olursa mesajla fırlatır. */
export async function uploadTaskFile(taskId: string, file: SecilenDosya, stage?: "issue" | "finish"): Promise<void> {
  if (!taskFileExt(file.name, file.type)) throw new Error(`${file.name}: yalnızca fotoğraf (JPG, PNG, WEBP, HEIC) ya da PDF eklenebilir`);
  if (file.size === 0) throw new Error(`${file.name}: dosya boş`);
  if (file.size > TASK_FILE_MAX) throw new Error(`${file.name}: dosya 50 MB'tan büyük olamaz`);
  const prep = await eylem<{ path: string; signedUrl: string; anonKey: string } | { error: string }>("tasks.prepareTaskUpload", {
    taskId, fileName: file.name, mime: file.type, size: file.size,
  });
  if ("error" in prep) throw new Error(prep.error);
  try {
    await imzaliYukle(prep.signedUrl, prep.anonKey, file);
  } catch {
    throw new Error(`${file.name}: yüklenemedi`);
  }
  const reg = await eylem<ActionState>("tasks.registerTaskFile", { taskId, path: prep.path, fileName: file.name, mime: file.type, size: file.size, stage });
  if (reg?.error) throw new Error(reg.error);
}
