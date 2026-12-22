/**
 * VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts`.
 * Análise facial no browser (MediaPipe Face Landmarker).
 * Classifica formato do rosto por razões geométricas dos landmarks.
 */

import type { VisagismoFaceShape } from "@/lib/visagismo-types";

export type FaceLandmarkPoint = { x: number; y: number; z?: number };

export type FaceAnalysisResult = {
  faceShape: VisagismoFaceShape;
  confidence: number;
  /** Bounding box normalizado 0–1 */
  box: { xMin: number; yMin: number; xMax: number; yMax: number };
  /** Pontos úteis para overlay (normalizados) */
  hairline: FaceLandmarkPoint;
  leftTemple: FaceLandmarkPoint;
  rightTemple: FaceLandmarkPoint;
};

type FaceLandmarkerLike = {
  detect: (image: HTMLImageElement | HTMLCanvasElement) => {
    faceLandmarks?: FaceLandmarkPoint[][];
  };
  close?: () => void;
};

let landmarkerPromise: Promise<FaceLandmarkerLike | null> | null = null;

async function loadFaceLandmarker(): Promise<FaceLandmarkerLike | null> {
  if (typeof window === "undefined") return null;
  try {
    const vision = await import("@mediapipe/tasks-vision");
    const { FaceLandmarker, FilesetResolver } = vision;
    const fileset = await FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm",
    );
    const landmarker = await FaceLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath:
          "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.tflite",
        delegate: "GPU",
      },
      runningMode: "IMAGE",
      numFaces: 1,
    });
    return landmarker;
  } catch (error) {
    console.warn("[visagismo] MediaPipe indisponível:", error);
    return null;
  }
}

function getLandmarker() {
  if (!landmarkerPromise) landmarkerPromise = loadFaceLandmarker();
  return landmarkerPromise;
}

function dist(a: FaceLandmarkPoint, b: FaceLandmarkPoint) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

/**
 * Índices aproximados do Face Landmarker (478 pontos):
 * 10 = front top, 152 = chin, 234/454 = cheeks, 127/356 = jaw sides.
 */
function classifyFromLandmarks(
  landmarks: FaceLandmarkPoint[],
): FaceAnalysisResult {
  const forehead = landmarks[10] ?? landmarks[9]!;
  const chin = landmarks[152]!;
  const leftCheek = landmarks[234] ?? landmarks[93]!;
  const rightCheek = landmarks[454] ?? landmarks[323]!;
  const leftJaw = landmarks[172] ?? landmarks[132]!;
  const rightJaw = landmarks[397] ?? landmarks[361]!;

  const faceHeight = dist(forehead, chin);
  const faceWidth = dist(leftCheek, rightCheek);
  const jawWidth = dist(leftJaw, rightJaw);
  const ratio = faceHeight / Math.max(faceWidth, 1e-6);
  const jawRatio = jawWidth / Math.max(faceWidth, 1e-6);

  let faceShape: VisagismoFaceShape = "oval";
  let confidence = 0.55;

  if (ratio > 1.45) {
    faceShape = "oblong";
    confidence = 0.7;
  } else if (ratio < 1.05 && jawRatio > 0.9) {
    faceShape = "round";
    confidence = 0.65;
  } else if (jawRatio > 0.95 && ratio >= 1.05 && ratio <= 1.3) {
    faceShape = "square";
    confidence = 0.65;
  } else if (jawRatio < 0.78) {
    faceShape = "heart";
    confidence = 0.6;
  } else {
    faceShape = "oval";
    confidence = 0.6;
  }

  const xs = landmarks.map((p) => p.x);
  const ys = landmarks.map((p) => p.y);

  return {
    faceShape,
    confidence,
    box: {
      xMin: Math.min(...xs),
      yMin: Math.min(...ys),
      xMax: Math.max(...xs),
      yMax: Math.max(...ys),
    },
    hairline: forehead,
    leftTemple: leftCheek,
    rightTemple: rightCheek,
  };
}

/** Fallback sem MediaPipe: assume oval e caixa central. */
function fallbackAnalysis(): FaceAnalysisResult {
  return {
    faceShape: "oval",
    confidence: 0.2,
    box: { xMin: 0.2, yMin: 0.12, xMax: 0.8, yMax: 0.88 },
    hairline: { x: 0.5, y: 0.18 },
    leftTemple: { x: 0.28, y: 0.35 },
    rightTemple: { x: 0.72, y: 0.35 },
  };
}

export async function analyzeFaceFromImage(
  image: HTMLImageElement | HTMLCanvasElement,
): Promise<FaceAnalysisResult> {
  const landmarker = await getLandmarker();
  if (!landmarker) return fallbackAnalysis();

  try {
    const result = landmarker.detect(image);
    const landmarks = result.faceLandmarks?.[0];
    if (!landmarks || landmarks.length < 200) return fallbackAnalysis();
    return classifyFromLandmarks(landmarks);
  } catch (error) {
    console.warn("[visagismo] detect falhou:", error);
    return fallbackAnalysis();
  }
}

export async function analyzeFaceFromUrl(
  imageUrl: string,
): Promise<FaceAnalysisResult> {
  const img = await loadImage(imageUrl);
  return analyzeFaceFromImage(img);
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Falha ao carregar imagem."));
    img.src = src;
  });
}
