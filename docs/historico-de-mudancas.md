# Histórico de mudanças (documentação)

Registro **manual** de alterações relevantes ao comportamento, APIs ou operação do projeto. Não substitui o Git log; serve para leitura rápida em Markdown.

Instruções: ao concluir uma funcionalidade ou refactor que mude contratos (API, env, fluxo de usuário), adicione uma entrada **no topo** com data (ISO) e bullets concisos.

---

## 2026-12-22

- **Acesso total do dono do serviço**: e-mails Ops/`SEED_OWNER_EMAIL` e a org demo `ze-do-corte` ignoram gates de plano (Caixa, Clube, Plus+, limites Free). A demo permanece Plus+ e não é rebaixada no settle de trial.
- **Visagismo desligado (feature futura)**: flag `VISAGISMO_ENABLED=false`; menu, páginas, APIs e cron 404; CRM sem badge. Código, tabelas e docs mantidos em [`visagismo.md`](./visagismo.md).

## 2026-12-21

- **LP `/vaga-perdida` remodelada**: página de venda do guia alinhada à referência visual aprovada (12 seções: hero com capa 3D + tilt, marquee, calculadora animada, simulação semanal clicável, abas dos 5 vazamentos, bento, para quem é/não é, compra com selo de garantia, ponte pós-compra, pricing, FAQ, CTA final + barra fixa mobile). CTAs continuam em `VAGA_PERDIDA_CHECKOUT_URL` (Caktu, R$ 19,90 / âncora R$ 97 / Pix). UI em `src/components/vaga-perdida/`.

## 2026-12-08

- **Ops `/plataforma` — hangs intermitentes**: overview deixa de carregar todos os agendamentos/cadastros do período em memória (agrega no SQL); detalhe da barbearia conta agendamentos em paralelo com query direta; pool `pg` em produção sobe o default e ganha `statement_timeout`; login Ops usa bcrypt async. Migração aditiva `20261208140000_platform_ops_query_indexes` (índices em `Appointment(status,startsAt)`, `Organization(createdAt)`, `Organization(planStatus,trialEndsAt)`, `OrganizationReview(createdAt)`).
- **Correção follow-up Ops**: bucketing SQL trata `TIMESTAMP WITHOUT TIME ZONE` como UTC antes do fuso SP; lookup de login volta a ser case-insensitive; `PATCH /api/auth/profile` grava e-mail em minúsculas; contagem do detalhe restaura o `OR` unidade/serviço.

## 2026-11-20

- **Visagismo foto real**: comparação pinta o corte na foto do cliente (canvas + landmarks); overlays SVG deixam de ser o preview principal. Try-on neural opcional via `replicate` (`REPLICATE_API_TOKEN` / HairFastGAN) ou worker `http`; botão “Melhorar com IA”. Referências fotográficas nos estilos seed.
- **Visagismo preview**: overlays SVG redesenhados (silhueta de corte + laterais com fade) e alinhamento por hairline/têmporas com clip em “capacete” para não cobrir o rosto; legenda “Prévia esquemática”.
- **Visagismo Fase GPU (fila)**: modelo `VisagismoTryOnJob`; enqueue `POST …/sessions/[id]/try-on`; cron `/api/cron/visagismo-tryon` + `npm run visagismo:tryon`; provedores `mock` (Cloudinary) e `http` (`VISAGISMO_TRYON_URL`); stub em `workers/visagismo-tryon/`; UI “Gerar IA” no wizard.
- **Visagismo (continuação)**: composição lado a lado → Cloudinary (`resultImageUrl`); `POST …/sessions/[id]/send` tenta Cloud API (imagem+texto) com fallback `wa.me`; link público `/visagismo/[token]` (`publicToken`); CRUD de estilos com `serviceId`; badge de contagem no CRM.
- **Visagismo Fase 1 (MVP)**: painel `/admin/visagismo` com wizard (ficha + consentimento, fotos Cloudinary, formato de rosto via MediaPipe no browser, comparação de 2 estilos com overlay, envio `wa.me`). APIs admin `visagismo/styles` e `visagismo/sessions` (+ fotos/PATCH). Modelos Prisma `VisagismoStyle` / `Session` / `Photo` / `Comparison`; overlays demo em `public/visagismo/overlays/`.

## 2026-11-17

- **Venda de produtos avulsa + loja**: além da comanda, `/admin/produtos` registra venda no balcão (baixa estoque). Loja pública `/{slug}/loja` com checkout PIX (Asaas); webhook `psale:` confirma pagamento. Modelos `ProductSale` / `ProductSaleItem`; APIs admin `product-sales` e públicas `org/[slug]/products` + `product-sales/checkout`.
- **Encaixe no balcão**: em `/admin/agendamentos`, botão **Encaixe** cria atendimento com `bookingSource=encaixe`. API `GET/POST /api/admin/appointments/encaixe` sugere buracos livres e permite `force` com aviso se houver conflito. Libs `encaixe-gaps.ts` / `encaixe-booking.ts`; UI `admin-encaixe-sheet.tsx`.

## 2026-10-16

- **Brief de replicação do Studio de Site**: [`docs/brief-replicacao-studio-site.md`](./brief-replicacao-studio-site.md) — mapa de arquivos, contrato `siteJson` v2, fluxos Marca/Site, checklist MVP e prompt para outro agente portar o canvas white-label.

## 2026-09-23

- **Info-produto Vaga Perdida**: LP standalone `/vaga-perdida` (noindex, CTA checkout externo via `VAGA_PERDIDA_CHECKOUT_URL`); slug reservado + prefixo marketing. Fonte do e-book em `Marketing/info/vaga-perdida.md` + HTML A4 imprimível `Marketing/info/vaga-perdida.html`.

## 2026-09-20

- **Esqueci minha senha**: se o token for criado mas o Resend não enviar (domínio/`RESEND_FROM_EMAIL` inválido), a API responde **503** em vez de sucesso falso. Docs de operação reforçam: `onboarding@resend.dev` só entrega ao e-mail da conta Resend.
- **Admin PWA**: `themeColor` movido de `metadata` para `viewport` em `admin/(panel)/layout.tsx` (aviso Next.js).

## 2026-09-15

- **Guia onboarding cliente novo**: [`docs/guia-onboarding-novo-cliente.md`](./guia-onboarding-novo-cliente.md) — passos, links, templates e critérios de pronto por salão.

## 2026-09-13

- **Remarcação `/minha-reserva`**: `staffMemberId` deixa de exigir UUID (IDs da equipe são `cuid`) — corrige erro "Invalid UUID" ao trocar barbeiro.
- **Checklist de onboarding por salão (completo)**: [`docs/checklist-onboarding-salao.md`](./checklist-onboarding-salao.md) — mapa 100% por plano, links Meta/Asaas/Railway, cadastros do painel, textos prontos dos 4 templates WhatsApp + envs, Cloud API, cron e Plus+.
- **Bot WhatsApp — escolher barbeiro**: no fluxo **Agendar** (e na **Remarcar**), o bot pergunta o profissional (lista com “Qualquer” + equipe da unidade) antes do dia/horário. Estados `pick_staff` / `reschedule_staff` em `whatsapp-bot-fsm.ts`.
- **Remarcação com troca de barbeiro**: em `/minha-reserva/[token]`, o cliente pode escolher outro profissional (ou “Qualquer”) ao remarcar — mesmo padrão de `/agendar`. `PATCH /api/appointments/manage/[token]` aceita `staffMemberId`; o `GET` devolve a lista `barbers` da unidade.

## 2026-08-31

- **Fluxo de caixa**: corrige aviso React de chaves duplicadas na listagem por categoria (ex.: duas categorias “Pró-labore”).
- **Seed demo ampliado (`npm run demo:day`)**: ~90 dias de agenda (~1000+ atendimentos), financeiro gerencial (settings, CSV/PV, 6 meses de lançamentos, conta bancária), produtos com custo, contato `(12) 98700-2929`.
- **Contato da plataforma**: WhatsApp padrão atualizado para `(12) 98700-2929` (`5512987002929`) em suporte, links institucionais e org demo `ze-do-corte`.
- **Financeiro gerencial (Pro)**: configuração, precificação CSV/PV, DRE, ponto de equilíbrio, fluxo de caixa analítico; lançamento automático de pró-labore opcional; migrations aplicadas. Ver [financeiro-gerencial.md](./financeiro-gerencial.md).

## 2026-08-30

- **Seed demo para vídeos (`npm run demo:day`)**: org `ze-do-corte` (Barbergon) com plano **PLUS**, clube (planos + assinantes inadimplentes/subuso), CRM (clientes em risco e perdidos), metas mensais, estoque baixo, logs WhatsApp, chamados de suporte, caixa a receber, agenda de hoje roteirizada e perfis de clientes para winback.

## 2026-08-23

- **Painel WhatsApp sem jargão técnico**: checklist e histórico em `/admin/whatsapp` sem nomes de variáveis, Railway, “Phone number ID” ou códigos Meta; textos para o dono do salão e orientação via suporte.
- **Histórico Asaas em linguagem simples**: em `/admin/pagamentos`, códigos como `PAYMENT_OVERDUE` viram título + explicação (`src/lib/asaas-event-labels.ts`).

## 2026-08-22

- **Templates Meta para iniciar conversa**: comanda e lembretes passam a enviar **modelo aprovado primeiro** (quando `META_WA_TEMPLATE_*` estiver na Railway). Sem isso, a Meta bloqueia quem ainda não falou no WhatsApp (erro 131047). Painel `/admin/whatsapp` mostra se os modelos estão configurados e explica a regra das 24h. Docs em [whatsapp-meta.md](./whatsapp-meta.md).
- **Histórico WhatsApp em linguagem simples**: em `/admin/whatsapp`, tipos (`CONFIRMATION`, `BOT_REPLY`…) e erros Meta passam a título + orientação (`src/lib/whatsapp-log-labels.ts`).
- **Lembrete WhatsApp quando o horário está próximo**: além do aviso ~24h, envia lembrete ~2h antes. Cron HTTP `/api/cron/whatsapp-jobs` + `CRON_SECRET`.
- **Comanda no WhatsApp após agendar**: detalhes + link `/minha-reserva/{token}` (site, bot e agente Plus+).

## 2026-08-16

