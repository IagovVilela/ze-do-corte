import { cookies } from "next/headers";
import { Montserrat } from "next/font/google";
import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";

import { AdminPanelNav } from "@/components/admin-panel-nav";
import { AdminPwaInstallButton } from "@/components/admin-pwa-install-button";
import { AdminThemeProvider } from "@/components/admin-theme-provider";
import { BillingAttentionBanner } from "@/components/billing-attention-banner";
import { BarbernegonMark } from "@/components/brand/barbernegon-mark";
import { OpsImpersonationBanner } from "@/components/ops-impersonation-banner";
import { SupportAssistBanner } from "@/components/support-assist-banner";
import { SupportAssistRouteGuard } from "@/components/support-assist-route-guard";
import { getStaffAccessOrNull } from "@/lib/admin-auth";
import {
  ADMIN_THEME_COOKIE,
  parseAdminTheme,
  type AdminTheme,
} from "@/lib/admin-theme";
import {
  hasProFeatures,
  isFreePlanUpsell,
  needsBillingAttention,
  settleOrgBillingState,
} from "@/lib/org-entitlements";
import { PLATFORM_OPS_IMPERSONATOR_COOKIE } from "@/lib/platform-auth";
import { SUPPORT_ASSIST_RETURN_COOKIE } from "@/lib/consultant-auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  applicationName: "Barbernegon Admin",
  manifest: "/admin-manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Barbernegon Admin",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  themeColor: "#0c0c0e",
};

const brandHeadline = Montserrat({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-brand-headline",
  display: "swap",
});

function AdminProductFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--bn-border)] px-4 py-4 sm:px-6">
      <div className="flex flex-col items-center gap-2 sm:flex-row sm:justify-between">
        <BarbernegonMark
          href="/admin"
          size={24}
          withWordmark
          className="text-[var(--bn-on)] [&_span]:text-sm [&_span]:sm:text-sm [&_span]:md:text-sm"
        />
        <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
          <AdminPwaInstallButton />
          <p className="text-center text-xs text-[var(--bn-muted)] sm:text-right">
            Painel · © {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </footer>
  );
}

async function readAdminThemeFromCookie(): Promise<AdminTheme> {
  const jar = await cookies();
  return parseAdminTheme(jar.get(ADMIN_THEME_COOKIE)?.value);
}

export default async function AdminPanelLayout({
  children,
}: {
  children: ReactNode;
}) {
  const access = await getStaffAccessOrNull();
  if (!access) {
    redirect("/admin/login");
  }

  if (access.role === "SUPPORT_CONSULTANT") {
    redirect("/consultores");
  }

  await settleOrgBillingState(access.organizationId);

  const jar = await cookies();
  const isOpsImpersonating = Boolean(
    jar.get(PLATFORM_OPS_IMPERSONATOR_COOKIE)?.value?.trim(),
  );
  const isSupportAssist =
    access.role === "SUPPORT_ASSIST" ||
    Boolean(jar.get(SUPPORT_ASSIST_RETURN_COOKIE)?.value?.trim());

  const [org, initialTheme] = await Promise.all([
    prisma.organization.findUnique({
      where: { id: access.organizationId },
      select: {
        name: true,
        slug: true,
        logoUrl: true,
        planStatus: true,
        planTier: true,
        trialEndsAt: true,
        planCancelAt: true,
      },
    }),
    readAdminThemeFromCookie(),
  ]);

  const proUnlocked = org ? hasProFeatures(org, new Date(), access.email) : false;
  const freeUpsell = org ? isFreePlanUpsell(org, new Date(), access.email) : false;

  return (
    <AdminThemeProvider initialTheme={initialTheme}>
      <div
        data-admin-theme-root
        data-theme={initialTheme}
        className={`brand-onyx min-h-svh bg-[var(--bn-bg)] text-[var(--bn-on)] ${brandHeadline.variable}`}
      >
        {/* Tema via cookie SSR; sem <script> (React 19 não executa no client boundary). */}
        <AdminPanelNav
          access={access}
          proUnlocked={proUnlocked}
          shopName={org?.name ?? "Barbearia"}
          shopLogoUrl={org?.logoUrl ?? null}
        />
        <div className="flex min-h-svh flex-col lg:pl-[17.5rem]">
          {isSupportAssist && org ? (
            <>
              <SupportAssistRouteGuard />
              <SupportAssistBanner shopName={org.name} />
            </>
          ) : null}
          {isOpsImpersonating && org ? (
            <OpsImpersonationBanner shopName={org.name} />
          ) : null}
          {org &&
          needsBillingAttention(org, new Date(), access.email) &&
          access.role === "OWNER" ? (
            <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 py-3 sm:px-6">
              <BillingAttentionBanner freeUpsell={freeUpsell} />
            </div>
          ) : null}
          <div className="flex-1 px-4 py-6 sm:px-6">{children}</div>
          <AdminProductFooter />
        </div>
      </div>
    </AdminThemeProvider>
  );
}
