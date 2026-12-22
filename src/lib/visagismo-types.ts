/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts` e `docs/visagismo.md`. */
export const VISAGISMO_FACE_SHAPES = [
  "oval",
  "round",
  "square",
  "heart",
  "oblong",
  "unknown",
] as const;

export type VisagismoFaceShape = (typeof VISAGISMO_FACE_SHAPES)[number];

export const VISAGISMO_FACE_SHAPE_LABELS: Record<VisagismoFaceShape, string> = {
  oval: "Oval",
  round: "Redondo",
  square: "Quadrado",
  heart: "Coração",
  oblong: "Alongado",
  unknown: "Não definido",
};

export const VISAGISMO_PHOTO_ANGLES = [
  { id: "FRONT" as const, label: "Frente (obrigatória)" },
  { id: "THREE_QUARTER" as const, label: "¾ (opcional)" },
  { id: "PROFILE_L" as const, label: "Perfil esquerdo" },
  { id: "PROFILE_R" as const, label: "Perfil direito" },
];
