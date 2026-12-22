# Arquitetura — Zé do Corte

## Visão geral

Monólito **Next.js 16** (App Router) com UI em React 19, estilos com **Tailwind CSS 4**, animações com **Framer Motion**. Persistência em **PostgreSQL** via **Prisma 7**. O painel administrativo usa **e-mail, senha (bcrypt) e sessão** (`Session` + cookie HTTP-only); clientes que agendam **não** precisam de conta.

## Camadas

1. **Apresentação** — `src/app/**/page.tsx`, componentes em `src/components/*`.
2. **API Routes** — `src/app/api/**/route.ts` (REST JSON ou binário no export Excel).
3. **Domínio / dados** — `src/lib/*` (validação Zod, helpers de slots, dashboard admin, auth admin).
4. **Banco de dados** — `prisma/schema.prisma`, acesso via `src/lib/prisma.ts`.

## Fluxo público (institucional + agendamento)

- **`/`** — Landing da **plataforma Barbernegon** (venda B2B; não é o site de um tenant). Com split de hosts, só no **marketing host**.
- **`/explorar`** — Marketplace: busca por serviço/cidade/categoria (`searchMarketplaceShops` / `GET /api/marketplace/shops`). Card → **site** `/{slug}` (principal) ou atalho **Agendar**; favoritos no aparelho (`/explorar/favoritos`); mapa embutido; média de avaliações. Avaliar via `POST /api/marketplace/reviews` com token da reserva. Orgs com `marketplaceListed` e plano `TRIAL`/`ACTIVE`. Com split, vive no **marketplace host** (`/` nesse host reescreve para `/explorar`).
- **Domínios** — `NEXT_PUBLIC_MARKETING_HOST` + `NEXT_PUBLIC_MARKETPLACE_HOST` (mesmo deploy). Gate em `src/proxy.ts` + `src/lib/public-hosts.ts`: consumidor não vê landing/cadastro/planos; marketing redireciona `/explorar*` para o host consumer. Sem as duas envs, paths compartilhados (dev).
- **`/[slug]`** — Site institucional do tenant. `Organization.siteJson` **v2 (canvas)** renderizado por `TenantCanvasRenderer`. Fallbacks de branding neutros. Constantes `BARBER_*` **não** alimentam essa rota. **PWA:** no celular, faixa **Baixar aplicativo** (atalho na tela inicial); no desktop, botão quando o Chrome oferecer.
- **`/[slug]/agendar`** — Formulário cliente (`BookingForm`) scoped à org: busca/filtro de serviços (texto + categoria), seção **Mais pedidos** (`getPopularServiceIds` / `GET /api/appointments/popular-services`), multi-serviço e slots inteligentes. No mobile, convite **Baixar aplicativo** no topo da seção e faixa fixa (mesmo PWA do site).
  - `GET /api/appointments/available` — calcula duração total via `serviceIds` (ou `serviceId` + `durationMinutes` na remarcação); só libera horários em que o **bloco contínuo** cabe no expediente; com equipe, “qualquer barbeiro” exige **pelo menos um** profissional livre (e a criação autoatribui); com `staffMemberId`, valida só aquele profissional;
  - motor compartilhado em `src/lib/booking-availability.ts` + `public-booking-slot.ts`;
  - `POST /api/appointments` — cria via `booking-domain` (`createPublicBooking`); aviso ao profissional (Web Push / Resend); se WhatsApp do tenant ativo, confirmação ao cliente (`whatsapp-notify-client`).
- **WhatsApp (Meta Cloud API)** — webhook `GET|POST /api/webhooks/whatsapp`; bot FSM (`whatsapp-bot-fsm`) agenda/remarca/cancela **com escolha de profissional**; admin `/admin/whatsapp`. Detalhes: [whatsapp-meta.md](./whatsapp-meta.md).
- **`/agendar`** — legado mono-marca: redireciona para o tenant seed (`/ze-do-corte/agendar`).
- **`/minha-reserva/[token]`** — Cliente consulta, **remarca** (pode **trocar o profissional**, data e horário) ou **cancela** (`CONFIRMED` e horário futuro) sem conta; **`GET`/`PATCH /api/appointments/manage/[token]`** (`GET` devolve `barbers` da unidade; `PATCH` `reschedule` aceita `staffMemberId` UUID ou `null` = qualquer disponível). O token é equivalente a uma senha — não partilhar em canais públicos.

### Site editável (`Organization.siteJson`)

