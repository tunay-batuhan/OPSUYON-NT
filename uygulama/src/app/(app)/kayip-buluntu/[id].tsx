/**
 * Bulunan eşya kaydı (eski panel src/app/(app)/kayip-buluntu/[id]/page.tsx): fotoğraf ve bilgiler, teslim tutanağı
 * (PDF); yetkisi olana teslim, durum, düzenleme ve silme. Veri: "kayip-buluntu/:id".
 */
import { createElement, useState, type ReactNode } from "react";
import { Image, Platform, Pressable, Text, View } from "react-native";
import { ArrowLeft, FileDown, Loader2, PackageX, RotateCcw, Trash2 } from "lucide-react-native";
import type { KayipKayitData } from "@/lib/loaders/operasyon-kayip";
import { formatDateTime } from "@/lib/format";
import { lostStatus } from "@/lib/schemas-kayip";
import { ConfirmDialog, type ConfirmText } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, Notice, btn, btnText, cn } from "~/components/ui";
import { DeliverForm, LostItemForm } from "~/components/operasyon/kayip/forms";
import { Bag, Ekran, useArama, useBaslik, useEylem, useParca } from "~/components/operasyon/ortak";
import { form } from "~/lib/api";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

const trDay = (iso: string) => new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
const trTime = (iso: string) => new Date(iso).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

function Item({ label, value, wide }: { label: string; value: ReactNode; wide?: boolean }) {
  return (
    <View className={cn(web ? (wide ? "sm:col-span-2" : "") : "w-full")}>
      <Text className="text-xs font-medium uppercase tracking-wide text-muted">{label}</Text>
      {value ? <Text className="mt-0.5 text-sm text-fg">{value}</Text> : <Text className="mt-0.5 text-sm text-muted">—</Text>}
    </View>
  );
}

/** Onaylı işlem düğmesi (eski: <form action={…}><ConfirmSubmit/></form>): onaylanınca action FormData ile çağrılır. */
function OnayliDugme({
  ad, alanlar, icon, label, variant, onDone, ...text
}: ConfirmText & { ad: string; alanlar: Record<string, string>; icon: typeof Trash2; label: string; variant: "secondary" | "danger"; onDone: () => void }) {
  const run = useEylem();
  const [busy, setBusy] = useState(false);
  return (
    <ConfirmDialog
      {...text}
      onConfirm={async () => {
        setBusy(true);
        try {
          await run(ad, form(alanlar));
          onDone();
        } finally {
          setBusy(false);
        }
      }}
    >
      <Pressable role="button" disabled={busy} className={btn(variant, "sm")}>
        <Ikon icon={busy ? Loader2 : icon} className={cn("size-4", btnText(variant, "sm"), busy && "animate-spin")} />
        <Text className={btnText(variant, "sm")}>{label}</Text>
      </Pressable>
    </ConfirmDialog>
  );
}