- **PWA para clientes (mobile)**: faixa **Baixar aplicativo** no site `/{slug}` e em `/{slug}/agendar` (iOS: Tela de Início; Android: Instalar app). O botão deixa de depender só do convite do Chrome.
- **Frequência de cortes**: filtro de período (hoje, últimos 3/7/15/30 dias ou intervalo no calendário) no heatmap; API `GET /api/admin/appointments/frequency` aceita `from` e `to` (AAAA-MM-DD, máx. 366 dias).
- **Login Ops**: e-mail de consultor com senha correta vai para `/consultores` (o formulário “Entrar no Ops” deixava 401 porque `suporte1@…` não é admin da plataforma).
- **Login do salão**: conta de consultor/assistência recebe o mesmo “E-mail ou senha incorretos.” (sem apontar `/consultores` nem o gate).
- **Login staff**: lookup de e-mail saiu de `support-org.ts` (módulo com parse quebrado no cache do Turbopack) para `src/lib/staff-auth-lookup.ts`; helpers de consultor em `src/lib/support-consultant.ts`.
- **Consultores de suporte**: console `/consultores` (gate `SUPPORT_CONSULTANT_GATE`), papéis `SUPPORT_CONSULTANT` / `SUPPORT_ASSIST`, inbox de chamados, ficha sem secrets, assistência no painel do salão (PII mascarada, sem financeiro). Ops cadastra em `/plataforma/consultores`. Migração `20260816153000_support_consultants`.

## 2026-08-15

- **Condições no produto**: páginas `/condicoes` e `/admin/condicoes` listam Termos, Privacidade e PDFs (`/informativos/*.pdf`). Cadastro, rodapé, planos, pagamentos, WhatsApp e suporte apontam para essa lista.
- **Informativo WhatsApp Plus+ (PDF)**: `docs/informativo-whatsapp-plus.pdf` para o dono do salão (Cloud API, o que o cliente vê, reativação com aprovação, Plus+ R$ 199 + fatura Meta). Fonte HTML: `docs/informativo-whatsapp-plus.html`.
- **Informativo Asaas (PDF)**: `docs/informativo-pagamentos-asaas.pdf` para mostrar ao dono do salão (fluxo do dinheiro, taxas, PIX vs cartão, saque e antecipação). Fonte HTML: `docs/informativo-pagamentos-asaas.html`.
- **Plus+**: plano `PLUS` (R$ 199/mês, inclui Pro); fila de reativação com aprovação; opt-out PARE; webhook idempotente; agente de texto livre (slots reais, confirma 1/2/3); extra opcional no bot de botões; `npm run whatsapp:jobs` para lembretes.

## 2026-08-10

- **Braço Direito — correções Visão Geral / heatmap**: tokens `--bn-rh-*` no CSS (semáforos verde/vermelho visíveis); heatmap com janela alinhada a `chartRange` e escala relativa com amostra &lt;15; selo “Poucos dados ainda” quando pagos &lt;15; cards de saúde com número + variação; Comparativo em barras removido (deltas na tendência); Funil mantido.
- **Braço Direito UX**: guarda-corpo estatístico (selo “poucos dados”), paleta RH unificada, hierarquia N1/N2/N3, fila de ação por impacto R$, Visão Geral com semáforos (`?view=geral|analise`). Coorte standalone só com amostra ≥10; deltas sem base falsa (+100%).
- **Braço Direito v2**: corrige KPI Atendimentos (era all-time) vs Receita do período; LTV histórico org-wide; funil, coorte, heatmap no topo, chat consultivo, previsão de demanda, campanha de horário e **Aprovar e enviar** WhatsApp (Cloud API). Vitest em `right-hand-metrics`.
- **Pool pg / `/admin`**: em desenvolvimento o pool padrão sobe para 12 (também com Postgres remoto); briefing e ops carregam queries em lotes menores para evitar `timeout exceeded when trying to connect`.
- **Braço Direito** (`/admin/inteligencia`): painel de gestão com KPIs comparativos, gráficos, heatmap de demanda, fila de reativação (WhatsApp IA) e **Análise da operação** (insights 1 urgência + oportunidades; autoexecução ao abrir; âncoras `#reativacao` / `#demanda-fraca`). Menu Análise; CTA no Ritual do dia. APIs `GET /api/admin/right-hand`, `POST /api/admin/ai/right-hand`.
- **IA operacional — fases 2–3 (polimento)**: rascunho WhatsApp com preview, variantes, copiar e abrir wa.me; CRM envia último serviço ao draft; clube gera script também no bucket “no limite”; comanda sugere serviço ou produto com pitch; Relatórios com 3 ações linkadas.
- **IA operacional (briefing + ações)**: Operacional `#a-receber` registra pagamento (método + PATCH); briefing com copy clara, chip **Faça agora**, card de metas, CTA `#a-receber` e botão **Mensagem IA** em retenção/clube. `POST /api/admin/ai/whatsapp-draft` (CRM + saúde do clube). Comanda com **coach de upsell** (pitch). Relatórios: **leitura do período** via `POST /api/admin/ai/reports-narrative`.
- **Briefing matinal do dono** (`/admin`, OWNER/ADMIN): bloco “Ritual do dia” com até 5 prioridades ranqueadas (agenda 2h, caixa a receber, CRM risco/sumindo, clube, estoque, sinais positivos/queda 7d) e CTAs. Lib `admin-morning-briefing.ts`.
- **Resumo inteligente (fase 2)**: botão gera narrativa a partir de facts JSON (sem telefones); `POST /api/admin/morning-briefing/narrative` — LLM se `MORNING_BRIEFING_AI_ENABLED` + `OPENAI_API_KEY`, senão regras; cache diário por organização. Preset documentado: **Google Gemini** (`OPENAI_BASE_URL` do AI Studio) ou Groq.

## 2026-08-02

- **Seed demo ADMIN + STAFF**: `gerente@zdc.local` (ADMIN) e `barbeiro@zdc.local` (STAFF) na org Barbergon; senha via `SEED_DEMO_PASSWORD` ou `SEED_OWNER_PASSWORD` **do ambiente** (em produção Railway = senha do OWNER, não o padrão local). Rodam no `db:seed` e no `ensure-owner`.
- **Login**: mensagens Zod em português (`Informe a senha.` / `Informe o e-mail.`) em vez do texto cru em inglês.

## 2026-07-31

- **PWA no site e no agendar**: clientes podem **Instalar app** em `/{slug}` e `/{slug}/agendar` (mesmo padrão do painel). Manifest dinâmico em `GET /api/public/pwa-manifest/[slug]` (nome/logo da barbearia, atalho Agendar); `public/sw.js` com `fetch` pass-through para o Chrome oferecer instalação; botão compartilhado `PwaInstallButton` (Chrome/Edge + instrução iOS).

## 2026-07-28

- **Mobile admin**: `AnimatedSection` passa a usar `amount: "some"` — páginas altas (Relatórios, Clientes, Agendamentos) não ficam mais invisíveis no celular após o hydrate. Date picker de período empilha no mobile e respeita a largura da tela; heatmap de frequência aceita toque nas células.

## 2026-07-27

- **PostHog env unificado**: canônico `NEXT_PUBLIC_POSTHOG_KEY`; alias `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` em `instrumentation-client` e `posthog-server` (KEY tem prioridade). Docs + `.env.example` alinhados.
- **Busca com limpar (X)**: componente `ClearableSearchInput` — botão X quando há texto (aria `Limpar busca`); sidebar admin, CRM, serviços, filtros de agendamentos, agendar, marketplace e buscas da plataforma.
- **Paridade Cash Barber (Fases 1–4)**:
  - CRM: risco `ok` / `at_risk` / `lost` (30d / 60d), filtro, badge, fila **WhatsApp hoje** com texto pré-preenchido; chip no Operacional → `/admin/clientes?risk=lost`.
  - Estoque: `stockMin`, `ProductStockMovement`, `POST /api/admin/products/[id]/stock` (entrada/saída/ajuste), alerta operacional, movimentos de venda na comanda.
  - Clube UX: badge “visitas restantes” no agendar e na comanda; calculadora “Sugerir preço”; saúde (subuso / no limite / inadimplente / churn).
  - WhatsApp: toggles confirmar ao agendar + lembrete 24h + checklist; gates no envio.
  - PWA admin: manifest + botão Instalar + SW.
  - Metas mensais + faixas de comissão (`tiersJson`); upsell sugerido na comanda.
  - Export mensal Excel (`?pack=month&yearMonth=`) na Evolução.
- **Sentry**: org/projeto default `barbergon` / `bargergon` no `withSentryConfig`; `SENTRY_ENVIRONMENT` documentada; SDK client/server/edge + `global-error` / `onRequestError` / `captureException` — só envia com DSN.
- **Termos de Uso e Privacidade**: páginas `/termos` e `/privacidade`; links no rodapé; checkbox obrigatório no cadastro; slugs reservados.
- **Observabilidade SaaS**: mapa Tier S/A/B em `docs/observabilidade-saas.md` (Sentry, PostHog, Railway billing, rate limit, UptimeRobot, logs, Playwright, Dependabot). PostHog opcional via `AnalyticsProvider` + `NEXT_PUBLIC_POSTHOG_KEY`; Dependabot em `.github/dependabot.yml`; helper `src/lib/observability.ts`.
- **CRM de clientes**: `/admin/clientes` — lista única por telefone (nome, WhatsApp, visitas, gasto, clube, risco); API `GET /api/admin/clients`.
- **Avaliações no painel**: `/admin/avaliacoes` lista o feedback dos clientes (`OrganizationReview`), com média, filtro por estrelas e atendimento vinculado; API `GET /api/admin/reviews`.

## 2026-07-26

