import "server-only";

/** VISAGISMO — feature futura (desligada). Ver `visagismo-feature.ts` e `docs/visagismo.md`. */

import {
  isCloudinaryConfigured,
  uploadVisagismoResultBuffer,
} from "@/lib/cloudinary-server";

export type TryOnProviderName = "mock" | "http" | "replicate";

export type TryOnProviderInput = {
  organizationId: string;
  sessionId: string;
  faceImageUrl: string;
  referenceImageUrl: string;
  styleSlug?: string;
};

export type TryOnProviderResult =
  | { ok: true; resultImageUrl: string; externalJobId?: string }
  | { ok: false; error: string };

export function resolveTryOnProviderName(): TryOnProviderName {
  const raw = (process.env.VISAGISMO_TRYON_PROVIDER ?? "")
    .trim()
    .toLowerCase();
  if (raw === "http") return "http";
  if (raw === "replicate") return "replicate";
  if (raw === "mock") return "mock";
  // Auto: Replicate se houver token; senão mock.
  if (process.env.REPLICATE_API_TOKEN?.trim()) return "replicate";
  return "mock";
}

/**
 * Mock local: reenvia a foto do cliente ao Cloudinary.
 * A simulação visual principal roda no browser (foto real + pintura do corte).
 * Use `replicate` ou `http` para troca neural de cabelo.
 */
async function runMockProvider(
  input: TryOnProviderInput,
): Promise<TryOnProviderResult> {
  await sleep(400);

  if (!isCloudinaryConfigured()) {
    return { ok: true, resultImageUrl: input.faceImageUrl };
  }

  try {
    const faceRes = await fetch(input.faceImageUrl);
    if (!faceRes.ok) {
      return { ok: false, error: `Falha ao baixar foto (${faceRes.status}).` };
    }
    const mime =
      faceRes.headers.get("content-type")?.split(";")[0]?.trim() ||
      "image/jpeg";
    const buf = Buffer.from(await faceRes.arrayBuffer());
    const { secureUrl } = await uploadVisagismoResultBuffer(
      buf,
      mime.startsWith("image/") ? mime : "image/jpeg",
      input.organizationId,
      input.sessionId,
    );
    return { ok: true, resultImageUrl: secureUrl };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Mock try-on falhou.",
    };
  }
}

/**
 * Provedor HTTP (GPU worker / Gradio / RunPod).
 */
