import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { getVisagismoSession } from "@/lib/visagismo";
import { VISAGISMO_FACE_SHAPES } from "@/lib/visagismo-types";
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
  const session = await getVisagismoSession(auth.access.organizationId, id);
  if (!session) {
    return NextResponse.json({ message: "Consulta não encontrada." }, { status: 404 });
  }
  return NextResponse.json({ session });
}

const patchSchema = z.object({
  faceShape: z.enum(VISAGISMO_FACE_SHAPES).optional(),
  notes: z.string().trim().max(500).nullable().optional(),
  comparison: z
    .object({
      styleAId: z.string().min(1),
      styleBId: z.string().min(1),
      chosenStyleId: z.string().min(1).nullable().optional(),
      markSent: z.boolean().optional(),
    })
    .optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;

  const existing = await prisma.visagismoSession.findFirst({
    where: { id, organizationId: auth.access.organizationId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ message: "Consulta não encontrada." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }

  if (parsed.data.faceShape !== undefined || parsed.data.notes !== undefined) {
    await prisma.visagismoSession.update({
      where: { id },
      data: {
        ...(parsed.data.faceShape !== undefined
          ? { faceShape: parsed.data.faceShape }
          : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
      },
    });
  }

  if (parsed.data.comparison) {
    const { styleAId, styleBId, chosenStyleId, markSent } = parsed.data.comparison;
    if (styleAId === styleBId) {
      return NextResponse.json(
        { message: "Escolha dois estilos diferentes." },
        { status: 400 },
      );
    }
    const styles = await prisma.visagismoStyle.findMany({
      where: {
        organizationId: auth.access.organizationId,
        id: { in: [styleAId, styleBId, ...(chosenStyleId ? [chosenStyleId] : [])] },
        isActive: true,
      },
      select: { id: true },
    });
    const ids = new Set(styles.map((s) => s.id));
    if (!ids.has(styleAId) || !ids.has(styleBId)) {
      return NextResponse.json({ message: "Estilo inválido." }, { status: 400 });
    }
    if (chosenStyleId && !ids.has(chosenStyleId)) {
      return NextResponse.json(
        { message: "Estilo escolhido inválido." },
        { status: 400 },
      );
    }

    await prisma.visagismoComparison.create({
      data: {
        sessionId: id,
        styleAId,
        styleBId,
        chosenStyleId: chosenStyleId ?? null,
        sentAt: markSent ? new Date() : null,
      },
    });
  }

  const session = await getVisagismoSession(auth.access.organizationId, id);
  return NextResponse.json({ session });
}
