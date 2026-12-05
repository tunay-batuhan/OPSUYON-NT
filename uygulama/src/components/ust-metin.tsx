/**
 * Büyük harfli metin (`uppercase` sınıfı). iOS'un büyük harf dönüşümü Türkçe kuralını bilmez ("Firma" → "FIRMA",
 * "Bitiş" → "BITIŞ"); telefonda metin çocukları Türkçe kurala göre büyütülür ve `uppercase` sınıfı düşürülür.
 * Web'de düz <Text> (tarayıcı lang="tr" ile doğru büyütür).
 */
import { Children, type ComponentProps } from "react";
import { Platform, Text } from "react-native";

const web = Platform.OS === "web";
const UPPER = /(^|\s)uppercase(?=\s|$)/g;

export function UstMetin({ className, children, ...rest }: ComponentProps<typeof Text>) {
  if (web) {
    return (
      <Text className={className} {...rest}>
        {children}
      </Text>
    );
  }
  return (
    <Text className={className?.replace(UPPER, "$1")} {...rest}>
      {Children.map(children, (c) => (typeof c === "string" ? c.toLocaleUpperCase("tr-TR") : c))}
    </Text>
  );
}
