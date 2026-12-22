/**
 * VISAGISMO — feature futura (desligada).
 *
 * O que já foi feito e fica no repositório, sem aparecer no produto:
 * - Painel `/admin/visagismo`: ficha + consentimento, fotos Cloudinary,
 *   formato de rosto (MediaPipe), comparação de 2 estilos, envio WhatsApp.
 * - Link público `/visagismo/[token]`.
 * - Catálogo de estilos (CRUD, serviceId, overlay/referência).
 * - Badge de consultas no CRM.
 * - Fila de try-on (`VisagismoTryOnJob`) com provedores mock / replicate / http.
 *
 * Para reativar: mude `VISAGISMO_ENABLED` para `true`.
 * Detalhe: `docs/visagismo.md`.
 */
export const VISAGISMO_ENABLED = false;
