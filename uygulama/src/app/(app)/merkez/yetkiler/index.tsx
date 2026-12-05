/** Roller ve yetkiler › Genel bakış (eski panel …/yetkiler/page.tsx). Veri: merkez/yetkiler. */
import { Platform, Text, View } from "react-native";
import { Check, Minus } from "lucide-react-native";
import type { YetkilerGenel } from "@/lib/loaders/merkez";
import { Ikon } from "~/components/icon";
import { Cell, HeaderCell, Row, Table, TableBody, TableHead } from "~/components/table";
import { Card, CardHeader, cn } from "~/components/ui";
import { Ekran, Lnk, useBaslik, useMerkezVeri } from "~/components/merkez/ortak";

const web = Platform.OS === "web";

type RoleRow = YetkilerGenel["customer"]["list"][number];

const STEPS = [
  {
    no: "1",
    title: "Hesap türü",
    text: "Her hesap ya Merkez hesabıdır (kendi ekibiniz) ya da Müşteri hesabıdır (bir firmaya bağlı). Tür, hesabın hangi panele gireceğini belirler ve sonradan yalnızca Süper Yönetici değiştirebilir.",
  },
  {
    no: "2",
    title: "Rol = yetki paketi",
    text: "Rol, bir arada verilen yetkilerin adıdır. Merkez hesabının TEK rolü vardır ve tüm firmalarda geçerlidir. Müşteri hesabına rol PROJE BAZINDA verilir: aynı kişi bir projede yönetici, diğerinde izleyici olabilir.",
  },
  {
    no: "3",
    title: "Kişiye özel istisna",
    text: "Rol çoğu kişiye yeter. Tek bir kişi için rolden farklı bir şey gerekiyorsa kullanıcının sayfasından o yetki tek tek “İzin ver” ya da “Engelle” yapılır; rol değişmez.",
  },
];

/** Bir kapsamın rollerinin menüde gördüğü ekranlar (satır: ekran, sütun: rol). */
function Matrix({ roles, screens, seen }: { roles: RoleRow[]; screens: string[]; seen: Record<string, string[]> }) {
  return (
    <View className="overflow-x-auto">
      <Table className="w-full text-sm">
        <TableHead>
          <Row className="border-b border-border bg-surface-2/60 text-left">
            <HeaderCell className="px-5 py-2.5" textClassName="text-xs font-medium uppercase tracking-wide text-muted">Ekran</HeaderCell>
            {roles.map((r) => (
              <HeaderCell key={r.id} className="px-3 py-2.5 text-center" textClassName="text-center text-xs font-medium text-muted">{r.name}</HeaderCell>
            ))}
          </Row>
        </TableHead>
        <TableBody className="divide-y divide-border">
          {screens.map((s) => (
            <Row key={s}>
              {web ? (
                <View role="rowheader" className="table-cell whitespace-nowrap px-5 py-2 text-left align-middle">
                  <Text className="text-sm font-medium text-fg">{s}</Text>
                </View>
              ) : (
                // telefonda tablo hücresi: sütun genişlikleri hücre sırasına göre ölçülür (başlıktaki "Ekran" sütunu)
                <Cell className="px-5 py-2 text-left" textClassName="text-sm font-medium text-fg">{s}</Cell>
              )}
              {roles.map((r) => {
                const yes = seen[r.id]?.includes(s) ?? false;
                return (
                  <Cell key={r.id} className="px-3 py-2 text-center align-middle">
                    <View aria-hidden className={cn("mx-auto size-5 items-center justify-center rounded-full", yes ? "bg-success-soft" : "")}>
                      <Ikon icon={yes ? Check : Minus} className={cn("size-3.5", yes ? "text-success" : "text-border")} />
                    </View>
                    <Text className="sr-only">{yes ? "görür" : "görmez"}</Text>
                  </Cell>
                );
              })}
            </Row>
          ))}
        </TableBody>
      </Table>
    </View>
  );
}

const WHO: [string, string][] = [
  ["Süper Yönetici:", "rol açar, rollerin yetkilerini değiştirir; merkez hesabı açar, rolünü değiştirir, parolasını sıfırlar, kısıtlar; merkez çalışanına kişiye özel yetki verir. Son Süper Yönetici hesabı kısıtlanamaz."],
  ["“Kullanıcı yönetme” yetkisi olan merkez çalışanı:", "yalnızca MÜŞTERİ hesaplarını yönetir (hesap açar, projeye erişim verir, proje rolünü değiştirir, müşteriye kişiye özel görme yetkisi verir, parola sıfırlar, kısıtlar). Merkez hesaplarına ve rollere dokunamaz."],
  ["“Müşteri ekranlarını aç / kapat” yetkisi olan merkez çalışanı:", "Müşteri ekranları sekmesindeki düğmeleri kullanır ve bu bölümü görüntüler."],
  ["Müşteriler:", "hiçbir yetkiyi değiştiremez; yalnızca kendi firmasının verisini, rolünün izin verdiği kadar görür."],
];

