-- FoodBridge Phase 3 Migration: Smart Matching, Pickup Verification & Analytics Indexes

-- Extend PickupStatus enum
ALTER TYPE "PickupStatus" ADD VALUE IF NOT EXISTS 'IN_PROGRESS';

-- Extend pickups table for secure hashed confirmation codes & notes
ALTER TABLE "pickups"
  ALTER COLUMN "confirmation_code" TYPE VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "confirmation_code_hash" VARCHAR(128),
  ADD COLUMN IF NOT EXISTS "confirmation_code_hint" VARCHAR(16),
  ADD COLUMN IF NOT EXISTS "notes" TEXT;

-- Performance indexes for location discovery, pickup scheduling, and analytics aggregations
CREATE INDEX IF NOT EXISTS "donations_donor_id_idx" ON "donations"("donor_id");
CREATE INDEX IF NOT EXISTS "donations_status_idx" ON "donations"("status");
CREATE INDEX IF NOT EXISTS "donations_expiry_at_idx" ON "donations"("expiry_at");
CREATE INDEX IF NOT EXISTS "donations_pickup_deadline_idx" ON "donations"("pickup_deadline");

CREATE INDEX IF NOT EXISTS "reservations_receiver_id_idx" ON "reservations"("receiver_id");
CREATE INDEX IF NOT EXISTS "reservations_status_idx" ON "reservations"("status");

CREATE INDEX IF NOT EXISTS "pickups_pickup_status_idx" ON "pickups"("pickup_status");
