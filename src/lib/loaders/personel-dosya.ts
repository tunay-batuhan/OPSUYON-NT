import "server-only";
import { notFound, redirect } from "next/navigation";
import type { FilterField } from "@/components/filter-bar";
import { allowedCodes, nameRegex, type FileScreen } from "@/components/personnel-file";
import { canDeleteDocuments } from "@/lib/auth";
import { getHatOptions, isUuid, str1 } from "@/lib/lookups";
import { createClient } from "@/lib/supabase/server";
import { pageHref, pagingFrom } from "@/lib/paging";
import { fold } from "@/lib/text";
import { FILE_SECTIONS, requiredCodes, sectionCodes, type FileSection } from "@/lib/personnel-file";
import type { SP } from "./projeler-ortak";

/*
 * Özlük Evrakları (ve Eğitimler) ekranlarının verisi: @/components/personnel-file içindeki
 * PersonnelFileList / PersonnelFileDetail sunucu bileşenlerinin veri kısmının birebir kopyası.
 * Görünümü: src/app/(app)/personel/_gorunum/dosya.tsx
 */

type Project = { name: string; service_line: string };
type PersonRow = {
  id: string;
  full_name: string;
  title: string | null;
  service_line?: string | null;
  personnel_assignments: { end_date: string | null; projects: Project | null }[];
};
export type FileDoc = { id: string; title: string; file_name: string; created_at: string; category_code: string };

