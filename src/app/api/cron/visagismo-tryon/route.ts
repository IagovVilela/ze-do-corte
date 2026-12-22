import { NextResponse } from "next/server";

import { processVisagismoTryOnQueue } from "@/lib/visagismo-tryon";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function authorizeCron(request: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("authorization")?.trim() || "";
  if (header === `Bearer ${secret}`) return true;
  const url = new URL(request.url);
  return url.searchParams.get("secret") === secret;
}

/**
 * Cron: processa fila de try-on GPU/mock.
 * Railway: GET/POST /api/cron/visagismo-tryon
 * Authorization: Bearer $CRON_SECRET
 */
async function handle(request: Request) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  if (!authorizeCron(request)) {
    return NextResponse.json({ message: "Não autorizado." }, { status: 401 });
  }

  const url = new URL(request.url);
  const limit = Math.min(
    10,
    Math.max(1, Number(url.searchParams.get("limit")) || 3),
  );

  try {
    const result = await processVisagismoTryOnQueue(limit);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron/visagismo-tryon]", err);
    return NextResponse.json(
      { ok: false, message: "Falha ao processar try-on." },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
