/**
 * Teklif sayfası (eski panel teklifler/[id]/page.tsx): teklif tablosu, maliyet karşılaştırma eklenmişse kâr tablosu,
 * müşteri bilgileri, durum, PDF indir / görüntüle, düzenle ve sil. Veri: "teklifler/:id" loader'ı (olmayan teklif 404).
 * Durum ve silme eski paneldeki aynı server action'larla (offers.setOfferStatus / offers.deleteOffer).
 */
import { useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { ChevronLeft, Eye, FileDown, Pencil, Trash2 } from "lucide-react-native";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import type { TeklifData } from "@/lib/loaders/finans-teklifler";
import { OFFER_STATUS, type OfferStatus } from "@/lib/offer-calc";
import { ConfirmSubmit } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { TeklifAcilir, TeklifBag, TeklifEkran, useTeklifParca } from "~/components/finans/teklif-ortak";
import { CostTable, OfferResult } from "~/components/finans/teklif-sonuc";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, btn, btnText, cn } from "~/components/ui";
import { Yonlendirme, eylem, form } from "~/lib/api";
import { git } from "~/lib/gezinme";
import { useVeri } from "~/lib/use-veri";
import { useBaslik } from "~/components/merkez/ortak";

const web = Platform.OS === "web";

/** Durum düğmeleri: o anki durumun dışındakiler. */
const STATUS_ACTIONS: { status: OfferStatus; label: string; cls: string; text: string }[] = [
  { status: "sent", label: "Gönderildi", cls: btn("secondary", "md"), text: btnText("secondary", "md") },
  {
    status: "accepted",
    label: "Kabul edildi",
    cls: cn(btn("secondary", "md"), "border-success/40 text-success hover:bg-success-soft"),
    text: btnText("secondary", "md", "text-success"),
  },
  {
    status: "rejected",
    label: "Reddedildi",
    cls: cn(btn("secondary", "md"), "border-danger/40 text-danger hover:bg-danger-soft"),
    text: btnText("secondary", "md", "text-danger"),
  },
  { status: "draft", label: "Taslağa al", cls: btn("ghost", "md"), text: btnText("ghost", "md") },
];

const link = "text-sm font-medium text-brand-hover hover:underline";

