"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";

import { BARBERNEGON_LOGO_SRC } from "@/components/brand/barbernegon-mark";
import { VAGA_PERDIDA_CHECKOUT_URL } from "@/lib/constants";
import { cn } from "@/lib/utils";

import "./vaga-perdida.css";

const GUIDE_PRICE = 19.9;
const ANCHOR_PRICE = 97;
const DEFAULT_SLOTS = 11;
const DEFAULT_TICKET = 70;
const SLOT_VALUE = 70;

const MARQUEE_TERMS = [
  "Vaga perdida",
  "Cadeira vazia",
  "Confirmação com prazo",
  "Lista de encaixe",
  "Reposição na hora",
  "Regra da casa",
  "Cola de bolso",
  "Plano de 7 dias",
] as const;

type Leak = {
  title: string;
  desc: string;
  signal: string;
  fix: string;
};

/** Os 5 vazamentos — conteúdo do guia (Marketing/info/vaga-perdida.md). */
const LEAKS: Leak[] = [
  {
    title: "Confirmação sem prazo",
    desc: 'No chat, o "ok, marcado" vira reserva firme pra você e "vou tentar ir" pra ele. Sem prazo claro, a falta é previsível — não é má vontade do cliente, é o combinado que ficou frouxo.',
    signal: 'Mensagem solta de "ok" sem horário-limite pra avisar. Você só descobre a falta quando a cadeira já está vazia.',
    fix: "Confirmação com prazo e mensagem pronta: quem não confirma libera a vaga ainda na véspera.",
  },
  {
    title: "Vaga esfria antes de repor",
    desc: "Cancelou de manhã sem ninguém de prontidão pra entrar? Depois de umas 2 horas, a chance de preencher despenca. O problema não é o cancelamento — é a demora pra avisar quem topa entrar.",
    signal: "Horário livre no meio do rush e ninguém pra chamar. A janela de reposição passa sem fila pronta.",
    fix: "Lista de encaixe com ~10 pessoas flexíveis + mensagem de chamada pronta: abriu vaga, o próximo é chamado na hora.",
  },
  {
    title: "Só o dono sabe o que está livre",
    desc: "Enquanto você responde um por um no WhatsApp, quem perguntou já marcou no salão ao lado. A demanda não sumiu — foi pra quem respondeu mais rápido e mais claro.",
    signal: "Cliente espera resposta, pergunta horário e some. Inventário invisível: o horário existe, mas ninguém vê.",
    fix: "Mostre só o horário que existe de verdade — link próprio de marcação com a cara da casa, sem ida e volta no chat.",
  },
  {
    title: "Cliente alugado de marketplace",
    desc: "Marketplace traz visita, não hábito. O cliente compara seu preço com o da barbearia ao lado, na mesma tela. E o histórico de quem marcou fica com o app — não com você.",
    signal: "Demanda que depende de plataforma de terceiro. Relacionamento e dados ficam fora da sua casa.",
    fix: "Site e link próprios com a marca da barbearia: o cliente marca com você, não com o intermediário.",
  },
  {
    title: "Marcar no chat não parece compromisso",
    desc: "Uma reserva que vive só numa mensagem de WhatsApp é fácil de esquecer ou remarcar sem culpa. Sem âncora visual de compromisso, a falta fica barata pra quem marca.",
    signal: "Horário só no chat — fácil de esquecer, fácil de remarcar, difícil de cobrar com clareza.",
    fix: "Tire a marcação do chat: reserva numa página com a cara da sua marca pesa mais na cabeça do cliente.",
  },
];

type WeekSlot =
  | { kind: "ok"; label: string }
  | { kind: "lost"; label: string; id: string };

const WEEK: { day: string; slots: WeekSlot[] }[] = [
  {
    day: "Seg",
    slots: [
      { kind: "ok", label: "9h · Corte" },
      { kind: "lost", label: "10h · Faltou", id: "s1" },
      { kind: "ok", label: "11h · Barba" },
      { kind: "lost", label: "15h · Vazio", id: "s2" },
    ],
  },
  {
    day: "Ter",
    slots: [
      { kind: "ok", label: "9h · Corte" },
      { kind: "ok", label: "10h · Combo" },
      { kind: "lost", label: "14h · Vazio", id: "s3" },
      { kind: "ok", label: "16h · Corte" },
    ],
  },
  {
    day: "Qua",
    slots: [
      { kind: "lost", label: "9h · Não confirmou", id: "s4" },
      { kind: "ok", label: "10h · Corte" },
      { kind: "ok", label: "14h · Barba" },
      { kind: "lost", label: "16h · Cancelou", id: "s5" },
    ],
  },
  {
    day: "Qui",
    slots: [
      { kind: "ok", label: "9h · Barba" },
      { kind: "lost", label: "11h · Vazio", id: "s6" },
      { kind: "ok", label: "15h · Corte" },
      { kind: "lost", label: "17h · Faltou", id: "s7" },
    ],
  },
  {
    day: "Sex",
    slots: [
      { kind: "ok", label: "9h · Combo" },
      { kind: "ok", label: "10h · Corte" },
      { kind: "ok", label: "14h · Barba" },
      { kind: "lost", label: "17h · Faltou", id: "s8" },
    ],
  },
  {
    day: "Sáb",
    slots: [
      { kind: "ok", label: "8h · Corte" },
      { kind: "lost", label: "9h · Não confirmou", id: "s9" },
      { kind: "ok", label: "11h · Combo" },
      { kind: "lost", label: "13h · Vazio", id: "s10" },
    ],
  },
  {
    day: "Dom",
    slots: [
      { kind: "ok", label: "9h · Corte" },
      { kind: "lost", label: "10h · Cancelou", id: "s11" },
      { kind: "ok", label: "11h · Barba" },
      { kind: "ok", label: "12h · Corte" },
    ],
  },
];

