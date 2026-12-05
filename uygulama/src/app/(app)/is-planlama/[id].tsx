/**
 * Görev sayfası (eski panel src/app/(app)/is-planlama/[id]/page.tsx). Veri: "is-planlama/:id" loader'ı
 * (src/lib/loaders/operasyon-is-planlama.ts → loadGorev). Eylemlerden sonra veri yeniden yüklenir (eski: router.refresh).
 */
import { Platform, Text, View } from "react-native";
import { AlertTriangle, CheckCircle2, ChevronLeft, FileDown, Pencil } from "lucide-react-native";
import type { GorevData } from "@/lib/loaders/operasyon-is-planlama";
import { formatDateTime } from "@/lib/format";
import { Ikon } from "~/components/icon";
import { DisLink } from "~/components/dis-link";
import { Badge, Card, CardHeader, Notice, PageHeader, btn, btnText, cn } from "~/components/ui";
import { Bag, Ekran, useArama, useBaslik, useParca } from "~/components/operasyon/ortak";
import { TaskForm } from "~/components/operasyon/is-planlama/gorev-formu";
import { AddTaskFiles, ScheduleForm, TaskStatusButtons } from "~/components/operasyon/is-planlama/yonet";
import { TaskFiles, TaskTimeline } from "~/components/operasyon/is-planlama/parcalar";
import { TaskRespond } from "~/components/operasyon/is-planlama/yanit";
import { useVeri } from "~/lib/use-veri";

const web = Platform.OS === "web";

