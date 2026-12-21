/**
 * Smoke visual + interações da LP /vaga-perdida (desktop + mobile).
 * Uso: node scripts/_test-vaga-perdida.mjs
 */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.VP_BASE || "http://127.0.0.1:3010";
const OUT = "/opt/cursor/artifacts";
mkdirSync(OUT, { recursive: true });

const CHECKOUT = "https://pay.cakto.com.br/o3rty9c_1133113";

function isNoiseConsole(text) {
  return (
    text.includes("chrome://") ||
    text.includes("ERR_UNKNOWN_URL_SCHEME") ||
    text.includes("font-size:0;color:transparent") ||
    text.includes("aboutRobots") ||
    /%c%d|%c%o/.test(text)
  );
}

function collectConsole(page, bag) {
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const text = msg.text();
    if (isNoiseConsole(text)) return;
    bag.push(`console.error: ${text}`);
  });
  page.on("pageerror", (err) => {
    if (isNoiseConsole(err.message)) return;
    bag.push(`pageerror: ${err.message}`);
  });
}

async function shot(page, name) {
  const path = join(OUT, name);
  await page.screenshot({ path, fullPage: false });
  return path;
}

async function fullSections(page, prefix) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  const top = await shot(page, `${prefix}-topo.png`);

  await page.evaluate(() => {
    const mid = document.documentElement.scrollHeight / 2 - window.innerHeight / 2;
    window.scrollTo(0, Math.max(0, mid));
  });
  await page.waitForTimeout(400);
  const mid = await shot(page, `${prefix}-meio.png`);

  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForTimeout(400);
  const bottom = await shot(page, `${prefix}-rodape.png`);
  return { top, mid, bottom };
}

