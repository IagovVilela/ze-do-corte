import { notFound, redirect } from "next/navigation";

import { AdminPageHeader } from "@/components/admin-page-header";
import { AdminVisagismoPanel } from "@/components/admin-visagismo-panel";
import { AnimatedSection } from "@/components/animated-section";
import { getStaffAccessOrNull } from "@/lib/admin-auth";
import { prisma } from "@/lib/prisma";
import {
  listVisagismoSessions,
  listVisagismoStyles,
} from "@/lib/visagismo";
import { VISAGISMO_ENABLED } from "@/lib/visagismo-feature";

export const dynamic = "force-dynamic";

export default async function AdminVisagismoPage() {
  // Feature futura: desligada até VISAGISMO_ENABLED = true.
  if (!VISAGISMO_ENABLED) notFound();

  const access = await getStaffAccessOrNull();
  if (!access) redirect("/admin/login");

  const canManageStyles =
    access.role === "OWNER" || access.role === "ADMIN";

  const [sessions, styles, services] = await Promise.all([
    listVisagismoSessions(access.organizationId),
    listVisagismoStyles(access.organizationId, {
      includeInactive: canManageStyles,
    }),
    prisma.service.findMany({
      where: {
        isActive: true,
        unit: { organizationId: access.organizationId },
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
      take: 80,
    }),
  ]);

  return (
    <main className="flex-1">
      <section className="container-max pt-6 pb-16">
        <AnimatedSection>
          <AdminPageHeader
            eyebrow="Operação"
            title="Visagismo"
            description="Ficha do cliente, fotos, formato de rosto, comparação com overlay, link público e envio no WhatsApp."
          />
          <div className="mt-8">
            <AdminVisagismoPanel
              initialSessions={sessions}
              initialStyles={styles}
              services={services}
              canManageStyles={canManageStyles}
            />
          </div>
        </AnimatedSection>
      </section>
    </main>
  );
}
