/**
 * Excel ile toplu aktarım sihirbazı (eski panel src/app/(app)/projeler/[id]/aktar/import-wizard.tsx).
 * Aynı uç nokta: POST /api/imports (önizleme / içe aktarma). Dosya seçimi: web'de <input type="file"> (sürükle-bırak),
 * telefonda sistem dosya seçicisi (~/lib/dosya dosyaSec).
 */
import { createElement, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { AlertCircle, AlertTriangle, Check, CheckCircle2, ChevronDown, Download, FileSpreadsheet, Loader2, UploadCloud } from "lucide-react-native";
import { MONTHS } from "@/lib/format";
import type { ImportReport } from "@/lib/import/engine";
import type { ImportType } from "@/lib/import/defs";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Select } from "~/components/select";
import { Cell, HeaderCell, Row, Table, TableBody, TableHead } from "~/components/table";
import { btn, btnText, cn, inputClsOto, toneColor } from "~/components/ui";
import { apiUrl } from "~/lib/api";
import { dosyaSec } from "~/lib/dosya";

const web = Platform.OS === "web";
const XLSX_ACCEPT = ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

type DefInfo = {
  type: ImportType;
  title: string;
  description: string;
  usesPeriod: "month-year" | "year" | null;
  columns: { label: string; required?: boolean; note?: string }[];
};

