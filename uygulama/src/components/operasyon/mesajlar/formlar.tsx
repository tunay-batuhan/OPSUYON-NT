/**
 * Yazışma formları (eski panel src/components/forms/ops-forms.tsx → ThreadForm, MessageForm): aynı şema, alanlar,
 * metinler; aynı server action'lar eylem köprüsüyle.
 */
import type { ActionState } from "@/lib/action-types";
import { messageSchema, threadSchema, type MessageValues, type ThreadValues } from "@/lib/schemas";
import { Form, SelectField, SubmitButton, TextField, TextareaField } from "~/components/forms/form";
import { eylem } from "~/lib/api";

type Option = { value: string; label: string };

/** Yeni konu: başarıda action yeni konunun sayfasına yönlendirir (Form → git). */
export function ThreadForm({ projects, defaultProject }: { projects: Option[]; defaultProject?: string }) {
  return (
    <Form<ThreadValues>
      schema={threadSchema}
      defaultValues={{ project_id: defaultProject ?? "", subject: "", body: "" }}
      action={(v) => eylem<ActionState>("messages.createThread", v)}
      className="gap-4 p-5"
    >
      <SelectField name="project_id" label="Proje" options={projects} required />
      <TextField name="subject" label="Konu" required maxLength={140} />
      <TextareaField name="body" label="Mesaj" required rows={4} />
      <SubmitButton className="w-full">Gönder</SubmitButton>
    </Form>
  );
}

/** Yanıt: başarıda form sıfırlanır, `onSent` ile konu yeniden yüklenir (eski: revalidatePath). */
export function MessageForm({ threadId, onSent }: { threadId: string; onSent?: () => void }) {
  return (
    <Form<MessageValues>
      schema={messageSchema}
      defaultValues={{ thread_id: threadId, body: "" }}
      action={(v) => eylem<ActionState>("messages.sendMessage", v)}
      onSuccess={() => onSent?.()}
      className="gap-3 border-t border-border p-5"
    >
      <TextareaField name="body" label="Yanıtınız" required rows={3} />
      <SubmitButton className="self-start">Gönder</SubmitButton>
    </Form>
  );
}
