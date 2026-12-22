"use client";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`. */

import { useCallback, useEffect, useState } from "react";

import { AdminVisagismoStylesManager } from "@/components/admin-visagismo-styles-manager";
import {
  AdminVisagismoWizard,
  type VisagismoSessionSummary,
  type VisagismoStyleOption,
} from "@/components/admin-visagismo-wizard";
import { formatBrPhoneNational } from "@/lib/br-input-masks";
import {
  VISAGISMO_FACE_SHAPE_LABELS,
  type VisagismoFaceShape,
} from "@/lib/visagismo-types";

type StyleRow = VisagismoStyleOption & {
  serviceId: string | null;
  isActive: boolean;
  sortOrder: number;
};

type Props = {
  initialSessions: VisagismoSessionSummary[];
  initialStyles: StyleRow[];
  services: { id: string; name: string }[];
  canManageStyles: boolean;
};

function shapeLabel(shape: string) {
  if (shape in VISAGISMO_FACE_SHAPE_LABELS) {
    return VISAGISMO_FACE_SHAPE_LABELS[shape as VisagismoFaceShape];
  }
  return shape;
}

export function AdminVisagismoPanel({
  initialSessions,
  initialStyles,
  services,
  canManageStyles,
}: Props) {
  const [sessions, setSessions] = useState(initialSessions);
  const [styles, setStyles] = useState(
    initialStyles.filter((s) => s.isActive),
  );
  const [allStyles, setAllStyles] = useState(initialStyles);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [resume, setResume] = useState<VisagismoSessionSummary | null>(null);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [sRes, stRes] = await Promise.all([
        fetch("/api/admin/visagismo/sessions"),
        fetch("/api/admin/visagismo/styles"),
      ]);
      if (sRes.ok) {
        const data = (await sRes.json()) as {
          sessions: VisagismoSessionSummary[];
        };
        setSessions(data.sessions);
      }
      if (stRes.ok) {
        const data = (await stRes.json()) as { styles: StyleRow[] };
        setAllStyles(data.styles);
        setStyles(data.styles.filter((s) => s.isActive !== false));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialStyles.length === 0) void refresh();
  }, [initialStyles.length, refresh]);

  function upsertSession(session: VisagismoSessionSummary) {
    setSessions((prev) => {
      const idx = prev.findIndex((s) => s.id === session.id);
      if (idx === -1) return [session, ...prev];
      const next = [...prev];
      next[idx] = session;
      return next;
    });
  }

  return (
    <div className="space-y-6">
      <AdminVisagismoStylesManager
        canManage={canManageStyles}
        initialStyles={allStyles}
        services={services}
        onStylesChange={setStyles}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[var(--bn-muted)]">
          Consultas recentes{loading ? " · atualizando…" : ""}.
        </p>
        <button
          type="button"
          onClick={() => {
            setResume(null);
            setWizardOpen(true);
          }}
          className="rounded-xl bg-[var(--bn-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)]"
        >
          Nova consulta
        </button>
      </div>

      {sessions.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--bn-border)] px-6 py-12 text-center">
          <p className="text-sm font-medium text-[var(--bn-on)]">
            Nenhuma consulta ainda
          </p>
          <p className="mt-1 text-sm text-[var(--bn-muted)]">
            Cadastre o cliente, tire a foto de frente e compare dois cortes
            com overlay.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[var(--bn-border)] overflow-hidden rounded-2xl border border-[var(--bn-border)]">
          {sessions.map((s) => {
            const front = s.photos.find((p) => p.angle === "FRONT");
            const lastCmp = s.comparisons[0];
            return (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-3 bg-[var(--bn-surface-elevated)] px-4 py-3"
              >
                {front ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={front.imageUrl}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-xl object-cover"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[var(--bn-surface-lowest)] text-xs text-[var(--bn-muted)]">
                    Sem foto
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-[var(--bn-on)]">
                    {s.clientName}
                  </p>
                  <p className="truncate text-xs text-[var(--bn-muted)]">
                    {formatBrPhoneNational(s.phoneKey) || s.phoneKey}
                    {" · "}
                    {shapeLabel(s.faceShape)}
                    {lastCmp?.sentAt
                      ? " · enviado"
                      : lastCmp
                        ? ` · ${lastCmp.styleAName} vs ${lastCmp.styleBName}`
                        : ""}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-2 text-xs">
                    <a
                      className="text-[var(--bn-primary)] underline"
                      href={`/admin/clientes?q=${encodeURIComponent(s.phoneKey)}`}
                    >
                      Ver no CRM
                    </a>
                    {s.publicPath ? (
                      <a
                        className="text-[var(--bn-primary)] underline"
                        href={s.publicPath}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Link do cliente
                      </a>
                    ) : null}
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-xl border border-[var(--bn-border)] px-3 py-1.5 text-sm"
                  onClick={() => {
                    setResume(s);
                    setWizardOpen(true);
                  }}
                >
                  Continuar
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <AdminVisagismoWizard
        open={wizardOpen}
        onClose={() => {
          setWizardOpen(false);
          setResume(null);
        }}
        onSaved={upsertSession}
        styles={styles}
        resumeSession={resume}
      />
    </div>
  );
}
