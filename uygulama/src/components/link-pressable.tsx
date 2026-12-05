/**
 * `<Link href asChild>` içinde kullanılacak Pressable. Bunu kullanın, düz Pressable kullanmayın:
 *
 *   <Link href="/merkez/personel" asChild><LinkPressable className="…">…</LinkPressable></Link>
 *
 * Neden: expo-router Link web'de kendi yönlendirme işleyicisini çocuğa `onClick` olarak verir. react-native-web
 * Pressable ise `onClick`'i kendi basma işleyicisiyle ezer ve yalnızca `onPress`'i çağırır. Sonuçta düz Pressable
 * ile her bağlantı tıklaması <a href> üzerinden TAM SAYFA yeniden yüklemesine dönüşür (kabuk sökülür, veri yeniden
 * yüklenir, sayaç yoklaması baştan başlar). Burada `onClick` `onPress`'e bağlanır. Tıklamada ek iş gerekiyorsa
 * onu Link'e verin (`<Link href onPress={…} asChild>`): Link yalnız KENDİ onPress'ini çağırır, buradakini değil. Klavye (Enter) tarayıcının <a> tıklamasıyla aynı yoldan gelir.
 * Native'de Link `onPress` verir; bu bileşen o durumda düz Pressable gibi çalışır.
 */
import { forwardRef, type ComponentRef } from "react";
import { Pressable, type GestureResponderEvent, type PressableProps } from "react-native";

type Props = PressableProps & { onClick?: (e: GestureResponderEvent) => void };

export const LinkPressable = forwardRef<ComponentRef<typeof Pressable>, Props>(function LinkPressable({ onClick, onPress, ...rest }, ref) {
  return <Pressable ref={ref} {...rest} onPress={onClick ?? onPress} />;
});
