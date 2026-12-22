/**
 * VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`.
 * Monta JPEG lado a lado a partir de duas dataURLs (previews de overlay).
 * Só browser.
 */
export async function composeSideBySideDataUrl(
  leftDataUrl: string,
  rightDataUrl: string,
  labels?: { left: string; right: string },
): Promise<string> {
  const [left, right] = await Promise.all([
    loadImage(leftDataUrl),
    loadImage(rightDataUrl),
  ]);
  const gap = 12;
  const labelH = labels ? 36 : 0;
  const h = Math.max(left.naturalHeight, right.naturalHeight);
  const scaleL = h / left.naturalHeight;
  const scaleR = h / right.naturalHeight;
  const wL = Math.round(left.naturalWidth * scaleL);
  const wR = Math.round(right.naturalWidth * scaleR);
  const canvas = document.createElement("canvas");
  canvas.width = wL + gap + wR;
  canvas.height = h + labelH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  ctx.fillStyle = "#0c0c0e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (labels) {
    ctx.fillStyle = "#f5f5f5";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.fillText(labels.left, 8, 24);
    ctx.fillText(labels.right, wL + gap + 8, 24);
  }
  ctx.drawImage(left, 0, labelH, wL, h);
  ctx.drawImage(right, wL + gap, labelH, wR, h);
  return canvas.toDataURL("image/jpeg", 0.9);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Falha ao carregar preview."));
    img.src = src;
  });
}
