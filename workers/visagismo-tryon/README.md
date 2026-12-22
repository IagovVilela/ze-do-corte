# Worker Visagismo Try-on (GPU)

> **Feature futura.** O produto atual está com Visagismo desligado (`VISAGISMO_ENABLED=false` em `src/lib/visagismo-feature.ts`). Este worker permanece no repositório para retomar depois.

Contrato esperado pelo app (`VISAGISMO_TRYON_PROVIDER=http`):

## Request

`POST $VISAGISMO_TRYON_URL`

```json
{
  "faceImageUrl": "https://…/rosto.jpg",
  "referenceImageUrl": "https://…/corte-ref.jpg",
  "styleSlug": "low-fade",
  "sessionId": "cuid…"
}
```

Header opcional: `Authorization: Bearer $VISAGISMO_TRYON_SECRET`

## Response (sync)

```json
{ "resultImageUrl": "https://…/resultado.jpg" }
```

Erro:

```json
{ "error": "mensagem" }
```

## Integração sugerida

1. Subir [HairFastGAN](https://github.com/AIRI-Institute/HairFastGAN) ou [Stable-Hair](https://github.com/Xiaojiu-z/Stable-Hair) em GPU (RunPod / máquina local).
2. Expor um endpoint fino (FastAPI/Flask) que:
   - baixa `faceImageUrl` + `referenceImageUrl`;
   - roda o modelo;
   - sobe o resultado (Cloudinary/S3);
   - devolve `resultImageUrl`.
3. No app: `VISAGISMO_TRYON_PROVIDER=http`, `VISAGISMO_TRYON_URL`, `VISAGISMO_TRYON_SECRET`.
4. Cron: `/api/cron/visagismo-tryon` a cada 1–2 min, ou `VISAGISMO_TRYON_INLINE=1` em staging.

## Replicate (sem GPU própria)

No app:

```
VISAGISMO_TRYON_PROVIDER=replicate
REPLICATE_API_TOKEN=r8_…
VISAGISMO_TRYON_INLINE=1
```

Modelo padrão: `camenduru/hairfastgan` (override com `VISAGISMO_REPLICATE_MODEL`).
Os estilos precisam de `referenceImageUrl` com foto real do corte (seed já inclui Unsplash).

## Stub local (sem modelo)

Sem token/GPU: a comparação usa a **foto real do cliente** com simulação local no browser.
`VISAGISMO_TRYON_PROVIDER=mock` só espelha a face (o preview visual não depende disso).
