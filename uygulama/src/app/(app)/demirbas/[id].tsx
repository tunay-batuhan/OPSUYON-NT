/**
 * Demirbaş (eski panel src/app/(app)/demirbas/[id]/page.tsx): bilgiler, zimmet tutanağı (zimmetliyse); yetkisi olana
 * düzenleme ve silme. Veri: "demirbas/:id".
 */
import { useState, type ReactNode } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { ArrowLeft, FileDown, Loader2, Trash2 } from "lucide-react-native";
import type { DemirbasData } from "@/lib/loaders/operasyon-demirbas";
import { formatDate } from "@/lib/format";
import { assetCategory, assetStatus, lifeEnd } from "@/lib/schemas-demirbas";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, Notice, btn, btnText, cn } from "~/components/ui";
import { AssetForm } from "~/components/operasyon/demirbas/forms";
import { Bag, Ekran, useArama, useBaslik, useEylem, useParca } from "~/components/operasyon/ortak";
import { form } from "~/lib/api";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

function Item({ label, children, wide }: { label: string; children?: ReactNode; wide?: boolean }) {
  return (
    <View className={cn(web ? (wide ? "sm:col-span-3" : "") : "w-full")}>
      <Text className="text-xs font-medium uppercase tracking-wide text-muted">{label}</Text>
      {children ? <View className="mt-0.5">{typeof children === "string" ? <Text className="text-sm text-fg">{children}</Text> : children}</View> : <Text className="mt-0.5 text-sm text-muted">—</Text>}
    </View>
  );
}

function SilDugmesi({ id, name }: { id: string; name: string }) {
  const run = useEylem();
  const [busy, setBusy] = useState(false);
  return (
    <ConfirmDialog
      title="Demirbaş silinsin mi?"
      description="Yanlış girilen kaydı silin. Kullanımdan kalkan demirbaş için durumu “Hurda / kayıttan düştü” yapmanız önerilir; geçmiş korunur."
      items={[name]}
      onConfirm={async () => {
        setBusy(true);
        try {
          await run("assets.deleteAsset", form({ id }));
        } finally {
          setBusy(false);
        }
      }}
    >
      <Pressable role="button" disabled={busy} className={btn("danger", "sm")}>
        <Ikon icon={busy ? Loader2 : Trash2} className={cn("size-4", btnText("danger", "sm"), busy && "animate-spin")} />
        <Text className={btnText("danger", "sm")}>Sil</Text>
      </Pressable>
    </ConfirmDialog>
  );
}

export default function DemirbasSayfasi() {
  useBaslik("Demirbaş");
  const id = useParca();
  const sp = useArama(["id"]);
  const v = useVeri<DemirbasData>(id ? `demirbas/${id}` : null);
  return (
    <Ekran v={v}>
      {({ asset: a, manage, projects, personnel, today }) => {
        const s = assetStatus(a.status);
        const end = lifeEnd(a.purchase_date, a.useful_life_years);
        const s0 = (val: string | number | null) => (val === null ? "" : String(val));
        const lateMaint = Boolean(a.next_maintenance_date && a.next_maintenance_date < today && a.status !== "hurda");
        return (
          <View className="gap-6">
            <Bag href="/demirbas" className="flex flex-row items-center gap-1.5 self-start hover:underline">
              <Ikon icon={ArrowLeft} className="size-4 text-brand-hover" />
              <Text className="text-sm font-medium text-brand-hover">Demirbaşlar</Text>
            </Bag>
            {sp.yeni && (
              <Notice tone="success">
                <Text className="text-sm text-success">Demirbaş eklendi.</Text>
              </Notice>
            )}

            <Card>
              <CardHeader title={a.name} description={a.projects?.name} action={<Badge tone={s.tone}>{s.label}</Badge>} />
              <View className={cn("gap-4 p-5", web && "grid gap-x-6 sm:grid-cols-3")}>
                <Item label="Türü">{assetCategory(a.category)}</Item>
                <Item label="Demirbaş / seri no">{a.asset_code ? <Text className="font-mono text-sm text-fg">{a.asset_code}</Text> : null}</Item>
                <Item label="Konum">{a.location ?? undefined}</Item>
                <Item label="Zimmetli personel">
                  {a.personnel ? [a.personnel.full_name, a.assigned_at && `${formatDate(a.assigned_at)} tarihinden beri`].filter(Boolean).join(" · ") : undefined}
                </Item>
                <Item label="Alış / giriş">{a.purchase_date ? formatDate(a.purchase_date) : undefined}</Item>
                <Item label="Kullanım ömrü">
                  {a.useful_life_years ? (
                    <Text className="text-sm text-fg">
                      {a.useful_life_years} yıl
                      {end && <Text className={end <= today ? "font-semibold text-danger" : "text-muted"}> · {end <= today ? "doldu" : "bitiş"} {formatDate(end)}</Text>}
                    </Text>
                  ) : null}
                </Item>
                <Item label="Son bakım">{a.last_maintenance_date ? formatDate(a.last_maintenance_date) : undefined}</Item>
                <Item label="Sonraki bakım">
                  {a.next_maintenance_date ? <Text className={cn("text-sm", lateMaint ? "font-semibold text-danger" : "text-fg")}>{formatDate(a.next_maintenance_date)}</Text> : null}
                </Item>
                {a.note && <Item label="Not" wide>{a.note}</Item>}
              </View>
              {(a.personnel || manage) && (
                <View className="flex flex-row flex-wrap items-center gap-2 border-t border-border px-5 py-4">
                  {a.personnel && (
                    <DisLink href={`/api/demirbas/${a.id}/zimmet`} target="_blank" className={btn("secondary", "sm")}>
                      <Ikon icon={FileDown} className={cn("size-4", btnText("secondary", "sm"))} />
                      <Text className={btnText("secondary", "sm")}>Zimmet tutanağı (PDF)</Text>
                    </DisLink>
                  )}
                  {manage && (
                    <View className={web ? "ml-auto" : undefined}>
                      <SilDugmesi id={a.id} name={a.name} />
                    </View>
                  )}
                </View>
              )}
            </Card>

            {manage && (
              <Card>
                <CardHeader title="Düzenle" />
                <AssetForm
                  key={JSON.stringify([a.status, a.personnel_id, a.next_maintenance_date])}
                  projects={projects}
                  personnel={personnel}
                  onSaved={() => void v.reload()}
                  initial={{
                    id: a.id, project_id: a.project_id, name: a.name, category: a.category, asset_code: s0(a.asset_code), location: s0(a.location),
                    personnel_id: s0(a.personnel_id), assigned_at: s0(a.assigned_at), purchase_date: s0(a.purchase_date),
                    useful_life_years: s0(a.useful_life_years), last_maintenance_date: s0(a.last_maintenance_date),
                    next_maintenance_date: s0(a.next_maintenance_date), status: a.status, note: s0(a.note),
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