- **Link `/minha-reserva`**: aceita token UUID e hex de 32 chars (seed demo); antes o demo gerava hex e a página dava 404.
- **Site — telefone e equipe no mobile**: número de contato com máscara `(11) 99990-0112` e clique abre WhatsApp (`wa.me`); cards da equipe não ficam mais invisíveis no celular (animação no mount + stagger sem blur). Telefones também formatados em unidades, agenda e clube.
- **Sidebar — posição do scroll**: ao navegar no menu, a lista não volta mais ao topo; scroll é guardado (sessionStorage) e restaurado; links com `scroll={false}`; busca do menu não limpa no desktop.
- **Demo dia a dia**: `npm run demo:day` popula a org `ze-do-corte` (Barbergon) com equipe, cardápio, produtos, ~60 dias de agenda, financeiro e avaliações — para pitch ao cliente.
- **Agendar — busca e mais pedidos**: no `/{slug}/agendar`, campo de busca (ignora acentos), chips por categoria e seção **Mais pedidos** (últimos 90 dias); API `GET /api/appointments/popular-services`.
- **Botões novos — paleta BN**: CTAs de financeiro, evolução e comanda usam `--bn-primary` (texto zinc-950); secundários/voltar com borda BN; alertas com `--bn-status-*`.
- **Sidebar — scroll das seções**: o menu deixa de ficar cortado pelo rodapé (perfil/sair); área do meio com `min-h-0` + scroll; grupos financeiros começam recolhidos.
- **Agendamentos — carga resiliente**: lista do calendário faz fallback se `AppointmentItem` falhar; mensagem de erro em dev inclui o detalhe do Prisma.
- **Mobile — financeiro / evolução / sidebar**: contas e comissões em cards no celular (tabela no desktop); filtros e CTAs em largura total; gráficos da Evolução com altura/eixos ajustados e chips com scroll horizontal; favoritar sempre visível no toque; drawer com safe-area e busca sem zoom iOS.
- **Financeiro — filtro de filial**: Balanço, Comissões e Contas a pagar/receber usam o mesmo seletor (Todas / filial), alinhado à Evolução; gerar comissões respeita a filial escolhida.
- **Sidebar inteligente**: busca no menu (atalho `/`), filtros por área (Visão / Operação / Financeiro / Marca / Conta), favoritos e recentes (localStorage), grupos colapsáveis com ícones; financeiro dividido em dia a dia / análise / cobrança (`admin-nav-config.ts`).
- **Evolução do salão**: `/admin/evolucao` — faturamento consolidado (12 meses), KPIs (clientes/serviços/novos/avaliações), taxa de retorno 30/60d, clientes perdidos, agendamentos sem preferência + ranking, crescimento por unidade e clube. Flag `bookedWithoutStaffPreference` no agendamento.
- **Financeiro do salão**: menu com Comissões, Balanço, Contas a pagar/receber, Criar despesa/receita (`/admin/financeiro/*`). Modelos `FinanceCategory`, `FinanceEntry`, `StaffCommissionRule`, `StaffFinanceAdjustment`. APIs em `/api/admin/finance/*`. Comissões calculam avulso/assinatura (pote)/produtos e geram contas a pagar.
- **Agenda inteligente (duração × slots)**: motor em `booking-availability.ts` — soma a duração dos serviços, só libera horários em que o bloco cabe no expediente e na agenda; com vários barbeiros, “qualquer profissional” exige alguém livre e a criação **autoatribui**; API `available` aceita `serviceIds` e devolve `durationMinutes` + `slotEndsAt`; UI do agendar mostra “termina às”.
- **Relatórios + Operacional**: `/admin/relatorios` (overview de indicadores, origem, equipe, clube, heatmap) e `/admin/operacional` (filas do dia: agenda, a receber, clientes, clube).
- **Agenda inteligente**: calendário com blocos/comanda; multi-serviço + produtos; no site o cliente **marca vários serviços** e, se já fez algo há 21+ dias, aparece o modal **“Sentimos sua falta!”** (Sim/Não) como no Cash Barber.
- **Heatmap / date picker**: grade de frequência estável; seletor de datas em portal com fundo opaco.
- **Agendamentos — frequência de cortes**: mapa de calor (dia da semana × hora, últimos 30 dias) em `/admin/agendamentos`, com filtros de filial/profissional e legenda 0–100%. API `GET /api/admin/appointments/frequency`.
- **Filtro de datas — fundo opaco**: o popover do calendário em Agendamentos usa fundo sólido (`--bn-surface-elevated`) em todo o painel e `z-index` alto, para não misturar com a grade por baixo.
- **Painel — marca da barbearia**: sidebar e barra mobile mostram **logo + nome** da organização (cadastro em Marca); **logo + nome Barbernegon** ficam no rodapé da sidebar e no rodapé do conteúdo.
- **Agendamentos — calendário semanal**: nova página `/admin/agendamentos` (menu Operação) com grade por período, filtro de datas estilo Resend (presets + intervalo) e detalhe do dia; API `GET /api/admin/appointments?from=&to=`. Atalho **Ver calendário** no “Próximo horário” da Visão geral.
- **Upload de mídia — limites maiores**: foto de perfil sobe de 4 MB para **30 MB**; marca/canvas **imagem 30 MB** / **vídeo 60 MB** (antes 20/40). Proxy Next `65mb`. Constantes em `src/lib/media-upload-limits.ts`.
- **Lordicon 502**: API/CDN falhava sem fallback; agora API → CDN → JSON local em `src/data/lordicon/`.
- **Ops login — sem redirect `ready=1`**: `/plataforma/login?k=` abre o formulário direto (o fluxo via cookie no redirect quebrava com 404). Cookie do gate no login OK; `gate` também vai no body do POST.
- **Ops — excluir barbearia e gerir como dono**: em `/plataforma/barbearias/[id]`, **Entrar no painel do salão** (impersona OWNER) e zona de perigo para **excluir** (confirmação pelo slug).
- **Site — copiar link e QR**: no editor `/admin/site`, botões **Copiar link** e **Baixar QR** (PNG); API `GET /api/admin/shop-qr`.

## 2026-07-24

- **Fix Ops login 500**: `/plataforma/login?k=` tentava `cookies().set()` em Server Component (proibido no Next) → **500**. Agora existe `GET /api/plataforma/gate` (grava cookie httpOnly). Cookie do gate com `path=/`.

## 2026-07-23

- **Fix telemetria por unidade**: cards listavam unidades de **outras** organizações (faltava filtro `organizationId`). Agora usa `unitScopeWhere` — com 1 unidade, aparece 1 card.
- **Esqueci minha senha (painel)**: em `/admin/login` → `/admin/esqueci-senha` → e-mail Resend com link (1h, uso único) → `/admin/redefinir-senha?token=…`. APIs `POST /api/auth/forgot-password` e `POST /api/auth/reset-password`. Modelo `PasswordResetToken` (migração `20260723220000_password_reset_tokens`). Mensagem genérica anti-enumeração; invalida sessões após reset.
- **Ops — Leads (filtros + gráfico)**: `/plataforma/leads` com coluna `#`, filtros GET `q` / `city` / `range` (`7d`|`30d`|`90d`|`all`, padrão `30d`), título `Leads (N)` e gráfico leads/dia (`DashboardVolumeArea`).
- **Segurança**: rate limit (IP + e-mail) em login, Ops login, cadastro, troca de senha, leads e agendamento público; mensagens genéricas no cadastro (anti-enumeração); login com hash dummy (anti-timing); Ops gate em cookie httpOnly após `?k=`; webhook WhatsApp exige `META_APP_SECRET` + assinatura; Asaas token com `timingSafeEqual`; headers `X-Frame-Options: DENY` + `frame-ancestors 'none'`.
- **Leads B2B (lista de espera)**: formulário só por link `/lista-espera` (`robots: noindex`, fora da nav). `POST /api/leads` grava `PlatformLead`. Lista em `/plataforma/leads`. Migração `20260723210000_platform_leads`. Divulgação: `…/lista-espera`.

## 2026-07-21

- **Seats no Free**: Free com **máx. 2 barbeiros** (`STAFF`); 3º exige Pro. Trial padrão **30 dias**; oferta de lançamento **90 dias** via `SAAS_LAUNCH_OFFER_UNTIL`. Sem seats avulsos.
- **Freemium (feedback investidor)**: Free forever + Pro R$ 129; trial Pro; depois Free sem obrigar assinatura. Starter sai dos fluxos novos. Cancelamento Pro → Free. Limite 1 unidade no Free. CTA “Crie o site… grátis” no rodapé dos sites. Migrações `20260721200000_freemium_free_tier` + `…_free_data`.
- **Vitrine demo — redesign**: `/ze-do-corte` (Barbergon) deixa o hero vazio/cards genéricos; split com foto real, galeria com crop, preview do builder e CTA para cadastro. Reaplicar: `npm run demo:vitrine`.
- **Vitrine demo Barbergon**: org `ze-do-corte` passa a chamar-se Barbergon com template canvas **`vitrine`** (hero, mesh, painéis, serviços, equipe, contato). Seed + `npm run demo:vitrine` / `railway run npm run demo:vitrine`. Cadastros novos seguem no modelo `classic`. Landing aponta “Demo Barbergon”.
- **Suporte — contato rápido**: WhatsApp `(12) 99637-3335` e e-mail `iagovventura@gmail.com` como padrão (sobrescrevíveis por `SUPPORT_*`).
- **Ops — identidade e alerta de chamado**: sidebar mostra “Suporte Barbernegon”; toast/badge (e opcional notificação do navegador) ao detectar chamado aberto; e-mail para `SUPPORT_EMAIL` via Resend ao criar ticket.
- **Ops — gráficos sem AdminThemeProvider**: `useAdminChartColors` usa tema opcional (fallback escuro) para não quebrar `/plataforma` ao renderizar `DashboardVolumeArea`.
- **Suporte — parse JSON seguro**: painel e APIs de chamados não quebram mais com “Unexpected end of JSON input” quando a tabela ainda não existe ou a resposta vem vazia; mensagem amigável pedindo migração.
- **Suporte no painel**: `/admin/suporte` com Ajuda (artigos), Meus chamados e Falar conosco (WhatsApp/e-mail + ticket). Inbox em `/plataforma/suporte`. Env `SUPPORT_WHATSAPP_E164` / `SUPPORT_EMAIL`. Ver [`docs/suporte.md`](./suporte.md).

## 2026-07-20

