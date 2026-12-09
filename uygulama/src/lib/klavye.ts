/**
 * Android'de klavye açık mı? Android'de pencere klavye kadar kısalır ve alttaki sekme çubuğu klavyenin üstüne çıkıp
 * yazılan alanın önünü kapatır; kabuklar klavye açıkken çubuğu gizler. iOS'ta klavye çubuğun üstünü örter, web'de
 * klavye yok: ikisinde de hep false.
 */
import { useEffect, useState } from "react";
import { Keyboard, Platform } from "react-native";

export function useKlavyeAcik(): boolean {
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const g = Keyboard.addListener("keyboardDidShow", () => setAcik(true));
    const s = Keyboard.addListener("keyboardDidHide", () => setAcik(false));
    return () => {
      g.remove();
      s.remove();
    };
  }, []);
  return acik;
}