export default function Gorev() {
  useBaslik("Görev");
  const id = useParca("id");
  const sp = useArama(["id"]);
  const v = useVeri<GorevData>(`is-planlama/${id}`, sp);
  const reload = () => void v.reload();
  return (
    <Ekran v={v} header>
      {({ t, events, files, staffTask, canManage, isAssignee, open, editing, stage, s, who, personName, people, staffOptions, facts }) => (
        <>
          <PageHeader
            eyebrow={
              <Bag href="/is-planlama" className="inline-flex flex-row items-center gap-1 self-start hover:text-fg">
                <Ikon icon={ChevronLeft} className="size-4 text-muted" />
                <Text className="text-sm text-muted">İş Planlama</Text>
              </Bag>
            }
            title={t.title}
            description={staffTask ? [personName, "Merkez görevi"].join(" · ") : [t.personnel?.full_name, t.job, t.projects?.name].filter(Boolean).join(" · ")}
            actions={
              <>
                <Badge tone={s.tone}>{s.label}</Badge>
                <DisLink href={`/api/is-planlama/${t.id}/pdf`} className={btn("secondary", "sm")}>
                  <Ikon icon={FileDown} className={cn("size-4", btnText("secondary", "sm"))} />
                  <Text className={btnText("secondary", "sm")}>PDF</Text>
                </DisLink>
                {canManage && open && !editing && (
                  <Bag href={`/is-planlama/${t.id}?duzenle=1`} className={btn("secondary", "sm")}>
                    <Ikon icon={Pencil} className={cn("size-4", btnText("secondary", "sm"))} />
                    <Text className={btnText("secondary", "sm")}>Düzenle</Text>
                  </Bag>
                )}
              </>
            }
          />

          {stage === "issue" && (
            <View className="mb-6 rounded-2xl border border-danger/30 bg-danger-soft/60 p-4">
              <View className="flex flex-row items-center gap-2">
                <Ikon icon={AlertTriangle} className="size-5 text-danger" />
                <Text className="shrink font-semibold text-danger">
                  {isAssignee ? "Sorun bildirdiniz" : `${who} sorun bildirdi`}{t.issue_at ? ` · ${formatDateTime(t.issue_at)}` : ""}
                </Text>
              </View>
              {t.issue_note && <Text className="mt-2 whitespace-pre-line text-sm text-fg">{t.issue_note}</Text>}
              {canManage && (
                <Text className="mt-3 text-sm text-muted">
                  Görevi{" "}
                  <Bag href={`/is-planlama/${t.id}?duzenle=1`} className={web ? "inline" : undefined} textClassName="text-sm font-medium text-brand-hover underline">düzenleyip kaydedin</Bag>
                  : {staffTask ? "kullanıcıya" : "personele"} yeniden onaya gider. Gerekirse iptal edin.
                </Text>
              )}
            </View>
          )}
          {stage === "finished" && (
            <View className="mb-6 rounded-2xl border border-success/30 bg-success-soft/60 p-4">
              <View className="flex flex-row items-center gap-2">
                <Ikon icon={CheckCircle2} className="size-5 text-success" />
                <Text className="shrink font-semibold text-success">
                  {isAssignee ? "İşi bitirdiğinizi bildirdiniz" : `${who} işi bitirdiğini bildirdi`} · {formatDateTime(t.finished_by_personnel_at)}
                </Text>
              </View>
              {t.finish_note && <Text className="mt-2 whitespace-pre-line text-sm text-fg">{t.finish_note}</Text>}
              {canManage && <Text className="mt-2 text-sm text-muted">Kontrol ettikten sonra “Tamamlandı” ile kapatın.</Text>}
            </View>
          )}

          {editing ? (
            <Card className="z-20 mb-6">
              <CardHeader
                title="Görevi düzenle"
                description={
                  t.status === "issue"
                    ? `Kaydedince görev ${staffTask ? "kullanıcıya" : "personele"} yeniden onaya gönderilir.`
                    : staffTask
                      ? "Kullanıcıyı değiştirirseniz görev yeni kullanıcının onayına gider."
                      : "Personeli değiştirirseniz görev yeni personelin onayına gider."
                }
                action={<Bag href={`/is-planlama/${t.id}`} textClassName="text-sm text-muted hover:text-fg">Vazgeç</Bag>}
              />
              <TaskForm
                projects={t.project_id ? [{ value: t.project_id, label: t.projects?.name ?? "Proje" }] : []}
                people={people}
                staff={staffOptions}
                initial={{
                  id: t.id,
                  target: staffTask ? "staff" : "field",
                  assignee_id: t.assignee_id ?? "",
                  project_id: t.project_id ?? "",
                  personnel_id: t.personnel_id ?? "",
                  title: t.title,
                  job: t.job ?? "",
                  description: t.description ?? "",
                  location: t.location ?? "",
                  planned_date: t.planned_date ?? "",
                  planned_time: t.planned_time?.slice(0, 5) ?? "",
                }}
                submitLabel={t.status === "issue" ? "Kaydet ve yeniden gönder" : "Kaydet"}
                onDoneHref={`/is-planlama/${t.id}`}
              />
            </Card>
          ) : null}

          <View className={cn("gap-6", web && "grid lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]")}>
            <View className="gap-6">
              <Card>
                <CardHeader title="Görev bilgileri" />
                <View className={cn("gap-x-6 gap-y-4 p-5", web && "grid sm:grid-cols-2")}>
                  {facts.map(([k, val]) => (
                    <View key={k}>
                      <Text className="text-sm text-muted">{k}</Text>
                      <Text className="mt-0.5 text-sm font-medium text-fg">{val}</Text>
                    </View>
                  ))}
                  <View className="sm:col-span-2">
                    <Text className="text-sm text-muted">Görev açıklaması</Text>
                    <Text className={cn("mt-0.5 whitespace-pre-line text-sm", t.description ? "text-fg" : "text-muted")}>{t.description || "—"}</Text>
                  </View>
                </View>
              </Card>
              <Card>
                <CardHeader
                  title={`Fotoğraf ve belgeler (${files.length})`}
                  action={canManage && t.status !== "cancelled" ? <AddTaskFiles id={t.id} onDone={reload} /> : undefined}
                />
                <View className="p-5">
                  <TaskFiles files={files} />
                </View>
              </Card>
            </View>

            <View className="gap-6">
              {isAssignee && open && (
                <Card>
                  <CardHeader
                    title="Yanıtınız"
                    description={
                      t.status === "pending"
                        ? "Bu görev size atandı. Kabul edin ya da sorun varsa yazın."
                        : t.status === "accepted" && !t.finished_by_personnel_at
                          ? "Görevi kabul ettiniz. İş bitince bildirin."
                          : undefined
                    }
                  />
                  <View className="p-5">
                    <TaskRespond id={t.id} status={t.status} finished={Boolean(t.finished_by_personnel_at)} onDone={reload} />
                  </View>
                </Card>
              )}
              {canManage && open && (
                <Card className="z-10">
                  <CardHeader
                    title="Tarih ve saat"
                    description={t.status === "accepted" ? `${who} kabul etti; işin tarihini ve saatini verin.` : `Kabulden önce de verebilirsiniz; ${who.toLocaleLowerCase("tr")} görür.`}
                  />
                  <View className="p-5">
                    <ScheduleForm id={t.id} date={t.planned_date} time={t.planned_time} onDone={reload} />
                  </View>
                </Card>
              )}
              {canManage && (
                <Card>
                  <CardHeader title="İşlemler" description={s.hint} />
                  <View className="p-5">
                    <TaskStatusButtons id={t.id} status={t.status} title={t.title} onDone={reload} />
                  </View>
                </Card>
              )}
              {!canManage && !isAssignee && <Notice tone="brand">Bu görevi görüntüleyebilirsiniz; değişiklik yetkiniz yok.</Notice>}
              <Card>
                <CardHeader title="Geçmiş" />
                <View className="p-5 pl-7">
                  <TaskTimeline events={events} staffTask={staffTask} />
                </View>
              </Card>
            </View>
          </View>
        </>
      )}
    </Ekran>
  );
}
