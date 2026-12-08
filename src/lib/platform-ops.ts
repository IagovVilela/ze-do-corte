import "server-only";

import {
  Prisma,
  type AppointmentStatus,
  type OrganizationPlanStatus,
  type OrganizationPlanTier,
} from "@prisma/client";
import { addDays, startOfDay, subDays } from "date-fns";
import { fromZonedTime, toZonedTime } from "date-fns-tz";

import { planStatusLabel, planTierLabel } from "@/lib/org-entitlements";
import {
  emptyDaySeries,
  fillDaySeriesFromCounts,
  PLATFORM_OPS_TZ as TZ,
  platformChartPeriodMeta,
  shopDayBounds,
  type PlatformChartRange,
} from "@/lib/platform-ops-chart";
import { prisma } from "@/lib/prisma";
import type { DashboardStatusSlice } from "@/lib/types";

export type { PlatformChartRange } from "@/lib/platform-ops-chart";
export {
  fillDaySeriesFromCounts,
  parsePlatformChartRange,
} from "@/lib/platform-ops-chart";

function pct(part: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.round((part / total) * 1000) / 10;
}

type DayCountRow = { day: string; count: number };

function rowsToDayMap(rows: DayCountRow[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    map.set(row.day, Number(row.count) || 0);
  }
  return map;
}

async function countOrganizationsByShopDay(
  from: Date,
  to: Date,
): Promise<Map<string, number>> {
  // TIMESTAMP WITHOUT TIME ZONE guarda parede UTC: (col AT TIME ZONE 'UTC') AT TIME ZONE TZ.
  const rows = await prisma.$queryRaw<DayCountRow[]>(Prisma.sql`
    SELECT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day,
           COUNT(*)::int AS count
    FROM "Organization"
    WHERE "createdAt" >= ${from}
      AND "createdAt" <= ${to}
    GROUP BY 1
  `);
  return rowsToDayMap(rows);
}

async function countAppointmentsByShopDay(
  from: Date,
  to: Date,
): Promise<Map<string, number>> {
  const rows = await prisma.$queryRaw<DayCountRow[]>(Prisma.sql`
    SELECT to_char(("startsAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ}, 'YYYY-MM-DD') AS day,
           COUNT(*)::int AS count
    FROM "Appointment"
    WHERE "startsAt" >= ${from}
      AND "startsAt" <= ${to}
      AND status IN ('CONFIRMED', 'COMPLETED')
    GROUP BY 1
  `);
  return rowsToDayMap(rows);
}

type AppointmentWindowCounts = {
  today: number;
  last7Days: number;
  last30Days: number;
};

async function countAppointmentsInWindows(
  dayStart: Date,
  nextDayStart: Date,
  weekStart: Date,
  monthStart: Date,
): Promise<AppointmentWindowCounts> {
  const rows = await prisma.$queryRaw<AppointmentWindowCounts[]>(Prisma.sql`
    SELECT
      COUNT(*) FILTER (
        WHERE "startsAt" >= ${dayStart} AND "startsAt" < ${nextDayStart}
      )::int AS today,
      COUNT(*) FILTER (
        WHERE "startsAt" >= ${weekStart} AND "startsAt" < ${nextDayStart}
      )::int AS "last7Days",
      COUNT(*) FILTER (
        WHERE "startsAt" >= ${monthStart} AND "startsAt" < ${nextDayStart}
      )::int AS "last30Days"
    FROM "Appointment"
    WHERE "startsAt" >= ${monthStart}
      AND "startsAt" < ${nextDayStart}
      AND status IN ('CONFIRMED', 'COMPLETED')
  `);
  const row = rows[0];
  return {
    today: Number(row?.today) || 0,
    last7Days: Number(row?.last7Days) || 0,
    last30Days: Number(row?.last30Days) || 0,
  };
}

const PLAN_STATUS_COLORS: Record<OrganizationPlanStatus, string> = {
  TRIAL: "#38bdf8",
  ACTIVE: "#34d399",
  PAST_DUE: "#fbbf24",
  CANCELLED: "#fb7185",
};

const PLAN_TIER_COLORS: Record<string, string> = {
  TRIAL_FULL: "#93c5fd",
  STARTER: "#60a5fa",
  FREE: "#34d399",
  PRO: "#3b82f6",
  PLUS: "#a78bfa",
};

