import { NextResponse } from "next/server";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import { getVisagismoTryOnJob } from "@/lib/visagismo-tryon";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const job = await getVisagismoTryOnJob(auth.access.organizationId, id);
  if (!job) {
    return NextResponse.json({ message: "Job não encontrado." }, { status: 404 });
  }
  return NextResponse.json({ job });
}