export default function Teklif() {
  useBaslik("Teklif");
  const id = useTeklifParca("id");
  const v = useVeri<TeklifData>(`teklifler/${id}`);
  const [busy, setBusy] = useState(false);

  /** Eski panelde form action (FormData); action redirect() ederse oraya gidilir, değilse sayfa yenilenir. */
  async function run(fn: "setOfferStatus" | "deleteOffer", fields: Record<string, string>) {
    setBusy(true);
    try {
      await eylem(`offers.${fn}`, form(fields));
      await v.reload();
    } catch (e) {
      if (e instanceof Yonlendirme) return git(e.yol);
    } finally {
      setBusy(false);
    }
  }

  return (
    <TeklifEkran v={v} stats={false}>
      {({ manage, offer: o, creator, calc, costLines, terms }) => {
        const cmp = o.with_comparison;
        const s = OFFER_STATUS[o.status];
        const info: [string, ReactNode][] = [
          ["Yetkili", o.contact_name],
          ["Telefon", o.phone && <DisLink href={`tel:${o.phone.replace(/[^\d+]/g, "")}`} textClassName={link}>{o.phone}</DisLink>],
          ["E-posta", o.email && <DisLink href={`mailto:${o.email}`} textClassName={link}>{o.email}</DisLink>],
          ["Adres", o.address],
          ["Geçerlilik", o.valid_until ? formatDate(o.valid_until) : null],
          ["Hazırlayan", creator],
          ["Oluşturma", formatDateTime(o.created_at)],
          ["Karar tarihi", o.decided_at ? formatDateTime(o.decided_at) : null],
        ];

        return (
          <>
            <TeklifBag href="/teklifler" className="mb-4 inline-flex flex-row items-center gap-1 self-start text-sm text-muted hover:text-fg">
              <Ikon icon={ChevronLeft} className="size-4 text-muted" />
              <Text className="text-sm text-muted">Teklifler</Text>
            </TeklifBag>

            <View className={cn("gap-6", web && "grid xl:grid-cols-[minmax(0,1fr)_minmax(0,34rem)]")}>
              <View className="gap-6">
                <Card>
                  <CardHeader
                    title={`${o.offer_no} · ${o.customer_name}`}
                    description={`${calc.total_people} kişi · aylık matrah ${formatMoney(calc.monthly_base)} · ${cmp ? `maliyet karşılaştırmalı · yıllık net kâr ${formatMoney(calc.yearly_profit)}` : `KDV dahil ${formatMoney(calc.current_total)} · yalnızca teklif`}`}
                    action={<Badge tone={s.tone}>{s.label}</Badge>}
                  />
                  <View className={cn("gap-x-6 gap-y-4 p-5", web ? "grid sm:grid-cols-2" : "gap-4")}>
                    {info.map(([k, val]) => (
                      <View key={k} className="min-w-0">
                        <Text className="text-sm text-muted">{k}</Text>
                        <View className="mt-0.5">
                          {typeof val === "string" || !val ? (
                            <Text className="text-sm font-medium text-fg [overflow-wrap:anywhere]">{val || "—"}</Text>
                          ) : (
                            val
                          )}
                        </View>
                      </View>
                    ))}
                    {o.notes && (
                      <View className="sm:col-span-2">
                        <Text className="text-sm text-muted">Not</Text>
                        <Text className="mt-0.5 whitespace-pre-line text-sm text-fg">{o.notes}</Text>
                      </View>
                    )}
                  </View>
                  <View className="flex flex-row flex-wrap gap-2 border-t border-border px-5 py-4">
                    <DisLink href={`/api/teklifler/${o.id}/pdf`} className={btn("primary", "md")}>
                      <Ikon icon={FileDown} className="size-4 text-brand-fg" />
                      <Text className={btnText("primary", "md")}>PDF indir</Text>
                    </DisLink>
                    <DisLink href={`/api/teklifler/${o.id}/pdf?goster=1`} target="_blank" rel="noopener" className={btn("secondary", "md")}>
                      <Ikon icon={Eye} className="size-4 text-fg" />
                      <Text className={btnText("secondary", "md")}>PDF görüntüle</Text>
                    </DisLink>
                    {manage && (
                      <TeklifBag href={`/teklifler/${o.id}/duzenle`} className={btn("secondary", "md")}>
                        <Ikon icon={Pencil} className="size-4 text-fg" />
                        <Text className={btnText("secondary", "md")}>Düzenle</Text>
                      </TeklifBag>
                    )}
                  </View>
                </Card>

                {manage && (
                  <Card>
                    <CardHeader
                      title="Durum"
                      description="Teklif müşteriye iletilince “Gönderildi”, müşteri karar verince “Kabul edildi” ya da “Reddedildi” yapın. Raporlar bu duruma göre sayar."
                    />
                    <View className="flex flex-row flex-wrap gap-2 p-5">
                      {STATUS_ACTIONS.filter((a) => a.status !== o.status).map((a) => (
                        <Pressable
                          key={a.status}
                          role="button"
                          disabled={busy}
                          onPress={() => void run("setOfferStatus", { id: o.id, status: a.status })}
                          className={a.cls}
                        >
                          <Text className={a.text}>{a.label}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <View className="flex-row border-t border-border px-5 py-4">
                      <ConfirmSubmit
                        title={`“${o.offer_no}” teklifi silinsin mi?`}
                        description="Teklif ve hizmet satırları kalıcı olarak silinir; raporlardan da çıkar."
                        items={[`${o.offer_no} · ${o.customer_name}`]}
                        confirmLabel="Sil"
                        icon={<Ikon icon={Trash2} className="size-4 text-danger" />}
                        className={btn("danger", "sm")}
                        pending={busy}
                        onConfirm={() => void run("deleteOffer", { id: o.id })}
                      >
                        <Text className={btnText("danger", "sm")}>Teklifi sil</Text>
                      </ConfirmSubmit>
                    </View>
                  </Card>
                )}
              </View>

              <View className={cn("gap-4", web && "xl:sticky xl:top-20 xl:self-start")}>
                <OfferResult calc={calc} vatRate={o.vat_rate} fee={o.fee_per_person} profitPct={o.profit_pct} compare={cmp} />
                {costLines.map((l, i) => (
                  <TeklifAcilir
                    key={`${l.service}-${i}`}
                    summary={`${l.service} · maliyet analiz tablosu`}
                    summaryClassName="text-sm font-semibold text-fg"
                    className="rounded-xl border border-border bg-surface p-3"
                  >
                    <CostTable title={l.service} cost={l.cost!} className="mt-3" />
                  </TeklifAcilir>
                ))}
                {costLines.length > 0 && (
                  <View className="rounded-xl border border-border bg-surface p-3">
                    <Text className="mb-1 text-xs font-semibold text-fg">Şartlar ve koşullar</Text>
                    <View role="list" className="gap-0.5 pl-1">
                      {terms.map((t) => (
                        <View key={t} role="listitem" className="flex flex-row gap-2">
                          <View aria-hidden className="mt-1.5 size-1 shrink-0 rounded-full bg-muted" />
                          <Text className="shrink text-xs text-muted">{t}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </View>
            </View>
          </>
        );
      }}
    </TeklifEkran>
  );
}