export async function getPlatformOverview(
  chartRange: PlatformChartRange = "30d",
) {
  const { dayStart, nextDayStart } = shopDayBounds();
  const weekStart = fromZonedTime(
    startOfDay(subDays(toZonedTime(dayStart, TZ), 6)),
    TZ,
  );
  const monthStart = fromZonedTime(
    startOfDay(subDays(toZonedTime(dayStart, TZ), 29)),
    TZ,
  );
  const trial7 = addDays(dayStart, 7);
  const trial14 = addDays(dayStart, 14);

  const chartMeta = platformChartPeriodMeta(chartRange);

  const [
    orgTotal,
    byStatus,
    byTier,
    marketplaceOn,
    appointmentWindows,
    trialsEnding7,
    trialsEnding14,
    reviewAgg,
    recentOrgs,
    orgsByDay,
    apptsByDay,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.groupBy({
      by: ["planStatus"],
      _count: { _all: true },
    }),
    prisma.organization.groupBy({
      by: ["planTier"],
      _count: { _all: true },
    }),
    prisma.organization.count({ where: { marketplaceListed: true } }),
    countAppointmentsInWindows(dayStart, nextDayStart, weekStart, monthStart),
    prisma.organization.count({
      where: {
        planStatus: "TRIAL",
        trialEndsAt: { gte: dayStart, lte: trial7 },
      },
    }),
    prisma.organization.count({
      where: {
        planStatus: "TRIAL",
        trialEndsAt: { gte: dayStart, lte: trial14 },
      },
    }),
    prisma.organizationReview.aggregate({
      _avg: { rating: true },
      _count: { _all: true },
    }),
    prisma.organization.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: {
        id: true,
        name: true,
        slug: true,
        planStatus: true,
        planTier: true,
        createdAt: true,
      },
    }),
    countOrganizationsByShopDay(chartMeta.from, chartMeta.to),
    countAppointmentsByShopDay(chartMeta.from, chartMeta.to),
  ]);

  const statusMap: Record<string, number> = {};
  for (const row of byStatus) {
    statusMap[row.planStatus] = row._count._all;
  }
  const tierMap: Record<string, number> = {};
  for (const row of byTier) {
    tierMap[row.planTier] = row._count._all;
  }

  const trial = statusMap.TRIAL ?? 0;
  const active = statusMap.ACTIVE ?? 0;
  const pastDue = statusMap.PAST_DUE ?? 0;
  const cancelled = statusMap.CANCELLED ?? 0;

  const planStatusMix: DashboardStatusSlice[] = (
    ["TRIAL", "ACTIVE", "PAST_DUE", "CANCELLED"] as OrganizationPlanStatus[]
  )
    .map((status) => ({
      name: planStatusLabel(status),
      value: statusMap[status] ?? 0,
      color: PLAN_STATUS_COLORS[status],
    }))
    .filter((s) => s.value > 0);

  const planTierMix: DashboardStatusSlice[] = Object.entries(tierMap).map(
    ([tier, value]) => ({
      name: planTierLabel(tier as OrganizationPlanTier),
      value,
      color: PLAN_TIER_COLORS[tier] ?? "#94a3b8",
    }),
  );

  const orgsSeries =
    orgsByDay.size > 0
      ? fillDaySeriesFromCounts(chartMeta, orgsByDay)
      : emptyDaySeries(chartMeta);

  const appointmentsSeries =
    apptsByDay.size > 0
      ? fillDaySeriesFromCounts(chartMeta, apptsByDay)
      : emptyDaySeries(chartMeta);

  return {
    organizations: {
      total: orgTotal,
      trial,
      active,
      pastDue,
      cancelled,
      marketplaceListed: marketplaceOn,
      trialsEnding7d: trialsEnding7,
      trialsEnding14d: trialsEnding14,
      byTier: tierMap,
    },
    rates: {
      marketplacePct: pct(marketplaceOn, orgTotal),
      activePct: pct(active, orgTotal),
      cancelledPct: pct(cancelled, orgTotal),
      trialPct: pct(trial, orgTotal),
    },
    appointments: {
      today: appointmentWindows.today,
      last7Days: appointmentWindows.last7Days,
      last30Days: appointmentWindows.last30Days,
    },
    reviews: {
      total: reviewAgg._count._all,
      avgRating:
        reviewAgg._avg.rating != null
          ? Math.round(Number(reviewAgg._avg.rating) * 10) / 10
          : null,
    },
    charts: {
      range: chartRange,
      periodLabel: chartMeta.periodLabel,
      organizationsSeries: orgsSeries,
      appointmentsSeries,
      planStatusMix,
      planTierMix,
    },
    recentOrganizations: recentOrgs.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
    })),
  };
}

export type PlatformOrgListFilters = {
  q?: string;
  planStatus?: OrganizationPlanStatus;
  planTier?: OrganizationPlanTier;
};

