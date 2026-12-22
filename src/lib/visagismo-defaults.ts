import "server-only";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts` e `docs/visagismo.md`. */

import { prisma } from "@/lib/prisma";

/**
 * Referências fotográficas (Unsplash) para try-on neural (Replicate/HairFastGAN).
 * A simulação local no browser usa a foto do cliente + slug do estilo.
 */
const DEFAULT_STYLES: {
  name: string;
  slug: string;
  overlayImageUrl: string;
  referenceImageUrl: string;
  suitableFaceShapes: string[];
  sortOrder: number;
}[] = [
  {
    name: "Americano",
    slug: "americano",
    overlayImageUrl: "/visagismo/overlays/americano.svg",
    referenceImageUrl:
      "https://images.unsplash.com/photo-1621605815971-fbc98d665033?w=800&q=80",
    suitableFaceShapes: ["oval", "square", "oblong"],
    sortOrder: 1,
  },
  {
    name: "Low fade",
    slug: "low-fade",
    overlayImageUrl: "/visagismo/overlays/low-fade.svg",
    referenceImageUrl:
      "https://images.unsplash.com/photo-1599351431202-1e0f0137899a?w=800&q=80",
    suitableFaceShapes: ["oval", "round", "heart"],
    sortOrder: 2,
  },
  {
    name: "Mid fade",
    slug: "mid-fade",
    overlayImageUrl: "/visagismo/overlays/mid-fade.svg",
    referenceImageUrl:
      "https://images.unsplash.com/photo-1503951914875-452162b0f3f1?w=800&q=80",
    suitableFaceShapes: ["oval", "square", "oblong"],
    sortOrder: 3,
  },
  {
    name: "Social",
    slug: "social",
    overlayImageUrl: "/visagismo/overlays/social.svg",
    referenceImageUrl:
      "https://images.unsplash.com/photo-1622286342621-4bd786c244b9?w=800&q=80",
    suitableFaceShapes: ["oval", "round", "heart", "square", "oblong"],
    sortOrder: 4,
  },
  {
    name: "Militar",
    slug: "militar",
    overlayImageUrl: "/visagismo/overlays/militar.svg",
    referenceImageUrl:
      "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&q=80",
    suitableFaceShapes: ["oval", "square", "oblong"],
    sortOrder: 5,
  },
  {
    name: "Black power",
    slug: "black-power",
    overlayImageUrl: "/visagismo/overlays/black-power.svg",
    referenceImageUrl:
      "https://images.unsplash.com/photo-1531384441138-2736e62e0919?w=800&q=80",
    suitableFaceShapes: ["oval", "round", "heart", "square"],
    sortOrder: 6,
  },
];

/** Garante catálogo demo por organização (idempotente). */
export async function ensureDefaultVisagismoStyles(organizationId: string) {
  const existing = await prisma.visagismoStyle.count({
    where: { organizationId },
  });
  if (existing === 0) {
    await prisma.visagismoStyle.createMany({
      data: DEFAULT_STYLES.map((s) => ({
        organizationId,
        name: s.name,
        slug: s.slug,
        overlayImageUrl: s.overlayImageUrl,
        referenceImageUrl: s.referenceImageUrl,
        suitableFaceShapes: s.suitableFaceShapes,
        sortOrder: s.sortOrder,
        isActive: true,
      })),
    });
    return;
  }

  // Preenche referenceImageUrl em estilos seed sem referência (try-on neural).
  for (const s of DEFAULT_STYLES) {
    await prisma.visagismoStyle.updateMany({
      where: {
        organizationId,
        slug: s.slug,
        OR: [{ referenceImageUrl: null }, { referenceImageUrl: "" }],
      },
      data: { referenceImageUrl: s.referenceImageUrl },
    });
  }
}
