import "server-only";
import { notFound } from "next/navigation";
import { hasPermission, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { markThreadRead } from "@/app/actions/messages";
import type { Message, Thread } from "@/lib/types";
import type { Loader } from "./types";
import { spRecord } from "./projeler-ortak";

type Ctx = Parameters<Loader>[0];

export type MessageRow = Message & { sender_name: string; sender_kind: "staff" | "customer" };

/** Konu listesi + yeni konu formu. Eski panel: mesajlar/page.tsx */
export async function loadMesajlar({ searchParams }: Ctx) {
  const user = await requireUser();
  const sp = spRecord(searchParams);
  const projectFilter = typeof sp.proje === "string" && /^[0-9a-f-]{36}$/i.test(sp.proje) ? sp.proje : undefined;

  const supabase = await createClient();
  let query = supabase
    .from("threads")
    .select("*, projects(name, organizations(name))")
    .order("last_message_at", { ascending: false });
  if (projectFilter) query = query.eq("project_id", projectFilter);

  const [{ data: threads }, { data: projects }, { data: reads }] = await Promise.all([
    query,
    supabase.from("projects").select("id, name, organizations(name)").neq("status", "closed").order("name"),
    supabase.from("thread_reads").select("thread_id, last_read_at").eq("user_id", user.id),
  ]);

  const readMap = new Map((reads ?? []).map((r) => [r.thread_id, r.last_read_at as string]));
  const list = (threads ?? []) as unknown as Thread[];
  const projectList = (projects ?? []) as unknown as { id: string; name: string; organizations: { name: string } | null }[];

  return {
    kind: user.kind,
    projectFilter: projectFilter ?? null,
    /** konular; `unread`: okuma kaydı yok ya da son okumadan sonra mesaj gelmiş */
    list: list.map((t) => {
      const lastRead = readMap.get(t.id);
      return { ...t, unread: !lastRead || new Date(lastRead) < new Date(t.last_message_at) };
    }),
    /** yeni konu formunun proje seçenekleri ("Firma — Proje") */
    projectOptions: projectList.map((p) => ({ value: p.id, label: `${p.organizations?.name ?? ""} — ${p.name}` })),
  };
}
export type MesajlarData = Awaited<ReturnType<typeof loadMesajlar>>;

/** Konu (sohbet). Açılınca konu okundu işaretlenir. Eski panel: mesajlar/[id]/page.tsx */
export async function loadMesaj({ params }: Ctx) {
  const [id] = params;
  if (!/^[0-9a-f-]{36}$/i.test(id ?? "")) notFound();
  const user = await requireUser();
  const supabase = await createClient();

  const { data: thread } = await supabase
    .from("threads")
    .select("*, projects(name, organizations(name))")
    .eq("id", id)
    .maybeSingle();
  if (!thread) notFound();
  const t = thread as unknown as Thread;

  const { data } = await supabase.from("messages").select("*").eq("thread_id", id).order("created_at");
  const messages = (data ?? []) as unknown as MessageRow[];
  await markThreadRead(id);
  const canManage = hasPermission(user, "messages.manage");

  return { id, thread: t, messages, userId: user.id, kind: user.kind, canManage };
}
export type MesajData = Awaited<ReturnType<typeof loadMesaj>>;

/** operasyon › mesajlar ekranlarının loader'ları (operasyon.ts birleştirir). */
export const LOADERS: Record<string, Loader> = {
  mesajlar: (ctx) => loadMesajlar(ctx),
  "mesajlar/:id": (ctx) => loadMesaj(ctx),
};
