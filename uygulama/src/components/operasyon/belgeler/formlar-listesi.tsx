/**
 * Form şablonları listesi (eski panel src/components/forms-library.tsx): birkaç harf yazınca liste anında süzülür
 * (Türkçe karakter ve büyük/küçük harf fark etmez); bellekte 10'ar sayfalanır, arama değişince 1. sayfaya dönülür.
 */
import { Fragment, useMemo, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { ChevronLeft, ChevronRight, Download, FileText, Search } from "lucide-react-native";
import type { FormlarData } from "@/lib/loaders/operasyon-belgeler";
import { formatBytes } from "@/lib/format";
import { PAGE_SIZE, pageCount } from "@/lib/paging";
import { matches } from "@/lib/text";
import { Card, CardHeader, EmptyState, cn, inputCls } from "~/components/ui";
import { Ikon } from "~/components/icon";
import { DisLink } from "~/components/dis-link";
import { ViewButton } from "~/components/doc-viewer";
import { DeleteDocButton } from "~/components/operasyon/ortak";

const web = Platform.OS === "web";
const LIST_ID = "form-listesi";

type FormItem = FormlarData["items"][number];

export function FormsLibrary({ items, manage, onChanged }: { items: FormItem[]; manage: boolean; onChanged?: () => void }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const shown = useMemo(() => items.filter((i) => matches(`${i.title} ${i.description ?? ""} ${i.file_name}`, q)), [items, q]);
  // Form silinince sayfa sayısı azalabilir: geçerli aralıkta tut
  const current = Math.min(page, pageCount(shown.length));
  const visible = shown.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  function goTo(n: number) {
    setPage(n);
    // Alttaki sayfa düğmesinden geçince listenin başı görünmüyorsa oraya kaydır
    if (web) {
      const el = document.getElementById(LIST_ID);
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start" });
    }
  }

  return (
    <Card id={LIST_ID}>
      <CardHeader
        title={q.trim() ? `${shown.length} / ${items.length} form` : `${items.length} form`}
        description="Formu seçip indirin; çıktı alıp doldurabilirsiniz."
        action={
          <View className="relative block">
            <Ikon icon={Search} className="pointer-events-none absolute inset-y-0 left-3 z-10 my-auto size-4 text-muted" />
            <TextInput
              role="searchbox"
              aria-label="Form ara"
              keyboardType="web-search"
              value={q}
              onChangeText={(t) => {
                setQ(t);
                setPage(1);
              }}
              placeholder="Form ara… (birkaç harf yeter)"
              autoComplete="off"
              maxLength={60}
              className={cn(inputCls, "h-9 w-64 pl-9")}
            />
          </View>
        }
      />
      {shown.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? "Henüz form eklenmemiş" : "Aramanıza uyan form yok"}
          description={items.length === 0 ? "Merkez form eklediğinde burada görünür." : "Farklı harfler deneyin."}
        />
      ) : (
        <View role="list" className="divide-y divide-border">
          {visible.map((f, i) => (
            <View
              role="listitem"
              key={f.id}
              className={cn("flex flex-row flex-wrap items-center justify-between gap-3 px-5 py-4", !web && i > 0 && "border-t border-border")}
            >
              <View className="flex min-w-0 shrink flex-row items-start gap-3">
                <View aria-hidden className="grid size-10 shrink-0 place-items-center items-center justify-center rounded-lg bg-danger-soft">
                  <Ikon icon={FileText} className="size-5 text-danger" />
                </View>
                <View className="min-w-0 shrink">
                  <Text className="font-medium text-fg">{f.title}</Text>
                  <Text numberOfLines={1} className="truncate text-xs text-muted">
                    {f.description ? `${f.description} · ` : ""}
                    {f.file_name}
                    {f.size_bytes ? ` · ${formatBytes(f.size_bytes)}` : ""}
                  </Text>
                </View>
              </View>
              <View className="flex flex-row items-center gap-2">
                <DisLink
                  href={`/api/forms/${f.id}`}
                  className="inline-flex flex-row items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
                >
                  <Ikon icon={Download} className="size-4 text-brand" />
                  <Text className="text-sm font-medium text-brand">İndir</Text>
                </DisLink>
                <ViewButton src={`/api/forms/${f.id}/view`} title={f.title} downloadHref={`/api/forms/${f.id}`} />
                {manage && (
                  <DeleteDocButton
                    id={f.id}
                    title={f.title}
                    back="/formlar"
                    ad="forms.deleteFormTemplate"
                    confirm={{ description: "Form şablonu ve dosyası kalıcı olarak silinir; müşteriler artık göremez. Bu işlem geri alınamaz." }}
                    onDone={onChanged}
                  />
                )}
              </View>
            </View>
          ))}
        </View>
      )}
      <Pager page={current} total={shown.length} onPage={goTo} />
    </Card>
  );
}

/** Bellekte sayfalama düğmeleri (sunucu tarafı <Pagination> ile aynı görünüm). */
function Pager({ page, total, onPage }: { page: number; total: number; onPage: (n: number) => void }) {
  const pages = pageCount(total);
  if (total <= PAGE_SIZE) return null;
  const first = (page - 1) * PAGE_SIZE + 1;
  const last = Math.min(page * PAGE_SIZE, total);
  // 1 … c-1 c c+1 … N
  const seq = [...new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages))].sort((a, b) => a - b);

  const btn = "inline-flex flex-row h-9 min-w-9 items-center justify-center rounded-lg border px-2 text-sm";
  const idle = "border-border hover:bg-surface-2 disabled:text-muted/50 disabled:hover:bg-transparent";
  return (
    <View
      role="navigation"
      aria-label="Sayfalama"
      className="flex flex-row flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-sm"
    >
      <Text className="text-sm text-muted">
        {first}–{last} / {total} form
      </Text>
      <View className="flex flex-row items-center gap-1">
        <Pressable role="button" onPress={() => onPage(page - 1)} disabled={page <= 1} aria-label="Önceki sayfa" className={cn(btn, idle)}>
          <Ikon icon={ChevronLeft} className={cn("size-4", page <= 1 ? "text-muted/50" : "text-fg")} />
        </Pressable>
        {seq.map((n, i) => (
          <Fragment key={n}>
            {i > 0 && n - seq[i - 1] > 1 && <Text className="px-1 text-sm text-muted">…</Text>}
            {n === page ? (
              <View aria-current="page" className={cn(btn, "border-brand bg-brand")}>
                <Text className="text-sm text-brand-fg">{n}</Text>
              </View>
            ) : (
              <Pressable role="button" onPress={() => onPage(n)} className={cn(btn, idle)}>
                <Text className="text-sm text-fg">{n}</Text>
              </Pressable>
            )}
          </Fragment>
        ))}
        <Pressable role="button" onPress={() => onPage(page + 1)} disabled={page >= pages} aria-label="Sonraki sayfa" className={cn(btn, idle)}>
          <Ikon icon={ChevronRight} className={cn("size-4", page >= pages ? "text-muted/50" : "text-fg")} />
        </Pressable>
      </View>
    </View>
  );
}