- **v2 (canvas)**: arteboards `desktop` / `mobile` + `elements[]` com `frame {x,y,w,h}` absolutos. Contrato em `src/lib/site-canvas.ts`. Editor visual em **`/admin/site`**. Render público: `TenantCanvasRenderer`.
- Tipos de biblioteca: básicos (texto, botão, badge, divisor, espaço), layout (hero, painel, grid, retângulo), mídia, e blocos de negócio (menu, serviços, equipe, contato, rodapé).
- Presets: estilos de botão/badge/painel/texto/hero/retângulo (faixas), seções pré-montadas (incl. faixa de cor e Manhã/Tarde/Noite) e tipografia — `src/lib/canvas-presets.ts`. Biblioteca do editor: abas Itens / Seções / Prontos. Espaço (`spacer`) só mostra listras no editor.
- **Modelos de página** (layouts completos desktop+mobile, estruturas distintas): blank; classic (centro + painéis); studio (70/30 foto); minimal (coluna 640); moderno (split 50/50); editorial (spine magazine); impacto (hero full); noir (sidebar); neon (barras + ticker); brutalista (grade bordada); ocean (faixas maré); boutique (ritual centrado); bauhaus (formas ■●■); rua (contato primeiro) — `src/lib/canvas-page-templates.ts`.
- Tema do canvas (`theme.primary|secondary|background|surface|text` + `fontDisplay`/`fontBody`) → CSS vars via `canvasThemeStyle` / `organizationBrandStyle`.
- **v1 (legado)**: `sections[]` ordenadas — convertido automaticamente para v2 no parse (`migrateSitePageToCanvas`).
- Cadastro e templates gravam **v2**. Identidade (logo, slug, redes) permanece em **`/admin/marca`**.

CSS vars da paleta: `organizationBrandStyle` / `resolveSiteCanvas` em `src/lib/org-branding.ts` (+ `src/lib/canvas-theme-style.ts` no cliente).

## Fluxo administrativo

