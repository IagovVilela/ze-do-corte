"use client";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`. */

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import { VisagismoStylePreview } from "@/components/visagismo-style-preview";
import { formatBrPhoneNational } from "@/lib/br-input-masks";
import { phoneToWhatsAppHref } from "@/lib/phone-to-whatsapp-link";
import { composeSideBySideDataUrl } from "@/lib/visagismo-compose";
import {
  analyzeFaceFromUrl,
  type FaceAnalysisResult,
} from "@/lib/visagismo-face";
import {
  VISAGISMO_FACE_SHAPE_LABELS,
  VISAGISMO_FACE_SHAPES,
  VISAGISMO_PHOTO_ANGLES,
  type VisagismoFaceShape,
} from "@/lib/visagismo-types";
import { cn } from "@/lib/utils";

export type VisagismoStyleOption = {
  id: string;
  name: string;
  slug: string;
  serviceId?: string | null;
  overlayImageUrl: string;
  referenceImageUrl?: string | null;
  suitableFaceShapes: string[];
};

export type VisagismoSessionSummary = {
  id: string;
  clientName: string;
  phoneKey: string;
  notes: string | null;
  faceShape: string;
  consentAt: string | null;
  publicToken: string;
  publicPath: string;
  createdAt: string;
  photos: { id: string; angle: string; imageUrl: string }[];
  comparisons: {
    id: string;
    styleAId: string;
    styleBId: string;
    styleAName: string;
    styleBName: string;
    resultImageUrl: string | null;
    chosenStyleId: string | null;
    sentAt: string | null;
  }[];
  tryOnJobs?: {
    id: string;
    styleId: string;
    styleName: string;
    status: string;
    provider?: string;
    resultImageUrl: string | null;
    errorMessage: string | null;
  }[];
};

function isNeuralTryOnProvider(provider?: string) {
  return provider === "replicate" || provider === "http";
}

function neuralResultUrl(
  job:
    | {
        status: string;
        resultImageUrl: string | null;
        provider?: string;
      }
    | undefined,
) {
  if (!job || job.status !== "SUCCEEDED") return null;
  if (!isNeuralTryOnProvider(job.provider)) return null;
  return job.resultImageUrl;
}

type Step = 1 | 2 | 3 | 4 | 5 | 6;

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved: (session: VisagismoSessionSummary) => void;
  styles: VisagismoStyleOption[];
  /** Retomar consulta existente (pula passo 1). */
  resumeSession?: VisagismoSessionSummary | null;
};

export function AdminVisagismoWizard({
  open,
  onClose,
  onSaved,
  styles,
  resumeSession,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [panelTheme, setPanelTheme] = useState<"light" | "dark">("dark");
  const [step, setStep] = useState<Step>(1);
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [consent, setConsent] = useState(false);
  const [session, setSession] = useState<VisagismoSessionSummary | null>(null);
  const [faceShape, setFaceShape] = useState<VisagismoFaceShape>("unknown");
  const [analysis, setAnalysis] = useState<FaceAnalysisResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [styleAId, setStyleAId] = useState("");
  const [styleBId, setStyleBId] = useState("");
  const [chosenStyleId, setChosenStyleId] = useState<string | null>(null);
  const [previewAUrl, setPreviewAUrl] = useState<string | null>(null);
  const [previewBUrl, setPreviewBUrl] = useState<string | null>(null);
  const [sendChannel, setSendChannel] = useState<string | null>(null);
  const [tryOnBusyStyleId, setTryOnBusyStyleId] = useState<string | null>(null);
  const [tryOnResults, setTryOnResults] = useState<
    Record<
      string,
      {
        status: string;
        resultImageUrl: string | null;
        error: string | null;
        provider?: string;
      }
    >
  >({});
  const [uploadingAngle, setUploadingAngle] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    const root = document.querySelector(".brand-onyx");
    const themeAttr = root?.getAttribute("data-theme");
    setPanelTheme(themeAttr === "light" ? "light" : "dark");
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setError("");
    if (resumeSession) {
      setSession(resumeSession);
      setClientName(resumeSession.clientName);
      setClientPhone(formatBrPhoneNational(resumeSession.phoneKey));
      setNotes(resumeSession.notes ?? "");
      setConsent(Boolean(resumeSession.consentAt));
      setFaceShape(
        (VISAGISMO_FACE_SHAPES.includes(
          resumeSession.faceShape as VisagismoFaceShape,
        )
          ? resumeSession.faceShape
          : "unknown") as VisagismoFaceShape,
      );
      const hasFront = resumeSession.photos.some((p) => p.angle === "FRONT");
      setStep(hasFront ? 3 : 2);
      setStyleAId("");
      setStyleBId("");
      setChosenStyleId(null);
      setAnalysis(null);
    } else {
      setSession(null);
      setClientName("");
      setClientPhone("");
      setNotes("");
      setConsent(false);
      setFaceShape("unknown");
      setAnalysis(null);
      setStyleAId("");
      setStyleBId("");
      setChosenStyleId(null);
      setTryOnResults({});
      setTryOnBusyStyleId(null);
      setStep(1);
    }
  }, [open, resumeSession]);

  useEffect(() => {
    if (!session?.tryOnJobs?.length) return;
    const next: typeof tryOnResults = {};
    for (const j of session.tryOnJobs) {
      next[j.styleId] = {
        status: j.status,
        resultImageUrl: j.resultImageUrl,
        error: j.errorMessage,
        provider: j.provider,
      };
    }
    setTryOnResults((prev) => ({ ...prev, ...next }));
  }, [session?.tryOnJobs]);

  const frontPhoto = useMemo(
    () => session?.photos.find((p) => p.angle === "FRONT") ?? null,
    [session],
  );

  const filteredStyles = useMemo(() => {
    if (faceShape === "unknown") return styles;
    const match = styles.filter(
      (s) =>
        s.suitableFaceShapes.length === 0 ||
        s.suitableFaceShapes.includes(faceShape),
    );
    return match.length >= 2 ? match : styles;
  }, [styles, faceShape]);

  const styleA = filteredStyles.find((s) => s.id === styleAId) ?? null;
  const styleB = filteredStyles.find((s) => s.id === styleBId) ?? null;

  const runAnalysis = useCallback(async (photoUrl: string) => {
    setAnalyzing(true);
    setError("");
    try {
      const result = await analyzeFaceFromUrl(photoUrl);
      setAnalysis(result);
      setFaceShape(result.faceShape);
      return result;
    } catch {
      setError("Não foi possível analisar o rosto. Defina o formato manualmente.");
      setFaceShape("oval");
      return null;
    } finally {
      setAnalyzing(false);
    }
  }, []);

  async function createSession() {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/visagismo/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: clientName.trim(),
          clientPhone,
          notes: notes.trim() || null,
          consent,
        }),
      });
      const data = (await res.json()) as {
        message?: string;
        session?: VisagismoSessionSummary;
      };
      if (!res.ok || !data.session) {
        setError(data.message ?? "Não foi possível criar a consulta.");
        return;
      }
      setSession(data.session);
      onSaved(data.session);
      setStep(2);
    } catch {
      setError("Erro de rede. Tente de novo.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(angle: string, file: File) {
    if (!session) return;
    setUploadingAngle(angle);
    setError("");
    try {
      const form = new FormData();
      form.set("angle", angle);
      form.set("file", file);
      const res = await fetch(
        `/api/admin/visagismo/sessions/${session.id}/photos`,
        { method: "POST", body: form },
      );
      const data = (await res.json()) as {
        message?: string;
        session?: VisagismoSessionSummary;
      };
      if (!res.ok || !data.session) {
        setError(data.message ?? "Falha no upload da foto.");
        return;
      }
      setSession(data.session);
      onSaved(data.session);
      if (angle === "FRONT") {
        const front = data.session.photos.find((p) => p.angle === "FRONT");
        if (front) await runAnalysis(front.imageUrl);
      }
    } catch {
      setError("Erro de rede no upload.");
    } finally {
      setUploadingAngle(null);
    }
  }

  async function saveFaceShapeAndContinue() {
    if (!session) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/admin/visagismo/sessions/${session.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ faceShape }),
      });
      const data = (await res.json()) as {
        message?: string;
        session?: VisagismoSessionSummary;
      };
      if (!res.ok || !data.session) {
        setError(data.message ?? "Não foi possível salvar o formato.");
        return;
      }
      setSession(data.session);
      onSaved(data.session);
      setStep(4);
    } catch {
      setError("Erro de rede.");
    } finally {
      setSaving(false);
    }
  }

  async function pollTryOnJob(jobId: string, styleId: string) {
    for (let i = 0; i < 60; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const res = await fetch(`/api/admin/visagismo/jobs/${jobId}`);
      const data = (await res.json()) as {
        job?: {
          status: string;
          provider?: string;
          resultImageUrl: string | null;
          errorMessage: string | null;
        };
      };
      if (!res.ok || !data.job) continue;
      setTryOnResults((prev) => ({
        ...prev,
        [styleId]: {
          status: data.job!.status,
          resultImageUrl: data.job!.resultImageUrl,
          error: data.job!.errorMessage,
          provider: data.job!.provider,
        },
      }));
      if (
        data.job.status === "SUCCEEDED" ||
        data.job.status === "FAILED" ||
        data.job.status === "CANCELLED"
      ) {
        return;
      }
    }
  }

  async function enqueueTryOn(styleId: string) {
    if (!session) return;
    setTryOnBusyStyleId(styleId);
    setError("");
    setTryOnResults((prev) => ({
      ...prev,
      [styleId]: { status: "QUEUED", resultImageUrl: null, error: null },
    }));
    try {
      const res = await fetch(
        `/api/admin/visagismo/sessions/${session.id}/try-on`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ styleId }),
        },
      );
      const data = (await res.json()) as {
        message?: string;
        job?: {
          id: string;
          status: string;
          provider?: string;
          resultImageUrl: string | null;
          errorMessage: string | null;
        };
      };
      if (!res.ok || !data.job) {
        setError(data.message ?? "Não foi possível enfileirar o try-on.");
        setTryOnResults((prev) => ({
          ...prev,
          [styleId]: {
            status: "FAILED",
            resultImageUrl: null,
            error: data.message ?? "Falha",
          },
        }));
        return;
      }
      setTryOnResults((prev) => ({
        ...prev,
        [styleId]: {
          status: data.job!.status,
          resultImageUrl: data.job!.resultImageUrl,
          error: data.job!.errorMessage,
          provider: data.job!.provider,
        },
      }));
      if (
        data.job.status === "QUEUED" ||
        data.job.status === "RUNNING"
      ) {
        await pollTryOnJob(data.job.id, styleId);
      } else if (
        data.job.status === "SUCCEEDED" &&
        !isNeuralTryOnProvider(data.job.provider)
      ) {
        setError(
          "IA neural não configurada (REPLICATE_API_TOKEN ou worker GPU). A simulação local na foto já está no comparativo.",
        );
      }
    } catch {
      setError("Erro de rede no try-on.");
    } finally {
      setTryOnBusyStyleId(null);
    }
  }

  async function sendWhatsApp() {
    if (!session || !styleAId || !styleBId || !styleA || !styleB) return;
    setSaving(true);
    setError("");
    setSendChannel(null);
    try {
      const chosen = chosenStyleId ?? styleA.id;
      let resultDataUrl: string | undefined;
      if (previewAUrl && previewBUrl) {
        try {
          resultDataUrl = await composeSideBySideDataUrl(
            previewAUrl,
            previewBUrl,
            { left: styleA.name, right: styleB.name },
          );
        } catch {
          /* segue sem imagem composta */
        }
      }

      const res = await fetch(
        `/api/admin/visagismo/sessions/${session.id}/send`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            styleAId,
            styleBId,
            chosenStyleId: chosen,
            resultDataUrl,
            preferCloudApi: true,
          }),
        },
      );
      const data = (await res.json()) as {
        message?: string;
        session?: VisagismoSessionSummary;
        text?: string;
        publicPath?: string;
        cloudApi?: { ok: boolean; channel?: string; error?: string };
      };
      if (!res.ok || !data.session) {
        setError(data.message ?? "Não foi possível registrar o envio.");
        return;
      }
      setSession(data.session);
      onSaved(data.session);

      if (data.cloudApi?.ok) {
        setSendChannel("WhatsApp Cloud API");
      } else {
        setSendChannel(
          data.cloudApi?.error
            ? `wa.me (Cloud API: ${data.cloudApi.error})`
            : "wa.me",
        );
        const href = phoneToWhatsAppHref(
          clientPhone || session.phoneKey,
          data.text ?? "",
        );
        if (href) window.open(href, "_blank", "noopener,noreferrer");
      }
      setStep(6);
    } catch {
      setError("Erro de rede ao enviar.");
    } finally {
      setSaving(false);
    }
  }

  if (!open || !mounted) return null;

  const stepLabel =
    step === 1
      ? "Ficha e consentimento"
      : step === 2
        ? "Fotos"
        : step === 3
          ? "Formato do rosto"
          : step === 4
            ? "Escolher estilos"
            : step === 5
              ? "Comparar"
              : "Enviado";

  return createPortal(
    <div
      className="brand-onyx fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-4"
      data-theme={panelTheme}
    >
      <button
        type="button"
        className="absolute inset-0 bg-black/75"
        aria-label="Fechar"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="visagismo-title"
        className="relative z-10 flex max-h-[min(94vh,820px)] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-[var(--bn-border)] bg-[var(--bn-surface-elevated)] text-[var(--bn-on)] shadow-2xl sm:rounded-2xl"
        style={{ backgroundColor: "var(--bn-surface-elevated)" }}
      >
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--bn-border)] px-4 py-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--bn-muted)]">
              Visagismo · passo {step}/6
            </p>
            <h2
              id="visagismo-title"
              className="text-lg font-semibold text-[var(--bn-on)]"
            >
              {stepLabel}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-[var(--bn-muted)] hover:bg-[var(--bn-elevated)]"
          >
            Fechar
          </button>
        </div>

        <div
          className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3"
          style={{ backgroundColor: "var(--bn-surface-elevated)" }}
        >
          {error ? (
            <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
              {error}
            </p>
          ) : null}

          {step === 1 ? (
            <div className="space-y-3">
              <label className="block text-sm">
                <span className="font-medium">Nome do cliente</span>
                <input
                  className="mt-1 w-full rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-3 py-2.5 outline-none ring-[var(--bn-primary)] focus:ring-2"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Nome completo"
                  autoFocus
                />
              </label>
              <label className="block text-sm">
                <span className="font-medium">Telefone (WhatsApp)</span>
                <input
                  className="mt-1 w-full rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-3 py-2.5 outline-none ring-[var(--bn-primary)] focus:ring-2"
                  value={clientPhone}
                  onChange={(e) =>
                    setClientPhone(formatBrPhoneNational(e.target.value))
                  }
                  placeholder="(11) 99999-9999"
                  inputMode="tel"
                />
              </label>
              <label className="block text-sm">
                <span className="text-[var(--bn-muted)]">Observações</span>
                <textarea
                  className="mt-1 w-full rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] px-3 py-2.5 outline-none ring-[var(--bn-primary)] focus:ring-2"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Preferências, restrições…"
                />
              </label>
              <label className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  Cliente autorizou o uso das fotos só para esta consulta de
                  visagismo e envio das sugestões no WhatsApp.
                </span>
              </label>
            </div>
          ) : null}

          {step === 2 && session ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--bn-muted)]">
                Foto de frente é obrigatória. Os outros ângulos ajudam na
                conversa, mas são opcionais.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                {VISAGISMO_PHOTO_ANGLES.map((angle) => {
                  const existing = session.photos.find(
                    (p) => p.angle === angle.id,
                  );
                  return (
                    <label
                      key={angle.id}
                      className="block cursor-pointer rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)] p-3"
                    >
                      <span className="text-sm font-medium">{angle.label}</span>
                      {existing ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={existing.imageUrl}
                          alt={angle.label}
                          className="mt-2 h-28 w-full rounded-lg object-cover"
                        />
                      ) : (
                        <p className="mt-2 text-xs text-[var(--bn-muted)]">
                          Toque para enviar ou tirar foto
                        </p>
                      )}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        capture="user"
                        className="mt-2 block w-full text-xs"
                        disabled={uploadingAngle === angle.id}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadPhoto(angle.id, file);
                          e.target.value = "";
                        }}
                      />
                      {uploadingAngle === angle.id ? (
                        <p className="mt-1 text-xs text-[var(--bn-muted)]">
                          Enviando…
                        </p>
                      ) : null}
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="space-y-3">
              {frontPhoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={frontPhoto.imageUrl}
                  alt="Frente"
                  className="mx-auto h-40 rounded-xl object-cover"
                />
              ) : null}
              <p className="text-sm text-[var(--bn-muted)]">
                {analyzing
                  ? "Analisando formato com MediaPipe…"
                  : analysis
                    ? `Sugestão automática: ${VISAGISMO_FACE_SHAPE_LABELS[analysis.faceShape]} (confiança ~${Math.round(analysis.confidence * 100)}%). Você pode ajustar.`
                    : "Defina o formato do rosto (ajuste manual sempre permitido)."}
              </p>
              <div className="flex flex-wrap gap-2">
                {VISAGISMO_FACE_SHAPES.filter((s) => s !== "unknown").map(
                  (shape) => (
                    <button
                      key={shape}
                      type="button"
                      onClick={() => setFaceShape(shape)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm",
                        faceShape === shape
                          ? "border-[var(--bn-primary)] bg-[var(--bn-primary)]/20 text-[var(--bn-on)]"
                          : "border-[var(--bn-border)] text-[var(--bn-muted)]",
                      )}
                    >
                      {VISAGISMO_FACE_SHAPE_LABELS[shape]}
                    </button>
                  ),
                )}
              </div>
              {frontPhoto ? (
                <button
                  type="button"
                  className="text-sm text-[var(--bn-primary)] underline"
                  onClick={() => void runAnalysis(frontPhoto.imageUrl)}
                  disabled={analyzing}
                >
                  Reanalisar foto
                </button>
              ) : null}
            </div>
          ) : null}

          {step === 4 ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--bn-muted)]">
                Escolha dois estilos para comparar
                {faceShape !== "unknown"
                  ? ` (priorizando formato ${VISAGISMO_FACE_SHAPE_LABELS[faceShape]})`
                  : ""}
                .
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {filteredStyles.map((style) => {
                  const selected =
                    style.id === styleAId || style.id === styleBId;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => {
                        if (style.id === styleAId) {
                          setStyleAId("");
                          return;
                        }
                        if (style.id === styleBId) {
                          setStyleBId("");
                          return;
                        }
                        if (!styleAId) setStyleAId(style.id);
                        else if (!styleBId) setStyleBId(style.id);
                        else {
                          setStyleAId(styleBId);
                          setStyleBId(style.id);
                        }
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border px-3 py-2 text-left",
                        selected
                          ? "border-[var(--bn-primary)] bg-[var(--bn-primary)]/15"
                          : "border-[var(--bn-border)]",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          style.referenceImageUrl || style.overlayImageUrl
                        }
                        alt=""
                        className="h-12 w-12 rounded-lg bg-[var(--bn-surface-lowest)] object-cover"
                      />
                      <span className="text-sm font-medium">{style.name}</span>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[var(--bn-muted)]">
                Selecionados:{" "}
                {styleA?.name ?? "—"} · {styleB?.name ?? "—"}
              </p>
            </div>
          ) : null}

          {step === 5 && frontPhoto && styleA && styleB ? (
            <div className="space-y-4">
              <p className="text-sm text-[var(--bn-muted)]">
                Simulação na foto real do cliente. Para troca neural de cabelo
                (HairFastGAN), configure Replicate ou worker GPU.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                <VisagismoStylePreview
                  photoUrl={frontPhoto.imageUrl}
                  styleSlug={styleA.slug}
                  styleName={styleA.name}
                  analysis={analysis}
                  tryOnImageUrl={neuralResultUrl(tryOnResults[styleA.id])}
                  onExportReady={setPreviewAUrl}
                />
                <VisagismoStylePreview
                  photoUrl={frontPhoto.imageUrl}
                  styleSlug={styleB.slug}
                  styleName={styleB.name}
                  analysis={analysis}
                  tryOnImageUrl={neuralResultUrl(tryOnResults[styleB.id])}
                  onExportReady={setPreviewBUrl}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[styleA, styleB].map((s) => {
                  const job = tryOnResults[s.id];
                  const busy =
                    tryOnBusyStyleId === s.id ||
                    job?.status === "QUEUED" ||
                    job?.status === "RUNNING";
                  return (
                    <button
                      key={`tryon-${s.id}`}
                      type="button"
                      disabled={busy}
                      onClick={() => void enqueueTryOn(s.id)}
                      className="rounded-lg border border-[var(--bn-border)] px-3 py-1.5 text-xs disabled:opacity-40"
                    >
                      {busy
                        ? `IA · ${s.name}…`
                        : job?.status === "SUCCEEDED"
                          ? `Refazer IA · ${s.name}`
                          : `Melhorar com IA · ${s.name}`}
                    </button>
                  );
                })}
              </div>
              {(tryOnResults[styleA.id]?.error ||
                tryOnResults[styleB.id]?.error) && (
                <p className="text-xs text-red-400">
                  {tryOnResults[styleA.id]?.error ||
                    tryOnResults[styleB.id]?.error}
                </p>
              )}

              <div className="space-y-2">
                <p className="text-sm font-medium">Qual o cliente prefere?</p>
                <div className="flex flex-wrap gap-2">
                  {[styleA, styleB].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setChosenStyleId(s.id)}
                      className={cn(
                        "rounded-full border px-3 py-1.5 text-sm",
                        chosenStyleId === s.id
                          ? "border-[var(--bn-primary)] bg-[var(--bn-primary)]/20"
                          : "border-[var(--bn-border)]",
                      )}
                    >
                      {s.name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {step === 6 ? (
            <div className="space-y-3 text-sm">
              <p className="font-medium text-[var(--bn-on)]">
                Comparação registrada
                {sendChannel ? ` · envio via ${sendChannel}` : ""}.
              </p>
              {session?.publicPath ? (
                <p className="break-all text-[var(--bn-muted)]">
                  Link do cliente:{" "}
                  <a
                    className="text-[var(--bn-primary)] underline"
                    href={session.publicPath}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {session.publicPath}
                  </a>
                </p>
              ) : null}
              <p className="text-[var(--bn-muted)]">
                Se a Cloud API não estiver ligada, o WhatsApp Web/app abre com o
                texto pronto (wa.me).
              </p>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--bn-border)] px-4 py-3">
          <button
            type="button"
            className="rounded-xl px-3 py-2 text-sm text-[var(--bn-muted)] hover:bg-[var(--bn-elevated)]"
            onClick={() => {
              if (step === 1 || step === 6) onClose();
              else setStep((s) => (s > 1 ? ((s - 1) as Step) : s));
            }}
          >
            {step === 1 || step === 6 ? "Fechar" : "Voltar"}
          </button>

          {step === 1 ? (
            <button
              type="button"
              disabled={
                saving ||
                clientName.trim().length < 2 ||
                clientPhone.replace(/\D/g, "").length < 10 ||
                !consent
              }
              onClick={() => void createSession()}
              className="rounded-xl bg-[var(--bn-primary)] px-4 py-2 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)] disabled:opacity-40"
            >
              {saving ? "Salvando…" : "Continuar"}
            </button>
          ) : null}

          {step === 2 ? (
            <button
              type="button"
              disabled={!frontPhoto || analyzing}
              onClick={() => {
                if (frontPhoto && !analysis) {
                  void runAnalysis(frontPhoto.imageUrl).then(() => setStep(3));
                } else setStep(3);
              }}
              className="rounded-xl bg-[var(--bn-primary)] px-4 py-2 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)] disabled:opacity-40"
            >
              Analisar rosto
            </button>
          ) : null}

          {step === 3 ? (
            <button
              type="button"
              disabled={saving || faceShape === "unknown" || analyzing}
              onClick={() => void saveFaceShapeAndContinue()}
              className="rounded-xl bg-[var(--bn-primary)] px-4 py-2 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)] disabled:opacity-40"
            >
              {saving ? "Salvando…" : "Escolher estilos"}
            </button>
          ) : null}

          {step === 4 ? (
            <button
              type="button"
              disabled={!styleAId || !styleBId || styleAId === styleBId}
              onClick={() => setStep(5)}
              className="rounded-xl bg-[var(--bn-primary)] px-4 py-2 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)] disabled:opacity-40"
            >
              Comparar
            </button>
          ) : null}

          {step === 5 ? (
            <button
              type="button"
              disabled={saving || !styleAId || !styleBId}
              onClick={() => void sendWhatsApp()}
              className="rounded-xl bg-[var(--bn-primary)] px-4 py-2 text-sm font-semibold text-[var(--bn-on-primary,#0a0a0a)] disabled:opacity-40"
            >
              {saving ? "Abrindo…" : "Enviar no WhatsApp"}
            </button>
          ) : null}

          {step === 6 ? (
            <button
              type="button"
              onClick={() => void sendWhatsApp()}
              className="rounded-xl border border-[var(--bn-border)] px-4 py-2 text-sm"
            >
              Abrir WhatsApp de novo
            </button>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
