"use client";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`. */

import { useEffect, useRef, useState } from "react";

import {
  analyzeFaceFromImage,
  loadImage,
  type FaceAnalysisResult,
} from "@/lib/visagismo-face";
import { paintHairStyleOnPhoto } from "@/lib/visagismo-hair-paint";

type Props = {
  photoUrl: string;
  styleName: string;
  styleSlug: string;
  /** Resultado de try-on GPU/Replicate, se existir — prioridade sobre a simulação local. */
  tryOnImageUrl?: string | null;
  analysis?: FaceAnalysisResult | null;
  className?: string;
  onExportReady?: (dataUrl: string) => void;
};

/**
 * Mostra a foto real do cliente com o corte simulado nos pixels
 * (ou a imagem gerada por try-on IA, quando disponível).
 */
export function VisagismoStylePreview({
  photoUrl,
  styleName,
  styleSlug,
  tryOnImageUrl,
  analysis: analysisProp,
  className,
  onExportReady,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onExportRef = useRef(onExportReady);
  onExportRef.current = onExportReady;
  const [error, setError] = useState("");
  const [drawing, setDrawing] = useState(true);
  const [displayUrl, setDisplayUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function draw() {
      setDrawing(true);
      setError("");
      try {
        if (tryOnImageUrl) {
          if (cancelled) return;
          setDisplayUrl(tryOnImageUrl);
          onExportRef.current?.(tryOnImageUrl);
          return;
        }

        const photo = await loadImage(photoUrl);
        const analysis =
          analysisProp ?? (await analyzeFaceFromImage(photo));
        if (cancelled) return;

        const dataUrl = paintHairStyleOnPhoto(
          photo,
          analysis,
          styleSlug,
          640,
        );

        const canvas = canvasRef.current;
        if (canvas) {
          const img = await loadImage(dataUrl);
          if (cancelled) return;
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext("2d");
          ctx?.drawImage(img, 0, 0);
        }

        setDisplayUrl(null);
        onExportRef.current?.(dataUrl);
      } catch {
        if (!cancelled) setError("Não foi possível montar a simulação.");
      } finally {
        if (!cancelled) setDrawing(false);
      }
    }

    void draw();
    return () => {
      cancelled = true;
    };
  }, [photoUrl, styleSlug, analysisProp, tryOnImageUrl]);

  return (
    <div className={className}>
      <p className="mb-1.5 text-center text-xs font-medium text-[var(--bn-muted)]">
        {styleName}
      </p>
      <div className="relative overflow-hidden rounded-xl border border-[var(--bn-border)] bg-[var(--bn-surface-lowest)]">
        {displayUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displayUrl}
            alt={styleName}
            className="mx-auto block h-auto w-full max-w-full"
          />
        ) : (
          <canvas
            ref={canvasRef}
            className="mx-auto block h-auto w-full max-w-full"
            aria-label={`Simulação ${styleName}`}
          />
        )}
        {drawing ? (
          <p className="absolute inset-0 flex items-center justify-center bg-black/40 text-xs text-white">
            Gerando na foto…
          </p>
        ) : null}
        {error ? (
          <p className="p-3 text-center text-xs text-red-400">{error}</p>
        ) : null}
      </div>
    </div>
  );
}
