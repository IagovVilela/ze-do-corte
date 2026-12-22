"use client";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`. */

import { useEffect, useMemo, useState } from "react";

import {
  VISAGISMO_FACE_SHAPE_LABELS,
  VISAGISMO_FACE_SHAPES,
  type VisagismoFaceShape,
} from "@/lib/visagismo-types";
import { cn } from "@/lib/utils";

type StyleRow = {
  id: string;
  name: string;
  slug: string;
  serviceId: string | null;
  overlayImageUrl: string;
  suitableFaceShapes: string[];
  isActive: boolean;
  sortOrder: number;
};

type ServiceOpt = { id: string; name: string };

type Props = {
  canManage: boolean;
  initialStyles: StyleRow[];
  services: ServiceOpt[];
  onStylesChange?: (styles: StyleRow[]) => void;
};

function slugify(name: string) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function AdminVisagismoStylesManager({
  canManage,
  initialStyles,
  services,
  onStylesChange,
}: Props) {
  const [styles, setStyles] = useState(initialStyles);
  const [name, setName] = useState("");
  const [overlayImageUrl, setOverlayImageUrl] = useState(
    "/visagismo/overlays/social.svg",
  );
  const [serviceId, setServiceId] = useState("");
  const [shapes, setShapes] = useState<string[]>(["oval"]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setStyles(initialStyles);
  }, [initialStyles]);

  const overlayPresets = useMemo(
    () => [
      "/visagismo/overlays/americano.svg",
      "/visagismo/overlays/low-fade.svg",
      "/visagismo/overlays/mid-fade.svg",
      "/visagismo/overlays/social.svg",
      "/visagismo/overlays/militar.svg",
      "/visagismo/overlays/black-power.svg",
    ],
    [],
  );

  function publish(next: StyleRow[]) {
    setStyles(next);
    onStylesChange?.(next.filter((s) => s.isActive));
  }

  async function createStyle() {
    if (!canManage) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/visagismo/styles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          slug: slugify(name),
          overlayImageUrl,
          suitableFaceShapes: shapes,
          serviceId: serviceId || null,
        }),
      });
      const data = (await res.json()) as { message?: string; style?: StyleRow };
      if (!res.ok || !data.style) {
        setError(data.message ?? "Não foi possível criar.");
        return;
      }
      publish([data.style, ...styles]);
      setName("");
      setServiceId("");
      setShapes(["oval"]);
    } catch {
      setError("Erro de rede.");
    } finally {
      setSaving(false);
    }
  }

  async function patchStyle(
    id: string,
    patch: Partial<Pick<StyleRow, "serviceId" | "isActive" | "name">>,
  ) {
    if (!canManage) return;
    setError("");
    const res = await fetch(`/api/admin/visagismo/styles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as { message?: string; style?: StyleRow };
    if (!res.ok || !data.style) {
      setError(data.message ?? "Falha ao atualizar.");
      return;
    }
    publish(styles.map((s) => (s.id === id ? { ...s, ...data.style! } : s)));
  }

  if (!canManage) return null;

  return (
    <div className="rounded-2xl border border-[var(--bn-border)] bg-[var(--bn-surface-elevated)]">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div>
          <p className="text-sm font-semibold text-[var(--bn-on)]">
            Catálogo de estilos
          </p>
          <p className="text-xs text-[var(--bn-muted)]">
            Ligar overlay a um serviço da agenda · {styles.length} estilos
          </p>
        </div>
        <span className="text-xs text-[var(--bn-muted)]">
          {open ? "Fechar" : "Abrir"}
        </span>
      </button>

      {open ? (
        <div className="space-y-4 border-t border-[var(--bn-border)] px-4 py-4">
          {error ? (
            <p className="text-sm text-red-400">{error}</p>
          ) : null}

          <ul className="space-y-2">
            {styles.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--bn-border)] px-3 py-2"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={s.overlayImageUrl}
                  alt=""
                  className="h-10 w-10 rounded-lg bg-[var(--bn-surface-lowest)] object-contain"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{s.name}</p>
                  <p className="truncate text-xs text-[var(--bn-muted)]">
                    {s.suitableFaceShapes
                      .map(
                        (f) =>
                          VISAGISMO_FACE_SHAPE_LABELS[
                            f as VisagismoFaceShape
                          ] ?? f,
                      )
                      .join(", ") || "qualquer formato"}
                  </p>
                </div>
                <select
                  className="max-w-[160px] rounded-lg border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-2 py-1 text-xs"
                  value={s.serviceId ?? ""}
                  onChange={(e) =>
                    void patchStyle(s.id, {
                      serviceId: e.target.value || null,
                    })
                  }
                >
                  <option value="">Sem serviço</option>
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className={cn(
                    "rounded-lg px-2 py-1 text-xs",
                    s.isActive
                      ? "text-[var(--bn-muted)]"
                      : "text-amber-300",
                  )}
                  onClick={() =>
                    void patchStyle(s.id, { isActive: !s.isActive })
                  }
                >
                  {s.isActive ? "Desativar" : "Ativar"}
                </button>
              </li>
            ))}
          </ul>

          <div className="space-y-2 rounded-xl border border-dashed border-[var(--bn-border)] p-3">
            <p className="text-sm font-medium">Novo estilo</p>
            <input
              className="w-full rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-3 py-2 text-sm"
              placeholder="Nome (ex.: High fade)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <label className="block text-xs text-[var(--bn-muted)]">
              Overlay
              <select
                className="mt-1 w-full rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-3 py-2 text-sm text-[var(--bn-on)]"
                value={overlayImageUrl}
                onChange={(e) => setOverlayImageUrl(e.target.value)}
              >
                {overlayPresets.map((url) => (
                  <option key={url} value={url}>
                    {url.split("/").pop()}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-[var(--bn-muted)]">
              Serviço (opcional)
              <select
                className="mt-1 w-full rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-3 py-2 text-sm text-[var(--bn-on)]"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
              >
                <option value="">Nenhum</option>
                {services.map((svc) => (
                  <option key={svc.id} value={svc.id}>
                    {svc.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap gap-1.5">
              {VISAGISMO_FACE_SHAPES.filter((s) => s !== "unknown").map(
                (shape) => {
                  const on = shapes.includes(shape);
                  return (
                    <button
                      key={shape}
                      type="button"
                      className={cn(
                        "rounded-full border px-2 py-0.5 text-xs",
                        on
                          ? "border-[var(--bn-primary)] bg-[var(--bn-primary)]/20"
                          : "border-[var(--bn-border)] text-[var(--bn-muted)]",
                      )}
                      onClick={() =>
                        setShapes((prev) =>
                          on
                            ? prev.filter((x) => x !== shape)
                            : [...prev, shape],
                        )
                      }
                    >
                      {VISAGISMO_FACE_SHAPE_LABELS[shape]}
                    </button>
                  );
                },
              )}
            </div>
            <button
              type="button"
              disabled={saving || name.trim().length < 2 || shapes.length === 0}
              onClick={() => void createStyle()}
              className="rounded-xl bg-[var(--bn-primary)] px-3 py-2 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)] disabled:opacity-40"
            >
              {saving ? "Salvando…" : "Adicionar estilo"}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
