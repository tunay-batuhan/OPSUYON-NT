import { NextResponse, type NextRequest } from "next/server";
import { canAnywhere, getCurrentUser } from "@/lib/auth";
import { getEnabledModules } from "@/lib/modules";
import { getAsset } from "@/lib/assets";
import { loadOrgBranding } from "@/lib/org-logo";
import { slugify } from "@/lib/format";
import { assetCategory } from "@/lib/schemas-demirbas";
import { buildAssetAssignmentPdf } from "@/lib/pdf/personnel-forms";

/**
 * Demirbaş zimmet tutanağı (PDF, yeni sekmede). Kayıt kullanıcı oturumuyla okunur (RLS: assets.read).
 * Antet: projenin firması. "Teslim eden": tutanağı basan kullanıcı.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/demirbas/[id]/zimmet">) {
  const { id } = await ctx.params;
  const user = await getCurrentUser();
  if (!user || user.kind === "personnel" || !canAnywhere(user, "assets.read")) return new NextResponse("Not found", { status: 404 });
  if (user.kind === "customer" && !(await getEnabledModules()).has("demirbas")) return new NextResponse("Not found", { status: 404 });
  const a = await getAsset(id);
  if (!a) return new NextResponse("Not found", { status: 404 });
  if (!a.personnel) return new NextResponse("Bu demirbaş kimseye zimmetli değil.", { status: 400 });
  const org = await loadOrgBranding(a.projects?.organization_id ?? null);
  const pdf = await buildAssetAssignmentPdf({
    org,
    project: a.projects?.name ?? "",
    asset: a.name,
    category: assetCategory(a.category),
    code: a.asset_code,
    location: a.location,
    personnel: a.personnel.full_name,
    personnelTitle: a.personnel.title,
    assignedAt: a.assigned_at,
    issuer: user.full_name,
  });
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="zimmet-tutanagi-${slugify(a.name).slice(0, 40) || "demirbas"}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
