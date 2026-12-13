/**
 * Personel kartındaki "Panel hesabı (özel yetkiler)" kutusu (eski panel src/components/panel-account.tsx).
 * Personele panel girişi açılır ve yalnızca seçilen bölümleri görür (ör. yalnızca Ziyaretçi Takip, İş Planlama ya da
 * Devriye). Müşteri yalnızca kendinde olan yetkileri verebilir; merkez müşteriye verilebilen tüm yetkileri.
 * İşlemler: eylem("personnel-accounts.createPanelAccount" | updatePanelPermissions | resetPanelPassword | setPanelAccountActive).
 */
import { useMemo, useState } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";
import { Check, Copy, KeyRound, Loader2, Lock, LockOpen, MessageCircle, Monitor, Save, UserPlus } from "lucide-react-native";
import type { AccountResult } from "@/app/actions/personnel-accounts";
import type { PanelAccountInfo, PanelPermissionOption } from "@/components/panel-account";
import { PANEL_BASE_PERMISSION, PERMISSION_GROUPS } from "@/lib/permissions";
import { ConfirmDialog } from "~/components/confirm-dialog";
import { DisLink } from "~/components/dis-link";
import { Box } from "~/components/forms/form";
import { Ikon } from "~/components/icon";
import { Badge, Card, CardHeader, btn, btnText, cn, inputCls } from "~/components/ui";
import { eylem } from "~/lib/api";
import { kopyala } from "~/lib/dosya";

const web = Platform.OS === "web";
const fmt = (iso: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(iso));

