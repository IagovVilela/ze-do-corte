import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import {
  isCloudinaryConfigured,
  uploadVisagismoResultBuffer,
} from "@/lib/cloudinary-server";
import { prisma } from "@/lib/prisma";
import { getVisagismoSession } from "@/lib/visagismo";
import {
  buildVisagismoWhatsAppText,
  sendVisagismoViaCloudApi,
} from "@/lib/visagismo-notify";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const bodySchema = z.object({
  styleAId: z.string().min(1),
  styleBId: z.string().min(1),
  chosenStyleId: z.string().min(1).nullable().optional(),
  resultImageUrl: z.string().url().nullable().optional(),
  /** JPEG/PNG/WebP data URL gerado no browser (composição lado a lado). */
  resultDataUrl: z.string().min(32).max(8_000_000).optional(),
  /** Preferir Cloud API; se falhar, o client abre wa.me. */
  preferCloudApi: z.boolean().optional(),
});

async function uploadResultDataUrl(
  dataUrl: string,
  organizationId: string,
  sessionId: string,
): Promise<string | null> {
  if (!isCloudinaryConfigured()) return null;
  const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(dataUrl);
  if (!m) return null;
  const mime = m[1]!.toLowerCase();
  const buf = Buffer.from(m[2]!, "base64");
  if (buf.length > 12 * 1024 * 1024) return null;
  const { secureUrl } = await uploadVisagismoResultBuffer(
    buf,
    mime,
    organizationId,
    sessionId,
  );
  return secureUrl;
}

export async function POST(request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;

  const existing = await prisma.visagismoSession.findFirst({
    where: { id, organizationId: auth.access.organizationId },
    select: {
      id: true,
      clientName: true,
      phoneKey: true,
      faceShape: true,
      publicToken: true,
    },
  });
  if (!existing) {
    return NextResponse.json({ message: "Consulta não encontrada." }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }

  const {
    styleAId,
    styleBId,
    chosenStyleId,
    resultImageUrl,
    resultDataUrl,
    preferCloudApi,
  } = parsed.data;
  if (styleAId === styleBId) {
    return NextResponse.json(
      { message: "Escolha dois estilos diferentes." },
      { status: 400 },
    );
  }

  const styles = await prisma.visagismoStyle.findMany({
    where: {
      organizationId: auth.access.organizationId,
      id: {
        in: [styleAId, styleBId, ...(chosenStyleId ? [chosenStyleId] : [])],
      },
      isActive: true,
    },
  });
  const byId = new Map(styles.map((s) => [s.id, s]));
  if (!byId.has(styleAId) || !byId.has(styleBId)) {
    return NextResponse.json({ message: "Estilo inválido." }, { status: 400 });
  }
  if (chosenStyleId && !byId.has(chosenStyleId)) {
    return NextResponse.json(
      { message: "Estilo escolhido inválido." },
      { status: 400 },
    );
  }

  const styleA = byId.get(styleAId)!;
  const styleB = byId.get(styleBId)!;
  const chosen = chosenStyleId ? byId.get(chosenStyleId)! : styleA;

  let finalResultUrl = resultImageUrl ?? null;
  if (!finalResultUrl && resultDataUrl) {
    try {
      finalResultUrl = await uploadResultDataUrl(
        resultDataUrl,
        auth.access.organizationId,
        id,
      );
    } catch (error) {
      console.error("visagismo send result upload", error);
    }
  }

  await prisma.visagismoComparison.create({
    data: {
      sessionId: id,
      styleAId,
      styleBId,
      chosenStyleId: chosen.id,
      resultImageUrl: finalResultUrl,
      sentAt: new Date(),
    },
  });

  const publicPath = `/visagismo/${existing.publicToken}`;
  const text = buildVisagismoWhatsAppText({
    clientName: existing.clientName,
    styleAName: styleA.name,
    styleBName: styleB.name,
    faceShape: existing.faceShape,
    chosenStyleName: chosen.name,
    publicPath,
  });

  let cloud:
    | { ok: true; channel: "cloud_api"; messageId: string }
    | { ok: false; channel: "none"; error: string }
    | null = null;

  if (preferCloudApi !== false) {
    cloud = await sendVisagismoViaCloudApi({
      organizationId: auth.access.organizationId,
      phoneKey: existing.phoneKey,
      text,
      imageUrl: finalResultUrl,
    });
  }

  const session = await getVisagismoSession(auth.access.organizationId, id);
  return NextResponse.json({
    session,
    text,
    publicPath,
    waPhoneKey: existing.phoneKey,
    cloudApi: cloud,
  });
}
