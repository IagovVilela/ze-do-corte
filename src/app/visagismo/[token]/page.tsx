import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getVisagismoPublicByToken } from "@/lib/visagismo";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";
import {
  VISAGISMO_FACE_SHAPE_LABELS,
  type VisagismoFaceShape,
} from "@/lib/visagismo-types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!VISAGISMO_ENABLED) return { title: "Não encontrado", robots: { index: false } };
  const { token } = await params;
  const data = await getVisagismoPublicByToken(token);
  if (!data) return { title: "Visagismo", robots: { index: false } };
  return {
    title: `Visagismo · ${data.orgName}`,
    description: `Sugestões de corte para ${data.clientFirstName}`,
    robots: { index: false, follow: false },
  };
}

export default async function VisagismoPublicPage({ params }: Props) {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) notFound();
  const { token } = await params;
  const data = await getVisagismoPublicByToken(token);
  if (!data) notFound();

  const shapeLabel =
    data.faceShape in VISAGISMO_FACE_SHAPE_LABELS
      ? VISAGISMO_FACE_SHAPE_LABELS[data.faceShape as VisagismoFaceShape]
      : data.faceShape;

  const front = data.photos.find((p) => p.angle === "FRONT");

  return (
    <main className="brand-onyx min-h-dvh bg-[var(--bn-surface,#0c0c0e)] text-[var(--bn-on,#f5f5f5)]">
      <div className="mx-auto flex max-w-lg flex-col gap-6 px-4 py-10">
        <header className="space-y-1">
          <p className="text-xs font-medium uppercase tracking-wide text-[var(--bn-muted,#a3a3a3)]">
            Visagismo · {data.orgName}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight">
            Olá, {data.clientFirstName}
          </h1>
          <p className="text-sm text-[var(--bn-muted,#a3a3a3)]">
            Seu barbeiro preparou esta comparação de estilos para o seu rosto
            {shapeLabel !== "Não definido" ? ` (${shapeLabel})` : ""}.
          </p>
        </header>

        {data.comparison?.resultImageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.comparison.resultImageUrl}
            alt="Comparação de estilos"
            className="w-full rounded-2xl border border-white/10 object-cover"
          />
        ) : front ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={front.imageUrl}
            alt="Foto"
            className="w-full rounded-2xl border border-white/10 object-cover"
          />
        ) : null}

        {data.comparison ? (
          <section className="space-y-2 rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-sm font-medium">
              {data.comparison.styleAName} vs {data.comparison.styleBName}
            </p>
            {data.comparison.chosenStyleName ? (
              <p className="text-sm text-[var(--bn-muted,#a3a3a3)]">
                Sugestão do salão:{" "}
                <span className="text-[var(--bn-on,#f5f5f5)]">
                  {data.comparison.chosenStyleName}
                </span>
              </p>
            ) : null}
          </section>
        ) : (
          <p className="text-sm text-[var(--bn-muted,#a3a3a3)]">
            A comparação ainda está sendo preparada. Peça ao barbeiro para
            concluir o envio.
          </p>
        )}

        {data.orgSlug ? (
          <Link
            href={`/${data.orgSlug}/agendar`}
            className="inline-flex items-center justify-center rounded-xl bg-[var(--bn-primary,#3b82f6)] px-4 py-3 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)]"
          >
            Agendar na {data.orgName}
          </Link>
        ) : null}
      </div>
    </main>
  );
}
