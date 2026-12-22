import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const patchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  overlayImageUrl: z.string().trim().min(1).max(500).optional(),
  referenceImageUrl: z.string().trim().url().nullable().optional(),
  suitableFaceShapes: z.array(z.string().trim().min(1)).max(8).optional(),
  serviceId: z.string().trim().min(1).nullable().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  if (auth.access.role !== "OWNER" && auth.access.role !== "ADMIN") {
    return NextResponse.json({ message: "Sem permissão." }, { status: 403 });
  }

  const { id } = await ctx.params;
  const existing = await prisma.visagismoStyle.findFirst({
    where: { id, organizationId: auth.access.organizationId },
    select: { id: true },
  });
  if (!existing) {
    return NextResponse.json({ message: "Estilo não encontrado." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }

  if (parsed.data.serviceId) {
    const svc = await prisma.service.findFirst({
      where: {
        id: parsed.data.serviceId,
        isActive: true,
        unit: { organizationId: auth.access.organizationId },
      },
      select: { id: true },
    });
    if (!svc) {
      return NextResponse.json({ message: "Serviço inválido." }, { status: 400 });
    }
  }

  const style = await prisma.visagismoStyle.update({
    where: { id },
    data: {
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.overlayImageUrl !== undefined
        ? { overlayImageUrl: parsed.data.overlayImageUrl }
        : {}),
      ...(parsed.data.referenceImageUrl !== undefined
        ? { referenceImageUrl: parsed.data.referenceImageUrl }
        : {}),
      ...(parsed.data.suitableFaceShapes !== undefined
        ? { suitableFaceShapes: parsed.data.suitableFaceShapes }
        : {}),
      ...(parsed.data.serviceId !== undefined
        ? { serviceId: parsed.data.serviceId }
        : {}),
      ...(parsed.data.sortOrder !== undefined
        ? { sortOrder: parsed.data.sortOrder }
        : {}),
      ...(parsed.data.isActive !== undefined
        ? { isActive: parsed.data.isActive }
        : {}),
    },
  });

  return NextResponse.json({
    style: {
      id: style.id,
      name: style.name,
      slug: style.slug,
      serviceId: style.serviceId,
      overlayImageUrl: style.overlayImageUrl,
      referenceImageUrl: style.referenceImageUrl,
      suitableFaceShapes: style.suitableFaceShapes,
      isActive: style.isActive,
      sortOrder: style.sortOrder,
    },
  });
}
