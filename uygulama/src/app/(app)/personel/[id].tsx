/**
 * Müşteri: bir personelin her şeyi tek sayfada (eski panel src/app/(app)/personel/[id]/page.tsx). Veri: "personel/:id".
 * Özlük evrak durumu, yıllık izin, eğitimler, kıyafet ve ekipman, savunma ve ihtarlar; her bölüm yalnızca modülü açıksa
 * ve hesap yetkiliyse görünür.
 */
import { Platform, Text, View } from "react-native";
import { Check, ChevronLeft, ChevronRight, Minus } from "lucide-react-native";
import type { PersonnelDetailData, PersonnelDoc as Doc } from "@/lib/loaders/personel";
import { formatDate, formatNumber } from "@/lib/format";
import { Ikon } from "~/components/icon";
import { Cell, Row } from "~/components/table";
import { Card, CardHeader, PageHeader, Table, cn, td, tdNum } from "~/components/ui";
import { DownloadLink } from "~/components/projeler/belge-ui";
import { PersonnelAccountCard } from "~/components/projeler/formlar";
import { PanelAccountCard } from "~/components/projeler/panel-hesabi";
import { Bag, Ekran, useAramaParametreleri, useParca, useEkranVerisi } from "~/components/projeler/ortak";
import { useBaslik } from "~/components/merkez/ortak";
import { UstMetin } from "~/components/ust-metin";

const web = Platform.OS === "web";

export default function PersonnelDetailPage() {
  useBaslik("Personel");
  const id = useParca("id");
  const sp = useAramaParametreleri(["id"]);
  const v = useEkranVerisi<PersonnelDetailData>(`personel/${id}`, sp);
  return (
    <Ekran v={v} header>
      {({ backHref, fullName, description, facts, active, account, canManageAccount, loginUrl, panel, grantable, ozluk, leave, egitim, kiyafet, savunma }) => (
        <>
          <PageHeader
            eyebrow={
              <Bag href={backHref} className="flex-row items-center gap-1 self-start hover:text-fg">
                <Ikon icon={ChevronLeft} className="size-4 text-muted" />
                <Text className="text-sm text-muted">Personel</Text>
              </Bag>
            }
            title={fullName}
            description={description ?? undefined}
          />

          <Card className="mb-6">
            <View className={cn("gap-x-6 gap-y-4 px-5 py-4", web ? "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6" : "flex-row flex-wrap")}>
              {facts.map(([k, val]) => (
                <View key={k} className="min-w-0">
                  <UstMetin className="text-[11px] uppercase tracking-wide text-muted">{k}</UstMetin>
                  <Text numberOfLines={1} className={cn("mt-0.5 truncate text-sm font-medium", k === "Durum" ? (active ? "text-success" : "text-muted") : "text-fg")}>{val}</Text>
                </View>
              ))}
            </View>
          </Card>

          {(canManageAccount || account) && (
            <View className="mb-6">
              <PersonnelAccountCard
                personnelId={id}
                fullName={fullName}
                account={account}
                canManage={canManageAccount}
                loginUrl={loginUrl}
                terminated={!active}
                onChanged={() => v.reload()}
              />
            </View>
          )}
          {canManageAccount && (
            <View className="mb-6">
              <PanelAccountCard
                personnelId={id}
                fullName={fullName}
                panel={panel}
                grantable={grantable}
                loginUrl={loginUrl}
                terminated={!active}
                onChanged={() => v.reload()}
              />
            </View>
          )}

          <View className={cn("gap-6", web && "grid lg:grid-cols-2")}>
            {ozluk && <OzlukCard id={id} ozluk={ozluk} />}
            {leave && <LeaveCard leave={leave} />}
            {egitim && (
              <DocCard
                title="Eğitimler"
                docs={egitim}
                empty="Bu personel için yüklenmiş eğitim belgesi yok."
                more={{ href: `/egitimler/${id}`, label: "Eğitim sayfası" }}
              />
            )}
            {kiyafet && <DocCard title="Kıyafet ve Ekipman" docs={kiyafet} empty="Kıyafet ve ekipman teslim tutanağı yüklenmemiş." />}
            {savunma && <DocCard title="Savunmalar ve İhtarlar" docs={savunma} empty="Savunma tutanağı veya ihtar yok." />}
          </View>
        </>
      )}
    </Ekran>
  );
}

