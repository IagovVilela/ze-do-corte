import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import {
  enqueueVisagismoTryOn,
  listVisagismoTryOnJobsForSession,
} from "@/lib/visagismo-tryon";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;
  const jobs = await listVisagismoTryOnJobsForSession(
    auth.access.organizationId,
    id,
  );
  return NextResponse.json({ jobs });
}

const bodySchema = z.object({
  styleId: z.string().min(1),
});

export async function POST(request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }

  try {
    const job = await enqueueVisagismoTryOn({
      organizationId: auth.access.organizationId,
      sessionId: id,
      styleId: parsed.data.styleId,
      createdById: auth.access.userId,
    });
    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Não foi possível enfileirar.";
    return NextResponse.json({ message }, { status: 400 });
  }
}
