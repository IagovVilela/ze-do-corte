import { addDays, endOfDay, startOfDay, subDays } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

import { BARBER_TIMEZONE } from "@/lib/constants";
import {
  buildVolumeBucketKeys,
  getDashboardPeriodMeta,
  type DashboardPeriodMeta,
} from "@/lib/dashboard-period";
import type { DashboardPoint } from "@/lib/types";

const TZ = BARBER_TIMEZONE;

export type PlatformChartRange = "7d" | "30d";

export function parsePlatformChartRange(
  raw: string | undefined,
): PlatformChartRange {
  return raw === "7d" ? "7d" : "30d";
}

export function platformChartPeriodMeta(
  range: PlatformChartRange,
  now = new Date(),
): DashboardPeriodMeta {
  if (range === "7d") {
    return getDashboardPeriodMeta("7d", now);
  }

  const zNow = toZonedTime(now, TZ);
  const zEnd = endOfDay(zNow);
  const zFrom = startOfDay(subDays(zNow, 29));
  return {
    range: "7d",
    from: fromZonedTime(zFrom, TZ),
    to: fromZonedTime(zEnd, TZ),
    granularity: "day",
    periodLabel: "Últimos 30 dias",
  };
}

/** Início de hoje e início de amanhã no fuso America/Sao_Paulo (não UTC do servidor). */
export function shopDayBounds(
  now = new Date(),
): { dayStart: Date; nextDayStart: Date } {
  const zNow = toZonedTime(now, TZ);
  const zStart = startOfDay(zNow);
  return {
    dayStart: fromZonedTime(zStart, TZ),
    nextDayStart: fromZonedTime(addDays(zStart, 1), TZ),
  };
}

export function emptyDaySeries(meta: DashboardPeriodMeta): DashboardPoint[] {
  return buildVolumeBucketKeys(meta).map((b) => ({
    date: b.key,
    dateLabel: b.label,
    count: 0,
  }));
}

/** Preenche a série diária a partir de contagens já agregadas no SQL (chave yyyy-MM-dd). */
export function fillDaySeriesFromCounts(
  meta: DashboardPeriodMeta,
  countsByDay: Map<string, number>,
): DashboardPoint[] {
  return buildVolumeBucketKeys(meta).map((b) => ({
    date: b.key,
    dateLabel: b.label,
    count: countsByDay.get(b.key) ?? 0,
  }));
}

export { TZ as PLATFORM_OPS_TZ };
