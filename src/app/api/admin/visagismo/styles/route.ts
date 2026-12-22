import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import { listVisagismoStyles } from "@/lib/visagismo";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;

  const includeInactive =
    new URL(request.url).searchParams.get("includeInactive") === "1" &&
    (auth.access.role === "OWNER" || auth.access.role === "ADMIN");

  const styles = await listVisagismoStyles(auth.access.organizationId, {
    includeInactive,
  });
  return NextResponse.json({ styles });
}

const createSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  overlayImageUrl: z.string().trim().min(1).max(500),
  referenceImageUrl: z.string().trim().url().optional().nullable(),
  suitableFaceShapes: z.array(z.string().trim().min(1)).max(8).optional(),
  serviceId: z.string().trim().min(1).nullable().optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
});

export async function POST(request: Request) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  if (auth.access.role !== "OWNER" && auth.access.role !== "ADMIN") {
    return NextResponse.json({ message: "Sem permissão." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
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

  try {
    const style = await prisma.visagismoStyle.create({
      data: {
        organizationId: auth.access.organizationId,
        name: parsed.data.name,
        slug: parsed.data.slug,
        overlayImageUrl: parsed.data.overlayImageUrl,
        referenceImageUrl: parsed.data.referenceImageUrl ?? null,
        suitableFaceShapes: parsed.data.suitableFaceShapes ?? [],
        serviceId: parsed.data.serviceId ?? null,
        sortOrder: parsed.data.sortOrder ?? 0,
      },
    });
    return NextResponse.json(
      {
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
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { message: "Não foi possível criar o estilo (slug duplicado?)." },
      { status: 400 },
    );
  }
}
