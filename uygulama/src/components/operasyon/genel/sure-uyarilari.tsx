/**
 * Bildirimler › süresi yaklaşan belgeler (eski panel src/components/expiry-alerts.tsx). "Kapat" önce sorar: personele
 * bildirim evrakı basılsın mı? Evet: bildirim PDF'i yeni sekmede açılır ve uyarı bugün için kapanır. Hayır: yalnızca
 * kapanır. Action: expiry-alerts.dismissExpiryAlert.
 */
import { useId, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Clock4, Loader2, Printer, X } from "lucide-react-native";
import type { ExpiryAlertRow } from "@/components/expiry-alerts";
import { Dialog } from "~/components/dialog";
import { Ikon } from "~/components/icon";
import { btn, btnText, cn } from "~/components/ui";
import { Bag, useEylem } from "~/components/operasyon/ortak";
import { dosyaGoster } from "~/lib/dosya";

const web = Platform.OS === "web";
const LABEL = { health_report: "Sağlık raporu", security_card: "Güvenlik kimlik kartı" } as const;
const SLUG = { health_report: "saglik-raporu", security_card: "guvenlik-kimlik" } as const;
const fmt = (iso: string) => iso.split("-").reverse().join(".");

function left(days: number) {
  if (days < 0) return `Süresi ${-days} gün önce doldu`;
  if (days === 0) return "Süresi bugün doluyor";
  return `${days} gün kaldı`;
}

export function ExpiryAlertList({ rows, onDone }: { rows: ExpiryAlertRow[]; onDone: () => void }) {
  const run = useEylem();
  const [open, setOpen] = useState<ExpiryAlertRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const titleId = useId();
  const descId = useId();

  async function close(row: ExpiryAlertRow, print: boolean) {
    // pencere, tıklamanın içinde açılmalı (açılır pencere engelleyicisi)
    const url = `/api/personel/${row.personnel_id}/form/${SLUG[row.kind]}`;
    if (print && web) window.open(url, "_blank", "noopener");
    setError(null);
    setPending(true);
    try {
      const res = await run<{ error?: string }>("expiry-alerts.dismissExpiryAlert", { personnelId: row.personnel_id, kind: row.kind, printed: print });
      if (res?.error) setError(res.error);
      setOpen(null);
      onDone();
    } finally {
      setPending(false);
    }
    // telefon: paylaşma sayfası pencere kapandıktan sonra açılır (iOS'ta kapanan Modal üstündeki sayfa da kapanırdı)
    if (print && !web) dosyaGoster(url);
  }

  return (
    <>
      {error && <Text role="alert" className="mx-5 mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{error}</Text>}
      <View role="list" className="divide-y divide-border">
        {rows.map((r, i) => {
          const late = r.days_left < 0;
          return (
            <View role="listitem" key={`${r.personnel_id}:${r.kind}`} className={cn("flex flex-row items-center gap-3 px-5 py-3", !web && i > 0 && "border-t border-border")}>
              <Ikon icon={Clock4} className={cn("size-5 shrink-0", late ? "text-danger" : "text-warning")} />
              <View className="min-w-0 flex-1">
                <Bag href={`/merkez/personel/${r.personnel_id}`} className="block self-start hover:text-brand">
                  <Text className="text-sm font-medium text-fg">
                    {LABEL[r.kind]}: {r.full_name}
                    {r.title && <Text className="font-normal text-muted"> · {r.title}</Text>}
                  </Text>
                </Bag>
                <Text className={cn("block text-sm", late ? "font-medium text-danger" : "text-muted")}>
                  Bitiş {fmt(r.until)} · {left(r.days_left)}
                </Text>
              </View>
              <Pressable
                role="button"
                onPress={() => setOpen(r)}
                className="inline-flex shrink-0 flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-sm font-medium hover:bg-surface-2"
              >
                <Ikon icon={X} className="size-4 text-fg" />
                <Text className="text-sm font-medium text-fg">Kapat</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <Dialog
        open={open !== null}
        onClose={() => !pending && setOpen(null)}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={descId}
        dismissOnOverlay={false}
        className="w-[calc(100vw-2rem)] max-w-md"
      >
        {open && (
          <>
            <View className="flex flex-row items-start gap-4">
              <View className="size-11 shrink-0 items-center justify-center rounded-full bg-brand/10" aria-hidden>
                <Ikon icon={Printer} className="size-5 text-brand" />
              </View>
              <View className="min-w-0 flex-1 pt-0.5">
                <Text nativeID={titleId} role="heading" aria-level={2} className="text-base font-semibold leading-snug text-fg">Personele bildirim evrakı basılsın mı?</Text>
                <Text nativeID={descId} className="mt-1.5 text-sm leading-relaxed text-muted">
                  {open.full_name} — {LABEL[open.kind].toLocaleLowerCase("tr")} {fmt(open.until)} tarihinde {open.days_left < 0 ? "doldu" : "doluyor"}.
                  Uyarı bugün için kapanır, yarın yeniden çıkar. Evet derseniz imzalı tebliğ için bildirim yazısı yeni sekmede açılır.
                </Text>
              </View>
            </View>
            <View className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Pressable role="button" disabled={pending} onPress={() => setOpen(null)} className={btn("ghost", "md")}>
                <Text className={btnText("ghost")}>Vazgeç</Text>
              </Pressable>
              <Pressable role="button" disabled={pending} onPress={() => void close(open, false)} className={btn("secondary", "md")}>
                <Text className={btnText("secondary")}>Hayır, sadece kapat</Text>
              </Pressable>
              <Pressable role="button" disabled={pending} onPress={() => void close(open, true)} className={btn("primary", "md")}>
                <Ikon icon={pending ? Loader2 : Printer} className={cn("size-4", btnText("primary"), pending && "animate-spin")} />
                <Text className={btnText("primary")}>Evet, bas</Text>
              </Pressable>
            </View>
          </>
        )}
      </Dialog>
    </>
  );
}
