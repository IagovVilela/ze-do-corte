# Visagismo (feature futura)

**Estado atual:** desligado. Flag `VISAGISMO_ENABLED` em [`src/lib/visagismo-feature.ts`](../src/lib/visagismo-feature.ts) está `false`.

O código, modelos Prisma e rotas permanecem no repositório para retomar depois. Enquanto a flag for `false`:

- o item **Visagismo** some do menu do painel;
- `/admin/visagismo` e `/visagismo/[token]` respondem 404;
- as APIs `/api/admin/visagismo/*` e o cron `/api/cron/visagismo-tryon` respondem 404;
- o CRM não mostra badge de consultas de visagismo.

## O que já foi implementado

1. **Fase 1 (MVP)** — painel com wizard: ficha do cliente (`phoneKey` + CRM), consentimento, fotos no Cloudinary, formato de rosto via MediaPipe no browser, comparação de 2 estilos, envio `wa.me`.
2. **Continuação** — composição lado a lado salva em Cloudinary (`resultImageUrl`); envio tenta Cloud API e cai para `wa.me`; link público com `publicToken`; CRUD de estilos com `serviceId`; badge no CRM.
3. **Preview** — overlays SVG de estilo; depois simulação na foto real do cliente (canvas + landmarks) e opção de try-on neural.
4. **Fila GPU** — `VisagismoTryOnJob`; enqueue; cron + `npm run visagismo:tryon`; provedores `mock` | `replicate` | `http`. Stub em `workers/visagismo-tryon/`.

## Modelos Prisma (mantidos)

`VisagismoStyle`, `VisagismoSession`, `VisagismoPhoto`, `VisagismoComparison`, `VisagismoTryOnJob`.

Não é necessário migrar de volta: as tabelas ficam ociosas até a feature voltar.

## Como reativar

1. Em `src/lib/visagismo-feature.ts`, `VISAGISMO_ENABLED = true`.
2. Revisar preview/try-on (qualidade da simulação ainda é o ponto aberto).
3. Se for usar GPU: `VISAGISMO_TRYON_*` / `REPLICATE_API_TOKEN` e cron — ver [`operacao.md`](./operacao.md) e [`workers/visagismo-tryon/README.md`](../workers/visagismo-tryon/README.md).