- **Marca Barbernegon — nova logo**: selo BN (`barbernegon-logo.png`) na nav/footer públicos, login/cadastro, painel admin e favicon (substitui `logo.jpeg` da plataforma).
- **Pitch investidor**: texto one-pager / roteiro atualizado com Starter/Pro (R$ 79 / R$ 129), Asaas (SaaS vs salão), clube, WhatsApp e pedido de piloto/GTM.
- **WhatsApp admin — número internacional**: o campo “Número de WhatsApp” aceita `+…` (ex. número de teste Meta `+15551540355`) sem a máscara BR; `wa.me` não força mais DDI 55 quando o valor começa com `+`.
- **Clube — fix lista de clientes do histórico**: `GET /api/admin/booking-clients` filtrava `organizationId` direto em `Appointment` (campo inexistente) e quebrava o painel com “Unexpected end of JSON input”. Agora usa `appointmentScopeWhere` (`unit.organizationId`); o reload do clube trata resposta vazia/não-JSON com segurança.
- **Clube — escolher cliente do histórico**: em Vincular cliente (balcão), lista quem já agendou (`GET /api/admin/booking-clients`); ao selecionar, preenche nome e telefone. Ainda dá para digitar cliente novo.
- **WhatsApp — gate do assistente**: `isMetaWhatsAppPlatformConfigured` passa a exigir só `META_WEBHOOK_VERIFY_TOKEN` (alinhado à docs). Sem `META_APP_SECRET` o painel deixa de mostrar “plataforma preparando”; o POST do webhook só valida assinatura quando o secret existir. Ainda faltam App Meta + Phone number ID/token no salão para o bot falar.
- **Clube — adesão no cartão**: no balcão (`/admin/clube`) e na página pública `/{slug}/clube` dá para escolher **PIX** ou **cartão de crédito** (mesmo fluxo do plano SaaS: fatura Asaas para cadastrar o cartão; recorrência automática). Campo `billingType` em `createClubSubscription` / APIs admin e pública.
- **Clube — gestão de assinatura do cliente**: em `/admin/clube` o salão vê status legível (Ativa / Em atraso / Pausada / Cancelada) e pode **Pausar**, **Reativar**, **Postergar** (1–90 dias, atualiza Asaas `nextDueDate`) ou **Cancelar**. Cliente é notificado por WhatsApp (bot ativo) e e-mail (Resend + e-mail cadastrado). Webhook Asaas de atraso/cancelamento também avisa. Libs: `club-subscription-actions.ts`, `club-notify-client.ts`; rotas `…/pause`, `…/resume`, `…/postpone`.

## 2026-07-17

- **Upload de mídia — limite maior**: imagens do canvas/marca passam de 6 MB para **20 MB**; o proxy Next (`proxyClientMaxBodySize`) sobe para 45 MB (antes cortava em 10 MB e gerava “Formulário inválido” em fotos de celular ~16 MB). Upload Cloudinary por stream (sem base64). Vídeo continua até 40 MB.
- **Configurações profissionais**: `/admin/configuracao` acessível a todos os papéis. Seções **Aparência** (tema claro/escuro — casa do toggle; removido da sidebar), **Funções da barbearia** (marketplace, bot WhatsApp, Asaas, checklist “Primeiros passos” via `onboardingJson.hideChecklist`) e **Textos auxiliares** (OWNER). Componentes: `admin-config-appearance.tsx`, `admin-config-feature-toggles.tsx`.
- **Painel — modo claro**: chrome autenticado `/admin/(panel)` ganha tema claro opcional (`BN_LIGHT` + `.brand-onyx[data-theme="light"]`). Preferência em `localStorage` (`bn-admin-theme`) + cookie anti-flash; default escuro. Marketing/login/tenant públicos inalterados; canvas: só o chrome do studio segue o tema.
- **Canvas — prévia de enquadramento no mobile**: no sheet de edição, Zoom/posição da foto ganham **Prévia no quadro** sticky (mesma proporção e crop do elemento), porque o painel cobre o canvas no celular; sliders mais altos para toque; miniatura estática removida para não duplicar.
- **WhatsApp — env de teste na Railway**: gravados `WHATSAPP_TOKEN_ENCRYPTION_KEY`, `META_WEBHOOK_VERIFY_TOKEN`, `META_GRAPH_VERSION=v21.0`. Checklist de teste (Meta + webhook + `/admin/whatsapp`) em [`docs/whatsapp-meta.md`](./whatsapp-meta.md). Falta o dono colar `META_APP_ID` / `META_APP_SECRET` quando criar o App Meta.
- **Canvas — escalonar foto no quadro**: em Imagem/Mídia (e fundo do Hero), o inspector ganha **Zoom** (100–300%) + posição horizontal/vertical para enquadrar a foto sem cortar errado; props `mediaZoom`, `mediaPosX`, `mediaPosY`.
- **Admin mobile iPhone — menu vs canvas**: o studio fullscreen usava `top-14` fixo e, no Safari com notch, invadia o header e às vezes pintava por cima do drawer. Agora o topo segue a altura real do header (`--admin-mobile-top`); com o menu aberto o canvas fica oculto; drawer em z-index alto + safe-area.
- **Canvas — zoom com scroll como na main**: a coluna do palco ganhou `min-w-0` + `overflow-hidden` (o wrapper do empty-state quebrava o flex). Com zoom alto voltam as barras de rolagem internas em vez de cortar o painel direito.
- **Canvas `/admin/site` (A–D)**: chrome BN + `AdminPageHeader`; labels sem jargão (Desktop/Celular, Escurecer fundo, Ordem); modal BN no lugar de `window.confirm`; publicar com toast “Alterações no ar” e chip Não salvo/No ar; onboarding `canvasStudioSeen` (escolher modelo → marca → publicar); atalhos Delete/Ctrl+D/setas/Esc/Ctrl+S; painel Camadas; preview celular local; “Gerar versão celular” com confirmação. Componentes: `canvas-confirm-modal`, `canvas-layers-panel`, `canvas-onboarding`, `canvas-phone-preview`.
- **P1 continuidade da marca (painel `/admin`)**: chrome com `.brand-onyx` + Montserrat (`layout` do painel); sidebar agrupada (Visão geral / Operação / Marca & presença / Financeiro / Conta) em `admin-panel-nav.tsx`; cabeçalhos via `AdminPageHeader` (sem Bebas); checklist de onboarding e KPIs da visão geral com superfícies BN. Features profundas (canvas, WhatsApp, charts) intactas.
- **P0 continuidade da marca**: tokens canônicos `--bn-*` / `src/lib/brand-tokens.ts` + classe `.brand-onyx`; `/planos` movido para `src/app/(public)/planos` (mesma nav/footer da landing); link **Planos** na nav pública; `SaasPlanComparison` sem Bebas/`brand-*` (Montserrat + tokens BN); footer do admin trocado de `SiteFooter` (tenant) por “Barbernegon · Painel”.
- **Auth premium (login + cadastro)**: `/admin/login` e `/cadastro` no visual Dark Cinematic + Electric Blue — shell compartilhado (`auth/auth-shell.tsx`), campos com show/hide de senha; cadastro em **split full-bleed** (foto ocupa a metade esquerda com marca + destaques; banner fotográfico compacto no mobile); slug com prefixo `barbernegon.com/`; sem Navbar legado no login.
- **Mobile da superfície pública**: nav com menu drawer + lock de scroll + safe-area; hero/CTAs/seções da landing sem overflow; transição de página sem blur no mobile.
- **Navegação pública unificada**: grupo de rotas `src/app/(public)/` com shell compartilhado (`PublicBrandShell`) — mesma nav/footer em Home, Barbearias e Favoritos; underline animado; transição de página (fade/slide); tipografia Montserrat via `--font-brand-headline`.
- **Nav compartilhada Barbernegon**: `BarbernegonNav` em `src/components/brand/barbernegon-nav.tsx` — mesma navegação na landing e em `/explorar*` (Home, Barbearias, Favoritos, Para o salão, Entrar); logo e Home voltam à landing.
- **Landing premium Stitch**: `/` passa a usar o layout *barbernegon_landing_page_premium* — hero full-bleed com foto, nav Home/Favoritos/Para o salão, seções Identidade Real / Site / Operação / CTA; imagens em `public/images/landing/`; Montserrat nos títulos. Componentes em `src/components/landing/`.
- **Docs Stitch — design system**: criado [`docs/stitch-design-system.md`](./stitch-design-system.md) (formato Google Stitch `DESIGN.md`) a partir do design real da landing Barbernegon Electric Blue, tokens globais, tenant e inventário de telas.
- **Explorar — mobile + toque no card**: hero e busca adaptados ao celular (altura natural, chips com scroll, dica inline); toque na área do card abre `/{slug}/agendar` (não só o botão Agendar).
- **Explorar — redesign Onyx & Azure**: `/explorar` replica o layout Stitch imersivo (hero full-bleed com carrossel Ken Burns, busca centralizada, chips e cards tonais); tipografia Montserrat nos títulos; header sticky + footer compartilhados com `/explorar/favoritos`. Busca fuzzy, geolocalização, favoritos, mapa e avaliações permanecem.

## 2026-07-16

- **Assinatura SaaS PIX ou cartão**: em `/admin/plano` o dono escolhe **PIX** (paga a fatura todo mês) ou **cartão** (cadastra na fatura Asaas; cobrança mensal automática). `POST /api/platform/billing` e `undo-cancel` aceitam `billingType`.
- **Planos legíveis + gates claros**: cards Starter/Pro com o que entra (e o que não) alinhados ao código — **Pro libera Caixa e Clube**; trial 14 dias = Pro completo; menu marca “Pro” quando bloqueado; `/planos` e `/admin/plano` usam a mesma comparação.
- **Clube completo para o cliente**: página pública `/{slug}/clube` + PIX/QR na adesão (admin e público); reset de `visitsUsed` a cada pagamento/renovação no webhook; link copiável no painel.
- **Fix Asaas 404 na assinatura**: base URL da API atualizada para `https://api.asaas.com/v3` (produção) e `https://api-sandbox.asaas.com/v3` (sandbox) — a rota antiga `/api/v3` passou a responder 404.
- **Fix Asaas CPF na assinatura**: se o cliente Asaas já existia sem documento, o CPF/CNPJ digitado em `/admin/plano` agora atualiza o cliente antes de criar a cobrança PIX.
- **Máscaras de input (pt-BR)**: CPF/CNPJ, telefone e dinheiro em `br-input-masks.ts` — plano, PIX do agendamento, clube, WhatsApp, marca, serviços (preço/duração), agendamento, perfil e unidades.
- **Canvas Canva-lite (guias + barra)**: linhas-guia roxas ao centralizar/alinhar no arraste; barra de ferramentas **no topo** no mobile (Modelos / Elementos / Texto / Galeria / Marca); ao selecionar: Duplicar / Editar / Opções / Excluir; inspector com conteúdo primeiro. Gutter no painel admin evita corte lateral.
- **UX admin + canvas Canva-lite**: gutter horizontal no layout do painel (páginas como Clube deixam de cortar na lateral); no canvas, barra flutuante ao selecionar (duplicar/excluir/camada/bloquear), propriedades de conteúdo primeiro e **Posição e tamanho** recolhido; no celular, clicar no elemento abre a folha de edição.

