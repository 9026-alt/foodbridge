-- FoodBridge Initial PostgreSQL Migration
-- Normalized 8-entity schema with enums, foreign keys, indexes, cascades, and CHECK constraints.

-- CreateEnums
CREATE TYPE "UserRole" AS ENUM ('DONOR', 'RECEIVER', 'ADMIN');

CREATE TYPE "OrganizationType" AS ENUM (
  'RESTAURANT',
  'HOTEL',
  'BAKERY',
  'SUPERMARKET',
  'COLLEGE_CANTEEN',
  'NGO',
  'FOOD_BANK',
  'COMMUNITY_ORG',
  'PLATFORM'
);

CREATE TYPE "VerificationStatus" AS ENUM ('PENDING', 'VERIFIED', 'REJECTED', 'SUSPENDED');

CREATE TYPE "FoodCategory" AS ENUM (
  'COOKED_MEALS',
  'BAKERY',
  'PRODUCE',
  'DAIRY',
  'PACKAGED',
  'BEVERAGES',
  'FROZEN',
  'OTHER'
);

CREATE TYPE "DonationUnit" AS ENUM (
  'KG',
  'GRAMS',
  'MEALS',
  'PORTIONS',
  'BOXES',
  'LITERS',
  'ITEMS'
);

CREATE TYPE "DonationStatus" AS ENUM (
  'AVAILABLE',
  'PARTIALLY_RESERVED',
  'RESERVED',
  'COMPLETED',
  'EXPIRED',
  'CANCELLED'
);

CREATE TYPE "ReservationStatus" AS ENUM (
  'PENDING',
  'CONFIRMED',
  'PICKED_UP',
  'CANCELLED',
  'NO_SHOW'
);

CREATE TYPE "PickupStatus" AS ENUM (
  'SCHEDULED',
  'IN_TRANSIT',
  'ARRIVED',
  'COMPLETED',
  'FAILED',
  'CANCELLED'
);

CREATE TYPE "ReportReason" AS ENUM (
  'FOOD_SAFETY',
  'INACCURATE_LISTING',
  'NO_SHOW',
  'MISCONDUCT',
  'SPAM',
  'OTHER'
);

CREATE TYPE "ReportStatus" AS ENUM (
  'OPEN',
  'UNDER_REVIEW',
  'RESOLVED',
  'DISMISSED'
);

-- CreateTable: users
CREATE TABLE "users" (
  "id" UUID NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "email" VARCHAR(255) NOT NULL,
  "password_hash" VARCHAR(255) NOT NULL,
  "phone" VARCHAR(30) NOT NULL,
  "role" "UserRole" NOT NULL,
  "organization_name" VARCHAR(160) NOT NULL,
  "organization_type" "OrganizationType" NOT NULL,
  "verification_status" "VerificationStatus" NOT NULL DEFAULT 'PENDING',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "users_email_lowercase_chk" CHECK ("email" = LOWER("email"))
);

-- CreateTable: addresses
CREATE TABLE "addresses" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "address" VARCHAR(300) NOT NULL,
  "city" VARCHAR(100) NOT NULL,
  "latitude" DECIMAL(9, 6) NOT NULL,
  "longitude" DECIMAL(9, 6) NOT NULL,
  "is_primary" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "addresses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "addresses_latitude_chk" CHECK ("latitude" BETWEEN -90 AND 90),
  CONSTRAINT "addresses_longitude_chk" CHECK ("longitude" BETWEEN -180 AND 180)
);

-- CreateTable: donations
CREATE TABLE "donations" (
  "id" UUID NOT NULL,
  "donor_id" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "description" TEXT NOT NULL,
  "food_category" "FoodCategory" NOT NULL,
  "quantity" DECIMAL(10, 2) NOT NULL,
  "unit" "DonationUnit" NOT NULL,
  "prepared_at" TIMESTAMPTZ(6) NOT NULL,
  "expiry_at" TIMESTAMPTZ(6) NOT NULL,
  "pickup_deadline" TIMESTAMPTZ(6) NOT NULL,
  "pickup_address_id" UUID NOT NULL,
  "status" "DonationStatus" NOT NULL DEFAULT 'AVAILABLE',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL,

  CONSTRAINT "donations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "donations_quantity_positive_chk" CHECK ("quantity" > 0),
  CONSTRAINT "donations_expiry_after_prepared_chk" CHECK ("expiry_at" > "prepared_at"),
  CONSTRAINT "donations_pickup_deadline_window_chk" CHECK ("pickup_deadline" >= "prepared_at" AND "pickup_deadline" <= "expiry_at")
);

-- CreateTable: reservations
CREATE TABLE "reservations" (
  "id" UUID NOT NULL,
  "donation_id" UUID NOT NULL,
  "receiver_id" UUID NOT NULL,
  "reserved_quantity" DECIMAL(10, 2) NOT NULL,
  "status" "ReservationStatus" NOT NULL DEFAULT 'PENDING',
  "reserved_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "reservations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reservations_quantity_positive_chk" CHECK ("reserved_quantity" > 0)
);

