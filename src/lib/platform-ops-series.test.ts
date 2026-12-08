import { describe, expect, it } from "vitest";

import type { DashboardPeriodMeta } from "@/lib/dashboard-period";
import {
  fillDaySeriesFromCounts,
  parsePlatformChartRange,
  platformChartPeriodMeta,
} from "@/lib/platform-ops-chart";

describe("parsePlatformChartRange", () => {
  it("aceita 7d e usa 30d como padrão", () => {
    expect(parsePlatformChartRange("7d")).toBe("7d");
    expect(parsePlatformChartRange("30d")).toBe("30d");
    expect(parsePlatformChartRange(undefined)).toBe("30d");
    expect(parsePlatformChartRange("weird")).toBe("30d");
  });
});

describe("platformChartPeriodMeta", () => {
  it("usa janela de 30 dias com granularidade diária", () => {
    const meta = platformChartPeriodMeta(
      "30d",
      new Date("2026-12-08T15:00:00.000Z"),
    );
    expect(meta.granularity).toBe("day");
    expect(meta.periodLabel).toBe("Últimos 30 dias");
    expect(meta.to.getTime()).toBeGreaterThan(meta.from.getTime());
  });
});

describe("fillDaySeriesFromCounts", () => {
  it("preenche buckets diários sem carregar linhas brutas", () => {
    // 01–03/12/2026 no fuso America/Sao_Paulo (UTC−3).
    const meta: DashboardPeriodMeta = {
      range: "7d",
      from: new Date("2026-12-01T03:00:00.000Z"),
      to: new Date("2026-12-04T02:59:59.999Z"),
      granularity: "day",
      periodLabel: "teste",
    };
    const counts = new Map<string, number>([
      ["2026-12-01", 2],
      ["2026-12-03", 5],
    ]);
    const series = fillDaySeriesFromCounts(meta, counts);
    expect(series.map((p) => p.date)).toEqual([
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
    ]);
    const byDate = Object.fromEntries(series.map((p) => [p.date, p.count]));
    expect(byDate["2026-12-01"]).toBe(2);
    expect(byDate["2026-12-02"]).toBe(0);
    expect(byDate["2026-12-03"]).toBe(5);
  });
});
