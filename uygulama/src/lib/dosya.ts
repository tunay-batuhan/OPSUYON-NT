/**
 * Telefon (iOS/Android) için dosya, yazdırma ve pano yardımcıları. Web davranışı değişmez: web dalları bugünkü
 * tarayıcı yolunu (yeni sekme, <input type="file">, navigator.clipboard, window.print) kullanır.
 *
 *  - dosyaSec(accept)      → sistem dosya seçicisi; dönen nesne FormData'ya File gibi eklenir ({ uri, name, type, size }).
 *  - dosyaAc(yol, ad?)     → /api/... dosyasını oturum çereziyle indirir, önizleme/paylaşma sayfasını açar.
 *  - yazdir(html)          → sistem yazdırma penceresi (etiket, rapor).
 *  - kopyala(metin)        → panoya kopyalar.
 *
 * Telefonda seçilen dosya gerçek bir `File` değildir; React Native'in FormData'sı { uri, name, type } nesnesini dosya
 * olarak gönderir. Bileşenler yalnız name/size/type okuyup FormData'ya eklediği için `File` tipiyle taşınır.
 * `arrayBuffer()` / `text()` gibi File yöntemleri telefonda YOKTUR; içerik gerekiyorsa dosyaIcerigi() kullanılır.
 */
import { Alert, Platform } from "react-native";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import { Directory, File as FsFile, Paths } from "expo-file-system";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { apiUrl } from "./api";

const web = Platform.OS === "web";

/** Telefonda seçilen dosya (FormData'ya File gibi eklenir). */
export type TelefonDosyasi = { uri: string; name: string; type: string; size: number };

const MIME: Record<string, string> = {
  ".pdf": "application/pdf",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".heic": "image/heic",
  ".gif": "image/gif",
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xls": "application/vnd.ms-excel",
  ".csv": "text/csv",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain",
};

/** <input accept="..."> değerini sistem seçicisinin MIME listesine çevirir (".pdf,image/*" → ["application/pdf","image/*"]). */
export function acceptToMime(accept?: string): string[] {
  if (!accept) return ["*/*"];
  const out = new Set<string>();
  for (const raw of accept.split(",")) {
    const a = raw.trim().toLowerCase();
    if (!a) continue;
    if (a.startsWith(".")) out.add(MIME[a] ?? "*/*");
    else out.add(a);
  }
  return out.size ? [...out] : ["*/*"];
}

/** Ada göre MIME türü (seçici türü vermediğinde). */
export function mimeOf(name: string, fallback = "application/octet-stream"): string {
  const m = /\.[a-z0-9]+$/i.exec(name);
  return (m && MIME[m[0].toLowerCase()]) || fallback;
}

/**
 * Telefonda dosya seçer; iptal edilirse undefined. Görsel kabul eden alanlarda önce kaynak sorulur (Fotoğraf çek /
 * Galeriden seç / Dosya seç), diğerlerinde sistem dosya seçicisi açılır. Web'de kullanılmaz (bileşen <input type="file"> açar).
 * Dönen nesne `File` tipiyle verilir: FormData.append(ad, dosya) telefonda da çalışır.
 */
export async function dosyaSec(accept?: string): Promise<File | undefined> {
  if (web) return undefined;
  const [f] = await telefondaSec(accept);
  if (!f || !telefonDosyasiMi(f.body)) return undefined;
  const dosya: TelefonDosyasi = { ...f.body, size: f.size };
  return dosya as unknown as File;
}

/** Telefonda seçilen dosya mı (FormData'ya { uri } olarak gider). */
export const telefonDosyasiMi = (f: unknown): f is TelefonDosyasi =>
  typeof f === "object" && f !== null && "uri" in f && typeof (f as { uri: unknown }).uri === "string";

/** Seçilen dosya: web'de File, telefonda { uri, name, type } (FormData'ya doğrudan eklenir). */
export type SecilenDosya = {
  name: string;
  size: number;
  type: string;
  body: Blob | { uri: string; name: string; type: string };
};

/** Adresin son parçası (seçici ad vermediğinde). */
const uriAdi = (uri: string, yedek: string) => decodeURIComponent(uri.split("?")[0].split("/").pop() || "") || yedek;

function telefonDosyasi(uri: string, name: string, type: string | null | undefined, size: number | null | undefined): SecilenDosya {
  const t = type || mimeOf(name);
  return { name, size: size ?? 0, type: t, body: { uri, name, type: t } };
}

/** Galeri (fotoğraf arşivi). iOS 14+ / Android 13+ sistem seçicisi izin istemez. */
async function galeridenSec(multiple?: boolean): Promise<SecilenDosya[]> {
  const res = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsMultipleSelection: Boolean(multiple),
    quality: 1,
    // iOS: HEIC yerine uyumlu biçim (JPEG) verilir
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (res.canceled) return [];
  return res.assets.map((a, i) => telefonDosyasi(a.uri, a.fileName || uriAdi(a.uri, `foto-${i + 1}.jpg`), a.mimeType, a.fileSize));
}

/** Kamera ile fotoğraf (izin ilk kullanımda sorulur; metni app.json'daki expo-image-picker eklentisinde). */
async function kameradanCek(): Promise<SecilenDosya[]> {
  const izin = await ImagePicker.requestCameraPermissionsAsync();
  if (!izin.granted) throw new Error("Kamera izni verilmedi. Ayarlar'dan OPSUYON için kamerayı açabilirsiniz.");
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
  if (res.canceled) return [];
  return res.assets.map((a, i) => telefonDosyasi(a.uri, a.fileName || uriAdi(a.uri, `foto-${i + 1}.jpg`), a.mimeType ?? "image/jpeg", a.fileSize));
}

