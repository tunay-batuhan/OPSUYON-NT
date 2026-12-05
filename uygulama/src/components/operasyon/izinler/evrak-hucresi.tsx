/**
 * İzin kaydı satırındaki evrak hücresi (eski panel src/components/forms/leave-forms.tsx → LeaveDocCell):
 * evrak varsa "Evrak görüntüle" + "İndir"; yönetimde dosya seçici "Evrak yükle" / "Değiştir"
 * (documents.prepareUpload → imzalı adrese PUT → leaves.attachLeaveDocument). Liste kendiliğinden yenilenmez.
 */
import { useState } from "react";
import { Text, View } from "react-native";
import { Download, FileUp, Loader2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { DisLink } from "~/components/dis-link";
import { ViewButton } from "~/components/doc-viewer";
import { Ikon } from "~/components/icon";
import { eylem } from "~/lib/api";
import { DosyaSec, imzaliYukle, type SecilenDosya } from "~/components/operasyon/dosya";

export function LeaveDocCell({
  recordId, projectId, documentId, canManage,
}: { recordId: string; projectId: string | null; documentId: string | null; canManage: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doc, setDoc] = useState<string | null>(documentId);
  const [inputKey, setInputKey] = useState(0);

  async function onFile(file: SecilenDosya | undefined) {
    if (!file || !projectId) return;
    if (file.size > 50 * 1024 * 1024) {
      setError("Dosya 50 MB'tan büyük olamaz.");
      setInputKey((k) => k + 1);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const prep = await eylem<{ error: string } | { path: string; signedUrl: string; anonKey: string }>("documents.prepareUpload", {
        projectId, category: "yillik_izin", fileName: file.name,
      });
      if ("error" in prep) throw new Error(prep.error);
      await imzaliYukle(prep.signedUrl, prep.anonKey, file);
      const saved = await eylem<ActionState>("leaves.attachLeaveDocument", {
        recordId, path: prep.path, fileName: file.name, mimeType: file.type, size: file.size,
      });
      if (saved?.error) throw new Error(saved.error);
      setDoc("yeni");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Yüklenemedi");
    } finally {
      setBusy(false);
      setInputKey((k) => k + 1);
    }
  }

  return (
    <View className="flex flex-row flex-wrap items-center gap-2">
      {doc && doc !== "yeni" && (
        <>
          <ViewButton src={`/api/documents/${doc}/view`} title="İzin evrakı" downloadHref={`/api/documents/${doc}`} label="Evrak görüntüle" />
          <DisLink
            href={`/api/documents/${doc}`}
            className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-sm hover:bg-surface-2"
          >
            <Ikon icon={Download} className="size-4 text-fg" />
            <Text className="text-sm text-fg">İndir</Text>
          </DisLink>
        </>
      )}
      {doc === "yeni" && <Text className="text-sm text-success">Evrak yüklendi · sayfayı yenileyin</Text>}
      {canManage && projectId && (
        <DosyaSec
          label={doc ? "Değiştir" : "Evrak yükle"}
          resetKey={inputKey}
          onFile={onFile}
          className="inline-flex cursor-pointer flex-row items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-brand hover:bg-brand-soft"
        >
          <Ikon icon={busy ? Loader2 : FileUp} className={busy ? "size-4 animate-spin text-brand" : "size-4 text-brand"} />
          <Text className="text-sm text-brand">{doc ? "Değiştir" : "Evrak yükle"}</Text>
        </DosyaSec>
      )}
      {!doc && !canManage && <Text className="text-sm text-muted">—</Text>}
      {error && <Text role="alert" className="w-full text-xs text-danger">{error}</Text>}
    </View>
  );
}
