import "server-only";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts` e `docs/visagismo.md`. */

import { prisma } from "@/lib/prisma";
import { getPublicAppBaseUrl } from "@/lib/public-app-url";
import { decryptSecret } from "@/lib/whatsapp-crypto";
import {
  sendWhatsAppImage,
  sendWhatsAppText,
} from "@/lib/whatsapp-meta-client";
import { VISAGISMO_FACE_SHAPE_LABELS } from "@/lib/visagismo-types";
import type { VisagismoFaceShape } from "@/lib/visagismo-types";

export type VisagismoNotifyResult =
  | { ok: true; channel: "cloud_api"; messageId: string }
  | { ok: false; channel: "none"; error: string };

export function buildVisagismoWhatsAppText(input: {
  clientName: string;
  styleAName: string;
  styleBName: string;
  faceShape: string;
  chosenStyleName: string;
  publicPath: string;
}): string {
  const first = input.clientName.trim().split(/\s+/)[0] || "cliente";
  const shapeLabel =
    input.faceShape in VISAGISMO_FACE_SHAPE_LABELS
      ? VISAGISMO_FACE_SHAPE_LABELS[input.faceShape as VisagismoFaceShape]
      : input.faceShape;
  const base = getPublicAppBaseUrl();
  const link = base
    ? `${base}${input.publicPath}`
    : input.publicPath;
  return `Oi ${first}! Segue a comparação de visagismo: *${input.styleAName}* vs *${input.styleBName}*. Formato do rosto sugerido: ${shapeLabel}. Tendemos a indicar: *${input.chosenStyleName}*. Veja os detalhes: ${link}`;
}

/** Tenta Cloud API (imagem + texto). Sem credenciais → ok:false para o cliente abrir wa.me. */
export async function sendVisagismoViaCloudApi(input: {
  organizationId: string;
  phoneKey: string;
  text: string;
  imageUrl?: string | null;
}): Promise<VisagismoNotifyResult> {
  const org = await prisma.organization.findUnique({
    where: { id: input.organizationId },
    select: {
      whatsappBotEnabled: true,
      whatsappPhoneNumberId: true,
      whatsappAccessTokenEnc: true,
    },
  });
  if (
    !org?.whatsappBotEnabled ||
    !org.whatsappPhoneNumberId ||
    !org.whatsappAccessTokenEnc
  ) {
    return {
      ok: false,
      channel: "none",
      error: "Cloud API não configurada neste salão.",
    };
  }

  let accessToken: string;
  try {
    accessToken = decryptSecret(org.whatsappAccessTokenEnc);
  } catch {
    return { ok: false, channel: "none", error: "Token WhatsApp inválido." };
  }

  const to = input.phoneKey.replace(/\D/g, "");
  let lastId = "";

  if (input.imageUrl) {
    const img = await sendWhatsAppImage({
      phoneNumberId: org.whatsappPhoneNumberId,
      accessToken,
      toE164Digits: to,
      imageUrl: input.imageUrl,
      caption: input.text.slice(0, 1024),
    });
    await prisma.whatsAppOutboundLog.create({
      data: {
        organizationId: input.organizationId,
        waUserPhone: to,
        kind: "MANUAL",
        metaMessageId: img.ok ? img.messageId : null,
        status: img.ok ? "sent" : "error",
        errorMessage: img.ok ? null : img.error,
      },
    });
    if (!img.ok) {
      return { ok: false, channel: "none", error: img.error };
    }
    lastId = img.messageId;
  } else {
    const txt = await sendWhatsAppText({
      phoneNumberId: org.whatsappPhoneNumberId,
      accessToken,
      toE164Digits: to,
      text: input.text,
      previewUrl: true,
    });
    await prisma.whatsAppOutboundLog.create({
      data: {
        organizationId: input.organizationId,
        waUserPhone: to,
        kind: "MANUAL",
        metaMessageId: txt.ok ? txt.messageId : null,
        status: txt.ok ? "sent" : "error",
        errorMessage: txt.ok ? null : txt.error,
      },
    });
    if (!txt.ok) {
      return { ok: false, channel: "none", error: txt.error };
    }
    lastId = txt.messageId;
  }

  return { ok: true, channel: "cloud_api", messageId: lastId };
}
