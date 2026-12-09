import { NextResponse, type NextRequest } from "next/server";
import * as auth from "@/app/actions/auth";
import * as contact from "@/app/actions/contact";
import * as documents from "@/app/actions/documents";
import * as expiryAlerts from "@/app/actions/expiry-alerts";
import * as firmLedger from "@/app/actions/firm-ledger";
import * as forms from "@/app/actions/forms";
import * as assets from "@/app/actions/assets";
import * as leaves from "@/app/actions/leaves";
import * as ledger from "@/app/actions/ledger";
import * as lostItems from "@/app/actions/lost-items";
import * as messages from "@/app/actions/messages";
import * as modules from "@/app/actions/modules";
import * as offers from "@/app/actions/offers";
import * as opsDocs from "@/app/actions/ops-docs";
import * as patrolTour from "@/app/actions/patrol-tour";
import * as patrol from "@/app/actions/patrol";
import * as payroll from "@/app/actions/payroll";
import * as personnelAccounts from "@/app/actions/personnel-accounts";
import * as personnelDocs from "@/app/actions/personnel-docs";
import * as personnel from "@/app/actions/personnel";
import * as projects from "@/app/actions/projects";
import * as roles from "@/app/actions/roles";
import * as shifts from "@/app/actions/shifts";
import * as tasks from "@/app/actions/tasks";
import * as users from "@/app/actions/users";
import * as visitors from "@/app/actions/visitors";

/**
 * Eylem köprüsü (Expo istemcisi): eski panelin formlarının çağırdığı AYNI server action'ı çalıştırır.
 *   POST /api/v1/eylem/<dosya>.<fonksiyon>   gövde: { "args": [ ... ] }
 * Argümanlardan `{ "__form": { alan: değer | değer[] } }` biçimindekiler FormData'ya çevrilir.
 * Yanıt: { sonuc } | { yonlendir: "/yol" } | { hata } (404: bulunamadı).
 * Yetki ve doğrulama action'ın kendisinde (oturum: eski panelle aynı çerez). Server action'lar zaten
 * herkese açık uç noktalardır; bu köprü yeni bir yetki açmaz, yalnızca JSON ile çağrılmalarını sağlar.
 */
const MODULES: Record<string, Record<string, unknown>> = {
  "auth": auth,
  "contact": contact,
  "documents": documents,
  "expiry-alerts": expiryAlerts,
  "firm-ledger": firmLedger,
  "forms": forms,
  "assets": assets,
  "leaves": leaves,
  "ledger": ledger,
  "lost-items": lostItems,
  "messages": messages,
  "modules": modules,
  "offers": offers,
  "ops-docs": opsDocs,
  "patrol-tour": patrolTour,
  "patrol": patrol,
  "payroll": payroll,
  "personnel-accounts": personnelAccounts,
  "personnel-docs": personnelDocs,
  "personnel": personnel,
  "projects": projects,
  "roles": roles,
  "shifts": shifts,
  "tasks": tasks,
  "users": users,
  "visitors": visitors,
};

type FormSpec = { __form: Record<string, string | string[] | null | undefined> };
const isForm = (v: unknown): v is FormSpec => typeof v === "object" && v !== null && "__form" in v;

function toFormData(spec: FormSpec["__form"]): FormData {
  const fd = new FormData();
  for (const [k, v] of Object.entries(spec)) {
    if (v === null || v === undefined) continue;
    for (const item of Array.isArray(v) ? v : [v]) fd.append(k, String(item));
  }
  return fd;
}

function digestOf(e: unknown): string | null {
  return typeof e === "object" && e !== null && "digest" in e && typeof (e as { digest: unknown }).digest === "string"
    ? (e as { digest: string }).digest
    : null;
}

/** Başka siteden gelen istekleri reddeder (server action'ların köken denetimiyle aynı amaç). */
function sameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true; // tarayıcı dışı istemci (telefon uygulaması) Origin göndermez
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest, ctx: { params: Promise<{ ad: string }> }) {
  if (!sameOrigin(request)) return NextResponse.json({ hata: "Geçersiz kaynak." }, { status: 403 });
  const { ad } = await ctx.params;
  const [mod, fn] = ad.split(".");
  const action = MODULES[mod]?.[fn];
  if (typeof action !== "function") return NextResponse.json({ hata: "Eylem bulunamadı." }, { status: 404 });

  let body: { args?: unknown[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ hata: "Geçersiz istek." }, { status: 400 });
  }
  const args = (Array.isArray(body.args) ? body.args : []).map((a) => (isForm(a) ? toFormData(a.__form) : a));

  try {
    const sonuc = await (action as (...a: unknown[]) => Promise<unknown>)(...args);
    return NextResponse.json({ sonuc: sonuc ?? null }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    const digest = digestOf(e);
    if (digest?.startsWith("NEXT_REDIRECT")) {
      // biçim: NEXT_REDIRECT;<tür>;<adres>;<durum>;
      return NextResponse.json({ yonlendir: digest.split(";")[2] }, { headers: { "Cache-Control": "no-store" } });
    }
    if (digest?.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return NextResponse.json({ hata: "Bulunamadı." }, { status: 404 });
    const message = e instanceof Error ? e.message : "Beklenmeyen hata.";
    return NextResponse.json({ hata: message }, { status: 500 });
  }
}
