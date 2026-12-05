/**
 * Telefonda olmayan bölümler (tanıtım sitesi, personel portalı, QR devriye sayfası) için giriş ekranına yönlendirme.
 * Web'de hiçbir şey yapmaz; çağıran düzen web'de kendi içeriğini çizer.
 */
import { Redirect } from "expo-router";
import { Platform } from "react-native";

export const telefon = Platform.OS !== "web";

export function TelefonaGiris() {
  return <Redirect href="/giris" />;
}