async function runHttpProvider(
  input: TryOnProviderInput,
): Promise<TryOnProviderResult> {
  const url = process.env.VISAGISMO_TRYON_URL?.trim();
  if (!url) {
    return {
      ok: false,
      error: "VISAGISMO_TRYON_URL não configurada.",
    };
  }
  const secret = process.env.VISAGISMO_TRYON_SECRET?.trim();
  const timeoutMs = Math.min(
    120_000,
    Math.max(5_000, Number(process.env.VISAGISMO_TRYON_TIMEOUT_MS) || 90_000),
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { Authorization: `Bearer ${secret}` } : {}),
      },
      body: JSON.stringify({
        faceImageUrl: input.faceImageUrl,
        referenceImageUrl: input.referenceImageUrl,
        styleSlug: input.styleSlug ?? null,
        sessionId: input.sessionId,
      }),
      signal: controller.signal,
    });
    const data = (await res.json().catch(() => null)) as {
      resultImageUrl?: string;
      error?: string;
      message?: string;
      externalJobId?: string;
    } | null;
    if (!res.ok) {
      return {
        ok: false,
        error:
          data?.error ||
          data?.message ||
          `Worker HTTP ${res.status}`,
      };
    }
    if (!data?.resultImageUrl) {
      return {
        ok: false,
        error: "Worker não devolveu resultImageUrl.",
      };
    }
    return {
      ok: true,
      resultImageUrl: data.resultImageUrl,
      externalJobId: data.externalJobId,
    };
  } catch (error) {
    const msg =
      error instanceof Error && error.name === "AbortError"
        ? "Timeout no worker GPU."
        : error instanceof Error
          ? error.message
          : "Falha de rede no worker.";
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * HairFastGAN via Replicate (camenduru/hairfastgan).
 * Requer REPLICATE_API_TOKEN e referenceImageUrl com foto real do corte.
 */
async function runReplicateProvider(
  input: TryOnProviderInput,
): Promise<TryOnProviderResult> {
  const token = process.env.REPLICATE_API_TOKEN?.trim();
  if (!token) {
    return { ok: false, error: "REPLICATE_API_TOKEN não configurada." };
  }

  const model =
    process.env.VISAGISMO_REPLICATE_MODEL?.trim() ||
    "camenduru/hairfastgan";

  const timeoutMs = Math.min(
    180_000,
    Math.max(15_000, Number(process.env.VISAGISMO_TRYON_TIMEOUT_MS) || 120_000),
  );

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const createRes = await fetch(
      `https://api.replicate.com/v1/models/${model}/predictions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          Prefer: "wait",
        },
        body: JSON.stringify({
          input: {
            face: input.faceImageUrl,
            shape: input.referenceImageUrl,
            color: input.referenceImageUrl,
          },
        }),
        signal: controller.signal,
      },
    );

    const created = (await createRes.json().catch(() => null)) as {
      id?: string;
      status?: string;
      output?: string | string[] | null;
      error?: string;
      urls?: { get?: string };
    } | null;

    if (!createRes.ok) {
      return {
        ok: false,
        error:
          created?.error ||
          `Replicate ${createRes.status}`,
      };
    }

    let prediction = created;
    const getUrl = created?.urls?.get;
    const deadline = Date.now() + timeoutMs;

    while (
      prediction &&
      prediction.status !== "succeeded" &&
      prediction.status !== "failed" &&
      prediction.status !== "canceled" &&
      Date.now() < deadline
    ) {
      if (!getUrl) break;
      await sleep(2000);
      const pollRes = await fetch(getUrl, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });
      prediction = (await pollRes.json().catch(() => null)) as typeof created;
    }

    if (!prediction || prediction.status !== "succeeded") {
      return {
        ok: false,
        error:
          prediction?.error ||
          `Replicate status: ${prediction?.status ?? "desconhecido"}`,
      };
    }

    const out = prediction.output;
    const resultUrl = Array.isArray(out) ? out[0] : out;
    if (!resultUrl || typeof resultUrl !== "string") {
      return { ok: false, error: "Replicate não devolveu imagem." };
    }

    // Espelha no Cloudinary quando possível (URL estável).
    if (isCloudinaryConfigured()) {
      try {
        const imgRes = await fetch(resultUrl);
        if (imgRes.ok) {
          const mime =
            imgRes.headers.get("content-type")?.split(";")[0]?.trim() ||
            "image/jpeg";
          const buf = Buffer.from(await imgRes.arrayBuffer());
          const { secureUrl } = await uploadVisagismoResultBuffer(
            buf,
            mime.startsWith("image/") ? mime : "image/jpeg",
            input.organizationId,
            input.sessionId,
          );
          return {
            ok: true,
            resultImageUrl: secureUrl,
            externalJobId: prediction.id,
          };
        }
      } catch {
        // fallback URL Replicate
      }
    }

    return {
      ok: true,
      resultImageUrl: resultUrl,
      externalJobId: prediction.id,
    };
  } catch (error) {
    const msg =
      error instanceof Error && error.name === "AbortError"
        ? "Timeout no Replicate."
        : error instanceof Error
          ? error.message
          : "Falha no Replicate.";
    return { ok: false, error: msg };
  } finally {
    clearTimeout(timer);
  }
}

export async function runTryOnProvider(
  input: TryOnProviderInput,
  provider: TryOnProviderName = resolveTryOnProviderName(),
): Promise<TryOnProviderResult> {
  switch (provider) {
    case "http":
      return runHttpProvider(input);
    case "replicate":
      return runReplicateProvider(input);
    case "mock":
      return runMockProvider(input);
    default: {
      const _exhaustive: never = provider;
      return _exhaustive;
    }
  }
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