const TOTAL_LOST = WEEK.reduce(
  (n, d) => n + d.slots.filter((s) => s.kind === "lost").length,
  0,
);

const FAQ = [
  {
    q: "Atendo por ordem de chegada. Serve para mim?",
    a: "Serve. Mesmo sem hora marcada, você perde vaga nos horários fracos e com o cliente antigo que some. O guia mostra como usar confirmação e reposição também no atendimento por chegada — e como transformar parte da demanda em horário marcado, que é o que estabiliza a semana.",
  },
  {
    q: "E se meu cliente não gostar de confirmar?",
    a: "Não confirmar também é informação: você descobre o buraco na véspera, não na hora. O guia traz a mensagem certa para esse caso e o passo seguinte — liberar a vaga para a fila de reposição sem constranger ninguém.",
  },
  {
    q: "Preciso de sistema para aplicar o método?",
    a: "Não. O método foi feito para funcionar na mão, com WhatsApp e a cola de bolso no balcão. O sistema entra depois, se você quiser automatizar: é para isso que o BARBERNEGON existe, mas ele não é requisito para o guia funcionar.",
  },
  {
    q: "Em quanto tempo vejo resultado?",
    a: "Sem promessa milagrosa: o plano é de 7 dias porque é em uma semana que você enxerga a diferença no número de buracos — confirmando na véspera e repondo vaga aberta. O tamanho do resultado depende de quantas vagas você perde hoje e de aplicar o método todo dia.",
  },
  {
    q: "Como recebo o guia depois de pagar?",
    a: "Você paga R$ 19,90 no Pix e o guia chega no seu e-mail na hora, para ler no celular. Se em até 7 dias você achar que não valeu, pede o reembolso e devolvemos o valor integral.",
  },
] as const;

function formatBrl(value: number): string {
  return `R$ ${Math.round(value).toLocaleString("pt-BR")}`;
}

function formatGuidePrice(): string {
  return GUIDE_PRICE.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

function BuyLink({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={VAGA_PERDIDA_CHECKOUT_URL}
      className={cn("vp-cta", className)}
      rel="noopener noreferrer"
    >
      {children} <span className="arr" aria-hidden="true">→</span>
    </a>
  );
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return reduced;
}

function useAnimatedNumber(
  target: number,
  reduced: boolean,
  duration = 550,
): string {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = fromRef.current;
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    // Sempre agenda via rAF para não setar estado síncrono no corpo do effect.
    let start: number | null = null;
    const frame = (ts: number) => {
      if (reduced || duration === 0) {
        fromRef.current = target;
        setDisplay(target);
        return;
      }
      if (from === target) {
        setDisplay(target);
        return;
      }
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const eased = 1 - (1 - p) ** 4;
      setDisplay(from + (target - from) * eased);
      if (p < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        fromRef.current = target;
      }
    };
    rafRef.current = requestAnimationFrame(frame);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, reduced, duration]);

  return formatBrl(display);
}

function useReveal(reduced: boolean) {
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const els = root.querySelectorAll<HTMLElement>("[data-reveal]");
    if (reduced || !("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("in");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -40px 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reduced]);
  return rootRef;
}

function useSpotlight(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
      el.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
    };
    el.addEventListener("pointermove", onMove);
    return () => el.removeEventListener("pointermove", onMove);
  }, [ref]);
}

function Cover3D({ reduced }: { reduced: boolean }) {
  const stageRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const cover = coverRef.current;
    if (!stage || !cover || reduced) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine) return;
    const onMove = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      cover.style.transform = `rotateY(${x * 16}deg) rotateX(${-y * 12}deg)`;
    };
    const onLeave = () => {
      cover.style.transform = "";
    };
    stage.addEventListener("pointermove", onMove);
    stage.addEventListener("pointerleave", onLeave);
    return () => {
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
    };
  }, [reduced]);

  return (
    <div className="vp-cover-stage" ref={stageRef}>
      <div
        className="vp-cover"
        ref={coverRef}
        aria-label="Capa do guia Vaga Perdida"
      >
        <div className="c-stripe" aria-hidden="true" />
        <div className="c-eyebrow">Guia prático · barbearias</div>
        <h3>
          VAGA
          <br />
          <em>PERDIDA</em>
        </h3>
        <p className="c-sub">
          Como parar de perder horário vazio: diagnóstico, método e mensagens
          prontas.
        </p>
        <div className="c-foot">
          <div className="c-brand">BARBERNEGON</div>
          <div className="c-sig">um serviço ENERGON</div>
        </div>
      </div>
      <div className="vp-cover-badge vp-badge-pages">
        27 páginas
        <small>leitura de 15 minutos</small>
      </div>
      <div className="vp-cover-badge vp-badge-price">
        <span className="old">R$ {ANCHOR_PRICE}</span>{" "}
        <span className="now">{formatGuidePrice()}</span>
        <small>pagamento único no Pix</small>
      </div>
    </div>
  );
}