export default function AccessOverviewPage() {
  useBaslik("Roller ve yetkiler");
  const v = useMerkezVeri<YetkilerGenel>("merkez/yetkiler");
  return (
    <Ekran v={v}>
      {({ customer: cust, staff }) => (
        <View className="space-y-6">
          <Card>
            <CardHeader title="Yetki nasıl belirlenir?" description="Bir kişinin ne göreceği üç şeye bakılarak bulunur; müşterilerde bir de ekranın açık olması gerekir." />
            <View role="list" className={cn("gap-4 p-5", web && "grid lg:grid-cols-3")}>
              {STEPS.map((s) => (
                <View role="listitem" key={s.no} className="rounded-xl border border-border bg-surface-2/40 p-4">
                  <View className="flex flex-row items-center gap-2">
                    <View aria-hidden className="size-7 items-center justify-center rounded-full bg-brand">
                      <Text className="text-sm font-bold text-brand-fg">{s.no}</Text>
                    </View>
                    <Text className="font-semibold text-fg">{s.title}</Text>
                  </View>
                  <Text className="mt-2 text-sm leading-relaxed text-muted">{s.text}</Text>
                </View>
              ))}
            </View>
            <View className="border-t border-border px-5 py-4">
              <Text className="text-sm font-semibold leading-relaxed text-fg">Müşteri ekranları (eski adıyla “Müşteri modülleri”) ne işe yarar?</Text>
              <Text className="mt-1 text-sm leading-relaxed text-muted">
                Rol “bu KİŞİ ne görebilir?” sorusunu yanıtlar. Müşteri ekranları ise “bu ekran müşteri panelinde VAR MI?” sorusunu yanıtlar ve TÜM müşteriler için tek bir açma/kapama düğmesidir.
                Bir ekranı orada kapatırsanız rolü ne olursa olsun hiçbir müşteri görmez; merkez tarafı etkilenmez. Yani bir müşteri bir ekranı ancak şu ikisi birlikte doğruysa görür:
              </Text>
              <View className="mt-2 flex flex-row flex-wrap items-center gap-2">
                <Text className="rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-medium text-brand">Ekran açık</Text>
                <Text className="text-sm font-medium text-muted">ve</Text>
                <Text className="rounded-lg bg-brand-soft px-2.5 py-1 text-sm font-medium text-brand">o projedeki rolünde yetkisi var</Text>
                <Text className="text-sm font-medium text-muted">(ayrıca hesap, firma ve proje aktif olmalı)</Text>
              </View>
            </View>
          </Card>

          <Card>
            <CardHeader
              title="Müşteri rolleri hangi ekranları görür?"
              description="Kayıtlı yetkilere ve şu an açık olan müşteri ekranlarına göre. Değiştirmek için Müşteri rolleri sekmesinden rolü açın."
              action={<Lnk href="/merkez/yetkiler/musteri-rolleri" className="hover:underline" textClassName="text-sm font-medium text-brand">Müşteri rolleri</Lnk>}
            />
            <Matrix roles={cust.list} screens={cust.screens} seen={cust.seen} />
          </Card>

          <Card>
            <CardHeader
              title="Merkez rolleri hangi ekranları görür?"
              description="Süper Yönetici her şeyi görür ve kısıtlanamaz. Diğer roller Merkez rolleri sekmesinden düzenlenir."
              action={<Lnk href="/merkez/yetkiler/merkez-rolleri" className="hover:underline" textClassName="text-sm font-medium text-brand">Merkez rolleri</Lnk>}
            />
            <Matrix roles={staff.list} screens={staff.screens} seen={staff.seen} />
          </Card>

          <Card>
            <CardHeader title="Yetkileri kim değiştirebilir?" />
            <View role="list" className="divide-y divide-border">
              {WHO.map(([who, what]) => (
                <View role="listitem" key={who} className="px-5 py-3">
                  <Text className="text-sm text-fg">
                    <Text className="font-semibold">{who}</Text> <Text className="text-muted">{what}</Text>
                  </Text>
                </View>
              ))}
            </View>
          </Card>
        </View>
      )}
    </Ekran>
  );
}
