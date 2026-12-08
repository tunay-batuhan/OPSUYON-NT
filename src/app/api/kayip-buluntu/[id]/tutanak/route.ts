import { NextResponse, type NextRequest } from "next/server";
import { canAnywhere, getCurrentUser } from "@/lib/auth";
import { getEnabledModules } from "@/lib/modules";
import { getLostItem } from "@/lib/lost-items";
import { loadOrgBranding } from "@/lib/org-logo";
import { slugify } from "@/lib/format";
import { buildLostItemReceiptPdf } from "@/lib/pdf/personnel-forms";

/**
 * Kayıp / buluntu eşya teslim tutanağı (PDF, yeni sekmede). Kayıt kullanıcı oturumuyla okunur: RLS yalnız
 * lostfound.read olan projelerin kayıtlarını döndürür. Antet: projenin firması.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/kayip-buluntu/[id]/tutanak">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || user.kind === "personnel" || !canAnywhere(user, "lostfound.read")) return new NextResponse("Not found", { status: 404 });
  if (user.kind === "customer" && !(await getEnabledModules()).has("kayip_buluntu")) return new NextResponse("Not found", { status: 404 });
  const r = await getLostItem(id);
  if (!r) return new NextResponse("Not found", { status: 404 });
  const org = await loadOrgBranding(r.projects?.organization_id ?? null);
  const pdf = await buildLostItemReceiptPdf({
    org,
    project: r.projects?.name ?? "",
    item: r.item,
    location: r.location,
    foundAt: r.found_at,
    foundBy: r.found_by,
    owner: r.owner_name,
    receiver: r.receiver_name,
    receiverPhone: r.receiver_phone,
    deliveredAt: r.delivered_at,
    deliveredBy: r.delivered_by,
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="teslim-tutanagi-${slugify(r.item).slice(0, 40) || "esya"}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