export async function listPlatformOrganizations(
  filters: PlatformOrgListFilters = {},
) {
  const q = filters.q?.trim() ?? "";
  const where: Prisma.OrganizationWhereInput = {
    ...(filters.planStatus ? { planStatus: filters.planStatus } : {}),
    ...(filters.planTier ? { planTier: filters.planTier } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const rows = await prisma.organization.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: {
      id: true,
      name: true,
      slug: true,
      planStatus: true,
      planTier: true,
      trialEndsAt: true,
      marketplaceListed: true,
      ratingAvg: true,
      ratingCount: true,
      createdAt: true,
      staffMembers: {
        where: { role: "OWNER" },
        take: 3,
        select: { id: true, email: true, displayName: true },
        orderBy: { createdAt: "asc" },
      },
      _count: {
        select: {
          units: true,
          staffMembers: true,
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    planStatus: r.planStatus,
    planTier: r.planTier,
    trialEndsAt: r.trialEndsAt?.toISOString() ?? null,
    marketplaceListed: r.marketplaceListed,
    ratingAvg: r.ratingAvg != null ? Number(r.ratingAvg) : null,
    ratingCount: r.ratingCount,
    createdAt: r.createdAt.toISOString(),
    owners: r.staffMembers,
    unitCount: r._count.units,
    staffCount: r._count.staffMembers,
  }));
}

export async function getPlatformOrganizationDetail(id: string) {
  type UnitApptRow = { unitId: string; count: number };

  const [org, appointmentCount, unitApptRows] = await Promise.all([
    prisma.organization.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        planStatus: true,
        planTier: true,
        trialEndsAt: true,
        marketplaceListed: true,
        ratingAvg: true,
        ratingCount: true,
        createdAt: true,
        updatedAt: true,
        asaasCustomerId: true,
        asaasSubscriptionId: true,
        asaasEnabled: true,
        asaasAccountEmail: true,
        timezone: true,
        primaryColor: true,
        logoUrl: true,
        staffMembers: {
          where: { role: { in: ["OWNER", "ADMIN"] } },
          select: {
            id: true,
            email: true,
            displayName: true,
            role: true,
            createdAt: true,
          },
          orderBy: [{ role: "asc" }, { createdAt: "asc" }],
        },
        units: {
          select: {
            id: true,
            name: true,
            slug: true,
            city: true,
            addressLine: true,
            isActive: true,
            isDefault: true,
            _count: { select: { services: true } },
          },
          orderBy: [{ isDefault: "desc" }, { name: "asc" }],
        },
        _count: {
          select: {
            staffMembers: true,
            units: true,
            clientSubscriptions: true,
            reviews: true,
          },
        },
      },
    }),
    // Semântica anterior: unidade da org OU serviço cuja unidade é da org (em paralelo).
    prisma.appointment.count({
      where: {
        OR: [
          { unit: { organizationId: id } },
          { service: { unit: { organizationId: id } } },
        ],
      },
    }),
    prisma.$queryRaw<UnitApptRow[]>(Prisma.sql`
      SELECT a."unitId" AS "unitId", COUNT(*)::int AS count
      FROM "Appointment" a
      INNER JOIN "BarbershopUnit" u ON u.id = a."unitId"
      WHERE u."organizationId" = ${id}
      GROUP BY a."unitId"
    `),
  ]);

  if (!org) return null;

  const apptsByUnit = new Map(
    unitApptRows.map((r) => [r.unitId, Number(r.count) || 0]),
  );

  return {
    ...org,
    trialEndsAt: org.trialEndsAt?.toISOString() ?? null,
    createdAt: org.createdAt.toISOString(),
    updatedAt: org.updatedAt.toISOString(),
    ratingAvg: org.ratingAvg != null ? Number(org.ratingAvg) : null,
    appointmentCount,
    units: org.units.map((u) => ({
      ...u,
      serviceCount: u._count.services,
      appointmentCount: apptsByUnit.get(u.id) ?? 0,
    })),
  };
}

export async function getPlatformMarketplaceSnapshot() {
  const [shops, reviews] = await Promise.all([
    prisma.organization.findMany({
      where: { marketplaceListed: true },
      orderBy: [{ ratingCount: "desc" }, { name: "asc" }],
      take: 100,
      select: {
        id: true,
        name: true,
        slug: true,
        planStatus: true,
        planTier: true,
        ratingAvg: true,
        ratingCount: true,
        marketplaceListed: true,
        units: {
          where: { isDefault: true },
          take: 1,
          select: { city: true },
        },
      },
    }),
    prisma.organizationReview.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        rating: true,
        comment: true,
        clientName: true,
        clientPhone: true,
        createdAt: true,
        organization: {
          select: { id: true, name: true, slug: true },
        },
      },
    }),
  ]);

  return {
    shops: shops.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      planStatus: s.planStatus,
      planTier: s.planTier,
      ratingAvg: s.ratingAvg != null ? Number(s.ratingAvg) : null,
      ratingCount: s.ratingCount,
      marketplaceListed: s.marketplaceListed,
      city: s.units[0]?.city ?? null,
    })),
    reviews: reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      clientName: r.clientName,
      clientPhone: r.clientPhone,
      createdAt: r.createdAt.toISOString(),
      organization: r.organization,
    })),
  };
}