export function PanelAccountCard({
  personnelId, fullName, panel, grantable, loginUrl, terminated, onChanged,
}: {
  personnelId: string; fullName: string; panel: PanelAccountInfo; grantable: PanelPermissionOption[]; loginUrl: string; terminated?: boolean;
  /** İşlemden sonra veriyi yeniler (eski: revalidatePath) */
  onChanged?: () => Promise<void> | void;
}) {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<AccountResult | null>(null);
  const [copied, setCopied] = useState(false);
  const [password, setPassword] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set(panel?.permissions ?? []));

  const grantableCodes = useMemo(() => new Set(grantable.map((p) => p.code)), [grantable]);
  // hesapta olup bu kullanıcının değiştiremediği yetkiler (ör. merkezin verdiği)
  const locked = (panel?.permissions ?? []).filter((c) => !grantableCodes.has(c) && c !== PANEL_BASE_PERMISSION);
  const groups = PERMISSION_GROUPS.map((g) => ({ ...g, items: grantable.filter((p) => p.module === g.module && p.code !== PANEL_BASE_PERMISSION) })).filter((g) => g.items.length);
  const chosen = [...selected].filter((c) => grantableCodes.has(c) && c !== PANEL_BASE_PERMISSION);
  const dirty = panel ? [...chosen].sort().join() !== panel.permissions.filter((c) => grantableCodes.has(c) && c !== PANEL_BASE_PERMISSION).sort().join() : false;

  const toggle = (code: string) => setSelected((s) => { const n = new Set(s); if (n.has(code)) n.delete(code); else n.add(code); return n; });
  const run = async (ad: string, ...args: unknown[]) => {
    setPending(true);
    setCopied(false);
    try {
      let r: AccountResult;
      try {
        r = await eylem<AccountResult>(`personnel-accounts.${ad}`, ...args);
      } catch (e) {
        r = { ok: false, error: e instanceof Error ? e.message : "İşlem tamamlanamadı." };
      }
      setResult(r);
      if (r.ok) setPassword("");
      await onChanged?.();
    } finally {
      setPending(false);
    }
  };

  const creds = result?.ok && result.password ? { username: result.username, password: result.password } : null;
  const message = creds
    ? `Merhaba ${fullName}, OPSUYON panel hesabınız açıldı.\nKullanıcı adı: ${creds.username}\nGeçici parola: ${creds.password}\nGiriş: ${loginUrl}\nİlk girişte kendi parolanızı belirleyeceksiniz.`
    : "";
  const editable = !terminated && (!panel || panel.is_active);

  return (
    <Card>
      <CardHeader
        title="Panel hesabı (özel yetkiler)"
        description={`Personele panel girişi açın; menüde yalnızca işaretlediğiniz bölümler görünür (ör. yalnızca Ziyaretçi Takip, İş Planlama ya da Devriye). Hesap yalnızca ${panel?.projectName ?? "personelin projesini"} görür.`}
        action={
          panel ? (
            <Badge tone={!panel.is_active ? "neutral" : panel.must_change_password ? "warning" : "success"}>
              {!panel.is_active ? "Kapalı" : panel.must_change_password ? "İlk giriş bekleniyor" : "Aktif"}
            </Badge>
          ) : undefined
        }
      />
      <View className="gap-4 p-5">
        {panel ? (
          <View className={cn("gap-x-6 gap-y-3", web ? "grid sm:grid-cols-3" : "")}>
            <View>
              <Text className="text-sm text-muted">Kullanıcı adı</Text>
              <Text className="mt-0.5 font-mono text-sm font-medium text-fg">{panel.username}</Text>
            </View>
            <View>
              <Text className="text-sm text-muted">Son giriş</Text>
              <Text className="mt-0.5 text-sm font-medium text-fg">{panel.last_login_at ? fmt(panel.last_login_at) : "Henüz giriş yapmadı"}</Text>
            </View>
            <View>
              <Text className="text-sm text-muted">Proje</Text>
              <Text className="mt-0.5 text-sm font-medium text-fg">{panel.projectName ?? "—"}</Text>
            </View>
          </View>
        ) : (
          <View className="flex flex-row items-start gap-2">
            <Ikon icon={Monitor} className="mt-0.5 size-4 shrink-0 text-muted" />
            <Text className="shrink text-sm text-muted">{terminated ? "Ayrılmış personele hesap açılmaz." : "Bu personelin panel hesabı yok."}</Text>
          </View>
        )}

        {editable && (
          <>
            <View className="rounded-xl border border-border p-4">
              <Text className="text-sm font-medium text-fg">Görebileceği bölümler</Text>
              <Text className="mb-3 mt-1 text-xs text-muted">Proje bilgileri her hesapta açıktır. Hiçbirini işaretlemezseniz hesap yalnızca proje bilgilerini görür.</Text>
              {groups.length === 0 ? (
                <Text className="text-sm text-muted">Verebileceğiniz başka yetki yok.</Text>
              ) : (
                <View className={cn("gap-4", web ? "grid sm:grid-cols-2" : "")}>
                  {groups.map((g) => (
                    <View key={g.module}>
                      <Text className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</Text>
                      <View className="gap-1.5">
                        {g.items.map((p) => {
                          const on = selected.has(p.code);
                          return (
                            <Pressable
                              key={p.code}
                              role="checkbox"
                              aria-checked={on}
                              aria-label={p.description}
                              onPress={() => toggle(p.code)}
                              className="flex flex-row items-start gap-2 py-1"
                            >
                              <Box checked={on} className="mt-0.5" />
                              <Text className="shrink text-sm text-fg">{p.description}</Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ))}
                </View>
              )}
              {locked.length > 0 && (
                <Text className="mt-3 text-xs text-muted">Bu hesapta sizin değiştiremediğiniz {locked.length} yetki daha var (merkez verdi); kaydettiğinizde olduğu gibi kalır.</Text>
              )}
            </View>

            <View className={cn("gap-3", web ? "grid sm:grid-cols-2" : "")}>
              <View>
                <Text className="mb-1.5 text-sm font-medium text-fg">{panel ? "Yeni geçici parola (isteğe bağlı)" : "Geçici parola (isteğe bağlı)"}</Text>
                <TextInput
                  aria-label={panel ? "Panel hesabı yeni geçici parola" : "Panel hesabı geçici parola"}
                  className={inputCls}
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Otomatik üretilsin"
                />
                <Text className="mt-1 text-xs text-muted">Boş bırakırsanız otomatik üretilir. En az 8 karakter, boşluksuz. İlk girişte kendi parolasını belirler.</Text>
              </View>
            </View>
          </>
        )}

        <View className="flex flex-row flex-wrap gap-2">
          {!panel && !terminated && (
            <Pressable role="button" disabled={pending} onPress={() => run("createPanelAccount", personnelId, { password, permissions: chosen })} className={btn("primary", "md")}>
              <Ikon icon={pending ? Loader2 : UserPlus} className={cn("size-4 text-brand-fg", pending && "animate-spin")} />
              <Text className={btnText("primary", "md")}>Panel hesabı aç</Text>
            </Pressable>
          )}
          {panel && (
            <>
              {panel.is_active && (
                <Pressable
                  role="button"
                  disabled={pending || !dirty}
                  aria-disabled={pending || !dirty}
                  onPress={() => run("updatePanelPermissions", personnelId, chosen)}
                  className={btn("primary", "md", dirty ? undefined : "opacity-50")}
                >
                  <Ikon icon={Save} className="size-4 text-brand-fg" />
                  <Text className={btnText("primary", "md")}>Yetkileri kaydet</Text>
                </Pressable>
              )}
              <ConfirmDialog
                title={`${fullName} panel hesabı için yeni geçici parola ${password.trim() ? "kaydedilsin" : "oluşturulsun"} mi?`}
                description={`Eski parola hemen geçersiz olur. ${password.trim() ? "Yazdığınız parola" : "Otomatik üretilen parola"} geçici paroladır; ilk girişte değiştirmesi istenir.`}
                confirmLabel="Parolayı sıfırla"
                tone="warning"
                onConfirm={() => run("resetPanelPassword", personnelId, password)}
              >
                <Pressable role="button" disabled={pending || !panel.is_active} aria-disabled={pending || !panel.is_active} className={btn("secondary", "md")}>
                  <Ikon icon={KeyRound} className="size-4 text-fg" />
                  <Text className={btnText("secondary", "md")}>Parolayı sıfırla</Text>
                </Pressable>
              </ConfirmDialog>
              {panel.is_active ? (
                <ConfirmDialog
                  title={`${fullName} panel hesabı kapatılsın mı?`}
                  description="Artık giriş yapamaz. Hesabı istediğiniz zaman yeniden açabilirsiniz."
                  confirmLabel="Hesabı kapat"
                  tone="warning"
                  onConfirm={() => run("setPanelAccountActive", personnelId, false)}
                >
                  <Pressable role="button" disabled={pending} className={btn("ghost", "md")}>
                    <Ikon icon={Lock} className="size-4 text-muted" />
                    <Text className={btnText("ghost", "md")}>Hesabı kapat</Text>
                  </Pressable>
                </ConfirmDialog>
              ) : (
                !terminated && (
                  <Pressable role="button" disabled={pending} onPress={() => run("setPanelAccountActive", personnelId, true)} className={btn("secondary", "md")}>
                    <Ikon icon={LockOpen} className="size-4 text-fg" />
                    <Text className={btnText("secondary", "md")}>Hesabı yeniden aç</Text>
                  </Pressable>
                )
              )}
              {pending && <Ikon icon={Loader2} className="size-4 animate-spin self-center text-muted" />}
            </>
          )}
        </View>

        {result && !result.ok && <Text role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-sm text-danger">{result.error}</Text>}
        {result?.ok && !creds && <Text role="status" className="rounded-lg bg-success-soft px-3 py-2.5 text-sm text-success">{result.message}</Text>}

        {creds && (
          <View role="status" className="rounded-xl border border-success/30 bg-success-soft/60 p-4">
            <Text className="text-sm font-medium text-success">{result?.ok ? result.message : ""}</Text>
            <View className={cn("mt-3 gap-2", web ? "grid sm:grid-cols-2" : "")}>
              <View className="rounded-lg bg-surface px-3 py-2">
                <Text className="text-xs text-muted">Kullanıcı adı</Text>
                <Text selectable className="select-all font-mono text-base font-semibold text-fg">{creds.username}</Text>
              </View>
              <View className="rounded-lg bg-surface px-3 py-2">
                <Text className="text-xs text-muted">Geçici parola</Text>
                <Text selectable className="select-all font-mono text-base font-semibold tracking-wider text-fg">{creds.password}</Text>
              </View>
            </View>
            <Text className="mt-2 text-xs text-muted">Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun.</Text>
            <View className="mt-3 flex flex-row flex-wrap gap-2">
              <DisLink
                href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                target="_blank"
                rel="noopener noreferrer"
                className={btn("primary", "md", "bg-[#1f9d55] hover:bg-[#178a49]")}
              >
                <Ikon icon={MessageCircle} className="size-4 text-brand-fg" />
                <Text className={btnText("primary", "md")}>WhatsApp’ta gönder</Text>
              </DisLink>
              <Pressable
                role="button"
                onPress={async () => {
                  try {
                    await kopyala(message);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
                className={btn("secondary", "md")}
              >
                <Ikon icon={copied ? Check : Copy} className={cn("size-4", copied ? "text-success" : "text-fg")} />
                <Text className={btnText("secondary", "md")}>{copied ? "Kopyalandı" : "Mesajı kopyala"}</Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>
    </Card>
  );
}