/** Özlük: hangi evrak türleri yüklü, hangileri eksik; ayrıntı için Özlük Evrakları sayfası. */
function OzlukCard({ id, ozluk }: { id: string; ozluk: NonNullable<PersonnelDetailData["ozluk"]> }) {
  const { items, done } = ozluk;
  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Özlük Evrakları"
        description={items.length ? `${done} / ${items.length} evrak türü yüklü` : "Hesabınızın özlük evraklarını görme yetkisi yok."}
        action={items.length ? <MoreLink href={`/personel/ozluk/${id}`} label="Evrakları aç" /> : undefined}
      />
      {items.length > 0 && (
        <View role="list" className={cn("gap-x-6 gap-y-2 px-5 py-4", web ? "grid sm:grid-cols-2 lg:grid-cols-3" : "")}>
          {items.map((s) => {
            const { ok } = s;
            return (
              <View role="listitem" key={s.code} className="flex-row items-center gap-2">
                <View className={cn("size-5 shrink-0 items-center justify-center rounded-full", ok ? "bg-success-soft" : "bg-surface-2")}>
                  <Ikon icon={ok ? Check : Minus} className={cn("size-3.5", ok ? "text-success" : "text-muted")} />
                </View>
                <Text className={cn("text-sm", ok ? "text-fg" : "text-muted")}>
                  {s.label}
                  <Text className="sr-only">{ok ? " yüklü" : " yüklenmemiş"}</Text>
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </Card>
  );
}

/** Yıllık izin: işe girişten bu yana hak edilen / kullanılan / kalan, bu yılın izin kayıtları ve imzalı izin formları. */
function LeaveCard({ leave }: { leave: NonNullable<PersonnelDetailData["leave"]> }) {
  const { numbers: n, records, docs, year } = leave;
  return (
    <Card>
      <CardHeader title="Yıllık İzin" description={n ? `İşe girişten bu yana toplam; aşağıda ${year} izin kayıtları. Yalnızca yıllık izin bakiyeden düşer; babalık, evlilik gibi yasal izinler düşmez.` : "Bu yıl için izin bakiyesi henüz girilmemiş."} />
      {n && (
        <View className="flex-row gap-4 border-b border-border px-5 py-4">
          <Stat label="Hak edilen" value={`${formatNumber(n.total)} gün`} />
          <Stat label="Kullanılan" value={`${formatNumber(n.used)} gün`} />
          <Stat label="Kalan" value={`${formatNumber(n.left)} gün`} strong danger={n.left < 0} />
        </View>
      )}
      {records.length > 0 && (
        <Table head={["İzin türü", "Tarih", "Gün"]} numeric={[2]}>
          {records.map((r) => (
            <Row key={r.id}>
              <Cell className={td}>
                <Text className="block text-sm text-fg">{r.label}</Text>
                {!r.deducts && <Text className="block text-xs text-muted">Yıllık izinden düşmez</Text>}
              </Cell>
              <Cell className={cn(td, "whitespace-nowrap")} textClassName="text-sm text-fg">
                {`${formatDate(r.start_date)}${r.end_date && r.end_date !== r.start_date ? ` – ${formatDate(r.end_date)}` : ""}`}
              </Cell>
              <Cell className={tdNum} textClassName="text-right text-sm tabular-nums text-fg">{formatNumber(r.days)}</Cell>
            </Row>
          ))}
        </Table>
      )}
      <DocList docs={docs} empty={records.length || n ? "İmzalı izin formu yüklenmemiş." : "İzin kaydı ve izin formu yok."} heading={docs.length ? "İzin formları" : undefined} />
    </Card>
  );
}

function DocCard({ title, docs, empty, more }: { title: string; docs: Doc[]; empty: string; more?: { href: string; label: string } }) {
  return (
    <Card>
      <CardHeader title={title} description={docs.length ? `${docs.length} belge` : undefined} action={more && docs.length > 0 ? <MoreLink {...more} /> : undefined} />
      <DocList docs={docs} empty={empty} />
    </Card>
  );
}

function DocList({ docs, empty, heading }: { docs: Doc[]; empty: string; heading?: string }) {
  if (docs.length === 0) return <Text className="px-5 py-5 text-sm text-muted">{empty}</Text>;
  return (
    <View className="px-5 py-2">
      {heading && <UstMetin className="pt-2 text-[11px] uppercase tracking-wide text-muted">{heading}</UstMetin>}
      <View role="list" className="divide-y divide-border">
        {docs.map((d) => (
          <View role="listitem" key={d.id} className="flex-row flex-wrap items-center justify-between gap-3 py-2.5">
            <View className="min-w-0 shrink">
              <Text className="text-sm font-medium text-fg">{d.title}</Text>
              <Text className="text-xs text-muted">{formatDate(d.created_at)}</Text>
            </View>
            <DownloadLink id={d.id} title={d.title} />
          </View>
        ))}
      </View>
    </View>
  );
}

function MoreLink({ href, label }: { href: string; label: string }) {
  return (
    <Bag href={href} className="flex-row items-center gap-1 whitespace-nowrap hover:underline">
      <Text className="text-sm font-medium text-brand">{label}</Text>
      <Ikon icon={ChevronRight} className="size-4 text-brand" />
    </Bag>
  );
}

function Stat({ label, value, strong, danger }: { label: string; value: string; strong?: boolean; danger?: boolean }) {
  return (
    <View className="flex-1">
      <UstMetin className="text-[11px] uppercase tracking-wide text-muted">{label}</UstMetin>
      <Text className={cn("mt-0.5 text-sm tabular-nums", strong && "font-semibold", danger ? "text-danger" : "text-fg")}>{value}</Text>
    </View>
  );
}
