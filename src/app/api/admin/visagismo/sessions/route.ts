import { NextResponse } from "next/server";
import { z } from "zod";

import { requireStaffApiAuth } from "@/lib/admin-auth";
import {
  createVisagismoSession,
  listVisagismoSessions,
} from "@/lib/visagismo";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

export async function GET() {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;

  const sessions = await listVisagismoSessions(auth.access.organizationId);
  return NextResponse.json({ sessions });
}

const createSchema = z.object({
  clientName: z.string().trim().min(2).max(120),
  clientPhone: z.string().trim().min(8).max(40),
  notes: z.string().trim().max(500).optional().nullable(),
  consent: z.boolean(),
});

export async function POST(request: Request) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) {
    return NextResponse.json({ message: "Não encontrado." }, { status: 404 });
  }
  const auth = await requireStaffApiAuth();
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.issues[0]?.message ?? "Dados inválidos." },
      { status: 400 },
    );
  }
  if (!parsed.data.consent) {
    return NextResponse.json(
      { message: "É necessário o consentimento do cliente para as fotos." },
      { status: 400 },
    );
  }

  try {
    const session = await createVisagismoSession({
      organizationId: auth.access.organizationId,
      createdById: auth.access.userId,
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      notes: parsed.data.notes,
      consent: true,
    });
    return NextResponse.json({ session }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Não foi possível criar.";
    return NextResponse.json({ message }, { status: 400 });
  }
}
