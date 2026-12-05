/**
 * Konu / sohbet (eski panel src/app/(app)/mesajlar/[id]/page.tsx). Veri: "mesajlar/:id" loader'ı (açılınca konu
 * okundu işaretlenir; geçersiz ya da görünmeyen konu 404). Otomatik yenileme yok (eski panelle aynı); yanıt ve
 * kapat / yeniden aç sonrası konu yeniden yüklenir.
 */
import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import type { MesajData } from "@/lib/loaders/operasyon-mesajlar";
import { formatDateTime } from "@/lib/format";
import { Ikon } from "~/components/icon";
import { Badge, Card, PageHeader, cn } from "~/components/ui";
import { Bag, EylemDugmesi, Ekran, useParca } from "~/components/operasyon/ortak";
import { MessageForm } from "~/components/operasyon/mesajlar/formlar";
import { useVeri } from "~/lib/use-veri";

export default function KonuEkrani() {
  const id = useParca("id");
  const v = useVeri<MesajData>(`mesajlar/${id}`);
  // Kapat / yeniden aç: eski panelde action yanıtı yenilenmiş sayfayı da getirir; burada yeni durum hemen gösterilir,
  // konu arkadan yeniden yüklenir (yeni veri gelince geçici durum bırakılır).
  const [status, setStatus] = useState<"open" | "closed" | null>(null);
  useEffect(() => setStatus(null), [v.data]);
  return (
    <Ekran v={v} header>
      {({ thread, messages, userId, kind, canManage }) => {
        const t = { ...thread, status: status ?? thread.status };
        return (
        <>
          <PageHeader
            eyebrow={
              <Bag href="/mesajlar" className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
                <Ikon icon={ChevronLeft} className="size-4 text-muted" />
                <Text className="text-sm text-muted">Tüm konular</Text>
              </Bag>
            }
            title={t.subject}
            description={`${t.projects?.organizations?.name ?? ""} · ${t.projects?.name ?? ""}`}
            actions={
              <>
                {t.status === "closed" && <Badge>Kapalı</Badge>}
                {canManage && (
                  <EylemDugmesi
                    ad="messages.setThreadStatus"
                    alanlar={{ id: t.id, status: t.status === "open" ? "closed" : "open" }}
                    onDone={() => {
                      setStatus(t.status === "open" ? "closed" : "open");
                      void v.reload();
                    }}
                    textClassName="text-sm text-muted hover:text-fg"
                  >
                    {t.status === "open" ? "Konuyu kapat" : "Yeniden aç"}
                  </EylemDugmesi>
                )}
              </>
            }
          />

          <Card className="mx-auto w-full max-w-3xl">
            <View role="list" className="gap-4 p-5">
              {messages.map((m) => {
                const mine = m.sender_id === userId;
                const fromCenter = m.sender_kind === "staff";
                return (
                  <View role="listitem" key={m.id} className={cn("flex flex-row", mine ? "justify-end" : "justify-start")}>
                    <View className={cn("max-w-[85%] rounded-2xl px-4 py-3", mine ? "bg-brand" : "bg-surface-2")}>
                      <Text className={cn("mb-1 text-xs font-medium", mine ? "text-brand-fg opacity-80" : "text-muted")}>
                        {mine ? "Siz" : fromCenter && kind === "customer" ? `Merkez · ${m.sender_name}` : m.sender_name}
                        {" · "}
                        {formatDateTime(m.created_at)}
                      </Text>
                      <Text selectable className={cn("whitespace-pre-wrap text-sm", mine ? "text-brand-fg" : "text-fg")}>{m.body}</Text>
                    </View>
                  </View>
                );
              })}
            </View>

            {t.status === "open" ? (
              <MessageForm key={messages.length} threadId={t.id} onSent={() => void v.reload()} />
            ) : (
              <Text className="border-t border-border p-5 text-sm text-muted">Bu konu kapatılmış. Yeni bir konu başlatabilirsiniz.</Text>
            )}
          </Card>
        </>
        );
      }}
    </Ekran>
  );
}
