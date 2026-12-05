/**
 * Yeni Görev Atama ve görev düzenleme formu (eski panel src/components/tasks/task-form.tsx): aynı alanlar, metinler,
 * şema (taskSchema) ve action (tasks.saveTask). Dosyalar görev kaydedildikten sonra tek tek yüklenir.
 */
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { useFormContext, useWatch } from "react-hook-form";
import { Building2, CheckCircle2, ClipboardList, CloudUpload, HardHat, ImageIcon, Info, MapPin, Send, UserRound, X } from "lucide-react-native";
import { taskSchema, type TaskValues } from "@/lib/schemas-tasks";
import type { ActionState } from "@/lib/action-types";
import { Form, FormGrid, SelectField, SubmitButton, TextareaField, TextField } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { btnText, cn } from "~/components/ui";
import { eylem } from "~/lib/api";
import { git } from "~/lib/gezinme";
import type { SecilenDosya } from "~/components/operasyon/dosya";
import { TarihAlani } from "./tarih";
import { uploadTaskFile, useDosyaSecici } from "./dosya";

const web = Platform.OS === "web";

export type PersonOption = { value: string; label: string; project_id: string; job: string };
type Option = { value: string; label: string };

/** Görev kime? Saha personeli ya da merkez kullanıcısı. Yalnızca yeni görevde ve ikisi de mümkünse görünür. */
function TargetSwitch() {
  const { control, setValue, clearErrors } = useFormContext<TaskValues>();
  const target = useWatch({ control, name: "target" });
  const options = [
    { value: "field" as const, label: "Saha personeli", hint: "Projede görevli personele", Icon: HardHat },
    { value: "staff" as const, label: "Merkez kullanıcısı", hint: "Merkezdeki bir kullanıcıya", Icon: Building2 },
  ];
  return (
    <View role="radiogroup" aria-label="Görev kime atanacak" className={cn("gap-2 lg:max-w-xl", web ? "grid sm:grid-cols-2" : "")}>
      {options.map((o) => {
        const active = target === o.value;
        return (
          <Pressable
            key={o.value}
            role="radio"
            aria-checked={active}
            onPress={() => {
              setValue("target", o.value, { shouldDirty: true });
              clearErrors(["project_id", "personnel_id", "assignee_id"]);
            }}
            className={cn(
              "flex cursor-pointer flex-row items-center gap-3 rounded-xl border-2 px-4 py-3 text-left transition-colors",
              active ? "border-brand bg-brand-soft/60" : "border-border bg-surface hover:bg-surface-2",
            )}
          >
            <Ikon icon={o.Icon} className={cn("size-5 shrink-0", active ? "text-brand" : "text-muted")} />
            <View className="shrink">
              <Text className="block text-sm font-semibold text-fg">{o.label}</Text>
              <Text className="block text-xs text-muted">{o.hint}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Saha görevi: seçilen projenin aktif personeli; merkez görevi: merkez kullanıcısı. */
function PersonFields({ projects, people, staff }: { projects: Option[]; people: PersonOption[]; staff: Option[] }) {
  const { control, setValue, getValues } = useFormContext<TaskValues>();
  const projectId = useWatch({ control, name: "project_id" });
  const target = useWatch({ control, name: "target" });
  const options = people.filter((p) => p.project_id === projectId);
  if (target === "staff") {
    return (
      <SelectField
        name="assignee_id"
        label="Merkez kullanıcısı"
        required
        searchable
        options={staff}
        placeholder="Kullanıcı adı yazın veya seçin…"
        hint={staff.length === 0 ? "Etkin merkez kullanıcısı yok." : undefined}
      />
    );
  }
  return (
    <>
      {projects.length > 1 && (
        <SelectField name="project_id" label="Proje" required options={projects} onValueChange={() => setValue("personnel_id", "")} />
      )}
      <SelectField
        name="personnel_id"
        label="Personel seçimi"
        required
        searchable
        options={options.map(({ value, label }) => ({ value, label }))}
        placeholder={projectId ? "Personel adı yazın veya seçin…" : "Önce projeyi seçin"}
        hint={projectId && options.length === 0 ? "Bu projede aktif personel yok." : undefined}
        onValueChange={(v) => {
          const p = options.find((o) => o.value === v);
          if (p && !getValues("job")) setValue("job", p.job, { shouldDirty: true });
        }}
      />
      <TextField name="job" label="Görevi" placeholder="Örn. Temizlik Personeli" maxLength={80} />
    </>
  );
}

/**
 * Yeni Görev Atama (ve düzenleme). `onDoneHref`: kaydedince gidilecek adres (düzenleme); verilmezse form temizlenir
 * ve `onRefresh` (listeyi yeniler) çağrılır.
 */
export function TaskForm({
  projects, people, staff = [], initial, submitLabel = "Görevi ata", onDoneHref, onRefresh,
}: {
  projects: Option[];
  people: PersonOption[];
  staff?: Option[];
  initial?: Partial<TaskValues>;
  submitLabel?: string;
  onDoneHref?: string;
  onRefresh?: () => void;
}) {
  const [files, setFiles] = useState<SecilenDosya[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const editing = Boolean(initial?.id);
  const picker = useDosyaSecici((picked) => setFiles((cur) => [...cur, ...picked].slice(0, 10)));

  const defaults: TaskValues = {
    id: initial?.id ?? "",
    target: initial?.target ?? (projects.length === 0 && staff.length > 0 ? "staff" : "field"),
    assignee_id: initial?.assignee_id ?? "",
    project_id: initial?.project_id ?? (projects.length === 1 ? projects[0].value : ""),
    personnel_id: initial?.personnel_id ?? "",
    title: initial?.title ?? "",
    job: initial?.job ?? "",
    description: initial?.description ?? "",
    location: initial?.location ?? "",
    planned_date: initial?.planned_date ?? "",
    planned_time: initial?.planned_time ?? "",
  };

  async function action(values: TaskValues): Promise<ActionState> {
    setFileError(null);
    const res = await eylem<ActionState & { id?: string }>("tasks.saveTask", values);
    if (!res?.ok || !res.id) return res;
    const failed: string[] = [];
    for (const f of files) {
      try {
        await uploadTaskFile(res.id, f);
      } catch (e) {
        failed.push(e instanceof Error ? e.message : f.name);
      }
    }
    setFiles([]);
    if (failed.length) setFileError(`Görev kaydedildi ama bazı dosyalar eklenemedi: ${failed.join(" · ")}`);
    if (onDoneHref) git(onDoneHref, { replace: false });
    else onRefresh?.();
    return res;
  }

  return (
    <Form schema={taskSchema} defaultValues={defaults} action={action} resetOnSuccess={!editing} className="gap-5 p-5">
      {!editing && projects.length > 0 && staff.length > 0 && <TargetSwitch />}
      <FormGrid cols={3}>
        <PersonFields projects={projects} people={people} staff={staff} />
        <TextField name="title" label="Görev başlığı" required placeholder="Örn. A Blok giriş kat temizliği" maxLength={160} />
        <TextField name="location" label="Görev yeri" placeholder="Örn. A Blok giriş kat" maxLength={160} />
        <View className={cn("gap-3", web ? "grid grid-cols-[1fr_7rem]" : "flex-row")}>
          <TarihAlani name="planned_date" label="Tarih" hint="İsteğe bağlı; kabulden sonra da verebilirsiniz" clearable className={web ? undefined : "flex-1"} />
          <TextField name="planned_time" type="time" label="Saat" className={web ? undefined : "w-28"} placeholder={web ? undefined : "SS:DD"} />
        </View>
      </FormGrid>
      <TextareaField name="description" label="Görev açıklaması" rows={3} placeholder="Örn. A Blok giriş katı ve asansör çevresinin detaylı temizliği yapılacaktır." />

      <View className={cn("gap-4", web && "grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]")}>
        <View>
          <View className="mb-1.5 flex flex-row items-center gap-1.5">
            <Ikon icon={ImageIcon} className="size-4 text-muted" />
            <Text className="text-sm font-medium text-fg">
              Eklenecek fotoğraf / belge <Text className="font-normal text-muted">(isteğe bağlı)</Text>
            </Text>
          </View>
          <Pressable
            onPress={picker.ac}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border px-4 py-5 text-center text-sm transition-colors hover:border-brand hover:bg-brand-soft/40"
          >
            <Ikon icon={CloudUpload} className="size-7 text-brand" />
            <Text className="text-center text-sm font-semibold text-fg">Fotoğraf ekle</Text>
            <Text className="text-center text-sm text-muted">{web ? "(veya sürükleyin) · " : ""}JPG, PNG, HEIC, PDF</Text>
            {picker.girdi}
          </Pressable>
          {files.length > 0 && (
            <View role="list" className="mt-2 gap-1">
              {files.map((f, i) => (
                <View role="listitem" key={`${f.name}-${i}`} className="flex flex-row items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-1.5">
                  <Text numberOfLines={1} className="shrink truncate text-sm text-fg">{f.name}</Text>
                  <Pressable
                    role="button"
                    onPress={() => setFiles((cur) => cur.filter((_, j) => j !== i))}
                    className="text-muted hover:text-danger"
                    aria-label={`${f.name} dosyasını çıkar`}
                  >
                    <Ikon icon={X} className="size-4 text-muted" />
                  </Pressable>
                </View>
              ))}
            </View>
          )}
          {fileError && <Text role="alert" className="mt-2 text-sm text-danger">{fileError}</Text>}
        </View>
        <View className="flex flex-col justify-between gap-4 rounded-xl border border-brand/20 bg-brand-soft/50 p-4 text-sm">
          <FormTips />
          <SubmitButton size="lg" className="self-end">
            <Ikon icon={Send} className={cn("size-4", btnText("primary", "lg"))} />
            <Text className={btnText("primary", "lg")}>{submitLabel}</Text>
          </SubmitButton>
        </View>
      </View>
    </Form>
  );
}

/** Formun sağındaki kısa bilgiler: saha ve merkez görevinde akış aynı, görevi gören ekran farklı. */
function FormTips() {
  const { control } = useFormContext<TaskValues>();
  const staffTask = useWatch({ control, name: "target" }) === "staff";
  const tips = staffTask
    ? [
        "Görev, seçtiğiniz merkez kullanıcısının zilinde ve İş Planlama'da “Bana atananlar” altında görünür.",
        "Kullanıcı görevi kabul eder ya da sorun varsa açıklama yazar.",
        "İş bitince “İşi bitirdim” der; son onayı (Tamamlandı) siz verirsiniz. Müşteri hesapları merkez görevlerini görmez.",
      ]
    : [
        "Göreve fotoğraf ekleyerek görev detayını destekleyebilirsiniz.",
        "Personel görevi telefonunda görür; kabul eder ya da sorun varsa açıklama yazar.",
        "İş bitince personel fotoğraf ekleyebilir; son onayı (Tamamlandı) siz verirsiniz.",
      ];
  return (
    <View role="list" className="gap-2">
      {tips.map((t) => (
        <View role="listitem" key={t} className="flex flex-row items-start gap-2">
          <Ikon icon={CheckCircle2} className="mt-0.5 size-4 shrink-0 text-success" />
          <Text className="shrink text-sm text-fg">{t}</Text>
        </View>
      ))}
    </View>
  );
}

/** "Yeni Görev Atama" kartının lacivert başlığı. */
export function NavyHeader({ title, icon = "list", className }: { title: string; icon?: "list" | "info" | "user" | "map"; className?: string }) {
  const Icon = icon === "info" ? Info : icon === "user" ? UserRound : icon === "map" ? MapPin : ClipboardList;
  return (
    <View className={cn("flex flex-row items-center gap-3 rounded-t-2xl px-5 py-3.5", className)} style={{ backgroundColor: "#0a2a63" }}>
      <Ikon icon={Icon} className="size-5 text-white" />
      <Text role="heading" aria-level={2} className="text-base font-semibold text-white">{title}</Text>
    </View>
  );
}
