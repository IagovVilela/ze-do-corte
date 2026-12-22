import { NextResponse } from "next/server";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import {
  isCloudinaryConfigured,
  uploadVisagismoResultBuffer,
} from "@/lib/cloudinary-server";
import {
  MEDIA_IMAGE_LIMIT_LABEL,
  MEDIA_IMAGE_MAX_BYTES,
} from "@/lib/media-upload-limits";
import { prisma } from "@/lib/prisma";
import { getVisagismoSession } from "@/lib/visagismo";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Upload da composição lado a lado (multipart file OU dataUrl JSON).
 * Atualiza a comparação mais recente ou cria placeholder via query comparisonId.
 */
export async function POST(request: Request, ctx: Ctx) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;
  const { id } = await ctx.params;

  const session = await prisma.visagismoSession.findFirst({
    where: { id, organizationId: auth.access.organizationId },
    select: { id: true },
  });
  if (!session) {
    return NextResponse.json({ message: "Consulta não encontrada." }, { status: 404 });
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { message: "Armazenamento de imagens não configurado (Cloudinary)." },
      { status: 503 },
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  let buf: Buffer;
  let mime = "image/jpeg";
  let comparisonId: string | null = null;

  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as {
      dataUrl?: string;
      comparisonId?: string;
    } | null;
    const dataUrl = body?.dataUrl?.trim() ?? "";
    comparisonId = body?.comparisonId?.trim() || null;
    const m = /^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i.exec(dataUrl);
    if (!m) {
      return NextResponse.json(
        { message: "dataUrl inválido (use JPEG/PNG/WebP base64)." },
        { status: 400 },
      );
    }
    mime = m[1]!.toLowerCase();
    buf = Buffer.from(m[2]!, "base64");
  } else {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return NextResponse.json({ message: "Formulário inválido." }, { status: 400 });
    }
    comparisonId = String(form.get("comparisonId") ?? "").trim() || null;
    const file = form.get("file");
    if (!file || !(file instanceof File)) {
      return NextResponse.json({ message: "Envie file ou dataUrl." }, { status: 400 });
    }
    mime = (file.type || "application/octet-stream").toLowerCase();
    if (!ALLOWED.has(mime)) {
      return NextResponse.json({ message: "Use JPEG, PNG ou WebP." }, { status: 400 });
    }
    buf = Buffer.from(await file.arrayBuffer());
  }

  if (buf.length > MEDIA_IMAGE_MAX_BYTES) {
    return NextResponse.json(
      { message: `Imagem até ${MEDIA_IMAGE_LIMIT_LABEL}.` },
      { status: 400 },
    );
  }

  try {
    const { secureUrl } = await uploadVisagismoResultBuffer(
      buf,
      mime,
      auth.access.organizationId,
      id,
    );

    let targetId = comparisonId;
    if (targetId) {
      const cmp = await prisma.visagismoComparison.findFirst({
        where: { id: targetId, sessionId: id },
        select: { id: true },
      });
      if (!cmp) {
        return NextResponse.json(
          { message: "Comparação não encontrada." },
          { status: 404 },
        );
      }
    } else {
      const latest = await prisma.visagismoComparison.findFirst({
        where: { sessionId: id },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });
      targetId = latest?.id ?? null;
    }

    if (targetId) {
      await prisma.visagismoComparison.update({
        where: { id: targetId },
        data: { resultImageUrl: secureUrl },
      });
    }

    const updated = await getVisagismoSession(auth.access.organizationId, id);
    return NextResponse.json(
      { resultImageUrl: secureUrl, session: updated },
      { status: 201 },
    );
  } catch (error) {
    console.error("visagismo result upload", error);
    return NextResponse.json(
      { message: "Falha ao enviar o resultado." },
      { status: 502 },
    );
  }
}