/** Liste filtreleri ve sayfa, detaya taşınır; "geri" bağlantısı aynı listeye döner. */
function listQuery(sp: SP): string {
  const q = new URLSearchParams();
  for (const k of ["hat", "ad", "sayfa"]) {
    const v = str1(sp[k]);
    if (v) q.set(k, v);
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

const lineOf = (code: string | null | undefined, lineNames: Record<string, string>) => (code ? lineNames[code] ?? code : undefined);

/* Liste: Hizmet + Ad soyad filtresi, aktif personel, 10'ar kayıt */
export async function loadPersonnelFileList(screen: FileScreen, searchParams: SP, lineNames: Record<string, string>) {
  const { path } = screen;
  // Eski adres (?personel=ID, açılır kutu dönemi) detay sayfasına gider
  const old = str1(searchParams.personel);
  if (isUuid(old)) redirect(`${path}/${old}${listQuery({ hat: searchParams.hat })}`);

  const hat = str1(searchParams.hat);
  const ad = (str1(searchParams.ad) ?? "").trim();
  const paging = pagingFrom(searchParams);
  const supabase = await createClient();

  // Bir personelin aynı anda tek aktif ataması olur (veritabanı kuralı); RLS yalnızca görülebilenleri döndürür.
  let q = supabase
    .from("personnel")
    .select("id, full_name, title, personnel_assignments!inner(end_date, projects!inner(name, service_line))", { count: "exact" })
    .is("personnel_assignments.end_date", null);
  if (hat) q = q.eq("personnel_assignments.projects.service_line", hat);
  for (const w of fold(ad).split(" ").filter(Boolean).slice(0, 5)) q = q.filter("full_name", "imatch", nameRegex(w));
  const { data, count } = await q.order("full_name").order("id").range(paging.from, paging.to);
  const people = (data ?? []) as unknown as PersonRow[];
  if (people.length === 0 && paging.page > 1) redirect(pageHref(path, searchParams, 1));
  const total = count ?? people.length;
  const ids = people.map((p) => p.id);

  // Evrak / eğitim sayısı (yalnızca bu sayfadaki personel için)
  let expected = 0;
  const cell = new Map<string, number>();
  if (ids.length) {
    if (screen.mode === "checklist") {
      const allowed = await allowedCodes(requiredCodes(FILE_SECTIONS));
      expected = allowed.size;
      if (expected) {
        const { data: docs } = await supabase.from("documents").select("personnel_id, category_code").in("personnel_id", ids).in("category_code", [...allowed]).limit(1000);
        const kinds = new Map<string, Set<string>>();
        for (const d of docs ?? []) kinds.set(d.personnel_id as string, (kinds.get(d.personnel_id as string) ?? new Set()).add(d.category_code as string));
        for (const [id, set] of kinds) cell.set(id, set.size);
      }
    } else {
      await Promise.all(
        ids.map((id) =>
          supabase.from("documents").select("id", { count: "exact", head: true }).eq("personnel_id", id).eq("category_code", screen.category)
            .then(({ count: n }) => cell.set(id, n ?? 0)),
        ),
      );
    }
  }

  const fields: FilterField[] = [
    { name: "hat", label: "Hizmet", value: hat, all: "Tümü", options: await getHatOptions() },
    { name: "ad", label: "Ad soyad", kind: "text", value: ad, placeholder: "Birkaç harf yazın…" },
  ];
  const back = listQuery(searchParams);

  return {
    screen,
    fields,
    total,
    hat: hat ?? null,
    ad,
    /** Evrak sütununda beklenen evrak türü sayısı (checklist) */
    expected,
    countHead: screen.mode === "checklist" ? "Evrak" : screen.itemLabel,
    rows: people.map((p) => {
      const project = p.personnel_assignments[0]?.projects;
      return {
        id: p.id,
        full_name: p.full_name,
        title: p.title,
        line: lineOf(project?.service_line, lineNames) ?? null,
        projectName: project?.name ?? null,
        href: `${path}/${p.id}${back}`,
        /** yüklü evrak türü (checklist) / eğitim belgesi (list) sayısı */
        n: cell.get(p.id) ?? 0,
      };
    }),
  };
}
export type PersonnelFileListData = Awaited<ReturnType<typeof loadPersonnelFileList>>;

/** Checklist satırı: belge türü ve o türdeki belgeler (boşsa "Yüklenmemiş" satırı). */
export type FileLeaf = { no: string; label: string; docs: FileDoc[] };
export type FileBlock = { kind: "leaf"; leaf: FileLeaf } | { kind: "group"; no: string; label: string; leaves: FileLeaf[] };

/* Detay: seçilen personelin evrakları / eğitimleri */
export async function loadPersonnelFileDetail(screen: FileScreen, id: string, searchParams: SP, lineNames: Record<string, string>) {
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("personnel")
    .select("id, full_name, title, service_line, personnel_assignments(end_date, projects(name, service_line))")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound(); // RLS ile görünmeyen personel
  const person = data as unknown as PersonRow;
  const project = person.personnel_assignments.find((a) => !a.end_date && a.projects)?.projects;
  const sub = [person.title, lineOf(project?.service_line ?? person.service_line, lineNames), project?.name].filter(Boolean).join(" · ");

  const codes = screen.mode === "checklist" ? sectionCodes(FILE_SECTIONS) : [screen.category];
  const [{ data: docRows }, allowed, canDelete] = await Promise.all([
    supabase.from("documents").select("id, title, file_name, created_at, category_code").eq("personnel_id", person.id).in("category_code", codes).order("created_at", { ascending: false }).limit(500),
    screen.mode === "checklist" ? allowedCodes(codes) : Promise.resolve(null),
    canDeleteDocuments(),
  ]);
  const byCat = new Map<string, FileDoc[]>();
  for (const d of (docRows ?? []) as FileDoc[]) byCat.set(d.category_code, [...(byCat.get(d.category_code) ?? []), d]);

  const head = {
    screen,
    listHref: `${screen.path}${listQuery(searchParams)}`,
    person: { id: person.id, full_name: person.full_name },
    sub,
    /** "Sil" düğmesi: belge yöneten merkez kullanıcısı */
    canDelete,
    /** silindikten sonra yenilenecek sayfa */
    path: `${screen.path}/${person.id}`,
  };

  if (screen.mode === "list") {
    return { ...head, mode: "list" as const, list: byCat.get(screen.category) ?? [] };
  }

  const ok = allowed ?? new Set<string>();
  const required = requiredCodes(FILE_SECTIONS).filter((c) => ok.has(c));
  const done = required.filter((c) => byCat.has(c)).length;

  const leaf = (s: FileSection): FileLeaf | null => {
    if (!s.code || !ok.has(s.code)) return null;
    const list = byCat.get(s.code) ?? [];
    if (s.optional && list.length === 0) return null; // "Diğer" yalnızca belge varsa
    return { no: s.no, label: s.label, docs: list };
  };
  const blocks: FileBlock[] = FILE_SECTIONS.flatMap((s): FileBlock[] => {
    if (s.children) {
      const leaves = s.children.map(leaf).filter((x): x is FileLeaf => x !== null);
      return leaves.length ? [{ kind: "group", no: s.no, label: s.label, leaves }] : [];
    }
    const l = leaf(s);
    return l ? [{ kind: "leaf", leaf: l }] : [];
  });

  return { ...head, mode: "checklist" as const, done, required: required.length, allowedCount: ok.size, blocks };
}
export type PersonnelFileDetailData = Awaited<ReturnType<typeof loadPersonnelFileDetail>>;