## 2026-07-15

- **Seletor de cor (roda)**: no canvas e em Marca, o `input type="color"` nativo (3 canais) foi trocado por roda com anel de matiz + bolinha no quadrado — arrastar até a cor; `ColorWheelField`.
- **Canvas editor responsivo**: em celular/tablet (`/admin/site`) o studio fica em tela cheia com dock (Biblioteca / Editar / Mais) e folhas inferiores; zoom **Ajustar** ao tamanho da tela; alças de resize maiores ao toque. Desktop mantém as 3 colunas.
- **Explorar — cidade fuzzy + localização**: busca parcial/fuzzy sem acento (ex.: `sao` / `sao jose` → São José dos Campos); resultados **enquanto digita** (debounce); botão **Perto de mim** (`GET /api/marketplace/geocode`).
- **Admin — link da reserva do cliente**: na tabela de agendamentos, **Copiar link** e **WhatsApp** reenviam `/minha-reserva/[token]`. O token **não expira por data**; remarcar/cancelar só com status Confirmado e horário futuro; ver/avaliar continua depois.
- **Explorar — comentários das avaliações**: clique na nota do card abre modal com estrelas, primeiro nome e comentário (`GET /api/marketplace/reviews?slug=`).
- **Ops — gráficos na visão geral**: `/plataforma` com taxas (% marketplace/ativos/trial/canceladas), abas **7d/30d**, áreas de cadastros e agendamentos, pizzas de mix de plano e tier (`getPlatformOverview` + Recharts).
- **Cancelar plano SaaS (`/admin/plano`)**: dono cancela a assinatura Barbernegon — trial/pagamento pendente vira Cancelado na hora; plano Ativo para cobranças e segue até o fim do período (`planCancelAt`), com opção de desfazer. APIs `POST /api/platform/billing/cancel` e `/undo-cancel`. Migração `20260716010000_organization_plan_cancel_at`.
- **Remarcação no salão + avisos bilaterais**: painel `/admin` pode **Remarcar** (data/hora) além de cancelar/concluir; cliente e profissional são avisados (WhatsApp + e-mail quando houver contato; push/e-mail ao barbeiro). Cliente remarcar/cancelar em `/minha-reserva` ou WhatsApp também avisa o salão (`appointment-change-notify.ts`).
- **Ops — entrada secreta**: `/plataforma/login` só existe com `?k=PLATFORM_OPS_GATE` (senão 404); API de login exige a mesma chave; sem sessão em `/plataforma` → 404 (não revela URL); link Ops removido do admin do salão.
- **Ops exclusivo `/plataforma`**: login próprio (`/plataforma/login` + `POST /api/plataforma/login`); shell com sidebar (visão geral, barbearias, marketplace, consumidores); overview enriquecido (trials 7/14d, agenda 30d, reviews); marketplace ops + DELETE review; consumidores = agendamentos cross-tenant. Gate deixa de usar `/admin/login`.
- **Canvas — grade alinhada**: modelo **Estúdio** redesenhado em múltiplos de 8px (hero 70/30, galeria 3 colunas iguais); snap/guias unificados (`canvas-layout-grid.ts`); no editor: **Alinhar tudo à grade**, alinhar elemento à grade e ao arteboard (inspector).
- **Admin — sidebar vertical**: menu do painel (`/admin`) passou de pills horizontais para sidebar fixa (drawer no mobile); layout sem a Navbar pública.
- **Domínios separados (consumidor vs B2B)**: com `NEXT_PUBLIC_MARKETING_HOST` + `NEXT_PUBLIC_MARKETPLACE_HOST`, o `proxy.ts` isola a landing (`/`, `/cadastro`, `/planos`, admin/ops) do marketplace — no host consumer `/` reescreve para `/explorar` e rotas B2B redirecionam; no marketing, `/explorar*` redireciona ao host consumer. Helpers em `public-hosts.ts`.
- **Painel plataforma `/plataforma`**: console exclusivo Barbernegon Ops (cross-tenant) — métricas, lista/detalhe de barbearias, alterar plano/trial/`marketplaceListed`. Acesso: `PLATFORM_ADMIN_EMAILS` + `SEED_OWNER_EMAIL`. Login em `/admin/login?from=/plataforma`.
- **Marketplace — notas, favoritos e mapa**: cards com média de estrelas, coração (localStorage) + `/explorar/favoritos`, badge de cidade e modal “Ver no mapa”; avaliação via link `/minha-reserva/[token]` pós-atendimento (`OrganizationReview`, `ratingAvg`/`ratingCount`); admin pode **Concluir/Cancelar** agendamento. Migração `20260715230000_organization_reviews`.
- **Marketplace `/explorar`**: busca de barbearias por serviço/cidade/categoria; cards levam ao site `/{slug}` (Ver site) ou a `/{slug}/agendar`; opt-in `Organization.marketplaceListed` em `/admin/marca`. API `GET /api/marketplace/shops`. Migração `20260715220000_marketplace_listed`.

## 2026-07-14

- **Canvas — spacer e blocos tipo marca**: espaço aparece listrado com rótulo no editor (invisível no site); biblioteca com aba **Prontos** (faixa sólida, painéis, botões); seções **Faixa de cor** e **Manhã · Tarde · Noite**.
- **Canvas — artes de fundo**: padrões mais contrastantes + novos (planta, cruzes, malha, verticais, anéis, ondas, faíscas); miniaturas reforçadas; guia do editor some quando há arte ativa.
- **Canvas — artes de fundo**: no painel de tema (`/admin/site`), seletor **Arte de fundo** (sólido, quadriculado, pontos, diagonais, linhas, brilho, grão, xadrez); a grade fina do editor é só guia e não vai para o site.
- **Canvas — desfazer/refazer**: botões Voltar/Avançar no editor (`/admin/site`) + atalhos Ctrl+Z / Ctrl+Y (⌘ no Mac); arrastar/redimensionar conta como um passo.
- **UX WhatsApp/Pagamentos para leigo**: telas `/admin/whatsapp` e `/admin/pagamentos` em passos simples; explica como o dinheiro vai da Asaas para o banco; webhook Asaas do salão criado **automaticamente** ao salvar o código; número WhatsApp atualiza o link do site. Guia: [guia-whatsapp-e-pagamentos.md](./guia-whatsapp-e-pagamentos.md).
- **Paleta global amarelo → azul**: tokens `brand-*` / `--brand` em `globals.css`, gradientes do body, seleção, scrollbars, checkboxes e `.heading-gradient` alinhados a electric blue (`#3b82f6` / `#8eb6ff`, fundo `#0f1419`). Defaults de cadastro/marca/canvas e sombras hardcoded de agendamento/hero/admin passam a azul; orgs com `primaryColor` já salva no banco só mudam ao editar a marca.
- **Landing Stitch aplicada (azul)**: layout Dark Cinematic do export Stitch (nav glass, hero “Sua barbearia. Sua cara.”, cards Identidade Real, seção site, intelligence, CTA); paleta **electric blue** no lugar do violeta; shader WebGL + orb hero; Geist + JetBrains Mono. Ver `src/components/landing/`.
- **Landing Barbernegon redesenhada do zero**: identidade ink + mint signal (Syne/Manrope), hero interativo sem vídeo cinema, sticky story, bento tilt, cursor/glow/magnetic CTAs, marquee e contadores — conteúdo comercial preservado. Componentes em `src/components/landing/`.
- **Pagamentos Asaas**: billing SaaS (Starter/Pro) na conta da plataforma; cada salão conecta API key em `/admin/pagamentos` e recebe PIX/clube direto. Webhook `/api/webhooks/asaas`, gates Pro (caixa/clube), crédito de clube no agendamento. Ver [pagamentos-asaas.md](./pagamentos-asaas.md). Migração `20260714210000_asaas_payments`.
- **WhatsApp Cloud API (Meta)**: bot multi-tenant (agendar / remarcar / cancelar), webhook `/api/webhooks/whatsapp`, admin `/admin/whatsapp`, confirmação/cancelamento outbound, cron `npm run whatsapp:reminders`. Ver [whatsapp-meta.md](./whatsapp-meta.md). Domínio compartilhado em `booking-domain.ts`. Migração `20260714200000_whatsapp_cloud_api`.

## 2026-07-13

- **Agendar (`/{slug}/agendar`)**: conteúdo sob a navbar fixa estava cortado — `main` com `pt-20 sm:pt-24`.
- **Marca (`/admin/marca`)**: cor principal com seletor visual (`type=color`); logo e mídia padrão com botão **Carregar do dispositivo** + preview; URL externa opcional.
- **Fix modelos → clássico**: templates com divisor fino / barra neon (`w`/`h` baixos) ou `borderRadius` pill (999) falhavam no Zod e `parseSiteCanvasConfig` caía no layout clássico. Schema afrouxado (`w`≥4, `h`≥1, radius≤999); API valida o modelo antes de gravar.
- **Modelos de página — identidade estrutural**: todos os 13 layouts com conteúdo reescritos com arquiteturas distintas (split 50/50, magazine spine, hero full, sidebar, barras neon, grade brutalista, faixas maré, ritual centrado, formas Bauhaus, mapa-first); `layoutHint` no seletor reflete a estrutura, não só a cor.
- **Upload de mídia no canvas**: no inspector (`/admin/site`), Imagem/Mídia/Hero usam botão **Carregar do dispositivo** (abre seletor de arquivos); link externo fica opcional. Aceita JPEG/PNG/WebP (6 MB) e MP4/WebM (40 MB) via Cloudinary (`kind: canvas`). Site público renderiza vídeo em loop.
- **Modelos de página**: +6 layouts (neon, brutalista, ocean, boutique, bauhaus, rua) — total 14 em `canvas-page-templates.ts`.
- **Paleta do Catálogo no canvas**: cards de serviço (`ServiceCard` themed) seguem Principal (preço/badge), Superfície (fundo) e Texto; tokens `brand-*` / `brand-surface-*` sobrescritos pelo tema do canvas.
- **Performance produção**: Prisma com Pool `pg` limitado (`max` 5) + singleton sempre em `globalThis` (evita esgotar conexões e requests “travados”); `getOrganizationBySlug` com `cache()` do React; instrumentation de ensure-owner desligada (já cobre `start:prod`).
- **Modelos de página completos**: 8 layouts distintos (blank, classic, studio, minimal, moderno, editorial, impacto, noir) em `canvas-page-templates.ts` — temas, tipografia e composição próprios; seletor **Modelos de página** em `/admin/site`.
- **Presets do canvas**: variantes de botão/badge/painel/texto/hero; seções pré-montadas (hero+diferenciais, CTA, serviços, prova social, intro, contato+rodapé); tipografia no tema (`src/lib/canvas-presets.ts`). Biblioteca com abas Itens / Seções / Botões.
- **Biblioteca do canvas enriquecida**: novos tipos `hero`, `panel`, `grid`, `divider`, `badge`, `spacer`; painel **Cores do sistema** no editor (`ThemePanel`); preview aplica tokens de marca ao vivo (`canvas-theme-style.ts`).
- **Canvas tipo Canva (`siteJson` v2)**: arteboards desktop/mobile + elementos com posição/tamanho absolutos (`src/lib/site-canvas.ts`). Público: `TenantCanvasRenderer`. Editor: **`/admin/site`**. Migração automática v1→v2. **`/admin/marca`** fica só identidade.
- **Site institucional 100% do tenant**: rotas `/{slug}` sem fallback da Zé; cadastro com template classic.

