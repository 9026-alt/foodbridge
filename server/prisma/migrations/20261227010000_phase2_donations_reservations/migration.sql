-- FoodBridge Phase 2 Migration: Donation Management & Reservation System
-- Additive migration preserving all Phase 1 tables, data, and constraints.

-- Extend FoodCategory enum
ALTER TYPE "FoodCategory" ADD VALUE IF NOT EXISTS 'FRUITS';
ALTER TYPE "FoodCategory" ADD VALUE IF NOT EXISTS 'VEGETABLES';

-- Extend DonationStatus enum
ALTER TYPE "DonationStatus" ADD VALUE IF NOT EXISTS 'FULLY_RESERVED';

-- Extend ReservationStatus enum
ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'REJECTED';
ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'COMPLETED';

-- Add image_url and is_published columns to donations
ALTER TABLE "donations"
  ADD COLUMN IF NOT EXISTS "image_url" VARCHAR(500),
  ADD COLUMN IF NOT EXISTS "is_published" BOOLEAN NOT NULL DEFAULT true;

-- Performance indexes for receiver discovery filters & sorting
CREATE INDEX IF NOT EXISTS "donations_is_published_status_expiry_at_idx"
  ON "donations"("is_published", "status", "expiry_at");

CREATE INDEX IF NOT EXISTS "donations_food_category_is_published_status_idx"
  ON "donations"("food_category", "is_published", "status");

CREATE INDEX IF NOT EXISTS "donations_created_at_idx"
  ON "donations"("created_at" DESC);
