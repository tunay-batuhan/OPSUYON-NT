"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Copy, KeyRound, Loader2, Lock, LockOpen, MessageCircle, Monitor, Save, UserPlus } from "lucide-react";
import {
  createPanelAccount, resetPanelPassword, setPanelAccountActive, updatePanelPermissions, type AccountResult,
} from "@/app/actions/personnel-accounts";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge, Card, CardHeader, Field, btn, inputCls } from "@/components/ui";
import { PANEL_BASE_PERMISSION, PERMISSION_GROUPS } from "@/lib/permissions";

export type PanelAccountInfo = {
  username: string; is_active: boolean; last_login_at: string | null; must_change_password: boolean;
  projectName: string | null; permissions: string[];
} | null;
export type PanelPermissionOption = { code: string; module: string; description: string };

const fmt = (iso: string) => new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(iso));

/**
 * Personel kartındaki "Panel hesabı" kutusu: personele panel girişi açılır ve yalnızca seçilen bölümleri görür
 * (ör. yalnızca Ziyaretçi Takip, İş Planlama ya da Devriye). Müşteri yalnızca kendinde olan yetkileri verebilir;
 * merkez müşteriye verilebilen tüm yetkileri. Hesap yalnızca personelin projesini görür.
 */
export function PanelAccountCard({
  personnelId, fullName, panel, grantable, loginUrl, terminated,
}: { personnelId: string; fullName: string; panel: PanelAccountInfo; grantable: PanelPermissionOption[]; loginUrl: string; terminated?: boolean }) {
  const [pending, start] = useTransition();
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
  const run = (fn: () => Promise<AccountResult>) =>
    start(async () => {
      setCopied(false);
      const r = await fn();
      setResult(r);
      if (r.ok) setPassword("");
    });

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
      <div className="space-y-4 p-5 text-sm">
        {panel ? (
          <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
            <div>
              <dt className="text-muted">Kullanıcı adı</dt>
              <dd className="mt-0.5 font-mono font-medium">{panel.username}</dd>
            </div>
            <div>
              <dt className="text-muted">Son giriş</dt>
              <dd className="mt-0.5 font-medium">{panel.last_login_at ? fmt(panel.last_login_at) : "Henüz giriş yapmadı"}</dd>
            </div>
            <div>
              <dt className="text-muted">Proje</dt>
              <dd className="mt-0.5 font-medium">{panel.projectName ?? "—"}</dd>
            </div>
          </dl>
        ) : (
          <p className="flex items-start gap-2 text-muted">
            <Monitor className="mt-0.5 size-4 shrink-0" aria-hidden />
            {terminated ? "Ayrılmış personele hesap açılmaz." : "Bu personelin panel hesabı yok."}
          </p>
        )}

        {editable && (
          <>
            <fieldset className="rounded-xl border border-border p-4">
              <legend className="px-1 text-sm font-medium">Görebileceği bölümler</legend>
              <p className="mb-3 text-xs text-muted">
                Proje bilgileri her hesapta açıktır. Hiçbirini işaretlemezseniz hesap yalnızca proje bilgilerini görür.
              </p>
              {groups.length === 0 ? (
                <p className="text-muted">Verebileceğiniz başka yetki yok.</p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {groups.map((g) => (
                    <div key={g.module}>
                      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">{g.label}</p>
                      <ul className="space-y-1.5">
                        {g.items.map((p) => (
                          <li key={p.code}>
                            <label className="flex cursor-pointer items-start gap-2">
                              <input type="checkbox" className="mt-0.5 size-4 accent-[var(--brand)]" checked={selected.has(p.code)} onChange={() => toggle(p.code)} />
                              <span>{p.description}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              {locked.length > 0 && (
                <p className="mt-3 text-xs text-muted">
                  Bu hesapta sizin değiştiremediğiniz {locked.length} yetki daha var (merkez verdi); kaydettiğinizde olduğu gibi kalır.
                </p>
              )}
            </fieldset>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={panel ? "Yeni geçici parola (isteğe bağlı)" : "Geçici parola (isteğe bağlı)"}
                hint="Boş bırakırsanız otomatik üretilir. En az 8 karakter, boşluksuz. İlk girişte kendi parolasını belirler."
              >
                <input className={inputCls} name="panel-gecici-parola" autoComplete="off" spellCheck={false} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Otomatik üretilsin" />
              </Field>
            </div>
          </>
        )}

        <div className="flex flex-wrap gap-2">
          {!panel && !terminated && (
            <button type="button" disabled={pending} onClick={() => run(() => createPanelAccount(personnelId, { password, permissions: chosen }))} className={btn("primary", "md")}>
              {pending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <UserPlus className="size-4" aria-hidden />} Panel hesabı aç
            </button>
          )}
          {panel && (
            <>
              {panel.is_active && (
                <button type="button" disabled={pending || !dirty} onClick={() => run(() => updatePanelPermissions(personnelId, chosen))} className={btn("primary", "md")}>
                  <Save className="size-4" aria-hidden /> Yetkileri kaydet
                </button>
              )}
              <ConfirmDialog
                title={`${fullName} panel hesabı için yeni geçici parola ${password.trim() ? "kaydedilsin" : "oluşturulsun"} mi?`}
                description={`Eski parola hemen geçersiz olur. ${password.trim() ? "Yazdığınız parola" : "Otomatik üretilen parola"} geçici paroladır; ilk girişte değiştirmesi istenir.`}
                confirmLabel="Parolayı sıfırla"
                tone="warning"
                onConfirm={() => run(() => resetPanelPassword(personnelId, password))}
              >
                <button type="button" disabled={pending || !panel.is_active} className={btn("secondary", "md")}>
                  <KeyRound className="size-4" aria-hidden /> Parolayı sıfırla
                </button>
              </ConfirmDialog>
              {panel.is_active ? (
                <ConfirmDialog
                  title={`${fullName} panel hesabı kapatılsın mı?`}
                  description="Artık giriş yapamaz. Hesabı istediğiniz zaman yeniden açabilirsiniz."
                  confirmLabel="Hesabı kapat"
                  tone="warning"
                  onConfirm={() => run(() => setPanelAccountActive(personnelId, false))}
                >
                  <button type="button" disabled={pending} className={btn("ghost", "md")}>
                    <Lock className="size-4" aria-hidden /> Hesabı kapat
                  </button>
                </ConfirmDialog>
              ) : (
                !terminated && (
                  <button type="button" disabled={pending} onClick={() => run(() => setPanelAccountActive(personnelId, true))} className={btn("secondary", "md")}>
                    <LockOpen className="size-4" aria-hidden /> Hesabı yeniden aç
                  </button>
                )
              )}
              {pending && <Loader2 className="size-4 animate-spin self-center text-muted" aria-hidden />}
            </>
          )}
        </div>

        {result && !result.ok && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2.5 text-danger">{result.error}</p>}
        {result?.ok && !creds && <p role="status" className="rounded-lg bg-success-soft px-3 py-2.5 text-success">{result.message}</p>}

        {creds && (
          <div role="status" className="rounded-xl border border-success/30 bg-success-soft/60 p-4">
            <p className="font-medium text-success">{result?.ok ? result.message : ""}</p>
            <dl className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg bg-surface px-3 py-2">
                <dt className="text-xs text-muted">Kullanıcı adı</dt>
                <dd className="select-all font-mono text-base font-semibold">{creds.username}</dd>
              </div>
              <div className="rounded-lg bg-surface px-3 py-2">
                <dt className="text-xs text-muted">Geçici parola</dt>
                <dd className="select-all font-mono text-base font-semibold tracking-wider">{creds.password}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-muted">Parola yalnızca şimdi gösterilir. Kaybolursa “Parolayı sıfırla” ile yenisini oluşturun.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className={btn("primary", "md", "bg-[#1f9d55] hover:bg-[#178a49]")}>
                <MessageCircle className="size-4" aria-hidden /> WhatsApp’ta gönder
              </a>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(message);
                    setCopied(true);
                  } catch {
                    setCopied(false);
                  }
                }}
                className={btn("secondary", "md")}
              >
                {copied ? <Check className="size-4 text-success" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                {copied ? "Kopyalandı" : "Mesajı kopyala"}
              </button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
