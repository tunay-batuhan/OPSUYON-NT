/**
 * Aylık vardiya çizelgesi (eski panel src/app/(app)/vardiya/shift-grid.tsx): paletten vardiya seçilir, hücreye
 * basınca boyanır (aynı koda yeniden basınca silinir). İyimser güncelleme: sunucu hata verirse hücre eski hâline döner
 * ve kırmızı mesaj çıkar. Aynı metinler, roller ve erişilebilir adlar.
 */
import { useState, useTransition, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";
import { AlertCircle, CheckCircle2, Eraser, Loader2, Wand2 } from "lucide-react-native";
import type { ActionState } from "@/lib/action-types";
import type { ShiftType } from "@/lib/loaders/operasyon-vardiya";
import { Ikon } from "~/components/icon";
import { Cell, HeaderCell, Row, Table, TableBody, TableHead } from "~/components/table";
import { btn, btnText, cn } from "~/components/ui";
import { useEylem } from "~/components/operasyon/ortak";

type Person = { id: string; name: string };

const web = Platform.OS === "web";
const WEEKDAYS = ["Pz", "Pt", "Sa", "Ça", "Pe", "Cu", "Ct"];
const pad = (n: number) => String(n).padStart(2, "0");

/** <th scope="row"> (satır başlığı: personel adı). */
function RowHeader({ children, className }: { children: ReactNode; className?: string }) {
  return (
    // telefonda genişlik başlık hücresiyle aynı (176) ve sabit: sınıfla verilen w-44 içerikle büyüyüp gün sütunlarını kaydırıyordu
    <View role="rowheader" className={cn(web && "table-cell align-middle", className)} style={web ? undefined : { width: 176, flexGrow: 0, flexShrink: 0 }}>
      {children}
    </View>
  );
}

export function ShiftGrid({
  projectId, year, month, people, types, initial, canEdit, canApplyToTimesheet,
}: {
  projectId: string; year: number; month: number; people: Person[]; types: ShiftType[];
  initial: Record<string, string>; canEdit: boolean; canApplyToTimesheet: boolean;
}) {
  const days = new Date(year, month, 0).getDate();
  const [cells, setCells] = useState<Record<string, string>>(initial);
  const [brush, setBrush] = useState<string>(types.find((t) => !t.is_off)?.code ?? types[0]?.code ?? "");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const run = useEylem();
  const byCode = new Map(types.map((t) => [t.code, t]));
  const key = (pid: string, d: number) => `${pid}|${year}-${pad(month)}-${pad(d)}`;

  function paint(entries: { personnelId: string; day: number; code: string }[]) {
    const prev = { ...cells };
    setCells((c) => {
      const next = { ...c };
      for (const e of entries) {
        if (e.code) next[key(e.personnelId, e.day)] = e.code;
        else delete next[key(e.personnelId, e.day)];
      }
      return next;
    });
    setMsg(null);
    startTransition(async () => {
      const res = await run<ActionState>("shifts.setShifts", {
        projectId,
        entries: entries.map((e) => ({ personnelId: e.personnelId, date: `${year}-${pad(month)}-${pad(e.day)}`, code: e.code })),
      });
      if (res?.error) {
        setCells(prev);
        setMsg({ ok: false, text: res.error });
      }
    });
  }

  function onCell(pid: string, d: number) {
    if (!canEdit) return;
    const current = cells[key(pid, d)];
    paint([{ personnelId: pid, day: d, code: brush === "" || current === brush ? "" : brush }]);
  }

  function fillRow(pid: string) {
    if (!canEdit || !brush) return;
    paint(Array.from({ length: days }, (_, i) => ({ personnelId: pid, day: i + 1, code: brush })));
  }

  const workedOf = (pid: string) =>
    Array.from({ length: days }, (_, i) => cells[key(pid, i + 1)]).filter((c) => c && !byCode.get(c)?.is_off).length;

  const swatch = (t: ShiftType) => (
    <View className="grid size-5 place-items-center items-center justify-center rounded" style={{ backgroundColor: t.color }}>
      <Text className="text-[11px] font-bold text-white">{t.code}</Text>
    </View>
  );

  const table = (
    <Table className="w-full border-collapse text-xs">
      <TableHead>
        <Row className="bg-surface-2/70">
          <HeaderCell
            className={cn("min-w-44 bg-surface-2 px-3 py-2 text-left", web && "sticky left-0 z-10")}
            textClassName="text-[11px] font-medium uppercase tracking-wide text-muted"
            style={web ? undefined : { width: 176, flex: 0 }}
          >
            Personel
          </HeaderCell>
          {Array.from({ length: days }, (_, i) => {
            const dow = new Date(year, month - 1, i + 1).getDay();
            const weekend = dow === 0 || dow === 6;
            return (
              <HeaderCell key={i} className={cn("w-8 min-w-8 px-0.5 py-1.5 text-center", weekend && "bg-surface-2")} style={web ? undefined : { width: 32, flex: 0 }}>
                <Text className={cn("block text-center text-[10px] opacity-70", weekend ? "text-danger" : "text-fg")}>{WEEKDAYS[dow]}</Text>
                <Text className={cn("text-center text-xs font-medium", weekend ? "text-danger" : "text-fg")}>{i + 1}</Text>
              </HeaderCell>
            );
          })}
          <HeaderCell className="min-w-14 px-2 py-2 text-center" textClassName="text-center text-[11px] font-medium uppercase text-muted" style={web ? undefined : { width: 56, flex: 0 }}>
            Gün
          </HeaderCell>
        </Row>
      </TableHead>
      <TableBody className="divide-y divide-border">
        {people.map((p) => (
          <Row key={p.id} className={cn(!web && "border-t border-border")}>
            <RowHeader className={cn("bg-surface px-3 py-1.5 text-left", web && "sticky left-0 z-10")}>
              <View className="flex flex-row items-center justify-between gap-2">
                <Text numberOfLines={1} className="shrink truncate text-sm font-medium text-fg">{p.name}</Text>
                {canEdit && (
                  <Pressable
                    role="button"
                    onPress={() => fillRow(p.id)}
                    className="shrink-0 rounded px-1.5 py-0.5 hover:bg-brand-soft"
                    {...(web ? ({ title: "Seçili fırça ile tüm ayı doldur" } as object) : null)}
                  >
                    <Text className="text-[10px] font-medium text-brand">Tüm ay</Text>
                  </Pressable>
                )}
              </View>
            </RowHeader>
            {Array.from({ length: days }, (_, i) => {
              const d = i + 1;
              const code = cells[key(p.id, d)];
              const t = code ? byCode.get(code) : undefined;
              const dow = new Date(year, month - 1, d).getDay();
              return (
                <Cell key={d} className={cn("p-0.5 text-center", (dow === 0 || dow === 6) && "bg-surface-2/60")} style={web ? undefined : { width: 32, flex: 0 }}>
                  <Pressable
                    role="button"
                    disabled={!canEdit}
                    aria-disabled={!canEdit || undefined}
                    onPress={() => onCell(p.id, d)}
                    aria-label={`${p.name}, ${d}. gün${t ? `, ${t.name}` : ", boş"}`}
                    className={cn("grid h-7 w-full min-w-7 place-items-center items-center justify-center rounded transition", !t && "hover:bg-surface-2", !canEdit && "cursor-default!")}
                    style={t ? { backgroundColor: t.color } : undefined}
                  >
                    <Text className={cn("text-xs font-bold", t ? "text-white" : "text-transparent")}>{code ?? "·"}</Text>
                  </Pressable>
                </Cell>
              );
            })}
            <Cell className="px-2 text-center align-middle" style={web ? undefined : { width: 56, flex: 0, justifyContent: "center" }}>
              <Text className="text-center text-xs font-semibold tabular-nums text-fg">{workedOf(p.id)}</Text>
            </Cell>
          </Row>
        ))}
      </TableBody>
    </Table>
  );

  return (
    <View className="gap-4">
      {canEdit && (
        <View className="flex flex-row flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3 shadow-card" role="group" aria-label="Vardiya fırçası">
          <Text className="mr-1 text-xs font-medium text-muted">Fırça:</Text>
          {types.map((t) => (
            <Pressable
              key={t.code}
              role="button"
              onPress={() => setBrush(t.code)}
              aria-pressed={brush === t.code}
              className={cn("flex flex-row items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition", brush === t.code ? "border-brand ring-2 ring-brand/30" : "border-border hover:bg-surface-2")}
            >
              {swatch(t)}
              <Text className="text-xs text-fg">
                {t.name}{t.start && t.end ? ` · ${t.start.slice(0, 5)}–${t.end.slice(0, 5)}` : ""}
              </Text>
            </Pressable>
          ))}
          <Pressable
            role="button"
            onPress={() => setBrush("")}
            aria-pressed={brush === ""}
            className={cn("flex flex-row items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition", brush === "" ? "border-brand ring-2 ring-brand/30" : "border-border hover:bg-surface-2")}
          >
            <Ikon icon={Eraser} className="size-4 text-fg" />
            <Text className="text-xs text-fg">Sil</Text>
          </Pressable>
        </View>
      )}
      {!canEdit && (
        <View className="flex flex-row flex-wrap gap-2">
          {types.map((t) => (
            <View key={t.code} className="flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-2 py-1">
              {swatch(t)}
              <Text className="text-xs text-fg">{t.name}</Text>
            </View>
          ))}
        </View>
      )}

      {web ? (
        <View className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-card">{table}</View>
      ) : (
        <View className="rounded-2xl border border-border bg-surface shadow-card">
          <ScrollView horizontal>{table}</ScrollView>
        </View>
      )}

      <View className="flex flex-row flex-wrap items-center gap-3">
        {canApplyToTimesheet && (
          <Pressable
            role="button"
            disabled={pending}
            onPress={() =>
              startTransition(async () => {
                const res = await run<ActionState>("shifts.applyShiftsToTimesheet", { projectId, year, month });
                setMsg(res?.ok ? { ok: true, text: res.message ?? "Puantaj güncellendi." } : { ok: false, text: res?.error ?? "İşlem başarısız." });
              })
            }
            className={btn("secondary", "md")}
          >
            <Ikon icon={pending ? Loader2 : Wand2} className={cn("size-4 text-fg", pending && "animate-spin")} />
            <Text className={btnText("secondary", "md")}>Planı puantaja aktar</Text>
          </Pressable>
        )}
        {pending && <Text className="text-xs text-muted">Kaydediliyor…</Text>}
        {msg && (
          <View role={msg.ok ? "status" : "alert"} className="flex flex-row items-center gap-1.5">
            <Ikon icon={msg.ok ? CheckCircle2 : AlertCircle} className={cn("size-4", msg.ok ? "text-success" : "text-danger")} />
            <Text className={cn("text-sm", msg.ok ? "text-success" : "text-danger")}>{msg.text}</Text>
          </View>
        )}
      </View>
    </View>
  );
}
