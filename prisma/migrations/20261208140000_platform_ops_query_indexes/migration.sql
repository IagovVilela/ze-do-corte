-- Índices aditivos para o painel Ops (/plataforma): agregações por data/status.
-- Sem DROP / ALTER destrutivo.

CREATE INDEX IF NOT EXISTS "Organization_createdAt_idx" ON "Organization"("createdAt");

CREATE INDEX IF NOT EXISTS "Organization_planStatus_trialEndsAt_idx" ON "Organization"("planStatus", "trialEndsAt");

CREATE INDEX IF NOT EXISTS "Appointment_status_startsAt_idx" ON "Appointment"("status", "startsAt");

CREATE INDEX IF NOT EXISTS "OrganizationReview_createdAt_idx" ON "OrganizationReview"("createdAt");