/** Sistem dosya seçicisi (iOS: Dosyalar; Android: belge seçici). */
async function belgedenSec(accept?: string, multiple?: boolean): Promise<SecilenDosya[]> {
  const res = await DocumentPicker.getDocumentAsync({ type: acceptToMime(accept), copyToCacheDirectory: true, multiple: Boolean(multiple) });
  if (res.canceled || !res.assets?.length) return [];
  return res.assets.map((a) => telefonDosyasi(a.uri, a.name, a.mimeType, a.size));
}

/**
 * Telefonda dosya seçimi (web'de kullanılmaz). `accept` görsel içeriyorsa önce kaynak sorulur (kamera / galeri / dosya);
 * vazgeçilirse boş liste döner.
 */
export function telefondaSec(accept?: string, multiple?: boolean): Promise<SecilenDosya[]> {
  const mimes = acceptToMime(accept);
  const gorsel = mimes.some((m) => m === "*/*" || m.startsWith("image/"));
  return new Promise((resolve) => {
    const bitir = (p: Promise<SecilenDosya[]>) =>
      void p.then(resolve, (e: unknown) => {
        Alert.alert("Dosya seçilemedi", e instanceof Error ? e.message : "Lütfen tekrar deneyin.");
        resolve([]);
      });
    if (!gorsel) return bitir(belgedenSec(accept, multiple));
    const secenekler = [
      { text: "Fotoğraf çek", onPress: () => bitir(kameradanCek()) },
      { text: "Galeriden seç", onPress: () => bitir(galeridenSec(multiple)) },
      // yalnız görsel kabul eden alanda da (ör. firma logosu) dosya seçilebilir: logo çoğunlukla Dosyalar'dadır
      { text: "Dosya seç", onPress: () => bitir(belgedenSec(accept, multiple)) },
    ];
    // Android en çok üç düğme gösterir: orada "Vazgeç" yerine dışarı dokunulur (onDismiss)
    const vazgec = Platform.OS === "ios" ? [{ text: "Vazgeç", style: "cancel" as const, onPress: () => resolve([]) }] : [];
    Alert.alert("Dosya ekle", undefined, [...secenekler, ...vazgec], { cancelable: true, onDismiss: () => resolve([]) });
  });
}


/** Dosyanın baytları (web: File.arrayBuffer; telefon: yerel dosyadan okunur). */
export async function dosyaIcerigi(f: File): Promise<ArrayBuffer> {
  if (telefonDosyasiMi(f)) {
    const bytes = await new FsFile(f.uri).bytes();
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  }
  return f.arrayBuffer();
}

/** Content-Disposition başlığından dosya adı (filename* öncelikli). */
function adFromHeader(h: string | null): string | undefined {
  if (!h) return undefined;
  const star = /filename\*\s*=\s*(?:UTF-8'')?([^;]+)/i.exec(h);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
    } catch {
      /* düz ada düş */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/i.exec(h);
  return plain?.[1]?.trim();
}

const guvenliAd = (ad: string) => ad.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 120) || "dosya";

/**
 * /api/... dosyasını açar. Web: yeni sekmede (bugünkü bağlantı davranışı). Telefon: oturum çereziyle indirilir
 * (imzalı adrese yönlendirme fetch tarafından izlenir), önbelleğe yazılır ve sistemin önizleme/paylaşma sayfası açılır.
 * `yol` tam adres de olabilir (https://...).
 */
export async function dosyaAc(yol: string, ad?: string): Promise<void> {
  const url = /^https?:\/\//.test(yol) ? yol : apiUrl(yol);
  if (web) {
    window.open(url, "_blank", "noopener");
    return;
  }
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const msg = res.status === 404 ? "Dosya bulunamadı." : res.status === 403 || res.status === 401 ? "Bu dosyayı görme yetkiniz yok." : "Dosya açılamadı.";
    throw new Error(msg);
  }
  const type = res.headers.get("content-type")?.split(";")[0]?.trim() || undefined;
  const isim = guvenliAd(adFromHeader(res.headers.get("content-disposition")) ?? ad ?? decodeURIComponent(url.split("?")[0].split("/").pop() ?? "dosya"));
  // her indirme kendi klasöründe: paylaşma sayfasında dosya asıl adıyla görünür (ad önüne zaman damgası eklenmez)
  const klasor = new Directory(Paths.cache, "acilan", String(Date.now()));
  klasor.create({ intermediates: true, idempotent: true });
  const hedef = new FsFile(klasor, isim);
  await hedef.write(new Uint8Array(await res.arrayBuffer()));
  if (!(await Sharing.isAvailableAsync())) throw new Error("Bu cihazda dosya açılamıyor.");
  await Sharing.shareAsync(hedef.uri, { mimeType: type ?? mimeOf(isim), dialogTitle: isim, UTI: type === "application/pdf" ? "com.adobe.pdf" : undefined });
}

/** dosyaAc + hata uyarısı (dokunma işleyicilerinden çağrılır). */
export function dosyaGoster(yol: string, ad?: string): void {
  void dosyaAc(yol, ad).catch((e: unknown) => Alert.alert("Dosya açılamadı", e instanceof Error ? e.message : "Lütfen tekrar deneyin."));
}

/** HTML'i sistem yazdırma penceresiyle yazdırır (telefon). Web'de tarayıcının yazdırma penceresi. */
export async function yazdir(html: string): Promise<void> {
  if (web) {
    window.print();
    return;
  }
  await Print.printAsync({ html });
}

/** Metni panoya kopyalar. */
export async function kopyala(metin: string): Promise<void> {
  if (web) {
    await navigator.clipboard.writeText(metin);
    return;
  }
  await Clipboard.setStringAsync(metin);
}
