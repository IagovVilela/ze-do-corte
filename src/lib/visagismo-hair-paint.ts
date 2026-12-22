/**
 * VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`.
 * Simula corte na foto real do cliente (canvas 2D + landmarks).
 * Não é GPU/HairFastGAN — altera pixels da própria foto com cor amostrada do cabelo/pele.
 */

import type { FaceAnalysisResult } from "@/lib/visagismo-face";

export type HairPaintStyleSlug =
  | "americano"
  | "low-fade"
  | "mid-fade"
  | "social"
  | "militar"
  | "black-power"
  | string;

type Rgb = { r: number; g: number; b: number };

function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

function sampleAverage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): Rgb {
  const w = Math.max(4, Math.round(size));
  const sx = clamp(Math.round(x - w / 2), 0, ctx.canvas.width - w);
  const sy = clamp(Math.round(y - w / 2), 0, ctx.canvas.height - w);
  const data = ctx.getImageData(sx, sy, w, w).data;
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3] ?? 0;
    if (a < 200) continue;
    r += data[i] ?? 0;
    g += data[i + 1] ?? 0;
    b += data[i + 2] ?? 0;
    n += 1;
  }
  if (n === 0) return { r: 32, g: 28, b: 24 };
  return { r: r / n, g: g / n, b: b / n };
}

function rgb(c: Rgb, a = 1) {
  return `rgba(${Math.round(c.r)},${Math.round(c.g)},${Math.round(c.b)},${a})`;
}

