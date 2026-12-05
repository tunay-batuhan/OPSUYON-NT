/** İletişim talebi (eski panel …/merkez/iletisim-talepleri/[id]/page.tsx). Veri: merkez/iletisim-talepleri/:id. */
import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { ArrowLeft, Check, CheckCheck, Mail, Phone, RotateCcw, Trash2 } from "lucide-react-native";
import type { IletisimTalebi } from "@/lib/loaders/merkez";
import { formatDateTime } from "@/lib/format";
import { CONTACT_STATUS, type ContactStatus } from "@/lib/schemas-contact";
import { ConfirmSubmit } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, PageHeader, btn, btnText } from "~/components/ui";
import { Yonlendirme, eylem, form } from "~/lib/api";
import { git } from "~/lib/gezinme";
import { Ekran, EylemDugmesi, Lnk, useBaslik, useMerkezVeri, useParca } from "~/components/merkez/ortak";

const PATH = "/merkez/iletisim-talepleri";
const STATUS_TONE = { yeni: "brand", okundu: "neutral", yanitlandi: "success" } as const;

function StatusButton({ id, status, icon, children, primary }: { id: string; status: ContactStatus; icon: typeof Check; children: string; primary?: boolean }) {
  const variant = primary ? "primary" : "secondary";
  return (
    <EylemDugmesi ad="contact.setContactMessageStatus" alanlar={{ id, status }} className={btn(variant, "md")}>
      <Ikon icon={icon} className={primary ? "size-4 text-brand-fg" : "size-4 text-fg"} />
      <Text className={btnText(variant, "md")}>{children}</Text>
    </EylemDugmesi>
  );
}

function Term({ k, children }: { k: string; children: ReactNode }) {
  return (
    <View>
      <Text className="text-sm text-muted">{k}</Text>
      {typeof children === "string" ? <Text className="text-sm font-medium text-fg">{children}</Text> : children}
    </View>
  );
}

export default function ContactMessagePage() {
  useBaslik("İletişim talebi");
  const id = useParca("id");
  const v = useMerkezVeri<IletisimTalebi>(`merkez/iletisim-talepleri/${id}`);
  const [deleting, setDeleting] = useState(false);
  return (
    <Ekran v={v} header>
      {({ m, handlerName, topic, reply, tel }) => (
        <>
          <Lnk href={PATH} className="mb-3 inline-flex flex-row items-center gap-1.5 self-start hover:text-fg">
            <Ikon icon={ArrowLeft} className="size-4 text-muted" />
            <Text className="text-sm text-muted">İletişim talepleri</Text>
          </Lnk>
          <PageHeader
            title={m.full_name}
            description={`${topic} · ${formatDateTime(m.created_at)}`}
            actions={<Badge tone={STATUS_TONE[m.status]}>{CONTACT_STATUS[m.status]}</Badge>}
          />

          <View className="grid gap-6 lg:grid-cols-[2fr_1fr]">
            <Card>
              <CardHeader title="Mesaj" />
              <Text className="whitespace-pre-wrap px-5 py-4 text-sm leading-relaxed text-fg [overflow-wrap:anywhere]">{m.message}</Text>
            </Card>

            <View className="gap-6">
              <Card>
                <CardHeader title="Gönderen" />
                <View className="gap-3 px-5 py-4 text-sm">
                  <Term k="Ad soyad">{m.full_name}</Term>
                  {m.company && <Term k="Firma">{m.company}</Term>}
                  <Term k="E-posta">
                    <DisLink href={`mailto:${m.email}`} className="self-start [overflow-wrap:anywhere]" textClassName="text-sm font-medium text-brand hover:underline">{m.email}</DisLink>
                  </Term>
                  {m.phone && tel && (
                    <Term k="Telefon">
                      <DisLink href={tel} className="self-start" textClassName="text-sm font-medium text-brand hover:underline">{m.phone}</DisLink>
                    </Term>
                  )}
                  <Term k="Konu">{topic}</Term>
                  {m.handled_at && (
                    <Term k="Son durum değişikliği">
                      <Text className="text-sm text-fg">{formatDateTime(m.handled_at)}{handlerName ? ` · ${handlerName}` : ""}</Text>
                    </Term>
                  )}
                </View>
              </Card>

              <Card>
                <CardHeader title="İşlemler" />
                <View className="flex flex-col gap-3 px-5 py-4">
                  <DisLink href={reply} className={btn("primary", "md")}>
                    <Ikon icon={Mail} className="size-4 text-brand-fg" />
                    <Text className={btnText("primary", "md")}>E-posta ile yanıtla</Text>
                  </DisLink>
                  {tel && (
                    <DisLink href={tel} className={btn("secondary", "md")}>
                      <Ikon icon={Phone} className="size-4 text-fg" />
                      <Text className={btnText("secondary", "md")}>Ara</Text>
                    </DisLink>
                  )}
                  <Text className="text-xs text-muted">Yanıtladıktan sonra durumu “Yanıtlandı” yapmayı unutmayın.</Text>
                  <View className="flex flex-row flex-wrap gap-2 border-t border-border pt-3">
                    {m.status !== "okundu" && <StatusButton id={m.id} status="okundu" icon={Check}>Okundu</StatusButton>}
                    {m.status !== "yanitlandi" && (
                      <StatusButton id={m.id} status="yanitlandi" icon={CheckCheck} primary={m.status === "okundu"}>Yanıtlandı</StatusButton>
                    )}
                    {m.status !== "yeni" && <StatusButton id={m.id} status="yeni" icon={RotateCcw}>Yeni yap</StatusButton>}
                  </View>
                  <View className="border-t border-border pt-3">
                    <ConfirmSubmit
                      title={`${m.full_name} adlı kişinin mesajı silinsin mi?`}
                      description="Mesaj kalıcı olarak silinir ve geri alınamaz."
                      items={[`${topic} · ${formatDateTime(m.created_at)}`, m.email]}
                      className={btn("danger", "md", "w-full")}
                      icon={<Ikon icon={Trash2} className="size-4 text-white" />}
                      pending={deleting}
                      onConfirm={async () => {
                        setDeleting(true);
                        try {
                          await eylem("contact.deleteContactMessage", form({ id: m.id, from: "detail" }));
                          git(PATH);
                        } catch (e) {
                          if (e instanceof Yonlendirme) git(e.yol);
                        } finally {
                          setDeleting(false);
                        }
                      }}
                    >
                      <Text className={btnText("danger", "md")}>Mesajı sil</Text>
                    </ConfirmSubmit>
                  </View>
                </View>
              </Card>
            </View>
          </View>
        </>
      )}
    </Ekran>
  );
}
