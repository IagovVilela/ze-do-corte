import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // camera=(self): captura de foto no painel (visagismo é feature futura, desligada).
    value: "camera=(self), microphone=(), geolocation=()",
  },
];

const nextConfig: NextConfig = {
  /**
   * Pacotes só de servidor. `pg` / adapter Prisma nunca podem ir para o bundle do browser
   * (erro "Can't resolve 'fs'" via instrumentation → prisma).
   */
  turbopack: {},
  /**
   * Upload de mídia (perfil/marca/canvas) passa pelo `src/proxy.ts`. O default do Next
   * corta o body em 10 MB e o FormData quebra com "Formulário inválido."
   * Vídeo até 60 MB + overhead multipart → margem em 65 MB.
   */
  experimental: {
    proxyClientMaxBodySize: "65mb",
    serverActions: {
      bodySizeLimit: "65mb",
    },
  },
  serverExternalPackages: [
    "@prisma/client",
    ".prisma/client",
    "@prisma/adapter-pg",
    "pg",
    "pg-native",
    "bcryptjs",
    "cloudinary",
    "web-push",
  ],
  webpack: (config, { isServer }) => {
    if (!isServer) {
      config.resolve = config.resolve ?? {};
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        net: false,
        tls: false,
        dns: false,
        path: false,
        stream: false,
        crypto: false,
        child_process: false,
      };
    }
    return config;
  },
  allowedDevOrigins: ["*.loca.lt", "slick-toes-ask.loca.lt"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
        pathname: "/**",
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/array/:path*",
        destination: "https://us-assets.i.posthog.com/array/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: "https://us.i.posthog.com/:path*",
      },
    ];
  },
  skipTrailingSlashRedirect: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/admin/equipa",
        destination: "/admin/equipe",
        permanent: true,
      },
      {
        source: "/sign-in",
        destination: "/admin/login",
        permanent: false,
      },
      {
        source: "/sign-in/:path*",
        destination: "/admin/login",
        permanent: false,
      },
      {
        source: "/agendar",
        destination: "/ze-do-corte/agendar",
        permanent: false,
      },
    ];
  },
};

const sentryOrg = process.env.SENTRY_ORG?.trim() || "barbergon";
const sentryProject = process.env.SENTRY_PROJECT?.trim() || "bargergon";
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN?.trim();

export default withSentryConfig(nextConfig, {
  // Defaults do painel Sentry (org barbergon / project bargergon — slug do UI).
  // Override via SENTRY_ORG / SENTRY_PROJECT. Upload de maps só com SENTRY_AUTH_TOKEN.
  org: sentryOrg,
  project: sentryProject,
  authToken: sentryAuthToken,
  silent: !process.env.CI,
  disableLogger: true,
  widenClientFileUpload: Boolean(sentryAuthToken),
  // Sem token no CI/Railway, não tenta upload de sourcemaps (build segue normal).
  sourcemaps: {
    disable: !sentryAuthToken,
  },
});