-- CreateTable: pickups
CREATE TABLE "pickups" (
  "id" UUID NOT NULL,
  "reservation_id" UUID NOT NULL,
  "scheduled_at" TIMESTAMPTZ(6) NOT NULL,
  "completed_at" TIMESTAMPTZ(6),
  "pickup_status" "PickupStatus" NOT NULL DEFAULT 'SCHEDULED',
  "confirmation_code" VARCHAR(16) NOT NULL,

  CONSTRAINT "pickups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "pickups_completed_after_scheduled_chk" CHECK ("completed_at" IS NULL OR "completed_at" >= "scheduled_at")
);

-- CreateTable: reviews
CREATE TABLE "reviews" (
  "id" UUID NOT NULL,
  "reviewer_id" UUID NOT NULL,
  "reviewed_user_id" UUID NOT NULL,
  "donation_id" UUID NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reviews_rating_range_chk" CHECK ("rating" BETWEEN 1 AND 5),
  CONSTRAINT "reviews_no_self_review_chk" CHECK ("reviewer_id" <> "reviewed_user_id")
);

-- CreateTable: notifications
CREATE TABLE "notifications" (
  "id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "title" VARCHAR(160) NOT NULL,
  "message" TEXT NOT NULL,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable: reports
CREATE TABLE "reports" (
  "id" UUID NOT NULL,
  "reporter_id" UUID NOT NULL,
  "donation_id" UUID NOT NULL,
  "reason" "ReportReason" NOT NULL,
  "description" TEXT NOT NULL,
  "status" "ReportStatus" NOT NULL DEFAULT 'OPEN',
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- Unique Indexes
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
CREATE UNIQUE INDEX "pickups_reservation_id_key" ON "pickups"("reservation_id");
CREATE UNIQUE INDEX "pickups_confirmation_code_key" ON "pickups"("confirmation_code");
CREATE UNIQUE INDEX "reviews_reviewer_id_donation_id_key" ON "reviews"("reviewer_id", "donation_id");

-- Secondary & Composite Indexes
CREATE INDEX "users_role_verification_status_idx" ON "users"("role", "verification_status");
CREATE INDEX "users_created_at_idx" ON "users"("created_at");

CREATE INDEX "addresses_user_id_idx" ON "addresses"("user_id");
CREATE INDEX "addresses_city_idx" ON "addresses"("city");
CREATE INDEX "addresses_latitude_longitude_idx" ON "addresses"("latitude", "longitude");

CREATE INDEX "donations_donor_id_status_idx" ON "donations"("donor_id", "status");
CREATE INDEX "donations_status_expiry_at_idx" ON "donations"("status", "expiry_at");
CREATE INDEX "donations_food_category_status_idx" ON "donations"("food_category", "status");
CREATE INDEX "donations_pickup_address_id_idx" ON "donations"("pickup_address_id");

CREATE INDEX "reservations_donation_id_status_idx" ON "reservations"("donation_id", "status");
CREATE INDEX "reservations_receiver_id_status_idx" ON "reservations"("receiver_id", "status");
CREATE INDEX "reservations_reserved_at_idx" ON "reservations"("reserved_at");

CREATE INDEX "pickups_pickup_status_scheduled_at_idx" ON "pickups"("pickup_status", "scheduled_at");

CREATE INDEX "reviews_reviewed_user_id_created_at_idx" ON "reviews"("reviewed_user_id", "created_at");
CREATE INDEX "reviews_donation_id_idx" ON "reviews"("donation_id");

CREATE INDEX "notifications_user_id_is_read_created_at_idx" ON "notifications"("user_id", "is_read", "created_at");

CREATE INDEX "reports_status_created_at_idx" ON "reports"("status", "created_at");
CREATE INDEX "reports_donation_id_idx" ON "reports"("donation_id");
CREATE INDEX "reports_reporter_id_idx" ON "reports"("reporter_id");

-- Foreign Keys
ALTER TABLE "addresses"
  ADD CONSTRAINT "addresses_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "donations"
  ADD CONSTRAINT "donations_donor_id_fkey"
  FOREIGN KEY ("donor_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "donations"
  ADD CONSTRAINT "donations_pickup_address_id_fkey"
  FOREIGN KEY ("pickup_address_id") REFERENCES "addresses"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "reservations"
  ADD CONSTRAINT "reservations_donation_id_fkey"
  FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reservations"
  ADD CONSTRAINT "reservations_receiver_id_fkey"
  FOREIGN KEY ("receiver_id") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "pickups"
  ADD CONSTRAINT "pickups_reservation_id_fkey"
  FOREIGN KEY ("reservation_id") REFERENCES "reservations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_reviewer_id_fkey"
  FOREIGN KEY ("reviewer_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_reviewed_user_id_fkey"
  FOREIGN KEY ("reviewed_user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reviews"
  ADD CONSTRAINT "reviews_donation_id_fkey"
  FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reports"
  ADD CONSTRAINT "reports_reporter_id_fkey"
  FOREIGN KEY ("reporter_id") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "reports"
  ADD CONSTRAINT "reports_donation_id_fkey"
  FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
