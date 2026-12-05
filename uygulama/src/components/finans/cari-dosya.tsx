/**
 * Cari hareket dosyaları (eski panel src/app/(app)/cari-hesap/ledger-file.tsx): imzalı adresle doğrudan Storage'a
 * yükleme (firm-ledger.prepareLedgerUpload), satırdaki "Dosya ekle / Değiştir / Kaldır" ve formdaki dosya kutusu.
 */
import { createElement, useRef, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { CheckCircle2, FileUp, Loader2, Paperclip, RefreshCw, X } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { LEDGER_FILE_ACCEPT, LEDGER_FILE_MAX, ledgerFileExt } from "@/lib/schemas-ledger";
import { Ikon } from "~/components/icon";
import { cn } from "~/components/ui";
import { eylem, form } from "~/lib/api";
import { DosyaSecici, imzaliAdreseYukle, type DosyaSeciciRef } from "./dosya-secici";
import { OnayDugmesi } from "./onay";

const web = Platform.OS === "web";

/** Dosyayı imzalı adresle doğrudan Storage'a yükler (firmanın klasörüne); Storage yolunu döner. */
export async function uploadLedgerFile(organizationId: string, file: File): Promise<string> {
  if (!ledgerFileExt(file.name)) throw new Error("Yalnızca PDF ya da görsel (JPG, PNG, WEBP, GIF) yüklenebilir");
  if (file.size > LEDGER_FILE_MAX) throw new Error("Dosya 50 MB'tan büyük olamaz");
  if (file.size === 0) throw new Error("Dosya boş");
  const prep = await eylem<{ error: string } | { path: string; signedUrl: string; anonKey: string }>("firm-ledger.prepareLedgerUpload", {
    organizationId, fileName: file.name, size: file.size,
  });
  if ("error" in prep) throw new Error(prep.error);
  await imzaliAdreseYukle(prep.signedUrl, prep.anonKey, file);
  return prep.path;
}

/** Yüklenip kayda bağlanmamış dosyayı siler (eski: discardLedgerUpload). */
export const discardLedgerUpload = (path: string) => void eylem("firm-ledger.discardLedgerUpload", path).catch(() => undefined);

const rowBtn = "inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium hover:bg-surface-2 disabled:opacity-60";

/** Web'de <button title=…> (react-native-web `title` aktarmıyor; testler title'ı denetler), telefonda Pressable. */
function TitleButton({
  label, title, disabled, onPress, className, children,
}: { label: string; title: string; disabled?: boolean; onPress: () => void; className: string; children: ReactNode }) {
  if (web) {
    return createElement("button", { type: "button", "aria-label": label, title, disabled, onClick: onPress, className }, children);
  }
  return (
    <Pressable role="button" aria-label={label} disabled={disabled} onPress={onPress} className={className}>
      {children}
    </Pressable>
  );
}

/**
 * Hareketler tablosunda (yalnızca finans yöneticisi): dosyası olmayan kayda "Dosya ekle", dosyası olana
 * "Değiştir" (yeni dosya seçilir) ve "Kaldır". Dosya seçilince hemen yüklenir ve kayda bağlanır; sonra `onChanged`.
 */
export function LedgerFileActions({
  id, organizationId, hasFile, label, kindLabel, onChanged,
}: { id: string; organizationId: string; hasFile: boolean; label: string; kindLabel: string; onChanged?: () => void | Promise<void> }) {
  const input = useRef<DosyaSeciciRef>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    input.current?.clear();
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const path = await uploadLedgerFile(organizationId, file);
      const res = await eylem<ActionState>("firm-ledger.attachLedgerFile", { id, file_path: path, file_name: file.name });
      if (res?.error) throw new Error(res.error);
      await onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dosya yüklenemedi");
    } finally {
      setBusy(false);
    }
  }

  const tone = hasFile ? "text-fg" : "text-brand";
  return (
    <View className={cn("inline-flex flex-row flex-wrap items-center justify-end gap-2", !error && "xl:flex-nowrap")}>
      <DosyaSecici ref={input} label={label} accept={LEDGER_FILE_ACCEPT} hidden onFile={(f) => void onFile(f)} />
      <TitleButton
        disabled={busy}
        onPress={() => input.current?.open()}
        label={`${label} — ${hasFile ? "dosyayı değiştir" : "dosya ekle"}`}
        title={hasFile ? "Dosyayı değiştir" : "PDF ya da görsel ekle (en fazla 50 MB)"}
        className={cn(rowBtn, tone)}
      >
        {busy ? <Ikon icon={Loader2} className={cn("size-4 animate-spin", tone)} /> : <Ikon icon={hasFile ? RefreshCw : Paperclip} className={cn("size-4", tone)} />}
        {/* dosyası olan satırda İndir / Görüntüle'nin yanında yer kaplamasın diye yalnızca simge */}
        {busy ? (
          hasFile ? null : <Text className={cn("text-sm font-medium", tone)}>Yükleniyor…</Text>
        ) : hasFile ? (
          <Text className="sr-only">Değiştir</Text>
        ) : (
          <Text className={cn("text-sm font-medium", tone)}>Dosya ekle</Text>
        )}
      </TitleButton>
      {hasFile && !busy && (
        <OnayDugmesi
          title={`${kindLabel} dosyası kaldırılsın mı?`}
          description="Yalnızca dosya kalıcı olarak silinir; kayıt ve tutar değişmez."
          items={[label]}
          confirmLabel="Kaldır"
          label={`${label} — dosyayı kaldır`}
          icon={<Ikon icon={X} className="size-4 text-danger" />}
          className={cn(rowBtn, "text-danger hover:bg-danger-soft")}
          onConfirm={async () => {
            await eylem("firm-ledger.removeLedgerFile", form({ id }));
            await onChanged?.();
          }}
        >
          <Text className="sr-only">Kaldır</Text>
        </OnayDugmesi>
      )}
      {error && <Text role="alert" className="basis-full text-right text-xs text-danger">{error}</Text>}
    </View>
  );
}

