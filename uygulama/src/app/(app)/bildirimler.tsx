/**
 * Bildirimler (eski panel src/app/(app)/bildirimler/page.tsx): süresi yaklaşan belgeler, iletişim talepleri, İş Planlama
 * görevleri, okunmamış mesajlar, yaklaşan sözleşmeler, yeni belgeler. Veri: "bildirimler" loader'ı
 * (src/lib/loaders/operasyon-genel.ts → loadBildirimler).
 */
import type { ReactNode } from "react";
import { Platform, Text, View } from "react-native";
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardList, FileText, Inbox, MessageSquare } from "lucide-react-native";
import type { BildirimlerData } from "@/lib/loaders/operasyon-genel";
import { CONTACT_TOPICS } from "@/lib/schemas-contact";
import { formatDate, formatDateTime } from "@/lib/format";
import { taskPersonName } from "@/lib/task-detail";
import { Ikon } from "~/components/icon";
import { Card, CardHeader, EmptyState, PageHeader, cn } from "~/components/ui";
import { Bag, Ekran, useBaslik } from "~/components/operasyon/ortak";
import { ExpiryAlertList } from "~/components/operasyon/genel/sure-uyarilari";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

/** <ul className="divide-y"> + <li><Link …></li> karşılığı. */
function Liste<T>({ rows, rowKey, href, top, children }: { rows: T[]; rowKey: (r: T) => string; href: (r: T) => string; top?: boolean; children: (r: T) => ReactNode }) {
  return (
    <View role="list" className="divide-y divide-border">
      {rows.map((r, i) => (
        <View role="listitem" key={rowKey(r)} className={cn(!web && i > 0 && "border-t border-border")}>
          <Bag href={href(r)} className={cn("flex flex-row gap-3 px-5 py-3 hover:bg-surface-2", top ? "items-start" : "items-center")}>
            {children(r)}
          </Bag>
        </View>
      ))}
    </View>
  );
}