async function runViewport(browser, { width, height, label }) {
  const errors = [];
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  collectConsole(page, errors);

  const res = await page.goto(`${BASE}/vaga-perdida`, {
    waitUntil: "networkidle",
    timeout: 60000,
  });
  if (!res || !res.ok()) errors.push(`HTTP ${res?.status()}`);

  // Hydration + settle hero number
  await page.waitForTimeout(1200);
  await page.waitForFunction(() => {
    const el = document.querySelector(".vp-hero h1 .money");
    return el && el.textContent.includes("770");
  }, null, { timeout: 5000 }).catch(() => {
    errors.push("hero money não chegou a R$ 770");
  });

  const metrics = await page.evaluate(() => {
    const broken = [...document.images]
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.src);
    return {
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      broken,
      hasSticky: !!document.querySelector(".vp-sticky-cta"),
      buyHrefs: [...document.querySelectorAll("a.vp-cta")].map((a) => a.href),
      title: document.title,
    };
  });

  if (metrics.scrollWidth > metrics.clientWidth + 1) {
    errors.push(
      `overflow-x: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
    );
  }
  if (metrics.broken.length) {
    errors.push(`imagens quebradas: ${metrics.broken.join(", ")}`);
  }
  const badBuy = metrics.buyHrefs.filter((h) => !h.startsWith(CHECKOUT));
  if (badBuy.length) errors.push(`CTA fora do checkout: ${badBuy.join(", ")}`);
  if (metrics.buyHrefs.length < 4) {
    errors.push(`poucos CTAs de compra: ${metrics.buyHrefs.length}`);
  }

  // Calculadora
  await page.locator("#vp-slots").fill("15");
  await page.locator("#vp-ticket").fill("80");
  await page.waitForTimeout(700);
  const calcText = await page.locator(".vp-calc-result .big").innerText();
  if (!/1\.?200|1200/.test(calcText.replace(/\s/g, ""))) {
    // 15*80=1200 — format may be R$ 1.200
    const week = await page.locator(".vp-calc-result .big span").innerText();
    if (!week.includes("1.200") && !week.includes("1200")) {
      errors.push(`calculadora não atualizou: "${week}" (esperado ~R$ 1.200)`);
    }
  }

  // Simulação: clicar 2 vagas
  const lost = page.locator("button.vp-slot.lost");
  await lost.nth(0).click();
  await lost.nth(1).click();
  await page.waitForTimeout(500);
  const rec = await page.locator(".vp-recovered-pill .val span").innerText();
  if (!rec.includes("140")) {
    errors.push(`simulação valor recuperado inesperado: "${rec}"`);
  }
  const foot = await page.locator(".vp-agenda-foot-row p").innerText();
  if (!foot.includes("2 de 11")) {
    errors.push(`simulação contador inesperado: "${foot}"`);
  }

  // Abas
  await page.locator("#vp-tab-2").click();
  await page.waitForTimeout(300);
  const leakTitle = await page.locator("#vp-leak-panel h3").innerText();
  if (!/Só o dono|livre/i.test(leakTitle)) {
    errors.push(`aba 3 título inesperado: "${leakTitle}"`);
  }

  // FAQ
  const faqBtn = page.locator(".vp-faq-q").first();
  await faqBtn.click();
  await page.waitForTimeout(350);
  const expanded = await faqBtn.getAttribute("aria-expanded");
  if (expanded !== "true") errors.push("FAQ não abriu");
  await faqBtn.click();
  await page.waitForTimeout(250);
  const collapsed = await faqBtn.getAttribute("aria-expanded");
  if (collapsed !== "false") errors.push("FAQ não fechou");

  // Checkout: abrir em mesma aba e verificar URL
  const [popup] = await Promise.all([
    context.waitForEvent("page", { timeout: 15000 }).catch(() => null),
    page.locator(".vp-hero a.vp-cta").first().click({ modifiers: [] }),
  ]);
  // BuyLink is same-tab <a> — may navigate
  await page.waitForTimeout(1500);
  let checkoutOk = false;
  if (popup) {
    await popup.waitForLoadState("domcontentloaded").catch(() => {});
    checkoutOk = popup.url().includes("cakto.com.br");
    await popup.close().catch(() => {});
  } else {
    checkoutOk = page.url().includes("cakto.com.br");
    await page.goto(`${BASE}/vaga-perdida`, { waitUntil: "networkidle" });
  }
  if (!checkoutOk) {
    // fallback: href check already done; mark soft fail only if navigation blocked
    const href = await page.locator(".vp-hero a.vp-cta").first().getAttribute("href");
    if (href !== CHECKOUT) errors.push(`checkout href: ${href}`);
  }

  // Sticky mobile
  if (width <= 760) {
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(400);
    const stickyVisible = await page.evaluate(() => {
      const el = document.querySelector(".vp-sticky-cta");
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.bottom <= window.innerHeight + 2 && r.height > 40 && getComputedStyle(el).transform === "none";
    });
    if (!stickyVisible) {
      // class show may set transform none
      const hasShow = await page.locator(".vp-sticky-cta.show").count();
      if (!hasShow) errors.push("barra fixa mobile não apareceu");
    }
    await shot(page, `${label}-sticky.png`);
  }

  const shots = await fullSections(page, label);
  await context.close();
  return { label, errors, metrics, shots, checkoutOk };
}

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROME || "/usr/local/bin/google-chrome",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

const results = [];
try {
  results.push(
    await runViewport(browser, { width: 1440, height: 900, label: "desktop" }),
  );
  results.push(
    await runViewport(browser, { width: 390, height: 844, label: "mobile" }),
  );
} finally {
  await browser.close();
}

let failed = false;
for (const r of results) {
  console.log(`\n=== ${r.label} ===`);
  console.log("shots", r.shots);
  console.log("buyHrefs", r.metrics.buyHrefs.length, "checkoutOk", r.checkoutOk);
  console.log(
    "overflow",
    r.metrics.scrollWidth,
    "<=",
    r.metrics.clientWidth,
    r.metrics.scrollWidth <= r.metrics.clientWidth + 1,
  );
  if (r.errors.length) {
    failed = true;
    console.log("ERRORS:");
    for (const e of r.errors) console.log(" -", e);
  } else {
    console.log("OK");
  }
}

if (failed) process.exit(1);
console.log("\nALL PASS");
