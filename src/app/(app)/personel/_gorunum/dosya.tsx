import { Fragment, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardHeader, EmptyState, PageHeader, Table, cn, td, tdNum } from "@/components/ui";
import { FilterBar } from "@/components/filter-bar";
import { DownloadLink } from "@/components/doc-ui";
import { DeleteDocButton } from "@/components/delete-doc-button";
import { Pagination } from "@/components/pagination";
import { formatDate } from "@/lib/format";
import type { FileLeaf, PersonnelFileDetailData, PersonnelFileListData } from "@/lib/loaders/personel-dosya";

/*
 * Özlük Evrakları görünümü: @/components/personnel-file (PersonnelFileList / PersonnelFileDetail) ile aynı çıktı;
 * veri src/lib/loaders/personel-dosya.ts'ten gelir.
 */

type SP = Record<string, string | string[] | undefined>;

/* Liste: Hizmet + Ad soyad filtresi, aktif personel, 10'ar kayıt */
export function PersonnelFileListView({
  data, searchParams, headless = false, actions,
}: {
  data: PersonnelFileListData;
  searchParams: SP;
  /** Başlığın sağındaki düğmeler (ör. merkezde "Eğitim ekle"). */
  actions?: ReactNode;
  /** Başlığı sayfanın layout.tsx dosyası çiziyor (sekmeli bölüm): bileşen başlık çizmez. */
  headless?: boolean;
}) {
  const { screen, fields, total, hat, ad, expected, countHead, rows } = data;
  const { path } = screen;
  return (
    <>
      {!headless && <PageHeader title={screen.title} description={screen.description} actions={actions} />}
      <FilterBar action={path} fields={fields} />
      <Card>
        <CardHeader title={`${total} personel`} description={screen.mode === "checklist" ? "Evrakları görmek için personele tıklayın." : "Eğitimleri görmek için personele tıklayın."} />
        {rows.length === 0 ? (
          <EmptyState title="Personel bulunamadı" description={ad ? "Aramanıza uyan personel yok." : hat ? "Seçtiğiniz hizmette aktif personel yok." : "Aktif personel yok."} />
        ) : (
          <>
            <Table head={["Ad soyad", "Görev", "Hizmet", "Proje", countHead, ""]} numeric={[4]}>
              {rows.map((p) => {
                const { href, n } = p;
                return (
                  <tr key={p.id} className="hover:bg-surface-2/60">
                    <td className={cn(td, "font-medium")}>
                      <Link href={href} className="hover:text-brand">{p.full_name}</Link>
                    </td>
                    <td className={td}>{p.title ?? "—"}</td>
                    <td className={td}>{p.line ?? "—"}</td>
                    <td className={td}>{p.projectName ?? "—"}</td>
                    {screen.mode === "checklist" ? (
                      <td className={cn(tdNum, "whitespace-nowrap", expected > 0 && n >= expected && "font-semibold text-success", n === 0 && "text-muted")}>
                        {expected > 0 ? `${n} / ${expected}` : "—"}
                      </td>
                    ) : (
                      <td className={cn(tdNum, n === 0 && "text-muted")}>{n}</td>
                    )}
                    <td className={cn(td, "text-right")}>
                      <Link href={href} className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-medium text-brand hover:underline">
                        Detay <ChevronRight className="size-4" aria-hidden />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <Pagination path={path} searchParams={searchParams} total={total} />
          </>
        )}
      </Card>
    </>
  );
}

/* Detay: seçilen personelin evrakları / eğitimleri (PDF indir + Görüntüle) */
export function PersonnelFileDetailView({ data, actions }: { data: PersonnelFileDetailData; actions?: ReactNode }) {
  const { screen, listHref, person, sub } = data;

  let body: ReactNode;
  if (data.mode === "list" && screen.mode === "list") {
    const { list } = data;
    body = (
      <Card>
        <CardHeader title={screen.title} description={`${list.length} ${screen.itemLabel.toLocaleLowerCase("tr")} belgesi · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`} />
        {list.length === 0 ? (
          <EmptyState title="Kayıt yok" description={`Bu personel için yüklenmiş ${screen.itemLabel.toLocaleLowerCase("tr")} belgesi yok.`} />
        ) : (
          <Table head={["Personel adı", screen.itemLabel, "Yükleme tarihi", ""]}>
            {list.map((d) => (
              <tr key={d.id}>
                <td className={cn(td, "font-medium")}>{person.full_name}</td>
                <td className={td}>
                  <p className="font-medium">{d.title}</p>
                  <p className="text-xs text-muted">{d.file_name}</p>
                </td>
                <td className={td}>{formatDate(d.created_at)}</td>
                <td className={cn(td, "whitespace-nowrap text-right")}>
                  <DownloadLink id={d.id} title={d.title} />
                  {data.canDelete && <DeleteDocButton id={d.id} title={d.title} back={data.path} className="ml-2" />}
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    );
  } else if (data.mode === "checklist") {
    const { done, required, allowedCount, blocks } = data;

    const leafRows = (s: FileLeaf) => {
      const list = s.docs;
      if (list.length === 0) {
        return (
          <tr key={s.no} className="bg-danger-soft/60">
            <td className={cn(td, "w-14 border-l-4 border-danger text-muted")}>{s.no}</td>
            <td className={cn(td, "font-medium")}>{s.label}</td>
            <td className={td}>{person.full_name}</td>
            <td className={cn(td, "font-medium text-danger")}>Yüklenmemiş</td>
            <td className={td} />
          </tr>
        );
      }
      return list.map((d, i) => (
        <tr key={d.id} className="bg-success-soft/60">
          <td className={cn(td, "w-14 border-l-4 border-success text-muted")}>{i === 0 ? s.no : ""}</td>
          <td className={cn(td, "font-medium")}>{i === 0 ? s.label : ""}</td>
          <td className={td}>{person.full_name}</td>
          <td className={td}>
            <p className="font-medium">{d.title}</p>
            <p className="text-xs text-muted">{d.file_name} · {formatDate(d.created_at)}</p>
          </td>
          <td className={cn(td, "whitespace-nowrap text-right")}>
            <DownloadLink id={d.id} title={d.title} />
            {data.canDelete && <DeleteDocButton id={d.id} title={d.title} back={data.path} className="ml-2" />}
          </td>
        </tr>
      ));
    };
    const rows = blocks.map((b) => {
      if (b.kind === "group") {
        return (
          <Fragment key={b.no}>
            <tr className="bg-surface-2/60">
              <td className={cn(td, "w-14 font-semibold text-muted")}>{b.no}</td>
              <td colSpan={4} className={cn(td, "font-semibold")}>{b.label}</td>
            </tr>
            {b.leaves.map(leafRows)}
          </Fragment>
        );
      }
      return <Fragment key={b.leaf.no}>{leafRows(b.leaf)}</Fragment>;
    });
    body = (
      <Card>
        <CardHeader title={screen.title} description={`${done} / ${required} evrak türü yüklü · yeşil satır yüklenmiş, kırmızı satır eksik evraktır · PDF indirebilir veya Görüntüle ile altta açabilirsiniz.`} />
        {allowedCount === 0 ? (
          <EmptyState title="Görüntülenecek evrak türü yok" description="Hesabınızın özlük evraklarını görme yetkisi yok." />
        ) : (
          <Table head={["Sıra", "Evrak türü", "Personel adı", "Evrakın adı", ""]}>{rows}</Table>
        )}
      </Card>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={listHref} className="inline-flex items-center gap-1 hover:text-fg">
            <ChevronLeft className="size-4" aria-hidden /> {screen.title}
          </Link>
        }
        title={person.full_name}
        description={sub || undefined}
        actions={actions}
      />
      {body}
    </>
  );
}