## 2026-05-04

- **Serviços — preços por unidade**: adicionado suporte para **"Overrides"** de preço, duração e disponibilidade de serviços por `BarbershopUnit`. O admin pode configurar exceções no cadastro do serviço para cada loja, mantendo um valor "padrão" global. O formulário de agendamento público e o dashboard agora reagem dinamicamente aos preços e horários da unidade selecionada. Adicionada a tabela `BarbershopUnitService` no Prisma para gerenciar as regras.
- **Migração `20260412120000_barbershop_unit_service`**: SQL que cria a tabela **`BarbershopUnitService`** no Postgres (sem ela, qualquer página/API com `include: { unitOverrides: true }` gerava **500**). Em produção, depende de **`prisma migrate deploy`** no arranque (`start:prod`).
- **Cadastro SaaS**: falha **500** em `POST /api/cadastro` porque `Organization.planStatus` estava como **TEXT** e o Prisma esperava o enum **`OrganizationPlanStatus`**. Migração **`20260713213000_organization_plan_enums`** + ajuste na migração Barbernegon para criar os enums.

## 2026-04-23

- **Perfil no painel — edição de e-mail**: usuários agora podem alterar seu próprio e-mail de login na página de perfil (`/admin/perfil`). A API (`PATCH /api/auth/profile`) agora aceita a alteração e valida se o novo e-mail já não está em uso por outro membro da equipe. A restrição anterior (que exigia um administrador na Equipe para alterar o e-mail) foi removida do componente `admin-profile-form.tsx`.

## 2026-04-11

- **Migração `service_per_unit` (SQL)**: remoção do único antigo em **`Service.name`** usa **`DROP INDEX IF EXISTS`** e **`DROP CONSTRAINT IF EXISTS`** — bases criadas com **`db push`** costumavam ter **`Service_name_key`** só como índice; **`DROP CONSTRAINT`** falhava e impedia criar **`unitId`**. Ver **`docs/operacao.md`** (coluna em falta / P3005).
- **Serviços por unidade**: `Service` com **`unitId`** obrigatório e unicidade **`(unitId, nome)`**; agendamento público e APIs já filtram por unidade. **Admin**: `GET|POST /api/admin/services` com **`unitId`** / **`unitName`**; `PATCH` aceita mudar unidade; painel **`/admin/servicos`** com filtro e select de unidade; seed com **`unitId_name`**.
- **Agendamento — cards de profissional**: dropdown de seleção de barbeiro em `/agendar` e resumo lateral substituído por **cards visuais** com foto (Cloudinary), fallback com inicial do nome, e badge ✓ animado (Framer Motion `layoutId`); inclui opção "Qualquer disponível" com ícone de grupo. `getBarbersForBooking` em `data.ts` agora retorna `imageUrl`. Componente `booking-form.tsx`; tipo de props atualizado para `{ id, name, imageUrl }`.
- **Mobile — correção de paleta marrom**: fundos com `bg-brand-500/10..25` (amarelo + opacidade baixa sobre preto) apareciam marrom em telas mobile com gamut reduzido. Criados tokens sólidos pré-misturados `brand-surface-{5,10,15,20,25}` em `globals.css` (`@theme`). Substituídas as ocorrências em `service-card.tsx` (badge de duração), `booking-form.tsx` (cards, datas, horários, sucesso) e `manage-reservation-client.tsx` (datas e horários de remarcação).
- **Paleta marca**: tokens **`brand-*`** e gradiente **`.heading-gradient`** alinhados a **amarelo/dourado** (removido rosa `#fb7185` do título); fundo e realces em `globals.css`. Texto do hero: **«Experiências únicas para»** (concordância) + constante `BARBER_SLOGAN_SECONDARY`.
- **OWNER no deploy (reforço)**: lógica partilhada em **`src/lib/ensure-owner-with-prisma.ts`**. Em **`NODE_ENV=production`**, **`src/instrumentation.ts`** chama a mesma rotina no arranque do Next (idempotente), além de **`tsx scripts/ensure-owner.ts`** no `start:prod` — cobre o caso em que o serviço na Railway usa só **`next start`** sem o script. Tratamento de corrida **`P2002`** na criação.

## 2026-03-28