- **`/admin/login`** — `POST /api/auth/login` valida `StaffMember.passwordHash`, cria linha em `Session` e define cookie. O primeiro **OWNER** com senha pode ser criado no deploy com `SEED_OWNER_EMAIL` / `SEED_OWNER_PASSWORD` (`npm run start:prod` → `ensure-owner.ts`; em produção há reforço em `src/instrumentation.ts`). Query `?from=/caminho` redireciona após login. **Esqueci a senha:** `/admin/esqueci-senha` → `POST /api/auth/forgot-password` (e-mail Resend com link de 1h) → `/admin/redefinir-senha?token=` → `POST /api/auth/reset-password` (invalida sessões). Resposta do “forgot” é genérica quando o e-mail não existe; se a conta existe e o Resend falha, responde **503**.
- **`/plataforma`** — console **Barbernegon Ops** isolado: entrada secreta `/plataforma/login?k=PLATFORM_OPS_GATE` (404 sem chave) → `GET /api/plataforma/gate` grava cookie httpOnly `bn_ops_gate` e remove o `k` da URL; e-mails em `PLATFORM_ADMIN_EMAILS` / `SEED_OWNER_EMAIL`; sidebar com visão geral, barbearias, marketplace, consumidores, suporte e consultores. Sem sessão → 404 (não revela login). APIs em `/api/plataforma/*`.
- **`/consultores`** — console da equipe de suporte: entrada `/consultores/login?k=SUPPORT_CONSULTANT_GATE`; contas `SUPPORT_CONSULTANT` criadas pelo Ops; assistência `SUPPORT_ASSIST` no painel do salão sem dados sensíveis. APIs `/api/consultores/*`.
- **`/admin/marca`** — identidade (nome, slug, logo, cores, slogans, redes, uploads, opt-in marketplace).
- **`/admin/site`** — canvas tipo Canva: biblioteca, cores, arteboards, drag/resize com **linhas-guia** ao centralizar, barra flutuante + dock contextual no mobile, inspector com conteúdo primeiro (posição em “Posição e tamanho”), upload, templates.
- **`/admin/whatsapp`** — conecta Phone number ID + token Meta (cifrado), liga/desliga bot, logs de envio.
- **`/admin/perfil`** — utilizador autenticado altera `displayName`, `phone`, senha (`PATCH /api/auth/profile`) e foto (`POST`/`DELETE /api/auth/profile/avatar` → Cloudinary quando configurado); a foto alimenta o cartão na home para quem é barbeiro em destaque. Opcionalmente ativa **Web Push** (VAPID + `public/sw.js`) para receber aviso de agendamento atribuído sem e-mail. O painel também é instalável como app (`/admin-manifest.webmanifest` + botão **Instalar app** no rodapé).
- **`/admin/configuracao`** — preferências do painel: **Aparência** (tema claro/escuro, todos os papéis); **Funções** (marketplace, bot WhatsApp, Asaas, ocultar checklist — OWNER); **Textos auxiliares** (`BarbershopSetting` — OWNER).
- **`/admin/expediente`** — só **STAFF**: define o próprio `workWeekJson` via `PATCH /api/auth/work-schedule`; `null` segue só o horário global da barbearia nos slots públicos.
- **`/admin/equipe`** — gestão de membros; para **STAFF**, texto e visibilidade na home (`PATCH /api/admin/staff/[id]`) e **expediente** por funcionário para **OWNER/ADMIN** (`GET`/`PATCH /api/admin/staff/[id]/work-schedule`).
- **`/admin/agendamentos`** — Calendário + heatmap; **Encaixe** (balcão): cria atendimento com `bookingSource=encaixe`, sugere buracos livres e permite **forçar** com aviso se houver conflito (`POST/GET /api/admin/appointments/encaixe`). Blocos de encaixe aparecem em destaque laranja na grade.
- **Produtos** — catálogo em `/admin/produtos`; venda na **comanda** do atendimento; **venda avulsa** no balcão (`ProductSale` canal `COUNTER`); loja pública `/{slug}/loja` com PIX Asaas (canal `ONLINE`, ref `psale:` no webhook). Estoque baixa na venda e devolve se o PIX falhar/expirar.
- **Visagismo (feature futura, desligada)** — flag `VISAGISMO_ENABLED` em `src/lib/visagismo-feature.ts`. Código mantido; rotas 404 enquanto `false`. Inventário: [`visagismo.md`](./visagismo.md). Quando ligada: painel `/admin/visagismo`: ficha (`phoneKey` + CRM), consentimento, fotos Cloudinary, MediaPipe (formato), catálogo de estilos (`serviceId` opcional), comparação na **foto real** (pintura do corte no canvas; opcional try-on neural), composição lado a lado salva em `resultImageUrl`, envio Cloud API (imagem+texto) com fallback `wa.me`, link público `/visagismo/[token]`. **Try-on IA**: fila `VisagismoTryOnJob`, provedores `mock` | `replicate` | `http` (`VISAGISMO_TRYON_*`, `REPLICATE_API_TOKEN`), cron `/api/cron/visagismo-tryon` ou `VISAGISMO_TRYON_INLINE=1` — ver `workers/visagismo-tryon/README.md`.
- **`/admin` (painel)** — No topo (OWNER/ADMIN): **briefing matinal** ranqueado com chip **Faça agora** e CTA para **`/admin/inteligencia` (Braço Direito)** — análise comparativa, gráficos e insights (não mais só texto genérico no dashboard). Gráficos temporais agrupam por **calendário em `America/Sao_Paulo`** (`BARBER_TIMEZONE`), não pelo fuso do servidor. `getAdminDashboardSnapshot` (mesmos filtros de URL que a lista: `status`, `staff`, `unit`, `q`) + gráficos + **Resumo operacional** com formulário de filtros; **OWNER/ADMIN** têm **telemetria por unidade** abaixo das abas de período, com janela **Hoje e semana** ou **Período dos gráficos** (`?telemetryScope=chart`), agregada por `unitId`; com filtro de unidade na URL, só essa unidade aparece. Tabela de agendamentos: atribuir barbeiro, **remarcar** data/hora, concluir/cancelar, pagamento — cancelar/remarcar avisam o cliente (WhatsApp + e-mail). `src/app/admin/(panel)/layout.tsx`: `getStaffAccessOrNull()`; sem sessão → `redirect("/admin/login")`. Chrome BN com **modo claro/escuro** (`AdminThemeProvider`; default escuro; `localStorage` + cookie `bn-admin-theme`).
- **Financeiro do salão** (`viewRevenue`) — `/admin/financeiro/comissoes`, `/balanco`, contas, criar despesa/receita; **gerencial Pro**: `/configuracao`, `/precificacao`, `/dre`, `/ponto-equilibrio`, `/fluxo-caixa` — ver [financeiro-gerencial.md](./financeiro-gerencial.md). APIs `/api/admin/finance/*`; libs `admin-finance.ts`, `admin-commissions.ts`, `finance-settings.ts`, `service-costing.ts`, `finance-dre.ts`, `finance-break-even.ts`, `finance-cashflow.ts`. No mobile: listas em cards. **Caixa** (`/admin/caixa`) = relatório de atendimentos pagos (Pro).
- **Evolução** — `/admin/evolucao` + `GET /api/admin/evolution` (`admin-evolution.ts`): faturamento mensal, taxas de retorno, sem preferência, crescimento por unidade/clube; painel responsivo (filtros empilhados, gráficos e chips com scroll no celular).
- **`src/proxy.ts`** — Next.js 16 **proxy**: legado `/agendar`; com hosts B2B/consumer configurados, rewrite/redirect por `Host` (`public-hosts.ts`). Auth do painel é sessão no servidor.
- **APIs `/api/admin/*`** — `requireStaffApiAuth()` e permissões por papel (export, unidades, equipe, serviços, configuração, **PATCH** em agendamentos para `staffMemberId` só OWNER/ADMIN).

