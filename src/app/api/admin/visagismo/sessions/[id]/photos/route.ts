import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import {
  isCloudinaryConfigured,
  uploadVisagismoImageBuffer,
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
const angleSchema = z.enum(["FRONT", "PROFILE_L", "PROFILE_R", "THREE_QUARTER"]);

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
    select: { id: true, consentAt: true },
  });
  if (!session) {
    return NextResponse.json({ message: "Consulta não encontrada." }, { status: 404 });
  }
  if (!session.consentAt) {
    return NextResponse.json(
      { message: "Consentimento do cliente ausente." },
      { status: 400 },
    );
  }

  if (!isCloudinaryConfigured()) {
    return NextResponse.json(
      { message: "Armazenamento de imagens não configurado (Cloudinary)." },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ message: "Formulário inválido." }, { status: 400 });
  }

  const angleRaw = String(form.get("angle") ?? "FRONT");
  const angleParsed = angleSchema.safeParse(angleRaw);
  if (!angleParsed.success) {
    return NextResponse.json({ message: "Ângulo inválido." }, { status: 400 });
  }

  const file = form.get("file");
  if (!file || !(file instanceof File)) {
    return NextResponse.json({ message: "Envie um arquivo no campo file." }, { status: 400 });
  }
  const mime = (file.type || "application/octet-stream").toLowerCase();
  if (!ALLOWED.has(mime)) {
    return NextResponse.json({ message: "Use JPEG, PNG ou WebP." }, { status: 400 });
  }
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > MEDIA_IMAGE_MAX_BYTES) {
    return NextResponse.json(
      { message: `Imagem até ${MEDIA_IMAGE_LIMIT_LABEL}.` },
      { status: 400 },
    );
  }

  try {
    const { secureUrl, publicId } = await uploadVisagismoImageBuffer(
      buf,
      mime,
      auth.access.organizationId,
      id,
    );

    // Uma foto por ângulo: substitui a anterior.
    await prisma.visagismoPhoto.deleteMany({
      where: { sessionId: id, angle: angleParsed.data },
    });
    await prisma.visagismoPhoto.create({
      data: {
        sessionId: id,
        angle: angleParsed.data,
        imageUrl: secureUrl,
        publicId,
      },
    });

    const updated = await getVisagismoSession(auth.access.organizationId, id);
    return NextResponse.json({ session: updated }, { status: 201 });
  } catch (error) {
    console.error("visagismo photo upload", error);
    return NextResponse.json(
      { message: "Falha ao enviar a foto." },
      { status: 502 },
    );
  }
}