/** Formdaki dosya kutusunun görünümü (Fatura girişi / Tahsilat girişi). */
export function FileDrop({
  id, label, fileName, busy, error, onFile, onClear, hint,
}: {
  id: string; label: string; fileName: string; busy: boolean; error?: string; hint: string;
  onFile: (f: File | undefined) => void; onClear: () => void;
}) {
  const secici = useRef<DosyaSeciciRef>(null);
  const kutuCls = cn(
    "relative flex min-w-0 flex-1 cursor-pointer flex-row items-center gap-3 rounded-lg border border-dashed px-4 py-4 text-sm transition-colors hover:bg-surface-2",
    error ? "border-danger bg-danger-soft/40" : "border-border",
  );
  const icerik = (
    <>
      {busy ? (
        <Ikon icon={Loader2} className="size-5 animate-spin text-muted" />
      ) : fileName ? (
        <Ikon icon={CheckCircle2} className="size-5 text-success" />
      ) : (
        <Ikon icon={FileUp} className="size-5 text-muted" />
      )}
      <Text numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">{busy ? "Yükleniyor…" : fileName ? `${fileName} yüklendi` : hint}</Text>
      {/* web: kutunun tamamı dosya seçicidir (eski panelde <label> içinde <input type="file">) */}
      {web && (
        <View className="absolute inset-0 cursor-pointer">
          {createElement("label", { htmlFor: id, className: "block h-full w-full", style: { cursor: "inherit" } })}
        </View>
      )}
      <DosyaSecici ref={secici} key={fileName || "bos"} id={id} label={`${label} (isteğe bağlı)`} accept={LEDGER_FILE_ACCEPT} disabled={busy} onFile={onFile} />
    </>
  );
  return (
    <View className="sm:col-span-6">
      <Text className="mb-1.5 block text-sm font-medium text-fg">
        {label} <Text className="font-normal text-muted">(isteğe bağlı)</Text>
      </Text>
      <View className="flex flex-row items-stretch gap-2">
        {web ? (
          <View className={kutuCls}>{icerik}</View>
        ) : (
          // telefon: kutuya dokununca sistem dosya seçicisi açılır (DosyaSecici.open → dosyaSec)
          <Pressable role="button" aria-label={`${label} (isteğe bağlı)`} disabled={busy} onPress={() => secici.current?.open()} className={kutuCls}>
            {icerik}
          </Pressable>
        )}
        {fileName && !busy && (
          <Pressable role="button" onPress={onClear} className={cn(rowBtn, "text-muted")} aria-label="Seçilen dosyayı kaldır">
            <Ikon icon={X} className="size-4 text-muted" />
            <Text className="text-sm font-medium text-muted">Kaldır</Text>
          </Pressable>
        )}
      </View>
      {error && <Text role="alert" className="mt-1.5 text-xs text-danger">{error}</Text>}
    </View>
  );
}