export function ImportWizard({ projectId, defs, defaultType, onDone }: { projectId: string; defs: DefInfo[]; defaultType?: string; onDone?: () => unknown }) {
  const now = new Date();
  const [type, setType] = useState<DefInfo["type"]>(defs.find((d) => d.type === defaultType)?.type ?? defs[0].type);
  const [month, setMonth] = useState(String(now.getMonth() + 1));
  const [year, setYear] = useState(String(now.getFullYear()));
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<"preview" | "commit" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [done, setDone] = useState<ImportReport | null>(null);
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [fileKey, setFileKey] = useState(0);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const def = defs.find((d) => d.type === type)!;

  const reset = () => { setReport(null); setDone(null); setError(null); };

  async function send(mode: "preview" | "commit") {
    if (!file) return setError("Önce bir Excel dosyası seçin.");
    setBusy(mode);
    setError(null);
    try {
      // append (set değil): React Native'in FormData'sında set yok; her alan bir kez eklendiği için web'de de aynı
      const fd = new FormData();
      fd.append("project_id", projectId);
      fd.append("type", type);
      fd.append("mode", mode);
      fd.append("year", year);
      fd.append("month", month);
      fd.append("file", file);
      const res = await fetch(apiUrl("/api/imports"), { method: "POST", body: fd, credentials: "include" });
      const json = (await res.json()) as { report?: ImportReport; error?: string };
      if (!res.ok || !json.report) throw new Error(json.error ?? "Dosya işlenemedi.");
      if (mode === "preview") { setReport(json.report); setDone(null); }
      else {
        // eski: router.refresh(); geçmiş tablosu sonuç kutusu görünmeden güncellensin
        await onDone?.();
        setDone(json.report);
        setReport(null);
        setFile(null);
        setFileKey((k) => k + 1);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Dosya işlenemedi.");
      if (mode === "preview") setReport(null);
    } finally {
      setBusy(null);
    }
  }

  const rows = report ? (onlyErrors ? report.rows.filter((r) => r.errors.length) : report.rows) : [];
  const years = [now.getFullYear() + 1, now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];

  return (
    <View className="gap-6 p-5">
      {/* 1. tür */}
      <View role="group" aria-label="1 · Ne aktarılacak?">
        <Text className="mb-2 text-sm font-medium text-fg">1 · Ne aktarılacak?</Text>
        <View className={cn("gap-3", web ? "grid sm:grid-cols-3" : "")}>
          {defs.map((d) => {
            const on = type === d.type;
            return (
              <Pressable
                key={d.type}
                role="radio"
                aria-checked={on}
                aria-label={`${d.title} ${d.description}`}
                onPress={() => { setType(d.type); reset(); }}
                className={cn("cursor-pointer rounded-xl border p-4 transition-colors", on ? "border-brand bg-brand-soft/60" : "border-border hover:bg-surface-2")}
              >
                <View className="flex flex-row items-center gap-2">
                  <Ikon icon={FileSpreadsheet} className="size-4 text-brand" />
                  <Text className="font-medium text-fg">{d.title}</Text>
                </View>
                <Text className="mt-1 block text-xs text-muted">{d.description}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* 2. şablon + dönem + dosya */}
      <View className={cn("gap-5", web ? "grid lg:grid-cols-2" : "")}>
        <View>
          <Text className="mb-2 text-sm font-medium text-fg">
            2 · Şablon <Text className="font-normal text-muted">(isteğe bağlı)</Text>
          </Text>
          <DisLink href={`/api/imports/template?type=${type}`} className={btn("secondary", "md", "self-start")}>
            <Ikon icon={Download} className="size-4 text-fg" />
            <Text className={btnText("secondary", "md")}>{`${def.title} şablonunu indir (.xlsx)`}</Text>
          </DisLink>
          <View role="group" className="mt-3 rounded-lg border border-border">
            <Pressable role="button" aria-expanded={columnsOpen} onPress={() => setColumnsOpen((o) => !o)} className="flex-row items-center justify-between px-3 py-2">
              <Text className="text-sm font-medium text-fg">Tanınan sütunlar</Text>
              <Ikon icon={ChevronDown} className={cn("size-4 text-muted", columnsOpen && "rotate-180")} />
            </Pressable>
            {columnsOpen && (
              <View role="list" className="divide-y divide-border border-t border-border">
                {def.columns.map((c) => (
                  <View role="listitem" key={c.label} className="px-3 py-2">
                    <Text className="text-sm text-fg">
                      <Text className="font-medium">{c.label}</Text>
                      {c.required && <Text className="ml-1 text-danger" aria-label="zorunlu"> *</Text>}
                    </Text>
                    {c.note && <Text className="block text-xs text-muted">{c.note}</Text>}
                  </View>
                ))}
              </View>
            )}
          </View>
          <Text className="mt-2 text-xs text-muted">Kendi Excel dosyanızı da yükleyebilirsiniz; başlıklar benzerse (Türkçe karakter/büyük-küçük harf fark etmez) otomatik eşleştirilir.</Text>
        </View>

        <View className="gap-4">
          {def.usesPeriod && (
            <View>
              <Text className="mb-2 text-sm font-medium text-fg">
                Dönem <Text className="font-normal text-muted">(dosyada ay/yıl sütunu yoksa kullanılır)</Text>
              </Text>
              <View className="flex flex-row gap-2">
                {def.usesPeriod === "month-year" && (
                  <Select
                    aria-label="Ay"
                    value={month}
                    onValueChange={(v) => { setMonth(v); reset(); }}
                    options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))}
                    className={inputClsOto}
                  />
                )}
                <Select
                  aria-label="Yıl"
                  value={year}
                  onValueChange={(v) => { setYear(v); reset(); }}
                  options={years.map((y) => ({ value: String(y), label: String(y) }))}
                  className={inputClsOto}
                />
              </View>
            </View>
          )}

          <View>
            <Text className="mb-2 text-sm font-medium text-fg">3 · Excel dosyası</Text>
            {web ? (
              createElement(
                "label",
                {
                  className: "flex cursor-pointer flex-row items-center gap-3 rounded-lg border border-dashed border-border px-4 py-5 text-sm transition-colors hover:bg-surface-2",
                  onDragOver: (e: { preventDefault: () => void }) => e.preventDefault(),
                  onDrop: (e: { preventDefault: () => void; dataTransfer: DataTransfer }) => {
                    e.preventDefault();
                    const f = e.dataTransfer.files?.[0];
                    if (f) { setFile(f); reset(); }
                  },
                },
                <Ikon key="i" icon={UploadCloud} className="size-6 shrink-0 text-muted" />,
                <Text key="t" numberOfLines={1} className="min-w-0 flex-1 truncate text-sm text-fg">
                  {file ? file.name : "Dosyayı sürükleyin veya seçmek için tıklayın (.xlsx, en fazla 10 MB)"}
                </Text>,
                createElement("input", {
                  key: fileKey,
                  type: "file",
                  accept: XLSX_ACCEPT,
                  className: "sr-only",
                  onChange: (e: { target: { files?: FileList | null } }) => { setFile(e.target.files?.[0] ?? null); reset(); },
                }),
              )
            ) : (
              // telefon: kutuya dokununca sistem dosya seçicisi açılır
              <Pressable
                role="button"
                aria-label="Excel dosyası seç"
                disabled={busy !== null}
                onPress={() => {
                  void dosyaSec(XLSX_ACCEPT).then((f) => {
                    if (f) { setFile(f); reset(); }
                  });
                }}
                className="flex flex-row items-center gap-3 rounded-lg border border-dashed border-border px-4 py-5"
              >
                <Ikon icon={UploadCloud} className="size-6 shrink-0 text-muted" />
                <Text numberOfLines={1} className="min-w-0 flex-1 text-sm text-fg">
                  {file ? file.name : "Seçmek için dokunun (.xlsx, en fazla 10 MB)"}
                </Text>
              </Pressable>
            )}
            <Pressable
              role="button"
              onPress={() => void send("preview")}
              disabled={!file || busy !== null}
              aria-disabled={!file || busy !== null}
              className={btn("primary", "md", "mt-3 self-start")}
            >
              {busy === "preview" && <Ikon icon={Loader2} className="size-4 animate-spin text-brand-fg" />}
              <Text className={btnText("primary", "md")}>Önizle ve doğrula</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {error && (
        <View role="alert" className="flex flex-row items-start gap-2 rounded-lg bg-danger-soft px-3 py-2.5">
          <Ikon icon={AlertCircle} className="mt-0.5 size-4 shrink-0 text-danger" />
          <Text className="shrink text-sm text-danger">{error}</Text>
        </View>
      )}

      {done && (
        <View role="status" className="flex flex-row items-start gap-2 rounded-lg bg-success-soft px-3 py-3">
          <Ikon icon={CheckCircle2} className="mt-0.5 size-4 shrink-0 text-success" />
          <Text className="shrink text-sm text-success">
            <Text className="font-bold">{done.applied}</Text> satır içe aktarıldı{done.failed ? `, ${done.failed} satır hatalı olduğu için atlandı` : ""}. Dosya işlem kaydına eklendi.
          </Text>
        </View>
      )}

      {report && (
        <View className="gap-4">
          <View className={cn("gap-3", web ? "grid sm:grid-cols-3" : "")}>
            <Tile label="Toplam satır" value={report.total} tone="blue" />
            <Tile label="Aktarılmaya hazır" value={report.ok} tone="emerald" />
            <Tile label="Hatalı (atlanacak)" value={report.failed} tone={report.failed ? "rose" : "teal"} />
          </View>

          <Text className="text-xs text-muted">
            Sayfa: <Text className="font-bold">{report.sheet}</Text> · başlık satırı: {report.headerRow} · eşleşen sütunlar: {report.recognized.map((r) => r.label).join(", ")}
            {report.unknownHeaders.length > 0 && <> · <Text className="text-warning">yok sayılan: {report.unknownHeaders.join(", ")}</Text></>}
            {report.truncated && <> · <Text className="text-warning">yalnızca ilk 2000 satır işlendi</Text></>}
          </Text>

          {report.failed > 0 && (
            <Pressable role="checkbox" aria-checked={onlyErrors} onPress={() => setOnlyErrors((o) => !o)} className="flex flex-row items-center gap-2 self-start">
              <View aria-hidden className={cn("size-4 items-center justify-center rounded-[3px] border", onlyErrors ? "border-brand bg-brand" : "border-[#767676] bg-white")}>
                {onlyErrors && <Ikon icon={Check} className="size-3 text-white" strokeWidth={3.5} />}
              </View>
              <Text className="text-sm text-fg">Yalnızca hatalı satırları göster</Text>
            </Pressable>
          )}

          <View className="max-h-[28rem] overflow-auto rounded-xl border border-border">
            <Table className="w-full text-left text-sm">
              <TableHead className="sticky top-0 bg-surface-2">
                <Row>
                  {["Satır", "Durum", "Kayıt", "Ayrıntı"].map((h) => (
                    <HeaderCell key={h} className="px-3 py-2" textClassName="text-xs uppercase tracking-wide text-muted">{h}</HeaderCell>
                  ))}
                </Row>
              </TableHead>
              <TableBody className="divide-y divide-border">
                {rows.map((r) => (
                  <Row key={r.row} className={r.errors.length ? "bg-danger-soft/40" : undefined}>
                    <Cell className="px-3 py-2" textClassName="text-sm tabular-nums text-muted">{r.row}</Cell>
                    <Cell className="px-3 py-2">
                      {r.errors.length ? (
                        <View role="img" aria-label="Hatalı" className="self-start"><Ikon icon={AlertCircle} className="size-4 text-danger" /></View>
                      ) : r.warnings.length ? (
                        <View role="img" aria-label="Uyarı" className="self-start"><Ikon icon={AlertTriangle} className="size-4 text-warning" /></View>
                      ) : (
                        <View role="img" aria-label="Hazır" className="self-start"><Ikon icon={CheckCircle2} className="size-4 text-success" /></View>
                      )}
                    </Cell>
                    <Cell className="px-3 py-2" textClassName="text-sm font-medium text-fg">{r.title}</Cell>
                    <Cell className="px-3 py-2">
                      {r.errors.map((m) => <Text key={m} className="block text-sm text-danger">{m}</Text>)}
                      {r.warnings.map((m) => <Text key={m} className="block text-sm text-warning">{m}</Text>)}
                      {!r.errors.length && <Text className="text-sm text-muted">{r.summary}</Text>}
                    </Cell>
                  </Row>
                ))}
              </TableBody>
            </Table>
          </View>

          <View className="flex flex-row flex-wrap items-center gap-3">
            <Pressable
              role="button"
              onPress={() => void send("commit")}
              disabled={report.ok === 0 || busy !== null}
              aria-disabled={report.ok === 0 || busy !== null}
              className={btn("primary", "lg")}
            >
              {busy === "commit" && <Ikon icon={Loader2} className="size-4 animate-spin text-brand-fg" />}
              <Text className={btnText("primary", "lg")}>{`${report.ok} satırı içe aktar`}</Text>
            </Pressable>
            {report.failed > 0 && <Text className="text-sm text-muted">Hatalı {report.failed} satır aktarılmaz. Dosyayı düzeltip yeniden yükleyebilirsiniz.</Text>}
          </View>
        </View>
      )}
    </View>
  );
}

function Tile({ label, value, tone }: { label: string; value: number; tone: "blue" | "emerald" | "rose" | "teal" }) {
  return (
    <View className="rounded-xl border border-border p-4" style={{ backgroundColor: toneColor(tone, true) }}>
      <Text className="text-xs text-muted">{label}</Text>
      <Text className="mt-1 text-2xl font-semibold tabular-nums" style={{ color: toneColor(tone) }}>{value}</Text>
    </View>
  );
}
