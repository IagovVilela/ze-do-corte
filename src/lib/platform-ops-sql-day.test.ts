import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

import {
  PLATFORM_OPS_TZ,
  sqlShopDayBucketExpr,
} from "@/lib/platform-ops-chart";

/**
 * Colunas DateTime do Prisma neste repo são TIMESTAMP WITHOUT TIME ZONE com
 * parede UTC. O bucketing precisa tratar a parede como UTC antes de converter
 * para America/Sao_Paulo — senão o dia do gráfico desloca ~6h.
 */
describe("sqlShopDayBucketExpr (PGlite)", () => {
  it("classifica 22:30 UTC no dia 08/12 em São Paulo (não no dia 09)", async () => {
    const db = new PGlite();
    await db.exec(`
      CREATE TABLE sample (
        "startsAt" TIMESTAMP(3) WITHOUT TIME ZONE NOT NULL
      );
    `);
    // 22:30 UTC = 19:30 America/Sao_Paulo no mesmo dia civil.
    await db.exec(`
      INSERT INTO sample ("startsAt") VALUES ('2026-12-08 22:30:00.000');
    `);

    const correctSql = sqlShopDayBucketExpr('"startsAt"', PLATFORM_OPS_TZ);
    const wrongSql = `to_char("startsAt" AT TIME ZONE '${PLATFORM_OPS_TZ}', 'YYYY-MM-DD')`;

    const correct = await db.query<{ day: string }>(
      `SELECT ${correctSql} AS day FROM sample`,
    );
    const wrong = await db.query<{ day: string }>(
      `SELECT ${wrongSql} AS day FROM sample`,
    );

    expect(correct.rows[0]?.day).toBe("2026-12-08");
    // A expressão antiga desloca o instante e pode cair no dia seguinte.
    expect(wrong.rows[0]?.day).not.toBe("2026-12-08");
  });

  it("classifica 02:00 UTC no dia civil anterior em São Paulo", async () => {
    const db = new PGlite();
    await db.exec(`
      CREATE TABLE sample (
        "createdAt" TIMESTAMP(3) WITHOUT TIME ZONE NOT NULL
      );
    `);
    // 02:00 UTC = 23:00 do dia anterior em America/Sao_Paulo.
    await db.exec(`
      INSERT INTO sample ("createdAt") VALUES ('2026-12-09 02:00:00.000');
    `);

    const sql = sqlShopDayBucketExpr('"createdAt"', PLATFORM_OPS_TZ);
    const result = await db.query<{ day: string }>(
      `SELECT ${sql} AS day FROM sample`,
    );
    expect(result.rows[0]?.day).toBe("2026-12-08");
  });
});
