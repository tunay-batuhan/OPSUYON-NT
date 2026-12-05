import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, CalendarClock, CheckCircle2, ClipboardList, FileText, Inbox, MessageSquare } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { CONTACT_TOPICS } from "@/lib/schemas-contact";
import { formatDate, formatDateTime } from "@/lib/format";
import { taskPersonName } from "@/lib/task-detail";
import { loadBildirimler } from "@/lib/loaders/operasyon-genel";
import { ExpiryAlertList } from "@/components/expiry-alerts";

export const metadata: Metadata = { title: "Bildirimler" };

export default async function NotificationsPage() {
  const { expiryRows, contactRows, myTaskRows, taskRows, threads, contractRows, docRows, nothing } = await loadBildirimler();

  return (
    <>
      <PageHeader title="Bildirimler" description="Dikkat etmeniz gereken gelişmeler." />
      {nothing && <Card><EmptyState title="Yeni bildirim yok" description="Mesaj, belge ve yaklaşan sözleşme bildirimleri burada görünür." /></Card>}
      <div className="space-y-6">
        {expiryRows.length > 0 && (
          <Card>
            <CardHeader
              title="Süresi yaklaşan belgeler"
              description="Sağlık raporu ve güvenlik kimlik kartı: bitişe 6 ay kala her gün hatırlatılır. Kapatınca personele bildirim evrakı basmak isteyip istemediğiniz sorulur."
            />
            <ExpiryAlertList rows={expiryRows} />
          </Card>
        )}
        {contactRows.length > 0 && (
          <Card>
            <CardHeader title="Yeni iletişim talepleri" description="Web sitesindeki iletişim formundan" />
            <ul className="divide-y divide-border">
              {contactRows.map((c) => (
                <li key={c.id}>
                  <Link href={`/merkez/iletisim-talepleri/${c.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2">
                    <Inbox className="size-5 shrink-0 text-brand" aria-hidden />
                    <span className="flex-1"><span className="font-medium">{c.full_name}</span> <span className="text-muted">· {CONTACT_TOPICS[c.topic] ?? c.topic}{c.company ? ` · ${c.company}` : ""}</span></span>
                    <span className="shrink-0 text-xs text-muted">{formatDateTime(c.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {myTaskRows.length > 0 && (
          <Card>
            <CardHeader title="İş Planlama: size atanan görevler" description="Yanıtınızı bekliyor: kabul edin ya da sorun varsa yazın" />
            <ul className="divide-y divide-border">
              {myTaskRows.map((t) => (
                <li key={t.id}>
                  <Link href={`/is-planlama/${t.id}`} className="flex items-start gap-3 px-5 py-3 hover:bg-surface-2">
                    <ClipboardList className="mt-0.5 size-5 shrink-0 text-warning" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{t.title}</span>
                      <span className="block text-sm text-muted">{t.planned_date ? `Görev tarihi ${formatDate(t.planned_date)}` : "Tarih henüz verilmedi"}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{formatDateTime(t.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {taskRows.length > 0 && (
          <Card>
            <CardHeader title="İş Planlama: ilgilenmeniz gereken görevler" description="Görevi alanın sorun bildirdiği ya da bitirdiğini söylediği görevler" />
            <ul className="divide-y divide-border">
              {taskRows.map((t) => {
                const issue = t.status === "issue";
                return (
                  <li key={t.id}>
                    <Link href={`/is-planlama/${t.id}`} className="flex items-start gap-3 px-5 py-3 hover:bg-surface-2">
                      {issue ? <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden /> : <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-success" aria-hidden />}
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">
                          {issue ? "Sorun bildirildi" : t.assignee_id ? "Görevli işi bitirdi" : "Personel işi bitirdi"}: {t.title}{" "}
                          <span className="font-normal text-muted">· {taskPersonName(t)}{t.projects?.name ? ` · ${t.projects.name}` : t.assignee_id ? " · Merkez" : ""}</span>
                        </span>
                        {issue && t.issue_note && <span className="block truncate text-sm text-muted">“{t.issue_note}”</span>}
                      </span>
                      <span className="shrink-0 text-xs text-muted">{formatDateTime((issue ? t.issue_at : t.finished_by_personnel_at) ?? new Date(0).toISOString())}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
        {threads.length > 0 && (
          <Card>
            <CardHeader title="Okunmamış mesajlar" />
            <ul className="divide-y divide-border">
              {threads.map((m) => (
                <li key={m.thread_id}>
                  <Link href={`/mesajlar/${m.thread_id}`} className="flex items-start gap-3 px-5 py-3 hover:bg-surface-2">
                    <MessageSquare className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{m.threads?.subject} <span className="font-normal text-muted">· {m.threads?.projects?.name}</span></span>
                      <span className="block truncate text-sm text-muted">{m.sender_name}: {m.body}</span>
                    </span>
                    <span className="shrink-0 text-xs text-muted">{formatDateTime(m.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {contractRows.length > 0 && (
          <Card>
            <CardHeader title="Yaklaşan sözleşmeler" description="60 gün içinde biten aktif projeler" />
            <ul className="divide-y divide-border">
              {contractRows.map((p) => (
                <li key={p.id}>
                  <Link href={`/projeler/${p.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2">
                    <CalendarClock className="size-5 shrink-0 text-[var(--tone-amber)]" aria-hidden />
                    <span className="flex-1"><span className="font-medium">{p.name}</span> <span className="text-muted">· {p.organizations?.name}</span></span>
                    <span className="text-sm font-medium">{formatDate(p.end_date)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {docRows.length > 0 && (
          <Card>
            <CardHeader title="Yeni belgeler" description="Son 7 günde paylaşılanlar" />
            <ul className="divide-y divide-border">
              {docRows.map((d) => (
                <li key={d.id}>
                  <Link href={`/projeler/${d.project_id}/belgeler`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2">
                    <FileText className="size-5 shrink-0 text-[var(--tone-emerald)]" aria-hidden />
                    <span className="flex-1"><span className="font-medium">{d.title}</span> <span className="text-muted">· {d.projects?.name}</span></span>
                    <span className="text-xs text-muted">{formatDateTime(d.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