- **`ensure-owner`**: ligação à base passa a priorizar **`DATABASE_URL`** (como a API), não `DATABASE_PUBLIC_URL`, para o OWNER ser criado na mesma base que o login; `trim` em senha; logs de diagnóstico.
- **Deploy — OWNER automático**: `scripts/ensure-owner.ts` + `start:prod` (`prisma migrate deploy` → ensure-owner → `next start`). Em **produção**, com `SEED_OWNER_EMAIL` e `SEED_OWNER_PASSWORD` no ambiente, cria o proprietário no arranque (idempotente). Script `npm run ensure-owner`.
- **Postgres Railway no PC**: variável opcional **`DATABASE_PUBLIC_URL`** (URL TCP público do plugin Postgres) — `prisma.config.ts`, `prisma/seed.ts`, `scripts/create-owner.ts` e `prisma/database-url.ts` usam-na em preferência a `DATABASE_URL` para seed/migrate/create-owner fora da cloud (`railway run` é local). Docs e `.env.example` corrigidos (mito do `railway run`).
- **Docs Railway**: secção em `docs/railway.md` sobre erro **`postgres.railway.internal`** ao correr seed/Prisma no PC; nota em `.env.example`.
- **Railway / Docker (build)**: **`Dockerfile`** na raiz com **`node:24-bookworm-slim`** + **`railway.toml`** → **`builder = "DOCKERFILE"`** — Railpack/Nixpacks gerados usavam **Node 18** e ignoravam `nixpacks.toml`, falhando no Prisma 7. **`.dockerignore`** para contexto de build. `nixpacks.toml` mantido como referência. `package.json` → `engines.node` **>=20.19.0**.
- **Logo da marca**: ficheiro **`public/images/logo.jpeg`** (identidade Zé do Corte Barbearia) adicionado ao repositório; **`BrandLogo`**, **`metadata.icons`** em `layout.tsx` e ícone em **`public/sw.js`** passam a usar **`/images/logo.jpeg`** em vez de `logo.svg` placeholder.
- **Web Push ao barbeiro**: modelo **`StaffPushSubscription`** + migração; **`public/sw.js`**; **`/admin/perfil`** — bloco para ativar/desativar push neste dispositivo (`admin-push-notifications.tsx`). APIs **`GET /api/auth/push/config`**, **`POST`/`DELETE /api/auth/push/subscribe`**. Pacote **`web-push`**. Se o profissional tiver subscrição ativa e VAPID configurado (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, opcional `VAPID_SUBJECT`), **não** enviamos e-mail Resend para novo agendamento atribuído — só push; sem subscrição, mantém-se o e-mail. `notify-barber-booking.ts`, `push-notify-staff.ts`, `web-push-config.ts`. Documentação e **`.env.example`** atualizados.
- **Dashboard — Volume no tempo**: buckets por dia/hora/semana passam a usar o fuso **`America/Sao_Paulo`** (`BARBER_TIMEZONE` em `constants.ts`, `date-fns-tz` em `dashboard-period.ts`), evitando deslocar o pico para outro dia quando o servidor está em UTC (ex.: Railway). Tooltip do gráfico em português (**reserva(s)** em vez de **count**).
- **Logo na UI**: `BrandLogo` deixou de usar `next/image` para o SVG em `public/images/logo.svg` — o otimizador de imagens do Next falha com este ficheiro em muitos deploys (ícone partido + texto do `alt`). Passa a usar `<img>` nativo.
- **Deploy Railway**: `railway.toml` + `nixpacks.toml` (Node 20, `npm ci`); script **`npm run start:prod`** (`prisma migrate deploy` + `next start --hostname 0.0.0.0`); migração inicial em **`prisma/migrations/0_init`** + **`migration_lock.toml`**; `engines.node` no **`package.json`**. Documentação **`docs/railway.md`**, nota em **`.env.example`** e **README**.
- **Dashboard — gráfico Pagamentos (concluídos)**: o empilhado contava só reservas com **início** (`startsAt`) no período; recebimentos usam **`paidAt`**, ficando vazio quando o pagamento caía no mês e o atendimento noutro. Passa a unir por `id` reservas confirmadas/concluídas com início **ou** pagamento no período. Texto de ajuda e **Recebimentos** (“registrada”) ajustados.
- **Telemetria por unidade — filtros de janela**: secção reposicionada **abaixo** das abas **Período dos gráficos**; abas **Janela da telemetria** — **Hoje e semana** (comportamento anterior) ou **Período dos gráficos** (agregação por unidade com o mesmo intervalo e filtros da lista). Query `?telemetryScope=chart`; preservada em paginação, mudança de período e formulário de filtros. `GET /api/admin/dashboard` aceita `telemetryScope`. Componente `dashboard-telemetry-scope-tabs.tsx`.
- **Logo / favicon**: `metadata.icons` e `BrandLogo` apontavam para **`/images/logo.jpeg`**, ficheiro inexistente no repositório (só havia `logo.svg`) — favicon e imagem na UI falhavam. Referências alinhadas a **`public/images/logo.svg`**; `aria-label` do SVG corrigido para **Zé do Corte**.
- **Resumo operacional — indicadores**: tabela reformulada com **taxa de cancelamento**, **% de concluídos entre agendados ativos**, **valor agendado / recebido / pendente de registro no período**, **ticket médio**, **clientes no período vs histórico** e **total de reservas**; descrições orientam ação (ex.: pendências de pagamento). Implementação em `getAdminDashboardSnapshot` (`summaryRows`).
- **Painel `/admin` — filtros no resumo e snapshot alinhado**: o formulário **`AdminAppointmentFiltersForm`** passou para o cartão **Resumo operacional** (`dashboard-summary-table.tsx`); gráficos, cartões superiores, telemetria por unidade e tabela usam **`appointmentListWhere(access, listFilters)`** em **`getAdminDashboardSnapshot`**. Linha nova no resumo: **Valor no período (confirmados + concluídos)** (soma do preço do serviço por `startsAt`), para não confundir com **Valor concluído** / **Recebido** (`paidAt`) quando ainda só há reservas confirmadas. **`GET /api/admin/dashboard`** aceita os mesmos query params de filtro (`status`, `staff`, `unit`, `q`) além de `chartRange`.
- **Dashboard — telemetria por unidade (OWNER/ADMIN)**: secção **Telemetria por unidade** em `/admin` com cartões por loja: inícios **hoje** (confirmado / concluído / cancelado), inícios na **semana civil** (seg–dom), e (com permissão de faturamento) **recebido hoje** (`paidAt`) e **valor concluídos hoje**. Agregação em `getAdminDashboardSnapshot` (`unitTelemetry`); UI `dashboard-unit-telemetry.tsx`. Cartões superiores mantêm totais globais; linha **Sem unidade** se existirem agendamentos antigos sem `unitId`.
- **Dashboard — gráficos Recebimentos / Pagamentos**: a linha de recebimentos passou a usar qualquer agendamento **não cancelado** com `paidAt` no período (antes só **COMPLETED**), alinhado a **Marcar como pago** em reservas **CONFIRMED**. O empilhado **Pago / A receber** conta **CONFIRMED** e **COMPLETED** com **início** (`startsAt`) no período das abas; textos de ajuda atualizados.
- **Painel `/admin` — filtros na tabela de agendamentos**: query `status`, `staff` (`none` = sem profissional), `unit`, `q` (nome/telefone/e-mail, insensível a maiúsculas); formulário **`AdminAppointmentFiltersForm`** (GET); **`getAdminAppointmentsPaginated`** usa **`appointmentListWhere`** (`admin-appointment-list-where.ts`). Paginação e abas **Período dos gráficos** mantêm os filtros. **`admin-list-url.ts`** (parse + URLs) evita importar `staff-access` em componentes cliente.
- **Equipe — expediente compacto**: na lista de funcionários, o expediente fica em **`<details>`** (fechado por defeito) com resumo **Personalizado** / **Horário da barbearia**; ao abrir, **`AdminWorkScheduleForm`** usa **`layout="compact"`** (tabela por dia em vez de cartões altos). **`/admin/expediente`** mantém o layout confortável em cartões.
- **Equipe — expediente do barbeiro (gestão)**: **OWNER** e **ADMIN** alteram o `workWeekJson` de cada **STAFF** em **`/admin/equipe`** (bloco **Expediente**), com **`GET`/`PATCH /api/admin/staff/[id]/work-schedule`** (`canModifyStaffMember`, mesma validação que `work-week.ts`). O **STAFF** continua a usar **`/admin/expediente`** e **`/api/auth/work-schedule`** só para o próprio registo.
- **Home — cartões da equipe**: cada barbeiro (`HomeBarbersGrid`) usa tema de cor e layout estáveis a partir do `id` (`src/lib/barber-card-theme.ts`: 6 paletas, 3 formatos — vertical, foto mais quadrada, cartão largo em desktop). Continua a valer **Descrição no site** + **Mostrar na home** + foto em **Meu perfil**.
- **Dashboard /admin (gráficos vazios)**: período padrão dos gráficos passou de **7 dias** para **mês civil** (`parseDashboardRange` sem `chartRange`); textos esclarecem que os gráficos usam **data de início** do agendamento (reservas só no futuro deixavam “7 dias” sem barras). **OWNER/ADMIN** têm âmbito explícito `{}` em `appointmentScopeWhere` (todas as unidades). Paginação da lista preserva `chartRange`.
- **Cliente altera/cancela sem login**: cada reserva pública ganha `clientManageToken` (UUID); página **`/minha-reserva/[token]`** + **`GET`/`PATCH /api/appointments/manage/[token]`** (ações `cancel` e `reschedule` com mesmas regras de slots que o agendamento). Após **`POST /api/appointments`**, o formulário mostra link para guardar. Reservas antigas sem token não têm gestão por link; `assertPublicBookingSlot` em `src/lib/public-booking-slot.ts` e `excludeAppointmentId` em `appointment-slot-conflict.ts`.
- **Pagamento no balcão + dashboard por período**: `Appointment.paidAt`, `paymentMethod`; dono/admin marcam **Marcar como pago** / **Limpar** e método (PIX, dinheiro, etc.) na lista `/admin` e via **`PATCH /api/admin/appointments/[id]`** (`paidAt`, `paymentMethod`). Gráficos com filtro **Hoje / 7 dias / Mês / 3 meses** (`?chartRange=`), séries de volume (área), recebimento por `paidAt` (linha), pizza de status, barras por serviço, empilhado pago vs a receber; **`GET /api/admin/dashboard?chartRange=`**. Export Excel: **ValorServico**, **PagoEm**, **MetodoPagamento**. `src/lib/dashboard-period.ts`, componentes `dashboard-period-tabs`, `dashboard-volume-area`, `dashboard-revenue-line`, `dashboard-payment-stack`.
- **Expediente por barbeiro**: campo `StaffMember.workWeekJson` (JSON semanal, chaves `0`–`6`); página **`/admin/expediente`** (só **STAFF**) + **`GET`/`PATCH /api/auth/work-schedule`**; `src/lib/work-week.ts` (validação dentro do horário da loja). Com personalização, **`GET /api/appointments/available?staffMemberId=`**, **`POST /api/appointments`** e **`PATCH /api/admin/appointments/[id]`** respeitam o expediente do profissional; `null` em `workWeekJson` = mesmo comportamento de antes (só regras da barbearia).
- **Resend — notificação ao barbeiro**: pacote **`resend`**; `src/lib/notify-barber-booking.ts` + env **`RESEND_API_KEY`**, **`RESEND_FROM_EMAIL`**. E-mail ao **`StaffMember.email`** quando o agendamento passa a estar atribuído a ele ( **`POST /api/appointments`** com `staffMemberId` ou **`PATCH /api/admin/appointments/[id]`** com nova atribuição). **`/agendar`**: lista **Profissional (opcional)** (`getBarbersForBooking`), disponibilidade com query **`staffMemberId`**; conflitos de horário por profissional em `appointment-slot-conflict.ts`. Documentação em `docs/operacao.md`, `.env.example`, `README.md`.
- **Home — secção Equipe (`#equipe`)**: barbeiros com `STAFF`, `showOnWebsite` e texto `websiteBio`; foto de `profileImageUrl` (Meu perfil). Dados em `getPublicBarbers` (`src/lib/data.ts`), UI `home-barbers-grid.tsx`; link **Equipe** na navbar. Em **`/admin/equipe`**, por funcionário: descrição no site + “Mostrar na home” + **Guardar página inicial** (`PATCH /api/admin/staff/[id]` com `websiteBio` / `showOnWebsite`; só válido para `STAFF`).
- **Serviços (`/admin/servicos`)**: enum **`ServiceCategory`** no Prisma; UI em **cartões** com filtro por tipo, busca por texto, **criar** (`POST /api/admin/services`), **editar** (`PATCH`), **excluir** (`DELETE` se não houver agendamentos); `src/lib/service-category.ts`. Seed e `data.ts` com categorias nos três serviços de exemplo.
- **Unidades**: só **`OWNER`** altera nome, slug, endereço, cidade e telefone (`admin-units-manager.tsx` + `PATCH /api/admin/units/[id]`); **`ADMIN`** mantém criar unidade, ativar/desativar e definir padrão. Ver [admin-hierarquia.md](./admin-hierarquia.md).
- **Dev no Windows**: script **`npm run dev:webpack`** (`next dev --webpack`) e secção em [operacao.md](./operacao.md) para erros do Turbopack (`Compaction failed`, `ENOENT` em `.next\dev`).
- **Prisma + Turbopack (dev)**: `serverExternalPackages` passa a incluir **`@prisma/client`** para evitar cópia desatualizada do cliente dentro de **`.next/dev/node_modules`** após `prisma generate` (erro `Unknown field` em `StaffMember`). Nota em [operacao.md](./operacao.md).
- **Perfil no painel + Cloudinary**: `StaffMember.phone`, `profileImageUrl`, `profileImagePublicId`; rota **`/admin/perfil`** (`admin-profile-form.tsx`); **`PATCH /api/auth/profile`** (nome, telefone, senha com confirmação da atual); **`POST` / `DELETE /api/auth/profile/avatar`** (multipart, JPEG/PNG/WebP até 4 MB). Pacote **`cloudinary`**, `src/lib/cloudinary-server.ts`, variáveis **`CLOUDINARY_CLOUD_NAME`**, **`CLOUDINARY_API_KEY`**, **`CLOUDINARY_API_SECRET`** (`.env.example`, `docs/operacao.md`). `StaffAccess` inclui `displayName`, `phone`, `profileImageUrl`; `admin-panel-nav` com atalho e miniatura. `next.config.ts`: `images.remotePatterns` para `res.cloudinary.com`, `serverExternalPackages` inclui `cloudinary`.
- **Agendamento ↔ profissional (`staffMemberId`)**: campo opcional em `Appointment` + relação com `StaffMember`; papel **STAFF** vê só agendamentos em que é o profissional atribuído (lista paginada, métricas e gráficos do dashboard). **OWNER/ADMIN** atribuem na coluna **Profissional** em `/admin` ou via **`PATCH /api/admin/appointments/[id]`** (`{ "staffMemberId": "<id>" | null }`, mesmo `unitId` do barbeiro). Export Excel com coluna **Profissional**. `appointmentScopeWhere` em `src/lib/staff-access.ts`; rótulos em `src/lib/staff-display-names.ts`.
- **Dashboard `/admin`**: gráfico de pizza (status no mês), barras horizontais por serviço (mês), tabela-resumo operacional; dados agregados em `getAdminDashboardSnapshot` (`statusSlicesMonth`, `servicesMonth`, `summaryRows`, `monthLabel`). API `GET /api/admin/dashboard` passa a incluir os mesmos campos no JSON.
- **Admin /admin**: removido o bloco de desenvolvimento `AdminDevChecklist` (checklist azul); o ficheiro `admin-dev-checklist.tsx` foi eliminado. A configuração continua documentada em `docs/configurar-admin.md`.
- **Senhas do painel**: comprimento mínimo **6** caracteres (`src/lib/password-policy.ts`); e-mail do painel com `staffEmailSchema` (aceita domínio sem TLD, ex. `user@intranet`). Login admin: formulário com `noValidate` e campo e-mail em `type="text"` para não bloquear o browser.
- **Script `npm run create-owner`**: `scripts/create-owner.ts` + `dotenv` — cria ou atualiza um `StaffMember` com papel `OWNER` a partir de `CREATE_OWNER_EMAIL` / `CREATE_OWNER_PASSWORD` (fallback `SEED_OWNER_*`); invalida sessões. Documentado em [configurar-admin.md](./configurar-admin.md).
- **Autenticação do painel sem Clerk**: login em **`/admin/login`** com e-mail + senha (`StaffMember.passwordHash` bcrypt); sessões na tabela **`Session`** e cookie HTTP-only (`src/lib/session-cookie.ts`, `src/lib/admin-auth.ts`). APIs **`POST /api/auth/login`** e **`POST /api/auth/logout`**; botão **Sair** em `admin-panel-nav.tsx`. Removidos `@clerk/nextjs`, `src/lib/clerk-config.ts` e a rota `src/app/sign-in`; **`/sign-in`** redireciona para **`/admin/login`** (`next.config.ts`). Proxy (`src/proxy.ts`) sem middleware Clerk. **POST `/api/admin/staff`** exige **`initialPassword`** (mín. 6); **PATCH `/api/admin/staff/[id]`** aceita **`newPassword`** e invalida sessões. Seed cria proprietário inicial com **`SEED_OWNER_EMAIL`** / **`SEED_OWNER_PASSWORD`**. Documentação e **`.env.example`** atualizados; dependência **`bcryptjs`** (+ tipos).