### Papéis

Documentação detalhada: **[admin-hierarquia.md](./admin-hierarquia.md)**.

- **`StaffMember`** — e-mail, `StaffRole`, `passwordHash`, `unitId` obrigatório para **STAFF**.
- Não há mais `OWNER_EMAILS` / `ADMIN_EMAILS` nem Clerk: só utilizadores com registo e senha no banco.

## Modelo de dados (resumo)

Ver `prisma/schema.prisma` para o contrato exato.

- **Organization** — tenant: `slug`, branding (`logoUrl`, `primaryColor`, slogans, redes, `heroMediaUrl`, …), **`siteJson`** (página institucional), `timezone`, `planStatus` / `planTier` / trial, billing Asaas (plataforma + API key do salão).
- **PaymentEvent** — eventos Asaas processados (idempotência do webhook).
- **Service** — obrigatoriamente ligado a uma **`BarbershopUnit`** (`unitId`); unicidade do nome **por unidade** (preços/catálogo podem variar entre lojas); **`category`** (`ServiceCategory`), duração, preço, `isActive`.
- **Appointment** — cliente, dados de contato, intervalo `startsAt`/`endsAt`, `status` (enum), relação com `Service`, opcionalmente **`unitId`**, opcionalmente **`staffMemberId`** (barbeiro `STAFF` atribuído; reservas públicas costumam entrar sem profissional até dono/admin atribuírem), **`clientManageToken`** opcional (link secreto `/minha-reserva/...` gerado na reserva pública), pagamento (`paidAt`, `paymentMethod`, `paymentStatus`, `asaasPaymentId`, crédito de clube).
- **BarbershopUnit** — unidades (slug, endereço, `isDefault` para o site público).
- **StaffMember** — e-mail, `StaffRole`, hash bcrypt da senha, unidade opcional (obrigatória para STAFF), `displayName`, `phone`, `profileImageUrl` / `profileImagePublicId` (Cloudinary), `websiteBio` e `showOnWebsite` (cartão na página inicial, só para STAFF), `workWeekJson` opcional (expediente semanal do barbeiro), subscrições **Web Push** (`StaffPushSubscription`: `endpoint`, chaves `p256dh` / `auth`).
- **Session** — `tokenHash` (SHA-256 do token do cookie), `expiresAt`, ligação a `StaffMember`.
- **PasswordResetToken** — hash SHA-256 do token de “esqueci a senha”, `expiresAt`, `usedAt` opcional; ligação a `StaffMember`.
- **BarbershopSetting** — pares chave/valor (textos institucionais editáveis no painel).
- **VisagismoStyle / VisagismoSession / VisagismoPhoto / VisagismoComparison / VisagismoTryOnJob** — feature futura; tabelas ociosas enquanto `VISAGISMO_ENABLED=false`. Catálogo, consulta com `phoneKey` + consentimento, fotos, comparações e fila de try-on. Ver [`visagismo.md`](./visagismo.md).

## Exportação e métricas

- **`src/lib/admin-dashboard.ts`** — fonte única para série dos últimos 7 dias, contagens e próximo agendamento `CONFIRMED`.
- **`GET /api/admin/dashboard`** — JSON (protegido): métricas, série de 7 dias, fatias de status no mês, top serviços no mês, linhas de resumo e próximo agendamento; a página `/admin` usa as mesmas funções no servidor.
- **`GET /api/admin/export`** — arquivo XLSX (protegido).

## Diagrama lógico (texto)

```
Cliente → /[slug] (siteJson) + /[slug]/agendar → API appointments → Prisma → PostgreSQL
Dono → /admin/marca → Organization.siteJson / branding → TenantSiteRenderer
Admin → /admin/login → Session + cookie → /admin + APIs admin → Prisma → PostgreSQL
```