export async function deletePlatformReview(reviewId: string) {
  const review = await prisma.organizationReview.findUnique({
    where: { id: reviewId },
    select: { id: true, organizationId: true },
  });
  if (!review) return false;

  await prisma.$transaction(async (tx) => {
    await tx.organizationReview.delete({ where: { id: reviewId } });
    const agg = await tx.organizationReview.aggregate({
      where: { organizationId: review.organizationId },
      _avg: { rating: true },
      _count: { _all: true },
    });
    await tx.organization.update({
      where: { id: review.organizationId },
      data: {
        ratingAvg: agg._count._all > 0 ? (agg._avg.rating ?? null) : null,
        ratingCount: agg._count._all,
      },
    });
  });

  return true;
}

export type PlatformConsumersFilters = {
  q?: string;
  organizationId?: string;
  days?: number;
  skip?: number;
  take?: number;
};

export async function listPlatformConsumers(
  filters: PlatformConsumersFilters = {},
) {
  const q = filters.q?.trim() ?? "";
  const take = Math.min(Math.max(filters.take ?? 50, 1), 100);
  const skip = Math.max(filters.skip ?? 0, 0);
  const days = filters.days ?? 30;
  const { dayStart } = shopDayBounds();
  const from = fromZonedTime(
    startOfDay(subDays(toZonedTime(dayStart, TZ), days - 1)),
    TZ,
  );

  const where: Prisma.AppointmentWhereInput = {
    startsAt: { gte: from },
    ...(filters.organizationId
      ? {
          service: { unit: { organizationId: filters.organizationId } },
        }
      : {}),
    ...(q
      ? {
          OR: [
            { clientName: { contains: q, mode: "insensitive" } },
            { clientPhone: { contains: q } },
            { clientEmail: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, rows] = await Promise.all([
    prisma.appointment.count({ where }),
    prisma.appointment.findMany({
      where,
      orderBy: { startsAt: "desc" },
      skip,
      take,
      select: {
        id: true,
        clientName: true,
        clientPhone: true,
        clientEmail: true,
        status: true,
        startsAt: true,
        unit: {
          select: {
            organizationId: true,
            organization: { select: { id: true, name: true, slug: true } },
          },
        },
        service: {
          select: {
            name: true,
            unit: {
              select: {
                organizationId: true,
                organization: {
                  select: { id: true, name: true, slug: true },
                },
              },
            },
          },
        },
      },
    }),
  ]);

  return {
    total,
    skip,
    take,
    appointments: rows.map((a) => {
      const org =
        a.unit?.organization ?? a.service.unit.organization ?? null;
      return {
        id: a.id,
        clientName: a.clientName,
        clientPhone: a.clientPhone,
        clientEmail: a.clientEmail,
        status: a.status as AppointmentStatus,
        startsAt: a.startsAt.toISOString(),
        serviceName: a.service.name,
        organization: org
          ? { id: org.id, name: org.name, slug: org.slug }
          : null,
      };
    }),
  };
}

/**
 * Remove organização e dependências com Restrict (ordem importa).
 * Retorna null se não existir.
 */
export async function deletePlatformOrganization(
  organizationId: string,
): Promise<{ ok: true; name: string; slug: string } | null> {
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, name: true, slug: true },
  });
  if (!org) return null;

  await prisma.$transaction(async (tx) => {
    const units = await tx.barbershopUnit.findMany({
      where: { organizationId },
      select: { id: true },
    });
    const unitIds = units.map((u) => u.id);

    const services = unitIds.length
      ? await tx.service.findMany({
          where: { unitId: { in: unitIds } },
          select: { id: true },
        })
      : [];
    const serviceIds = services.map((s) => s.id);

    await tx.organizationReview.deleteMany({ where: { organizationId } });

    if (unitIds.length || serviceIds.length) {
      await tx.appointment.deleteMany({
        where: {
          OR: [
            ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
            ...(serviceIds.length ? [{ serviceId: { in: serviceIds } }] : []),
          ],
        },
      });
    }
    await tx.clientSubscription.deleteMany({ where: { organizationId } });
    await tx.subscriptionPlan.deleteMany({ where: { organizationId } });

    await tx.supportTicketMessage.deleteMany({
      where: { ticket: { organizationId } },
    });
    await tx.supportTicket.deleteMany({ where: { organizationId } });

    if (serviceIds.length) {
      await tx.service.deleteMany({ where: { id: { in: serviceIds } } });
    }

    await tx.paymentEvent.updateMany({
      where: { organizationId },
      data: { organizationId: null },
    });

    await tx.organization.delete({ where: { id: organizationId } });
  });

  return { ok: true, name: org.name, slug: org.slug };
}
