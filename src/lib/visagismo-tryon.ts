import "server-only";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts` e `docs/visagismo.md`. */

import type { VisagismoTryOnStatus } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import {
  resolveTryOnProviderName,
  runTryOnProvider,
  type TryOnProviderName,
} from "@/lib/visagismo-tryon-provider";

export type VisagismoTryOnJobDto = {
  id: string;
  sessionId: string;
  styleId: string;
  styleName: string;
  provider: string;
  status: VisagismoTryOnStatus;
  faceImageUrl: string;
  referenceImageUrl: string;
  resultImageUrl: string | null;
  errorMessage: string | null;
  attempts: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};

function mapJob(
  j: {
    id: string;
    sessionId: string;
    styleId: string;
    provider: string;
    status: VisagismoTryOnStatus;
    faceImageUrl: string;
    referenceImageUrl: string;
    resultImageUrl: string | null;
    errorMessage: string | null;
    attempts: number;
    createdAt: Date;
    startedAt: Date | null;
    finishedAt: Date | null;
    style: { name: string };
  },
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

export async function enqueueVisagismoTryOn(input: {
  organizationId: string;
  sessionId: string;
  styleId: string;
  createdById: string;
}): Promise<VisagismoTryOnJobDto> {
  const session = await prisma.visagismoSession.findFirst({
    where: {
      id: input.sessionId,
      organizationId: input.organizationId,
    },
    include: {
      photos: { where: { angle: "FRONT" }, take: 1 },
    },
  });
  if (!session) throw new Error("Consulta não encontrada.");
  if (!session.consentAt) throw new Error("Consentimento ausente.");
  const face = session.photos[0];
  if (!face) throw new Error("Foto de frente obrigatória para try-on.");

  const style = await prisma.visagismoStyle.findFirst({
    where: {
      id: input.styleId,
      organizationId: input.organizationId,
      isActive: true,
    },
  });
  if (!style) throw new Error("Estilo inválido.");

  const referenceImageUrl =
    style.referenceImageUrl?.trim() || style.overlayImageUrl;
  const provider = resolveTryOnProviderName();

  // Evita fila duplicada do mesmo estilo enquanto há job ativo.
  const active = await prisma.visagismoTryOnJob.findFirst({
    where: {
      sessionId: input.sessionId,
      styleId: input.styleId,
      status: { in: ["QUEUED", "RUNNING"] },
    },
    include: { style: { select: { name: true } } },
  });
  if (active) return mapJob(active);

  const job = await prisma.visagismoTryOnJob.create({
    data: {
      organizationId: input.organizationId,
      sessionId: input.sessionId,
      styleId: input.styleId,
      provider,
      faceImageUrl: face.imageUrl,
      referenceImageUrl,
      createdById: input.createdById,
      status: "QUEUED",
    },
    include: { style: { select: { name: true } } },
  });

  const inline =
    process.env.VISAGISMO_TRYON_INLINE === "1" ||
    process.env.VISAGISMO_TRYON_INLINE === "true";
  if (inline) {
    await processVisagismoTryOnJob(job.id);
    const refreshed = await getVisagismoTryOnJob(
      input.organizationId,
      job.id,
    );
    if (refreshed) return refreshed;
  }

  return mapJob(job);
}

export async function getVisagismoTryOnJob(
  organizationId: string,
  jobId: string,
) {
  const row = await prisma.visagismoTryOnJob.findFirst({
    where: { id: jobId, organizationId },
    include: { style: { select: { name: true } } },
  });
  return row ? mapJob(row) : null;
}

export async function listVisagismoTryOnJobsForSession(
  organizationId: string,
  sessionId: string,
) {
  const rows = await prisma.visagismoTryOnJob.findMany({
    where: { organizationId, sessionId },
    include: { style: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return rows.map(mapJob);
}

/** Processa até `limit` jobs QUEUED (claim atômico). */
export async function processVisagismoTryOnQueue(limit = 3): Promise<{
  processed: number;
  succeeded: number;
  failed: number;
}> {
  let processed = 0;
  let succeeded = 0;
  let failed = 0;
  for (let i = 0; i < limit; i++) {
    const claimed = await claimNextQueuedJob();
    if (!claimed) break;
    const ok = await executeClaimedJob(claimed.id, claimed.provider as TryOnProviderName);
    processed += 1;
    if (ok) succeeded += 1;
    else failed += 1;
  }
  return { processed, succeeded, failed };
}

export async function processVisagismoTryOnJob(jobId: string): Promise<boolean> {
  const claimed = await prisma.visagismoTryOnJob.updateMany({
    where: { id: jobId, status: "QUEUED" },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      attempts: { increment: 1 },
    },
  });
  if (claimed.count === 0) {
    const existing = await prisma.visagismoTryOnJob.findUnique({
      where: { id: jobId },
      select: { status: true, provider: true },
    });
    if (existing?.status === "RUNNING") {
      return executeClaimedJob(jobId, existing.provider as TryOnProviderName);
    }
    return existing?.status === "SUCCEEDED";
  }
  const row = await prisma.visagismoTryOnJob.findUnique({
    where: { id: jobId },
    select: { provider: true },
  });
  return executeClaimedJob(jobId, (row?.provider ?? "mock") as TryOnProviderName);
}

async function claimNextQueuedJob() {
  const next = await prisma.visagismoTryOnJob.findFirst({
    where: { status: "QUEUED" },
    orderBy: { createdAt: "asc" },
    select: { id: true, provider: true },
  });
  if (!next) return null;
  const updated = await prisma.visagismoTryOnJob.updateMany({
    where: { id: next.id, status: "QUEUED" },
    data: {
      status: "RUNNING",
      startedAt: new Date(),
      attempts: { increment: 1 },
    },
  });
  if (updated.count === 0) return null;
  return next;
}

async function executeClaimedJob(
  jobId: string,
  provider: TryOnProviderName,
): Promise<boolean> {
  const job = await prisma.visagismoTryOnJob.findUnique({
    where: { id: jobId },
    include: { style: { select: { slug: true } } },
  });
  if (!job || job.status !== "RUNNING") return false;

  const result = await runTryOnProvider(
    {
      organizationId: job.organizationId,
      sessionId: job.sessionId,
      faceImageUrl: job.faceImageUrl,
      referenceImageUrl: job.referenceImageUrl,
      styleSlug: job.style.slug,
    },
    provider,
  );

  if (result.ok) {
    await prisma.visagismoTryOnJob.update({
      where: { id: jobId },
      data: {
        status: "SUCCEEDED",
        resultImageUrl: result.resultImageUrl,
        externalJobId: result.externalJobId ?? null,
        errorMessage: null,
        finishedAt: new Date(),
      },
    });
    return true;
  }

  await prisma.visagismoTryOnJob.update({
    where: { id: jobId },
    data: {
      status: "FAILED",
      errorMessage: result.error.slice(0, 500),
      finishedAt: new Date(),
    },
  });
  return false;
}
