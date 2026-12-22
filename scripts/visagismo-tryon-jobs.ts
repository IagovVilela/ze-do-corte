/**
 * VISAGISMO — feature futura (desligada). O script sai cedo se VISAGISMO_ENABLED=false.
 * Processa a fila VisagismoTryOnJob (QUEUED → RUNNING → SUCCEEDED/FAILED).
 * Uso local: npm run visagismo:tryon
 * Em produção: cron HTTP /api/cron/visagismo-tryon + CRON_SECRET.
 */
import { createRequire } from "node:module";
import "dotenv/config";

async function main() {
  const require = createRequire(import.meta.url);
  require.cache[require.resolve("server-only")] = {
    id: require.resolve("server-only"),
    filename: require.resolve("server-only"),
    loaded: true,
    exports: {},
  } as NodeModule;

  const { VISAGISMO_ENABLED } = await import("../src/lib/visagismo-feature");
  if (!VISAGISMO_ENABLED) {
    console.log(
      "[visagismo-tryon] feature futura desligada (VISAGISMO_ENABLED=false).",
    );
    return;
  }

  const { processVisagismoTryOnQueue } = await import(
    "../src/lib/visagismo-tryon"
  );

  const limit = Math.min(
    20,
    Math.max(1, Number(process.env.VISAGISMO_TRYON_BATCH) || 5),
  );
  const result = await processVisagismoTryOnQueue(limit);
  console.log(
    `[visagismo-tryon] processed=${result.processed} ok=${result.succeeded} fail=${result.failed}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
