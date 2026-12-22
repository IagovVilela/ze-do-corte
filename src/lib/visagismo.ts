import "server-only";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts` e `docs/visagismo.md`. */

import type { Prisma, VisagismoPhotoAngle } from "@prisma/client";

import { phoneKeyFromRaw } from "@/lib/client-profile";
import { prisma } from "@/lib/prisma";
import { getPublicAppBaseUrl } from "@/lib/public-app-url";
import { ensureDefaultVisagismoStyles } from "@/lib/visagismo-defaults";
import type { VisagismoTryOnJobDto } from "@/lib/visagismo-tryon";

export type VisagismoStyleDto = {
  id: string;
  name: string;
  slug: string;
  serviceId: string | null;
  overlayImageUrl: string;
  referenceImageUrl: string | null;
  suitableFaceShapes: string[];
  isActive: boolean;
  sortOrder: number;
};

export type VisagismoSessionDto = {
  id: string;
  clientName: string;
  phoneKey: string;
  notes: string | null;
  faceShape: string;
  consentAt: string | null;
  publicToken: string;
  publicPath: string;
  createdAt: string;
  photos: {
    id: string;
    angle: VisagismoPhotoAngle;
    imageUrl: string;
  }[];
  comparisons: {
    id: string;
    styleAId: string;
    styleBId: string;
    styleAName: string;
    styleBName: string;
    resultImageUrl: string | null;
    chosenStyleId: string | null;
    sentAt: string | null;
    createdAt: string;
  }[];
  tryOnJobs: VisagismoTryOnJobDto[];
};

export type VisagismoPublicDto = {
  clientFirstName: string;
  faceShape: string;
  orgName: string;
  orgSlug: string | null;
  photos: { angle: string; imageUrl: string }[];
  comparison: {
    styleAName: string;
    styleBName: string;
    resultImageUrl: string | null;
    chosenStyleName: string | null;
  } | null;
};

function mapStyle(
  s: Prisma.VisagismoStyleGetPayload<object>,
): VisagismoStyleDto {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    serviceId: s.serviceId,
    overlayImageUrl: s.overlayImageUrl,
    referenceImageUrl: s.referenceImageUrl,
    suitableFaceShapes: s.suitableFaceShapes,
    isActive: s.isActive,
    sortOrder: s.sortOrder,
  };
}

function mapTryOnJob(
  j: Prisma.VisagismoTryOnJobGetPayload<{
    include: { style: { select: { name: true } } };
  }>,
): VisagismoTryOnJobDto {
  return {
    id: j.id,
    sessionId: j.sessionId,
    styleId: j.styleId,
    styleName: j.style.name,
    provider: j.provider,
    status: j.status,
    faceImageUrl: j.faceImageUrl,
    referenceImageUrl: j.referenceImageUrl,
    resultImageUrl: j.resultImageUrl,
    errorMessage: j.errorMessage,
    attempts: j.attempts,
    createdAt: j.createdAt.toISOString(),
    startedAt: j.startedAt?.toISOString() ?? null,
    finishedAt: j.finishedAt?.toISOString() ?? null,
  };
}

function mapSession(
  s: Prisma.VisagismoSessionGetPayload<{
    include: {
      photos: true;
      comparisons: {
        include: { styleA: true; styleB: true; chosenStyle: true };
      };
      tryOnJobs: {
        include: { style: { select: { name: true } } };
      };
    };
  }>,
): VisagismoSessionDto {
  return {
    id: s.id,
    clientName: s.clientName,
    phoneKey: s.phoneKey,
    notes: s.notes,
    faceShape: s.faceShape,
    consentAt: s.consentAt?.toISOString() ?? null,
    publicToken: s.publicToken,
    publicPath: `/visagismo/${s.publicToken}`,
    createdAt: s.createdAt.toISOString(),
    photos: s.photos.map((p) => ({
      id: p.id,
      angle: p.angle,
      imageUrl: p.imageUrl,
    })),
    comparisons: s.comparisons.map((c) => ({
      id: c.id,
      styleAId: c.styleAId,
      styleBId: c.styleBId,
      styleAName: c.styleA.name,
      styleBName: c.styleB.name,
      resultImageUrl: c.resultImageUrl,
      chosenStyleId: c.chosenStyleId,
      sentAt: c.sentAt?.toISOString() ?? null,
      createdAt: c.createdAt.toISOString(),
    })),
    tryOnJobs: s.tryOnJobs.map(mapTryOnJob),
  };
}

const sessionInclude = {
  photos: { orderBy: { createdAt: "asc" as const } },
  comparisons: {
    include: { styleA: true, styleB: true, chosenStyle: true },
    orderBy: { createdAt: "desc" as const },
  },
  tryOnJobs: {
    include: { style: { select: { name: true } } },
    orderBy: { createdAt: "desc" as const },
    take: 20,
  },
};

export async function listVisagismoStyles(
  organizationId: string,
  opts?: { includeInactive?: boolean },
) {
  await ensureDefaultVisagismoStyles(organizationId);
  const rows = await prisma.visagismoStyle.findMany({
    where: {
      organizationId,
      ...(opts?.includeInactive ? {} : { isActive: true }),
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
  return rows.map(mapStyle);
}

export async function listVisagismoSessions(organizationId: string, limit = 40) {
  await ensureDefaultVisagismoStyles(organizationId);
  const rows = await prisma.visagismoSession.findMany({
    where: { organizationId },
    include: sessionInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map(mapSession);
}

export async function listVisagismoSessionsByPhone(
  organizationId: string,
  phoneKey: string,
  limit = 10,
) {
  const rows = await prisma.visagismoSession.findMany({
    where: { organizationId, phoneKey },
    include: sessionInclude,
    orderBy: { createdAt: "desc" },
    take: limit,
  });
  return rows.map(mapSession);
}

export async function getVisagismoSession(
  organizationId: string,
  sessionId: string,
) {
  const row = await prisma.visagismoSession.findFirst({
    where: { id: sessionId, organizationId },
    include: sessionInclude,
  });
  return row ? mapSession(row) : null;
}

export async function getVisagismoPublicByToken(
  token: string,
): Promise<VisagismoPublicDto | null> {
  const row = await prisma.visagismoSession.findUnique({
    where: { publicToken: token },
    include: {
      organization: { select: { name: true, slug: true } },
      photos: { orderBy: { createdAt: "asc" } },
      comparisons: {
        include: { styleA: true, styleB: true, chosenStyle: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  if (!row || !row.consentAt) return null;

  const cmp = row.comparisons[0] ?? null;
  const first =
    row.clientName.trim().split(/\s+/)[0]?.slice(0, 40) || "Cliente";

  return {
    clientFirstName: first,
    faceShape: row.faceShape,
    orgName: row.organization.name,
    orgSlug: row.organization.slug,
    photos: row.photos.map((p) => ({
      angle: p.angle,
      imageUrl: p.imageUrl,
    })),
    comparison: cmp
      ? {
          styleAName: cmp.styleA.name,
          styleBName: cmp.styleB.name,
          resultImageUrl: cmp.resultImageUrl,
          chosenStyleName: cmp.chosenStyle?.name ?? null,
        }
      : null,
  };
}

export function visagismoPublicAbsoluteUrl(publicToken: string): string | null {
  const base = getPublicAppBaseUrl();
  if (!base) return null;
  return `${base}/visagismo/${publicToken}`;
}

export async function createVisagismoSession(input: {
  organizationId: string;
  createdById: string;
  clientName: string;
  clientPhone: string;
  notes?: string | null;
  consent: boolean;
}) {
  await ensureDefaultVisagismoStyles(input.organizationId);
  const phoneKey = phoneKeyFromRaw(input.clientPhone);
  if (phoneKey.length < 10) {
    throw new Error("Telefone inválido.");
  }
  const session = await prisma.visagismoSession.create({
    data: {
      organizationId: input.organizationId,
      phoneKey,
      clientName: input.clientName.trim(),
      notes: input.notes?.trim()?.slice(0, 500) || null,
      consentAt: input.consent ? new Date() : null,
      createdById: input.createdById,
      faceShape: "unknown",
    },
    include: sessionInclude,
  });
  return mapSession(session);
}
