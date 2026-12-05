/** Eski hat bazlı giriş adresleri (/giris/guvenlik, /giris/merkez …) tek girişe yönlenir (eski: src/app/giris/[hat]). */
import { Redirect } from "expo-router";

export default function EskiGiris() {
  return <Redirect href="/giris" />;
}