export default function Bildirimler() {
  useBaslik("Bildirimler");
  const v = useVeri<BildirimlerData>("bildirimler");
  const reload = () => void v.reload();
  return (
    <Ekran v={v} header>
      {({ expiryRows, contactRows, myTaskRows, taskRows, threads, contractRows, docRows, nothing }) => (
        <>
          <PageHeader title="Bildirimler" description="Dikkat etmeniz gereken gelişmeler." />
          {nothing && <Card><EmptyState title="Yeni bildirim yok" description="Mesaj, belge ve yaklaşan sözleşme bildirimleri burada görünür." /></Card>}
          <View className="gap-6">
            {expiryRows.length > 0 && (
              <Card>
                <CardHeader
                  title="Süresi yaklaşan belgeler"
                  description="Sağlık raporu ve güvenlik kimlik kartı: bitişe 6 ay kala her gün hatırlatılır. Kapatınca personele bildirim evrakı basmak isteyip istemediğiniz sorulur."
                />
                <ExpiryAlertList rows={expiryRows} onDone={reload} />
              </Card>
            )}
            {contactRows.length > 0 && (
              <Card>
                <CardHeader title="Yeni iletişim talepleri" description="Web sitesindeki iletişim formundan" />
                <Liste rows={contactRows} rowKey={(c) => c.id} href={(c) => `/merkez/iletisim-talepleri/${c.id}`}>
                  {(c) => (
                    <>
                      <Ikon icon={Inbox} className="size-5 shrink-0 text-brand" />
                      <Text className="flex-1 text-sm text-fg">
                        <Text className="font-medium">{c.full_name}</Text>{" "}
                        <Text className="text-muted">· {CONTACT_TOPICS[c.topic] ?? c.topic}{c.company ? ` · ${c.company}` : ""}</Text>
                      </Text>
                      <Text className="shrink-0 text-xs text-muted">{formatDateTime(c.created_at)}</Text>
                    </>
                  )}
                </Liste>
              </Card>
            )}
            {myTaskRows.length > 0 && (
              <Card>
                <CardHeader title="İş Planlama: size atanan görevler" description="Yanıtınızı bekliyor: kabul edin ya da sorun varsa yazın" />
                <Liste rows={myTaskRows} rowKey={(t) => t.id} href={(t) => `/is-planlama/${t.id}`} top>
                  {(t) => (
                    <>
                      <Ikon icon={ClipboardList} className="mt-0.5 size-5 shrink-0 text-warning" />
                      <View className="min-w-0 flex-1">
                        <Text className="block text-sm font-medium text-fg">{t.title}</Text>
                        <Text className="block text-sm text-muted">{t.planned_date ? `Görev tarihi ${formatDate(t.planned_date)}` : "Tarih henüz verilmedi"}</Text>
                      </View>
                      <Text className="shrink-0 text-xs text-muted">{formatDateTime(t.created_at)}</Text>
                    </>
                  )}
                </Liste>
              </Card>
            )}
            {taskRows.length > 0 && (
              <Card>
                <CardHeader title="İş Planlama: ilgilenmeniz gereken görevler" description="Görevi alanın sorun bildirdiği ya da bitirdiğini söylediği görevler" />
                <Liste rows={taskRows} rowKey={(t) => t.id} href={(t) => `/is-planlama/${t.id}`} top>
                  {(t) => {
                    const issue = t.status === "issue";
                    return (
                      <>
                        <Ikon icon={issue ? AlertTriangle : CheckCircle2} className={cn("mt-0.5 size-5 shrink-0", issue ? "text-danger" : "text-success")} />
                        <View className="min-w-0 flex-1">
                          <Text className="block text-sm font-medium text-fg">
                            {issue ? "Sorun bildirildi" : t.assignee_id ? "Görevli işi bitirdi" : "Personel işi bitirdi"}: {t.title}{" "}
                            <Text className="font-normal text-muted">· {taskPersonName(t)}{t.projects?.name ? ` · ${t.projects.name}` : t.assignee_id ? " · Merkez" : ""}</Text>
                          </Text>
                          {issue && t.issue_note && <Text numberOfLines={1} className="block truncate text-sm text-muted">“{t.issue_note}”</Text>}
                        </View>
                        <Text className="shrink-0 text-xs text-muted">{formatDateTime((issue ? t.issue_at : t.finished_by_personnel_at) ?? new Date(0).toISOString())}</Text>
                      </>
                    );
                  }}
                </Liste>
              </Card>
            )}
            {threads.length > 0 && (
              <Card>
                <CardHeader title="Okunmamış mesajlar" />
                <Liste rows={threads} rowKey={(m) => m.thread_id} href={(m) => `/mesajlar/${m.thread_id}`} top>
                  {(m) => (
                    <>
                      <Ikon icon={MessageSquare} className="mt-0.5 size-5 shrink-0 text-brand" />
                      <View className="min-w-0 flex-1">
                        <Text className="block text-sm font-medium text-fg">
                          {m.threads?.subject} <Text className="font-normal text-muted">· {m.threads?.projects?.name}</Text>
                        </Text>
                        <Text numberOfLines={1} className="block truncate text-sm text-muted">{m.sender_name}: {m.body}</Text>
                      </View>
                      <Text className="shrink-0 text-xs text-muted">{formatDateTime(m.created_at)}</Text>
                    </>
                  )}
                </Liste>
              </Card>
            )}
            {contractRows.length > 0 && (
              <Card>
                <CardHeader title="Yaklaşan sözleşmeler" description="60 gün içinde biten aktif projeler" />
                <Liste rows={contractRows} rowKey={(p) => p.id} href={(p) => `/projeler/${p.id}`}>
                  {(p) => (
                    <>
                      <Ikon icon={CalendarClock} className="size-5 shrink-0 text-[var(--tone-amber)]" />
                      <Text className="flex-1 text-sm text-fg">
                        <Text className="font-medium">{p.name}</Text> <Text className="text-muted">· {p.organizations?.name}</Text>
                      </Text>
                      <Text className="text-sm font-medium text-fg">{formatDate(p.end_date)}</Text>
                    </>
                  )}
                </Liste>
              </Card>
            )}
            {docRows.length > 0 && (
              <Card>
                <CardHeader title="Yeni belgeler" description="Son 7 günde paylaşılanlar" />
                <Liste rows={docRows} rowKey={(d) => d.id} href={(d) => `/projeler/${d.project_id}/belgeler`}>
                  {(d) => (
                    <>
                      <Ikon icon={FileText} className="size-5 shrink-0 text-[var(--tone-emerald)]" />
                      <Text className="flex-1 text-sm text-fg">
                        <Text className="font-medium">{d.title}</Text> <Text className="text-muted">· {d.projects?.name}</Text>
                      </Text>
                      <Text className="text-xs text-muted">{formatDateTime(d.created_at)}</Text>
                    </>
                  )}
                </Liste>
              </Card>
            )}
          </View>
        </>
      )}
    </Ekran>
  );
}
