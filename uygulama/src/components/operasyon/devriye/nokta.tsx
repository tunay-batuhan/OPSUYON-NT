/**
 * Devriye › proje ekranının parçaları (eski panel src/components/forms/patrol-forms.tsx ve
 * src/app/(app)/devriye/(sekme)/noktalar/[id]/page.tsx içindeki form düğmeleri): nokta ekleme formu, satır içi ad
 * değiştirme, onaylı eylem düğmesi, konum hücresi.
 */
import { useState, type ReactNode } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Check, Loader2, Pencil, Plus, X } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import { patrolPointsBulkSchema } from "@/lib/schemas";
import { mapsUrl } from "@/lib/patrol";
import type { PatrolPointItem } from "@/lib/loaders/operasyon-devriye";
import { Form, SubmitButton, TextareaField } from "~/components/forms/form";
import { ConfirmDialog, type ConfirmText } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { btnText, cn, inputCls } from "~/components/ui";
import { useEylem } from "~/components/operasyon/ortak";
import { eylem, form } from "~/lib/api";

/** Merkez: seçili projeye nokta ekler; her satır bir nokta adı (QR içeriği otomatik üretilir). */
export function PatrolPointsAddForm({ projectId, onDone }: { projectId: string; onDone: () => void }) {
  return (
    <Form
      schema={patrolPointsBulkSchema}
      defaultValues={{ project_id: projectId, names: "" }}
      action={(v) => eylem<ActionState>("patrol.addPatrolPoints", v)}
      onSuccess={onDone}
      className="gap-3 p-5"
    >
      <TextareaField
        name="names"
        label="Nokta adları"
        rows={4}
        placeholder={"A Blok Girişi\nOtopark -1\nYangın Merdiveni"}
        hint="Her satıra bir nokta adı yazın; birden çok satır yazarak hepsini birlikte ekleyebilirsiniz. “Devriye başlat / bitir” etiketi kendiliğinden oluşur, onu eklemeyin."
      />
      <View className="flex-row">
        <SubmitButton>
          <Ikon icon={Plus} className={cn("size-4", btnText())} />
          <Text className={btnText()}>Noktaları ekle</Text>
        </SubmitButton>
      </View>
    </Form>
  );
}

/** Nokta adı: kalem simgesiyle satırda düzenlenir (Enter kaydeder, Esc vazgeçer). QR kodu değişmez. */
export function PatrolPointName({ id, name, onSaved }: { id: string; name: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const run = useEylem();

  const cancel = () => {
    setEditing(false);
    setValue(name);
    setError(null);
  };
  const save = async () => {
    if (value.trim() === name) return cancel();
    setPending(true);
    try {
      const res = await run<{ ok: true } | { error: string }>("patrol.renamePatrolPoint", id, value);
      if (!res) return;
      if ("error" in res) setError(res.error);
      else {
        setEditing(false);
        setError(null);
        onSaved();
      }
    } finally {
      setPending(false);
    }
  };

  if (!editing) {
    return (
      <View className="group inline-flex flex-row items-center gap-1.5">
        <Text className="font-medium text-fg">{name}</Text>
        <Pressable
          role="button"
          onPress={() => setEditing(true)}
          className="rounded p-1 text-muted opacity-60 hover:bg-surface-2 hover:text-fg group-hover:opacity-100"
          aria-label={`${name} — adını değiştir`}
          {...({ title: "Adını değiştir" } as object)}
        >
          <Ikon icon={Pencil} className="size-3.5 text-muted" />
        </Pressable>
      </View>
    );
  }
  return (
    <View>
      <View className="flex flex-row items-center gap-1">
        <TextInput
          autoFocus
          value={value}
          maxLength={80}
          onChangeText={setValue}
          onSubmitEditing={() => void save()}
          onKeyPress={(e) => {
            if (e.nativeEvent.key === "Escape") cancel();
          }}
          aria-label="Nokta adı"
          aria-invalid={error ? true : undefined}
          className={cn(inputCls, "h-8 w-56")}
        />
        <Pressable role="button" disabled={pending} onPress={() => void save()} className="rounded p-1.5 text-success hover:bg-success-soft" aria-label="Kaydet">
          <Ikon icon={pending ? Loader2 : Check} className={cn("size-4 text-success", pending && "animate-spin")} />
        </Pressable>
        <Pressable role="button" onPress={cancel} className="rounded p-1.5 text-muted hover:bg-surface-2" aria-label="Vazgeç">
          <Ikon icon={X} className="size-4 text-muted" />
        </Pressable>
      </View>
      {error && <Text role="alert" className="mt-1 text-xs text-danger">{error}</Text>}
    </View>
  );
}

/**
 * Eski paneldeki `<form action={fn}><ConfirmSubmit …/></form>`: düğme onay penceresini açar, onaylanınca server action
 * FormData (`alanlar`) ile çağrılır, sonra `onDone`.
 */
export function OnayliEylem({
  ad, alanlar, onDone, confirm, className, children, label,
}: {
  ad: string;
  alanlar: Record<string, string>;
  onDone: () => void;
  confirm: ConfirmText;
  className?: string;
  children: ReactNode;
  /** düğmenin erişilebilir adı (görünen metinden farklıysa) */
  label?: string;
}) {
  const [busy, setBusy] = useState(false);
  const run = useEylem();
  return (
    <ConfirmDialog
      {...confirm}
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
      <Pressable role="button" disabled={busy} aria-label={label} className={className}>
        {busy && <Ikon icon={Loader2} className="size-4 animate-spin text-muted" />}
        {children}
      </Pressable>
    </ConfirmDialog>
  );
}

const linkBtn = "text-sm font-medium text-brand hover:underline";
const mutedBtn = "text-sm text-muted hover:text-fg hover:underline";

/** Konum: "Haritada gör" + sıfırla, ya da ilk isabetli okutmada öğrenileceği bilgisi. */
export function PointLocation({ p, onDone }: { p: PatrolPointItem; onDone: () => void }) {
  if (p.lat == null || p.lng == null) {
    return (
      <Text className="text-sm text-muted" {...({ title: "Noktadaki ilk isabetli okutmadan öğrenilir" } as object)}>
        İlk okutmada öğrenilecek
      </Text>
    );
  }
  return (
    <View className="flex flex-row items-center">
      <DisLink href={mapsUrl(p.lat, p.lng)} target="_blank" rel="noopener noreferrer" className={linkBtn} textClassName={linkBtn}>
        Haritada gör
      </DisLink>
      <View className="ml-3" {...({ title: "Konum silinir; noktadaki ilk isabetli okutmadan yeniden öğrenilir" } as object)}>
        <OnayliEylem
          ad="patrol.resetPatrolPointLocation"
          alanlar={{ id: p.id }}
          onDone={onDone}
          confirm={{
            tone: "warning",
            title: `“${p.name}” noktasının konumu sıfırlansın mı?`,
            description: "Konum silinir; noktada yapılacak ilk isabetli okutmadan yeniden öğrenilir.",
            confirmLabel: "Sıfırla",
          }}
          className={mutedBtn}
        >
          <Text className={mutedBtn}>Sıfırla</Text>
        </OnayliEylem>
      </View>
    </View>
  );
}