function Calculator({ reduced }: { reduced: boolean }) {
  const [slots, setSlots] = useState(DEFAULT_SLOTS);
  const [ticket, setTicket] = useState(DEFAULT_TICKET);
  const weekLoss = slots * ticket;
  const monthLoss = (weekLoss * 52) / 12;
  const weekLabel = useAnimatedNumber(weekLoss, reduced);
  const monthLabel = useAnimatedNumber(monthLoss, reduced);
  const pct = (GUIDE_PRICE / weekLoss) * 100;
  const pctLabel = pct.toLocaleString("pt-BR", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

  const slotsFill = ((slots - 1) / (40 - 1)) * 100;
  const ticketFill = ((ticket - 20) / (200 - 20)) * 100;

  return (
    <div className="vp-calc" aria-label="Calculadora da vaga perdida">
      <div className="vp-calc-head">
        <h2>Quanto a sua cadeira vazia custa?</h2>
        <span className="stamp">Sua conta</span>
      </div>
      <p className="vp-calc-sub">
        Arraste para a realidade da sua barbearia: quantos horários ficam vazios
        por semana e quanto vale cada um.
      </p>
      <div className="vp-calc-row">
        <label htmlFor="vp-slots">
          Vagas perdidas por semana <output htmlFor="vp-slots">{slots}</output>
        </label>
        <input
          type="range"
          id="vp-slots"
          min={1}
          max={40}
          value={slots}
          step={1}
          style={{ "--fill": `${slotsFill}%` } as CSSProperties}
          onChange={(e) => setSlots(Number(e.target.value))}
        />
      </div>
      <div className="vp-calc-row">
        <label htmlFor="vp-ticket">
          Valor médio do horário{" "}
          <output htmlFor="vp-ticket">{formatBrl(ticket)}</output>
        </label>
        <input
          type="range"
          id="vp-ticket"
          min={20}
          max={200}
          value={ticket}
          step={5}
          style={{ "--fill": `${ticketFill}%` } as CSSProperties}
          onChange={(e) => setTicket(Number(e.target.value))}
        />
      </div>
      <div className="vp-calc-result" aria-live="polite">
        <div className="lbl">Deixado na mesa</div>
        <div className="big">
          <span>{weekLabel}</span> <small>/ semana</small>
        </div>
        <p className="month">
          Em um mês, são cerca de <strong>{monthLabel}</strong> — sem contar o
          cliente que não volta.
        </p>
        <div className="vp-calc-compare">
          <div className="bar" aria-hidden="true">
            <i style={{ width: `${Math.max(pct, 2)}%` }} />
          </div>
          <p>
            O guia custa <strong>{pctLabel}%</strong> de uma única semana de
            vazamento. Uma vaga recuperada já paga o guia.
          </p>
        </div>
      </div>
      <BuyLink>Quero o guia por {formatGuidePrice()}</BuyLink>
      <p className="micro">Menos que um corte. Sem assinatura, sem mensalidade.</p>
    </div>
  );
}

function WeekSimulation({ reduced }: { reduced: boolean }) {
  const [recovered, setRecovered] = useState<Set<string>>(() => new Set());
  const count = recovered.size;
  const value = count * SLOT_VALUE;
  const valueLabel = useAnimatedNumber(value, reduced);

  const toggle = useCallback((id: string) => {
    setRecovered((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  let foot: ReactNode;
  if (count === 0) {
    foot = (
      <>
        <strong>0 de {TOTAL_LOST} vagas</strong> recuperadas. Toque num buraco
        vermelho para começar.
      </>
    );
  } else if (count === TOTAL_LOST) {
    foot = (
      <>
        <strong>
          Semana cheia: {TOTAL_LOST} de {TOTAL_LOST} vagas
        </strong>{" "}
        recuperadas, {formatBrl(TOTAL_LOST * SLOT_VALUE)} de volta pro caixa. É
        esse o trabalho do método — confirmação, reposição e regra da casa, toda
        semana.
      </>
    );
  } else {
    foot = (
      <>
        <strong>
          {count} de {TOTAL_LOST} vagas
        </strong>{" "}
        recuperadas. Faltam {TOTAL_LOST - count} buracos vazando{" "}
        {formatBrl((TOTAL_LOST - count) * SLOT_VALUE)} na semana.
      </>
    );
  }

  return (
    <div className="vp-agenda-card" data-reveal>
      <div className="vp-agenda-top">
        <div>
          <h3>Semana ilustrativa · 11 vagas perdidas</h3>
          <p>
            Os horários em vermelho são os que morreram sem faturar. No guia,
            cada um deles tem um conserto: confirmação, reposição ou regra da
            casa.
          </p>
        </div>
        <div className="vp-recovered-pill" aria-live="polite">
          <div className="lbl">Recuperado na simulação</div>
          <div className="val">
            <span>{valueLabel}</span>{" "}
            <small>de {formatBrl(TOTAL_LOST * SLOT_VALUE)}</small>
          </div>
        </div>
      </div>

      <div
        className="vp-week"
        aria-label="Exemplo ilustrativo de uma semana de agenda com 11 vagas perdidas. Toque numa vaga perdida para simular a recuperação."
      >
        {WEEK.map((day) => (
          <div className="vp-day" key={day.day}>
            <h4>{day.day}</h4>
            {day.slots.map((slot) =>
              slot.kind === "ok" ? (
                <div className="vp-slot ok" key={slot.label}>
                  {slot.label}
                </div>
              ) : (
                <button
                  key={slot.id}
                  type="button"
                  className={cn(
                    "vp-slot lost",
                    recovered.has(slot.id) && "recovered",
                  )}
                  aria-pressed={recovered.has(slot.id)}
                  onClick={() => toggle(slot.id)}
                >
                  {slot.label}
                </button>
              ),
            )}
          </div>
        ))}
      </div>

      <div className="vp-agenda-foot">
        <div className="bar" aria-hidden="true">
          <i style={{ width: `${(count / TOTAL_LOST) * 100}%` }} />
        </div>
        <div className="vp-agenda-foot-row">
          <p>{foot}</p>
          <button
            className="vp-reset-btn"
            type="button"
            onClick={() => setRecovered(new Set())}
          >
            Reiniciar simulação
          </button>
        </div>
      </div>
      <div className="vp-legend">
        <span>
          <span className="vp-dot ok" />
          Horário faturado
        </span>
        <span>
          <span className="vp-dot lost" />
          Vaga perdida
        </span>
        <span>
          <span className="vp-dot rec" />
          Vaga recuperada na simulação
        </span>
      </div>
    </div>
  );
}

function LeaksTabs({ reduced }: { reduced: boolean }) {
  const [idx, setIdx] = useState(0);
  const [swapKey, setSwapKey] = useState(0);
  const leak = LEAKS[idx]!;

  const select = (next: number, focus = false) => {
    setIdx(next);
    if (!reduced) setSwapKey((k) => k + 1);
    if (focus) {
      requestAnimationFrame(() => {
        document.getElementById(`vp-tab-${next}`)?.focus();
      });
    }
  };

  return (
    <div className="vp-leaks" data-reveal>
      <div
        className="vp-leak-tabs"
        role="tablist"
        aria-label="Os 5 vazamentos da agenda"
        aria-orientation="vertical"
      >
        {LEAKS.map((item, i) => (
          <button
            key={item.title}
            className="vp-leak-tab"
            role="tab"
            id={`vp-tab-${i}`}
            type="button"
            aria-selected={i === idx}
            aria-controls="vp-leak-panel"
            tabIndex={i === idx ? 0 : -1}
            onClick={() => select(i)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                e.preventDefault();
                select((i + 1) % LEAKS.length, true);
              } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                e.preventDefault();
                select((i - 1 + LEAKS.length) % LEAKS.length, true);
              }
            }}
          >
            <span className="num">0{i + 1}</span>
            <span className="t">{item.title}</span>
            <span className="arr" aria-hidden="true">
              →
            </span>
          </button>
        ))}
      </div>

      <div
        className={cn("vp-leak-panel", !reduced && "swap")}
        id="vp-leak-panel"
        role="tabpanel"
        aria-labelledby={`vp-tab-${idx}`}
        aria-live="polite"
        data-spot
        key={swapKey}
      >
        <div className="ghost" aria-hidden="true">
          0{idx + 1}
        </div>
        <div className="panel-inner">
          <h3>{leak.title}</h3>
          <p className="desc">{leak.desc}</p>
          <div className="vp-leak-cols">
            <div className="vp-leak-box signal">
              <div className="lbl">Como aparece</div>
              <p>{leak.signal}</p>
            </div>
            <div className="vp-leak-box fix">
              <div className="lbl">O conserto no guia</div>
              <p>{leak.fix}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function FaqAccordion() {
  const [open, setOpen] = useState<number | null>(null);
  const baseId = useId();

  return (
    <div data-reveal style={{ "--d": "0.08s" } as CSSProperties}>
      {FAQ.map((item, i) => {
        const isOpen = open === i;
        const panelId = `${baseId}-a-${i}`;
        return (
          <div
            key={item.q}
            className={cn("vp-faq-item", isOpen && "open")}
          >
            <button
              className="vp-faq-q"
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpen(isOpen ? null : i)}
            >
              {item.q}
              <span className="plus" aria-hidden="true">
                +
              </span>
            </button>
            <div className="vp-faq-a" id={panelId}>
              <div>
                <p>{item.a}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function VagaPerdidaLanding({ className }: { className?: string }) {
  const reduced = usePrefersReducedMotion();
  const rootRef = useReveal(reduced);
  const heroRef = useRef<HTMLDivElement>(null);
  const finalRef = useRef<HTMLElement>(null);
  const bridgeRef = useRef<HTMLDivElement>(null);
  const [stickyShow, setStickyShow] = useState(false);
  const [heroMoneyTarget, setHeroMoneyTarget] = useState(0);
  const heroMoney = useAnimatedNumber(heroMoneyTarget, reduced, 1400);

  useSpotlight(heroRef);
  useSpotlight(finalRef);
  useSpotlight(bridgeRef);

  useEffect(() => {
    const t = window.setTimeout(() => setHeroMoneyTarget(770), 250);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setStickyShow(window.scrollY > 620);
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const marqueeItems = [...MARQUEE_TERMS, ...MARQUEE_TERMS];

  return (
    <div ref={rootRef} className={cn("vp", className)}>
      {/* 1. Hero */}
      <div className="vp-hero-zone" ref={heroRef} id="topo">
        <div className="vp-wrap">
          <header className="vp-topbar">
            <a
              className="vp-brand"
              href="#topo"
              aria-label="BARBERNEGON, um serviço ENERGON"
            >
              <span className="vp-brand-mark" aria-hidden="true">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={BARBERNEGON_LOGO_SRC} alt="" width={42} height={42} />
              </span>
              <span>
                <span className="vp-brand-name">BARBERNEGON</span>
                <span className="vp-brand-sub">um serviço ENERGON</span>
              </span>
            </a>
            <nav className="vp-nav-links" aria-label="Seções da página">
              <a href="#vazamentos">Os vazamentos</a>
              <a href="#guia">Dentro do guia</a>
              <a href="#preco">Preço</a>
              <a href="#faq">Perguntas</a>
            </nav>
            <a className="vp-top-cta" href="#preco">
              Quero o guia
            </a>
          </header>

          <div className="vp-hero">
            <div>
              <span className="vp-hero-tag">
                <span className="vp-pulse" aria-hidden="true" />
                Para donos de barbearia · guia prático · 27 páginas
              </span>
              <h1>
                11 vagas perdidas numa semana.{" "}
                <span className="money">{heroMoney}</span> deixados na mesa.
              </h1>
              <div
                className="vp-equation"
                aria-label="A conta: 11 vagas vezes 70 reais igual a 770 reais por semana"
              >
                <span className="chip">11 vagas</span>
                <span className="op">×</span>
                <span className="chip">R$ 70 o corte</span>
                <span className="op">=</span>
                <span className="chip result">R$ 770 / semana</span>
              </div>
              <p className="lead">
                A casa parece cheia no WhatsApp e a semana fecha fraca.{" "}
                <strong>
                  A cadeira vazia não avisa. Ela só não fatura.
                </strong>{" "}
                O guia mostra onde a vaga some — e o caminho em 7 dias.
              </p>
              <p className="fineprint">
                Conta ilustrativa, tirada da abertura do guia. Faça a sua com os
                seus números na calculadora.
              </p>
              <div className="vp-price-line">
                <span className="vp-price-old">R$ {ANCHOR_PRICE}</span>
                <span className="vp-price-now">{formatGuidePrice()}</span>
                <span className="vp-price-note">pagamento único</span>
              </div>
              <BuyLink>Quero parar de perder vaga</BuyLink>
              <div className="vp-hero-points">
                <span>
                  <span className="vp-tick">✓</span> Paga no Pix
                </span>
                <span>
                  <span className="vp-tick">✓</span> Recebe na hora
                </span>
                <span>
                  <span className="vp-tick">✓</span> Lê no celular em 15 minutos
                </span>
                <span>
                  <span className="vp-tick">✓</span> Garantia de 7 dias
                </span>
              </div>
            </div>

            <Cover3D reduced={reduced} />
          </div>
        </div>
        <div className="vp-barber-stripe" aria-hidden="true" />
      </div>

      {/* 2. Marquee */}
      <div className="vp-marquee" aria-hidden="true">
        <div className="vp-marquee-track">
          {marqueeItems.map((term, i) => (
            <span key={`${term}-${i}`}>
              {term} <i>◆</i>
            </span>
          ))}
        </div>
      </div>

      {/* 3. Calculadora */}
      <section className="vp-calc-sec" id="calculadora">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow">Calculadora</span>
            <h2>Faça a conta da sua semana</h2>
            <p>
              Estado inicial: 11 vagas × R$ 70 = R$ 770/semana — o mesmo exemplo
              ilustrativo do guia. Ajuste para os seus números.
            </p>
          </div>
          <div data-reveal>
            <Calculator reduced={reduced} />
          </div>
        </div>
      </section>

      {/* 4. Simulação da semana */}
      <section className="vp-agenda-sec" id="semana">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow">A semana real</span>
            <h2>É assim que a agenda vaza, buraco por buraco</h2>
            <p>
              Não é um dia ruim. É uma falta aqui, um cancelamento ali, um
              encaixe que ninguém chamou. Toque nos buracos para simular o que
              acontece quando cada vaga é recuperada a R$ 70.
            </p>
          </div>
          <WeekSimulation reduced={reduced} />
        </div>
      </section>

      {/* 5. Vazamentos */}
      <section className="vp-leaks-sec on-dark" id="vazamentos">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow on-dark">O diagnóstico</span>
            <h2>Os 5 vazamentos da agenda</h2>
            <p>
              Quase toda barbearia perde horário pelos mesmos cinco buracos.
              Toque em cada um para ver como ele aparece — e qual é o conserto
              dentro do guia.
            </p>
          </div>
          <LeaksTabs reduced={reduced} />
        </div>
      </section>

      {/* 6. Bento */}
      <section id="guia">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow">O que você recebe</span>
            <h2>27 páginas, direto ao ponto</h2>
            <p>
              Sem enrolação e sem teoria de marketing. É o método para enxergar
              o vazamento, fechar os buracos e manter a agenda cheia com o que
              você já tem: WhatsApp e disciplina.
            </p>
          </div>

          <div className="vp-bento">
            <article className="vp-b-card vp-span-3" data-spot data-reveal>
              <span className="tag">Capítulo 1</span>
              <h3>Diagnóstico de 2 minutos + conta da semana</h3>
              <p>
                Descubra quantas vagas você perde por semana e quanto isso custa
                — com a sua conta, não com achismo.
              </p>
              <div className="vp-bars" aria-hidden="true">
                <i style={{ height: "38%" }} />
                <i style={{ height: "55%", animationDelay: "0.08s" }} />
                <i
                  className="hot"
                  style={{ height: "92%", animationDelay: "0.16s" }}
                />
                <i style={{ height: "64%", animationDelay: "0.24s" }} />
                <i style={{ height: "47%", animationDelay: "0.32s" }} />
                <i style={{ height: "72%", animationDelay: "0.4s" }} />
                <i style={{ height: "58%", animationDelay: "0.48s" }} />
              </div>
            </article>

            <article
              className="vp-b-card vp-span-3"
              data-spot
              data-reveal
              style={{ "--d": "0.08s" } as CSSProperties}
            >
              <span className="tag">Copiar e colar</span>
              <h3>3 mensagens prontas</h3>
              <p>
                Confirmação, lembrete de véspera e chamada de reposição — prontas
                para colar no WhatsApp, sem parecer robô.
              </p>
              <div className="vp-chat" aria-hidden="true">
                <div className="vp-bubble out">
                  Fala, Rafael! Confirmando seu corte amanhã às 10h. Posso deixar
                  reservado?
                  <small>véspera · 18h42 ✓✓</small>
                </div>
                <div className="vp-bubble in">
                  Confirmado, chego aí!
                  <small>18h47</small>
                </div>
              </div>
            </article>

            <article className="vp-b-card vp-span-2" data-spot data-reveal>
              <span className="tag">O método</span>
              <h3>Método em 4 passos</h3>
              <p>
                Mostre só o horário que existe, confirme com prazo, reponha na
                hora, tire a marcação do chat.
              </p>
              <div className="vp-method" aria-hidden="true">
                <span>
                  <b>1</b>Horário real
                </span>
                <span>
                  <b>2</b>Confirmar
                </span>
                <span>
                  <b>3</b>Repor
                </span>
                <span>
                  <b>4</b>Fora do chat
                </span>
              </div>
            </article>

            <article
              className="vp-b-card vp-span-2"
              data-spot
              data-reveal
              style={{ "--d": "0.08s" } as CSSProperties}
            >
              <span className="tag">Semana a semana</span>
              <h3>Plano de 7 dias</h3>
              <p>Uma ação por dia: do diagnóstico à agenda sob controle.</p>
              <div className="vp-mini-cal" aria-hidden="true">
                <span className="done">D1</span>
                <span className="done">D2</span>
                <span className="done">D3</span>
                <span className="today">D4</span>
                <span>D5</span>
                <span>D6</span>
                <span>D7</span>
              </div>
            </article>

            <article
              className="vp-b-card vp-span-2"
              data-spot
              data-reveal
              style={{ "--d": "0.16s" } as CSSProperties}
            >
              <span className="tag">Postura</span>
              <h3>Regra da casa</h3>
              <p>
                Contra falta e cancelamento sem perder o cliente — a regra é
                sua, vale para todo mundo.
              </p>
              <div className="vp-leak-dots" aria-hidden="true">
                <span>
                  <i />
                  Falta sem aviso
                </span>
                <span>
                  <i />
                  Sem confirmação
                </span>
                <span>
                  <i />
                  Cancelamento sem reposição
                </span>
              </div>
            </article>

            <article
              className="vp-b-card wide vp-span-6"
              data-spot
              data-reveal
            >
              <div>
                <span className="tag">Bônus do guia</span>
                <h3>Cola de bolso</h3>
                <p>
                  O resumo do método em uma página, para salvar no celular ou
                  deixar no balcão e consultar no meio do rush.
                </p>
              </div>
              <div className="vp-pocket" aria-hidden="true">
                <div className="ph">Cola de bolso · resumo</div>
                <ul>
                  <li>Confirmar na véspera</li>
                  <li>Lembrar no dia</li>
                  <li>Abriu vaga, chama a fila</li>
                  <li>Faltou, remarca no mesmo dia</li>
                </ul>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* 7. Para quem */}
      <section className="vp-who-sec" id="para-quem">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow">Para quem é</span>
            <h2>Feito para a sua barbearia?</h2>
          </div>
          <div className="vp-who">
            <div className="vp-who-card yes" data-reveal>
              <h3>É para você se…</h3>
              <ul>
                <li>
                  <span className="mark">✓</span>1 unidade, poucos barbeiros,
                  agenda ainda misturada no WhatsApp.
                </li>
                <li>
                  <span className="mark">✓</span>Casa “andando”, mas o caixa da
                  semana não fecha como o movimento sugere.
                </li>
                <li>
                  <span className="mark">✓</span>Já tentou organizar e em poucos
                  dias voltou ao improviso.
                </li>
              </ul>
            </div>
            <div
              className="vp-who-card no"
              data-reveal
              style={{ "--d": "0.08s" } as CSSProperties}
            >
              <h3>Não é para você se…</h3>
              <ul>
                <li>
                  <span className="mark">✕</span>Rede com sistema maduro e
                  agenda já confirmada, reposta e acompanhada todo dia.
                </li>
                <li>
                  <span className="mark">✕</span>Você só quer “mais um app” —
                  este guia é método na mão, não instalação de software.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Como funciona a compra */}
      <section id="como-funciona">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow">Como funciona</span>
            <h2>Pagou, recebeu, aplicou</h2>
          </div>
          <div className="vp-steps">
            <article className="vp-step" data-reveal>
              <div className="ic">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="2" y="5" width="20" height="14" rx="3" />
                  <path d="M2 10h20" />
                </svg>
              </div>
              <div className="when">Passo 1</div>
              <h3>Paga no Pix</h3>
              <p>
                {formatGuidePrice()}, pagamento único. Sem assinatura, sem
                mensalidade, sem letra miúda.
              </p>
            </article>
            <article
              className="vp-step"
              data-reveal
              style={{ "--d": "0.1s" } as CSSProperties}
            >
              <div className="ic">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
              </div>
              <div className="when">Passo 2</div>
              <h3>Recebe na hora</h3>
              <p>
                O guia chega no seu e-mail (e WhatsApp, quando disponível) assim
                que o Pix confirma. Digital: nada de esperar correio.
              </p>
            </article>
            <article
              className="vp-step"
              data-reveal
              style={{ "--d": "0.2s" } as CSSProperties}
            >
              <div className="ic">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="7" y="2" width="10" height="20" rx="2.5" />
                  <path d="M11 18.5h2" />
                </svg>
              </div>
              <div className="when">Passo 3</div>
              <h3>Lê em ~15 minutos</h3>
              <p>
                Abre no celular, faz o diagnóstico de 2 minutos e já sai com o
                plano dos próximos 7 dias.
              </p>
            </article>
          </div>

          <div className="vp-guarantee-row">
            <div className="vp-guarantee" data-spot data-reveal>
              <div className="vp-seal" aria-hidden="true">
                <svg viewBox="0 0 124 124">
                  <defs>
                    <path
                      id="vpSealCircle"
                      d="M62,62 m-48,0 a48,48 0 1,1 96,0 a48,48 0 1,1 -96,0"
                    />
                  </defs>
                  <text>
                    <textPath href="#vpSealCircle">
                      GARANTIA DE 7 DIAS · RISCO ZERO ·{" "}
                    </textPath>
                  </text>
                </svg>
                <div className="center">
                  <span>
                    7 dias
                    <small>DE GARANTIA</small>
                  </span>
                </div>
              </div>
              <div>
                <h3>Risco zero por 7 dias</h3>
                <p>
                  Leia o guia, faça o diagnóstico e rode os primeiros dias do
                  plano. Se não fizer sentido para a sua barbearia, peça o
                  reembolso em até 7 dias e devolvemos os {formatGuidePrice()}.
                </p>
              </div>
            </div>
            <div
              className="vp-author"
              data-spot
              data-reveal
              style={{ "--d": "0.08s" } as CSSProperties}
            >
              <h3>Quem fez este guia</h3>
              <p>
                Escrito pela equipe do <strong>BARBERNEGON</strong>, um serviço
                ENERGON — sistema de agendamento feito para barbearias. Sem
                depoimento inventado: o guia nasceu do que a gente vê nas agendas
                de quem atende todo dia.
              </p>
              <div className="sig">
                BARBERNEGON
                <span>um serviço ENERGON</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. Pós-compra / ponte */}
      <section className="vp-bridge-sec" id="depois">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow">Depois da compra</span>
            <h2>Os 7 dias seguintes</h2>
            <p>
              Comprar é só o começo. O guia vem com um plano de uma semana — e é
              durante ele que você percebe onde o método pede ajuda.
            </p>
          </div>
          <div className="vp-timeline">
            <article className="vp-t-step" data-reveal>
              <span className="when">Dia 1</span>
              <h3>Diagnóstico</h3>
              <p>
                Você faz a conta das suas vagas perdidas e descobre qual
                vazamento dói mais.
              </p>
            </article>
            <article
              className="vp-t-step"
              data-reveal
              style={{ "--d": "0.08s" } as CSSProperties}
            >
              <span className="when">Dias 2–3</span>
              <h3>Confirmação na mão</h3>
              <p>
                Mensagens prontas no WhatsApp: confirmação e lembrete de véspera
                para todo horário marcado.
              </p>
            </article>
            <article
              className="vp-t-step"
              data-reveal
              style={{ "--d": "0.16s" } as CSSProperties}
            >
              <span className="when">Dias 4–5</span>
              <h3>Reposição e regra da casa</h3>
              <p>
                Abriu vaga, chama a fila. Faltou sem avisar, vale a regra que
                você definiu.
              </p>
            </article>
            <article
              className="vp-t-step"
              data-reveal
              style={{ "--d": "0.24s" } as CSSProperties}
            >
              <span className="when">Dias 6–7</span>
              <h3>Revisão da semana</h3>
              <p>
                Você compara os buracos com a semana anterior e decide o que
                manter — e o que automatizar.
              </p>
            </article>
          </div>
          <div className="vp-bridge-note" ref={bridgeRef} data-reveal>
            <div className="txt">
              <h3>E quando fazer na mão ficar pesado?</h3>
              <p>
                Depois do guia, você conhece o <strong>BARBERNEGON</strong> para
                fazer o método rodar no automático — só o que a plataforma já
                tem de verdade. Sem obrigação: o guia é seu e o método funciona
                na mão.
              </p>
              <div className="features">
                <span>Agenda no painel</span>
                <span>Link próprio de marcação</span>
                <span>Site com a cara da casa</span>
                <span>Plano Free para começar</span>
              </div>
            </div>
            <div className="bordao">
              BARBERNEGON.
              <br />
              Sua barbearia, sua cara.
            </div>
          </div>
        </div>
      </section>

      {/* 10. Pricing */}
      <section className="vp-offer-sec" id="preco">
        <div className="vp-wrap">
          <div className="vp-sec-head" data-reveal>
            <span className="vp-eyebrow on-dark">A oferta</span>
            <h2>De R$ {ANCHOR_PRICE} por {formatGuidePrice()}</h2>
            <p>
              Pagamento único no Pix, entrega digital na hora. Sem assinatura.
            </p>
          </div>

          <div className="vp-beam-wrap" data-reveal>
            <div className="vp-offer-card">
              <h2>Vaga Perdida</h2>
              <p className="sub">
                O guia completo para parar de perder horário vazio na sua
                barbearia.
              </p>
              <ul className="vp-offer-list">
                <li>
                  <span className="vp-tick tick">✓</span>Guia digital de 27
                  páginas, para ler no celular
                </li>
                <li>
                  <span className="vp-tick tick">✓</span>Diagnóstico de 2 minutos
                  da sua agenda
                </li>
                <li>
                  <span className="vp-tick tick">✓</span>Os 5 vazamentos e o
                  método em 4 passos
                </li>
                <li>
                  <span className="vp-tick tick">✓</span>Mensagens prontas de
                  confirmação, véspera e reposição
                </li>
                <li>
                  <span className="vp-tick tick">✓</span>Regra da casa para falta
                  e cancelamento
                </li>
                <li>
                  <span className="vp-tick tick">✓</span>Plano de 7 dias + cola de
                  bolso
                </li>
              </ul>
              <div className="vp-offer-price">
                <span className="old">R$ {ANCHOR_PRICE}</span>
                <span className="now">{formatGuidePrice()}</span>
                <span className="note">pagamento único no Pix</span>
              </div>
              <BuyLink>Quero o guia agora</BuyLink>
              <p className="micro">
                Entrega digital imediata após a confirmação do Pix.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 11. FAQ */}
      <section id="faq">
        <div className="vp-wrap vp-faq-grid">
          <div className="vp-faq-side" data-reveal>
            <span className="vp-eyebrow">Perguntas frequentes</span>
            <h2>Antes de comprar</h2>
            <p>
              As dúvidas que todo dono de barbearia faz antes de pagar os{" "}
              {formatGuidePrice()} — respondidas do mesmo jeito que estão dentro
              do guia, sem rodeio.
            </p>
          </div>
          <FaqAccordion />
        </div>
      </section>

      {/* 12. CTA final + rodapé */}
      <section className="vp-final" id="final" ref={finalRef}>
        <div className="vp-wrap">
          <h2 data-reveal>
            A próxima vaga perdida já está na sua agenda.
          </h2>
          <p data-reveal style={{ "--d": "0.08s" } as CSSProperties}>
            A pergunta é se ela vai continuar vazia ou se você vai saber, na
            véspera, como preencher. Comece pelo diagnóstico de 2 minutos.
          </p>
          <div
            className="vp-price-line"
            data-reveal
            style={{ "--d": "0.14s" } as CSSProperties}
          >
            <span className="vp-price-old">R$ {ANCHOR_PRICE}</span>
            <span className="vp-price-now">{formatGuidePrice()}</span>
            <span className="vp-price-note">pagamento único no Pix</span>
          </div>
          <div data-reveal style={{ "--d": "0.2s" } as CSSProperties}>
            <BuyLink>Quero parar de perder vaga</BuyLink>
          </div>
          <p className="micro">
            Entrega imediata no e-mail · Garantia de 7 dias · Sem assinatura
          </p>
        </div>
      </section>

      <footer className="vp-footer">
        <div className="vp-wrap vp-foot">
          <div>
            <div className="bordao">
              BARBERNEGON. Sua barbearia, sua cara.
            </div>
            <div className="sig">um serviço ENERGON</div>
          </div>
          <div>Vaga Perdida — guia digital para donos de barbearia.</div>
        </div>
      </footer>

      <div
        className={cn("vp-sticky-cta", stickyShow && "show")}
        id="stickyCta"
      >
        <div className="vp-sticky-in">
          <div className="vp-sticky-price">
            <span className="old">R$ {ANCHOR_PRICE}</span>{" "}
            <span className="now">{formatGuidePrice()}</span>
            <span className="note">Pix · entrega na hora</span>
          </div>
          <BuyLink>Quero o guia</BuyLink>
        </div>
      </div>
    </div>
  );
}
