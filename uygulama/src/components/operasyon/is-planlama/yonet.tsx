/**
 * Görev sayfasının yönetim parçaları (eski panel src/components/tasks/task-manage.tsx): tarih / saat formu,
 * durum düğmeleri (tasks.setTaskStatus / tasks.deleteTask) ve "Fotoğraf / belge ekle".
 */
import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { CalendarClock, CheckCheck, Loader2, Paperclip, RotateCcw, Send, Trash2, XCircle, type LucideIcon } from "lucide-react-native";
import { scheduleSchema } from "@/lib/schemas-tasks";
import type { ActionState } from "@/lib/action-types";
import { Form, SubmitButton, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btn, btnText, cn } from "~/components/ui";
import { eylem, form } from "~/lib/api";
import { useEylem } from "~/components/operasyon/ortak";
import { OnayPenceresi } from "~/components/operasyon/genel/onay";
import { TarihAlani } from "./tarih";
import { uploadTaskFile, useDosyaSecici } from "./dosya";

/** Tarih / saat ver (Planla). */
export function ScheduleForm({ id, date, time, onDone }: { id: string; date: string | null; time: string | null; onDone: () => void }) {
  return (
    <Form
      schema={scheduleSchema}
      defaultValues={{ id, planned_date: date ?? "", planned_time: time?.slice(0, 5) ?? "" }}
      action={(v) => eylem<ActionState>("tasks.scheduleTask", v)}
      onSuccess={onDone}
      resetOnSuccess={false}
      className="gap-3"
    >
      <View className="grid grid-cols-[1fr_7.5rem] flex-row gap-3">
        <TarihAlani name="planned_date" label="Tarih" clearable className="flex-1" />
        <TextField name="planned_time" type="time" label="Saat" className="w-[7.5rem]" />
      </View>
      <SubmitButton variant="secondary" className="self-start">
        <Ikon icon={CalendarClock} className={cn("size-4", btnText("secondary"))} />
        <Text className={btnText("secondary")}>{date ? "Tarihi güncelle" : "Tarih ve saati kaydet"}</Text>
      </SubmitButton>
    </Form>
  );
}

/** Durum düğmesi: tasks.setTaskStatus(id, op), sonra sayfa yenilenir. */
function OpButton({
  id, op, icon, label, className, textClassName, onDone,
}: { id: string; op: string; icon: LucideIcon; label: string; className: string; textClassName: string; onDone: () => void }) {
  const run = useEylem();
  const [pending, setPending] = useState(false);
  return (
    <Pressable
      role="button"
      disabled={pending}
      className={className}
      onPress={async () => {
        setPending(true);
        try {
          await run("tasks.setTaskStatus", form({ id, op }));
          onDone();
        } finally {
          setPending(false);
        }
      }}
    >
      <Ikon icon={pending ? Loader2 : icon} className={cn("size-4", pending && "animate-spin", textClassName)} />
      <Text className={textClassName}>{label}</Text>
    </Pressable>
  );
}

/** Görev sayfasındaki durum düğmeleri (duruma göre görünür). */
export function TaskStatusButtons({ id, status, title, onDone }: { id: string; status: string; title: string; onDone: () => void }) {
  const open = ["pending", "issue", "accepted"].includes(status);
  const run = useEylem();
  const [busy, setBusy] = useState<null | "cancel" | "delete">(null);
  const act = async (kind: "cancel" | "delete") => {
    setBusy(kind);
    try {
      if (kind === "cancel") await run("tasks.setTaskStatus", form({ id, op: "cancel" }));
      else await run("tasks.deleteTask", form({ id }));
      onDone();
    } finally {
      setBusy(null);
    }
  };
  const busyIcon = (kind: "cancel" | "delete", icon: ReactNode, cls: string) =>
    busy === kind ? <Ikon icon={Loader2} className={cn("size-4 animate-spin", cls)} /> : icon;
  return (
    <View className="flex flex-row flex-wrap gap-2">
      {open && (
        <OpButton
          id={id} op="complete" icon={CheckCheck} label="Tamamlandı" onDone={onDone}
          className={btn("primary", "md", "bg-success hover:brightness-110")} textClassName={btnText("primary")}
        />
      )}
      {(status === "issue" || status === "accepted") && (
        <OpButton id={id} op="resend" icon={Send} label="Yeniden onaya gönder" onDone={onDone} className={btn("secondary", "md")} textClassName={btnText("secondary")} />
      )}
      {(status === "done" || status === "cancelled") && (
        <OpButton id={id} op="reopen" icon={RotateCcw} label="Geri al (yeniden aç)" onDone={onDone} className={btn("secondary", "md")} textClassName={btnText("secondary")} />
      )}
      {open && (
        <OnayPenceresi
          title={`“${title}” görevi iptal edilsin mi?`}
          description="Görev personelin listesinden kalkar; kayıt ve geçmişi silinmez. İsterseniz sonra geri alabilirsiniz."
          confirmLabel="İptal et"
          tone="warning"
          onConfirm={() => void act("cancel")}
        >
          <Pressable role="button" disabled={busy !== null} className={btn("ghost", "md")}>
            {busyIcon("cancel", <Ikon icon={XCircle} className={cn("size-4", btnText("ghost"))} />, btnText("ghost"))}
            <Text className={btnText("ghost")}>Görevi iptal et</Text>
          </Pressable>
        </OnayPenceresi>
      )}
      <OnayPenceresi
        title={`“${title}” görevi silinsin mi?`}
        description="Görev, geçmişi ve eklenen dosyalar kalıcı olarak silinir. Yalnızca yanlış açılan görevler için kullanın; diğerlerini iptal edin."
        confirmLabel="Kalıcı olarak sil"
        onConfirm={() => void act("delete")}
      >
        <Pressable role="button" disabled={busy !== null} className={btn("danger", "md")}>
          {busyIcon("delete", <Ikon icon={Trash2} className={cn("size-4", btnText("danger"))} />, btnText("danger"))}
          <Text className={btnText("danger")}>Sil</Text>
        </Pressable>
      </OnayPenceresi>
    </View>
  );
}

/** Göreve dosya ekle (yönetici). */
export function AddTaskFiles({ id, label = "Fotoğraf / belge ekle", onDone }: { id: string; label?: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const picker = useDosyaSecici(async (list) => {
    if (!list.length) return;
    setBusy(true);
    setError(null);
    const failed: string[] = [];
    for (const f of list) {
      try {
        await uploadTaskFile(id, f);
      } catch (err) {
        failed.push(err instanceof Error ? err.message : f.name);
      }
    }
    setBusy(false);
    if (failed.length) setError(failed.join(" · "));
    onDone();
  });
  return (
    <View className="inline-flex flex-col items-start gap-1">
      {picker.girdi}
      <Pressable role="button" disabled={busy} onPress={picker.ac} className={btn("secondary", "sm")}>
        <Ikon icon={busy ? Loader2 : Paperclip} className={cn("size-4", busy && "animate-spin", btnText("secondary", "sm"))} />
        <Text className={btnText("secondary", "sm")}>{busy ? "Yükleniyor…" : label}</Text>
      </Pressable>
      {error && <Text role="alert" className="text-xs text-danger">{error}</Text>}
    </View>
  );
}