## 2026-03-28

- **Idioma pt-BR + rota Equipe**: textos da UI, comentários e documentação alinhados ao português do Brasil (`utilizador` → `usuário`, `ficheiro` → `arquivo`, `contacto` → `contato`, `equipa` → `equipe`, etc.). Rota do painel **`/admin/equipa`** renomeada para **`/admin/equipe`** (pasta `src/app/admin/equipe`).
- **Clerk + Next.js 16**: `src/middleware.ts` substituído por **`src/proxy.ts`** (`clerkMiddleware`, mesma proteção `/admin` e bypass sem chave `pk_` válida). **`ClerkProvider`** apenas dentro de `<body>` em `src/app/layout.tsx`. Navbar com **`<Show when="signed-in" | "signed-out">`** (`src/components/navbar.tsx` async) + **`SignUpButton`** “Criar conta” (`navbar-client.tsx`).
- **Script `npm run setup:admin`**: `prisma generate` + `db push` + `db:seed`; documentado em `docs/configurar-admin.md`.
- **Documentação admin**: guia [configurar-admin.md](./configurar-admin.md) (BD, Clerk, e-mails, equipe, problemas frequentes); link em [operacao.md](./operacao.md).
- **Painel admin — hierarquia**: três papéis (proprietário, administrador, funcionário) via `StaffMember`, `OWNER_EMAILS`, `ADMIN_EMAILS` e `src/lib/staff-access.ts`. Modelos Prisma: `BarbershopUnit`, `StaffMember`, `BarbershopSetting`; `Appointment.unitId` + unidade padrão no seed. Rotas `/admin/unidades`, `/admin/equipe`, `/admin/servicos`, `/admin/configuracao`; APIs `/api/admin/units`, `staff`, `services/[id]`, `settings`. Métricas: clientes distintos, faturamento mensal (concluídos); funcionário vê só sua unidade e não exporta. Documentação: `docs/admin-hierarquia.md`.
- **Página /agendar**: cabeçalho alinhado à marca (`font-display`, gradiente suave); formulário reorganizado — serviço → data/horário → dados de contato → observações; inputs com borda/foco consistentes, select com seta custom; aviso quando não há slots; resumo lateral com `dl`, valor em destaque e `sticky` no desktop (`booking-form.tsx`, `agendar/page.tsx`).
- **Motion (Framer)**: hover nos ícones de diferenciais (`home-differentials.tsx`) e no painel do estúdio (`hero-studio-panel.tsx`) usava `rotate: [0, ±n, ∓n, 0]` com `transition.type: "spring"` — a Motion só aceita dois keyframes com spring; passou a `type: "tween"` + `easeInOut` para evitar o erro em runtime.
- **Lordicon**: sem `LORDICON_API_TOKEN`, os ícones animados passam a carregar Lottie do CDN público (`lordicon-cdn-ids.ts` + `getLordIconLottieForSlot`); com token permanece a pesquisa na API. `LordIconAnimated` usa `onReady` do `Player` para sincronizar `playFromBeginning` / `goToFirstFrame` e mostra placeholder durante o fetch.
- **UI redes**: logotipos oficiais WhatsApp (verde `#25D366`) e Instagram (gradiente) em `src/components/icons/`; usados na navbar, rodapé e painel de contato.
- **Instagram**: perfil oficial em `BARBER_CONTACT_LINKS.instagramHref` — `https://www.instagram.com/barbeariazedocorte.sjc/` (`instagramUser` para rótulo `@barbeariazedocorte.sjc`).
- **Redes sociais (institucional)**: `BARBER_CONTACT_LINKS` em `src/lib/constants.ts` com `whatsappHref` (link direto WhatsApp) e `instagramHref` (URL completo); helpers em `src/lib/contact-links.ts`. Botões na seção **Contato** (`contact-visit-panel.tsx`), ícones na **navbar** e links no **rodapé** (`site-footer.tsx`).
- **Windows**: `INICIAR_ZE_DO_CORTE.bat` — correção do parser CMD quando `prisma db push` falha (parênteses nas mensagens `echo` dentro do bloco `if` fechavam o bloco e geravam erro); `start` do Next.js passa a usar `ZDC_ROOT` com aspas para pastas com espaços (ex.: `Ze do corte`).

---

## 2026-03-26

- **Hero**: painel lateral `HeroStudioPanel` — tipografia editorial (HOJE / no estúdio), inclinação 3D ao mouse, spotlight âmbar com `useMotionTemplate`, anel cônico animado, filas com hover/focus, link Reservar com micro-interação; respeita `prefers-reduced-motion`.
- **Localização**: endereço real em `BARBER_SHOP_ADDRESS` (`src/lib/constants.ts`) — R. Laurent Martins, 209, Jardim Esplanada, São José dos Campos - SP; mapa e contato na home usam a mesma constante.
- **Marca**: logo da barbearia em `public/images/logo.jpeg`; componente `BrandLogo` na navbar e rodapé; `metadata.icons` + `shortcut` no layout (guia do navegador).
- **Clerk opcional em desenvolvimento**: sem `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` válida (`pk_...`), a app não usa `ClerkProvider`; o **proxy** (`src/proxy.ts`) não invoca Clerk; navbar e `/admin` funcionam em modo local (banner de aviso no admin); APIs admin aceitam requisições só em `NODE_ENV=development`. Produção sem chave: admin API retorna 503, layout admin redireciona. Ver `src/lib/clerk-config.ts`.
- **Docker + Postgres local**: `docker-compose.yml` (Postgres 16, user `postgres`, password `ze_docorte_dev`, banco `ze_do_corte`); `scripts/preparar-postgres.ps1` e `PREPARAR_BASE.bat` para subir o container, atualizar `DATABASE_URL` no `.env`, `prisma db push` e seed.
- **Prisma seed**: `seed` configurado em `prisma.config.ts` (`migrations.seed`); `prisma/seed.ts` usa `@prisma/adapter-pg` como a app (`PrismaClient` exige adapter na v7).
- **Resiliência BD**: `src/lib/data.ts` captura falhas de conexão (ex.: `ECONNREFUSED`, códigos Prisma **P1001** / **P1017**, `PrismaClientInitializationError`) e devolve lista vazia em `getServices()` em vez de derrubar a página; `ensureSeedServices` ignora o mesmo caso. Home e `/agendar` mostram `DatabaseUnavailableNotice` quando não há serviços.
- **Documentação**: [operacao.md](./operacao.md) — seção de resolução do erro Prisma **P1001** (Postgres não acessível em `localhost:5432`); `INICIAR_ZE_DO_CORTE.bat` mostra dicas resumidas quando `db push` falha.

---

## 2026-03-25

- **Documentação**: pasta `docs/` com índice, [arquitetura](./arquitetura.md), [módulos e arquivos](./modulos-e-arquivos.md), [operação](./operacao.md), [como documentar](./como-documentar.md) e este histórico; `README.md` na raiz e `AGENTS.md` referenciam a manutenção dos `.md`.
- **Autenticação admin**: integração **Clerk**; proxy/middleware em `src/proxy.ts` protege `/admin`; `src/app/admin/layout.tsx` + `src/lib/admin-auth.ts` com lista `ADMIN_EMAILS`; APIs `GET /api/admin/dashboard` e `GET /api/admin/export` exigem sessão e e-mail autorizado.
- **Painel admin**: métricas e gráfico passam a usar `src/lib/admin-dashboard.ts` (últimos 7 dias corretos); tabela com paginação `?page=`; botão de exportação Excel na UI.
- **UX/UI**: fonte display (Bebas Neue), ajustes no Hero (scroll), `AnimatedSection`, formulário de agendamento, mapa na seção de contato.
- **Windows**: adicionado `INICIAR_ZE_DO_CORTE.bat` para inicialização com Node/Prisma/`npm run dev`.

---

_(Adicione novas entradas acima desta linha.)_