function darken(c: Rgb, factor: number): Rgb {
  return { r: c.r * factor, g: c.g * factor, b: c.b * factor };
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

type Layout = {
  cx: number;
  hairlineY: number;
  faceW: number;
  faceH: number;
  topY: number;
  eyesY: number;
  leftX: number;
  rightX: number;
};

function layoutFromAnalysis(
  analysis: FaceAnalysisResult,
  w: number,
  h: number,
): Layout {
  const { box, hairline, leftTemple, rightTemple } = analysis;
  const faceW = Math.max(40, (box.xMax - box.xMin) * w);
  const faceH = Math.max(50, (box.yMax - box.yMin) * h);
  const cx = ((box.xMin + box.xMax) / 2) * w;
  const hairlineY = hairline.y * h;
  const templeSpan = Math.max(
    faceW * 0.9,
    (rightTemple.x - leftTemple.x) * w,
  );
  return {
    cx,
    hairlineY,
    faceW,
    faceH,
    topY: Math.max(0, hairlineY - faceH * 0.42),
    eyesY: box.yMin * h + faceH * 0.38,
    leftX: cx - templeSpan * 0.55,
    rightX: cx + templeSpan * 0.55,
  };
}

/** Preserva o rosto abaixo da hairline (oval). */
function clipHairRegion(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  sideDrop: number,
) {
  const bottom = L.eyesY + L.faceH * sideDrop;
  ctx.beginPath();
  ctx.moveTo(L.leftX, bottom);
  ctx.bezierCurveTo(
    L.leftX - L.faceW * 0.05,
    L.topY + L.faceH * 0.15,
    L.cx - L.faceW * 0.35,
    L.topY,
    L.cx,
    L.topY,
  );
  ctx.bezierCurveTo(
    L.cx + L.faceW * 0.35,
    L.topY,
    L.rightX + L.faceW * 0.05,
    L.topY + L.faceH * 0.15,
    L.rightX,
    bottom,
  );
  ctx.quadraticCurveTo(L.cx, L.hairlineY + L.faceH * 0.08, L.leftX, bottom);
  ctx.closePath();
  ctx.clip();
}

function paintTopVolume(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  hair: Rgb,
  heightFactor: number,
  widthFactor: number,
) {
  const rx = L.faceW * 0.48 * widthFactor;
  const ry = L.faceH * 0.32 * heightFactor;
  const cy = L.hairlineY - ry * 0.55;
  const grad = ctx.createRadialGradient(L.cx, cy, 4, L.cx, cy, rx);
  grad.addColorStop(0, rgb(darken(hair, 0.55), 0.95));
  grad.addColorStop(0.55, rgb(darken(hair, 0.75), 0.88));
  grad.addColorStop(1, rgb(hair, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(L.cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();

  // Textura: fiapos
  ctx.save();
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 28; i++) {
    const t = i / 28;
    const x = L.cx + (t - 0.5) * rx * 1.7;
    const y0 = cy - ry * (0.2 + Math.random() * 0.5);
    const y1 = L.hairlineY + L.faceH * 0.02;
    ctx.strokeStyle = rgb(darken(hair, 0.4 + Math.random() * 0.4), 0.7);
    ctx.lineWidth = 1.2 + Math.random() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y0);
    ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 8, (y0 + y1) / 2, x, y1);
    ctx.stroke();
  }
  ctx.restore();
}

function paintFadeSides(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  hair: Rgb,
  skin: Rgb,
  /** 0 = fade mais baixo (low), 1 = fade alto (mid/high) */
  fadeStart: number,
) {
  const sideTop = L.hairlineY + L.faceH * (0.02 + fadeStart * 0.12);
  const sideBottom = L.eyesY + L.faceH * (0.22 + (1 - fadeStart) * 0.18);

  for (const side of [-1, 1] as const) {
    const x0 = side === -1 ? L.leftX : L.rightX;
    const inward = side === -1 ? L.faceW * 0.22 : -L.faceW * 0.22;
    const grad = ctx.createLinearGradient(x0, sideTop, x0 + inward, sideBottom);
    grad.addColorStop(0, rgb(darken(hair, 0.7), 0.85));
    grad.addColorStop(0.35, rgb(mix(hair, skin, 0.35), 0.55));
    grad.addColorStop(0.7, rgb(mix(hair, skin, 0.75), 0.28));
    grad.addColorStop(1, rgb(skin, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x0, sideTop);
    ctx.quadraticCurveTo(
      x0 + inward * 0.3,
      (sideTop + sideBottom) / 2,
      x0 + inward * 0.15,
      sideBottom,
    );
    ctx.lineTo(x0 - inward * 0.35, sideBottom);
    ctx.quadraticCurveTo(x0 - inward * 0.1, sideTop + 10, x0, sideTop);
    ctx.fill();
  }
}

function paintBuzz(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  hair: Rgb,
  skin: Rgb,
) {
  const short = mix(hair, skin, 0.55);
  const grad = ctx.createRadialGradient(
    L.cx,
    L.hairlineY - L.faceH * 0.08,
    2,
    L.cx,
    L.hairlineY,
    L.faceW * 0.5,
  );
  grad.addColorStop(0, rgb(short, 0.75));
  grad.addColorStop(0.7, rgb(mix(short, skin, 0.4), 0.45));
  grad.addColorStop(1, rgb(skin, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(
    L.cx,
    L.hairlineY - L.faceH * 0.05,
    L.faceW * 0.48,
    L.faceH * 0.22,
    0,
    0,
    Math.PI * 2,
  );
  ctx.fill();
}

function paintAfro(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  hair: Rgb,
) {
  const dark = darken(hair, 0.45);
  const r = L.faceW * 0.72;
  const cy = L.hairlineY - L.faceH * 0.08;
  const grad = ctx.createRadialGradient(L.cx, cy, r * 0.2, L.cx, cy, r);
  grad.addColorStop(0, rgb(dark, 0.95));
  grad.addColorStop(0.7, rgb(darken(hair, 0.65), 0.9));
  grad.addColorStop(1, rgb(hair, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(L.cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 40; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * r * 0.85;
    const x = L.cx + Math.cos(ang) * dist;
    const y = cy + Math.sin(ang) * dist * 0.85;
    ctx.fillStyle = rgb(darken(hair, 0.3 + Math.random() * 0.5), 0.8);
    ctx.beginPath();
    ctx.arc(x, y, 3 + Math.random() * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function paintQuiff(
  ctx: CanvasRenderingContext2D,
  L: Layout,
  hair: Rgb,
) {
  ctx.save();
  ctx.translate(L.cx - L.faceW * 0.05, L.hairlineY - L.faceH * 0.12);
  ctx.rotate(-0.25);
  const grad = ctx.createLinearGradient(0, -L.faceH * 0.28, 0, L.faceH * 0.1);
  grad.addColorStop(0, rgb(darken(hair, 0.4), 0.9));
  grad.addColorStop(1, rgb(hair, 0.15));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-L.faceW * 0.08, 0);
  ctx.bezierCurveTo(
    -L.faceW * 0.05,
    -L.faceH * 0.32,
    L.faceW * 0.2,
    -L.faceH * 0.35,
    L.faceW * 0.22,
    -L.faceH * 0.05,
  );
  ctx.quadraticCurveTo(L.faceW * 0.05, L.faceH * 0.05, -L.faceW * 0.08, 0);
  ctx.fill();
  ctx.restore();
}

/**
 * Desenha a foto e aplica o estilo de corte na região do cabelo.
 * Retorna dataURL JPEG.
 */
export function paintHairStyleOnPhoto(
  photo: HTMLImageElement,
  analysis: FaceAnalysisResult,
  styleSlug: HairPaintStyleSlug,
  maxWidth = 640,
): string {
  const scale = Math.min(1, maxWidth / (photo.naturalWidth || maxWidth));
  const w = Math.round((photo.naturalWidth || maxWidth) * scale);
  const h = Math.round((photo.naturalHeight || 800) * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return photo.src;

  ctx.drawImage(photo, 0, 0, w, h);
  const L = layoutFromAnalysis(analysis, w, h);

  const hair = sampleAverage(
    ctx,
    L.cx,
    Math.max(4, L.hairlineY - L.faceH * 0.12),
    L.faceW * 0.2,
  );
  const skin = sampleAverage(
    ctx,
    L.cx,
    L.eyesY + L.faceH * 0.15,
    L.faceW * 0.12,
  );

  ctx.save();
  clipHairRegion(ctx, L, styleSlug === "black-power" ? 0.12 : 0.08);
  ctx.globalCompositeOperation = "source-over";

  switch (styleSlug) {
    case "low-fade":
      paintTopVolume(ctx, L, hair, 0.95, 1.05);
      paintFadeSides(ctx, L, hair, skin, 0.15);
      break;
    case "mid-fade":
      paintTopVolume(ctx, L, hair, 0.85, 0.95);
      paintFadeSides(ctx, L, hair, skin, 0.55);
      break;
    case "americano":
      paintTopVolume(ctx, L, hair, 1.15, 0.9);
      paintQuiff(ctx, L, hair);
      paintFadeSides(ctx, L, hair, skin, 0.4);
      break;
    case "social":
      paintTopVolume(ctx, L, hair, 0.9, 1.1);
      paintFadeSides(ctx, L, hair, skin, 0.25);
      break;
    case "militar":
      paintBuzz(ctx, L, hair, skin);
      paintFadeSides(ctx, L, mix(hair, skin, 0.4), skin, 0.7);
      break;
    case "black-power":
      paintAfro(ctx, L, darken(hair, 0.85));
      break;
    default:
      paintTopVolume(ctx, L, hair, 0.95, 1);
      paintFadeSides(ctx, L, hair, skin, 0.3);
      break;
  }

  ctx.restore();

  return canvas.toDataURL("image/jpeg", 0.92);
}