export default function KayipKayitSayfasi() {
  useBaslik("Kayıt · Kayıp ve Buluntu");
  const id = useParca();
  const sp = useArama(["id"]);
  const v = useVeri<KayipKayitData>(id ? `kayip-buluntu/${id}` : null);
  const reload = () => void v.reload();
  return (
    <Ekran v={v}>
      {({ item: r, photoUrl, manage, projects, today, me }) => {
        const s = lostStatus(r.status);
        return (
          <View className="gap-6">
            <Bag href="/kayip-buluntu" className="flex flex-row items-center gap-1.5 self-start hover:underline">
              <Ikon icon={ArrowLeft} className="size-4 text-brand-hover" />
              <Text className="text-sm font-medium text-brand-hover">Kayıtlar</Text>
            </Bag>
            {sp.yeni && r.status === "bekliyor" && (
              <Notice tone="success">
                <Text className="text-sm text-success">Kayıt eklendi. Sahibi gelince aşağıdan “Sahibine teslim et” ile teslim edin.</Text>
              </Notice>
            )}

            <Card>
              <CardHeader title={r.item} description={r.projects?.name} action={<Badge tone={s.tone}>{s.label}</Badge>} />
              <View className={cn("gap-6 p-5", web && "sm:flex-row")}>
                {photoUrl ? (
                  <DisLink href={photoUrl} target="_blank" className="shrink-0 self-start" aria-label={`${r.item} fotoğrafını aç`}>
                    {web ? (
                      createElement("img", { src: photoUrl, alt: `${r.item} fotoğrafı`, className: "h-56 w-56 rounded-xl border border-border object-cover" })
                    ) : (
                      <Image source={{ uri: photoUrl }} accessibilityLabel={`${r.item} fotoğrafı`} resizeMode="cover" className="h-56 w-56 rounded-xl border border-border" />
                    )}
                  </DisLink>
                ) : (
                  <View className="h-56 w-56 shrink-0 items-center justify-center self-start rounded-xl border border-dashed border-border">
                    <Text className="text-sm text-muted">Fotoğraf yok</Text>
                  </View>
                )}
                <View className={cn("flex-1 gap-4", web && "grid content-start gap-x-6 sm:grid-cols-2")}>
                  <Item label="Bulunma" value={formatDateTime(r.found_at)} />
                  <Item label="Bulunduğu yer" value={r.location} />
                  <Item label="Bulan kişi" value={r.found_by} />
                  <Item label="Sahibi" value={r.owner_name} />
                  {r.status === "teslim_edildi" && (
                    <>
                      <Item label="Teslim alan" value={[r.receiver_name, r.receiver_phone].filter(Boolean).join(" · ")} />
                      <Item
                        label="Teslim"
                        value={[r.delivered_at && formatDateTime(r.delivered_at), r.delivered_by && `Teslim eden: ${r.delivered_by}`].filter(Boolean).join(" · ")}
                      />
                    </>
                  )}
                  {r.note && <Item label="Not" value={r.note} wide />}
                </View>
              </View>
              <View className="flex flex-row flex-wrap items-center gap-2 border-t border-border px-5 py-4">
                <DisLink href={`/api/kayip-buluntu/${r.id}/tutanak`} target="_blank" className={btn("secondary", "sm")}>
                  <Ikon icon={FileDown} className={cn("size-4", btnText("secondary", "sm"))} />
                  <Text className={btnText("secondary", "sm")}>Teslim tutanağı (PDF)</Text>
                </DisLink>
                {manage && r.status === "bekliyor" && (
                  <OnayliDugme
                    ad="lost-items.setLostItemStatus"
                    alanlar={{ id: r.id, status: "elden_cikarildi" }}
                    title="Eşya elden çıkarıldı mı?"
                    description="Sahibi bulunamayan eşya bağışlandı, imha edildi ya da emniyete teslim edildiyse işaretleyin. Nedenini Not alanına yazabilirsiniz."
                    confirmLabel="Elden çıkarıldı"
                    tone="warning"
                    icon={PackageX}
                    label="Elden çıkarıldı"
                    variant="secondary"
                    onDone={reload}
                  />
                )}
                {manage && r.status !== "bekliyor" && (
                  <OnayliDugme
                    ad="lost-items.setLostItemStatus"
                    alanlar={{ id: r.id, status: "bekliyor" }}
                    title="Teslim bekliyor durumuna alınsın mı?"
                    description={r.status === "teslim_edildi" ? "Teslim bilgileri (teslim alan, tarih) silinir." : undefined}
                    confirmLabel="Geri al"
                    tone="warning"
                    icon={RotateCcw}
                    label="Teslim bekliyor durumuna al"
                    variant="secondary"
                    onDone={reload}
                  />
                )}
                {manage && (
                  <View className={web ? "ml-auto" : undefined}>
                    <OnayliDugme
                      ad="lost-items.deleteLostItem"
                      alanlar={{ id: r.id }}
                      title="Kayıt silinsin mi?"
                      description="Kayıt ve fotoğrafı kalıcı olarak silinir."
                      items={[r.item]}
                      icon={Trash2}
                      label="Sil"
                      variant="danger"
                      onDone={() => undefined}
                    />
                  </View>
                )}
              </View>
            </Card>

            {manage && r.status === "bekliyor" && (
              <Card>
                <CardHeader title="Sahibine teslim et" description="Teslim alanın bilgilerini yazın; ardından teslim tutanağını yazdırıp imzalatın." />
                <DeliverForm key={`teslim-${r.status}`} id={r.id} ownerName={r.owner_name ?? ""} today={today} me={me} onSaved={reload} />
              </Card>
            )}

            {manage && (
              <Card>
                <CardHeader title="Kaydı düzenle" />
                <LostItemForm
                  key={`duzenle-${r.status}-${r.photo_path ?? ""}`}
                  projects={projects}
                  photoUrl={photoUrl}
                  onSaved={reload}
                  initial={{
                    id: r.id, project_id: r.project_id, found_date: trDay(r.found_at), found_time: trTime(r.found_at),
                    item: r.item, location: r.location, found_by: r.found_by ?? "", owner_name: r.owner_name ?? "",
                    note: r.note ?? "", photo_path: r.photo_path ?? "",
                  }}
                />
              </Card>
            )}
          </View>
        );
      }}
    </Ekran>
  );
}
