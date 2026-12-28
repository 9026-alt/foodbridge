-- FoodBridge Phase 4 Migration: Administration, Audit Trail, Verification Docs, Reports & Soft Delete

-- Extend ReportReason enum
ALTER TYPE "ReportReason" ADD VALUE IF NOT EXISTS 'FAKE_ORGANIZATION';
ALTER TYPE "ReportReason" ADD VALUE IF NOT EXISTS 'MISSED_PICKUP';

-- Verification document metadata & soft delete on users
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "verification_document_url" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "verification_document_name" VARCHAR(255),
  ADD COLUMN IF NOT EXISTS "verification_note" TEXT,
  ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);

-- Soft delete on donations to preserve historical audit integrity
ALTER TABLE "donations"
  ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(6);

-- Report resolution fields
ALTER TABLE "reports"
  ADD COLUMN IF NOT EXISTS "resolution_note" TEXT,
  ADD COLUMN IF NOT EXISTS "resolved_at" TIMESTAMPTZ(6);

-- Audit logs table
CREATE TABLE IF NOT EXISTS "audit_logs" (
  "id" UUID NOT NULL,
  "actor_id" UUID,
  "action" VARCHAR(80) NOT NULL,
  "entity_type" VARCHAR(60) NOT NULL,
  "entity_id" VARCHAR(64) NOT NULL,
  "metadata" JSONB,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "audit_logs_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS "audit_logs_entity_type_entity_id_idx"
  ON "audit_logs"("entity_type", "entity_id");
CREATE INDEX IF NOT EXISTS "audit_logs_actor_id_created_at_idx"
  ON "audit_logs"("actor_id", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx"
  ON "audit_logs"("created_at" DESC);
