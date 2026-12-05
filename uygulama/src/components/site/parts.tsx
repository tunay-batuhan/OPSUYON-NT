/**
 * Site metin parçaları (eski panel src/components/site/parts.tsx Fact, CompanyAddress). Şirket bilgileri tek
 * kaynaktan (@/lib/site). Metin içinde kullanılır (Text'in içine konur).
 */
import { Linking, Platform, Text } from "react-native";
import { COMPANY, has, isPlaceholder } from "@/lib/site";

const web = Platform.OS === "web";

/** Bilgi parçası: doldurulmamışsa sarı işaretle gösterilir. `href` (tel:, mailto:, adres) verilirse metin içi bağlantı. */
export function Fact({ value, href, className }: { value: string; href?: string; className?: string }) {
  if (isPlaceholder(value)) {
    return <Text className="rounded bg-accent px-1 font-medium text-accent-fg" {...(web ? ({ title: "Henüz doldurulmadı: src/lib/site.ts" } as object) : null)}>{value || "[Doldurulacak]"}</Text>;
  }
  if (href) {
    // web: <a href> (react-native-web Text + href); telefonda sistem uygulaması (tel:, mailto:)
    const link = web ? ({ href } as object) : { onPress: () => void Linking.openURL(href) };
    return (
      <Text role="link" className={className ?? "font-medium text-brand underline underline-offset-2 hover:text-brand-hover"} {...link}>
        {value}
      </Text>
    );
  }
  return <Text className={className}>{value}</Text>;
}

/** Açık adres; her parça ayrı denetlenir (kısmen doldurulmuş adreste de eksik parça işaretli görünür). */
export function CompanyAddress({ className }: { className?: string }) {
  const a = COMPANY.address;
  return (
    <Text className={className}>
      <Fact value={a.street} />, {has(a.postalCode) ? `${a.postalCode} ` : ""}<Fact value={a.district} />/<Fact value={a.city} />
    </Text>
  );
}
