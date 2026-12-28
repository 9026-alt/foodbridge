import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';

function num(v) {
  return Math.round((Number(v || 0) + Number.EPSILON) * 100) / 100;
}

function int(v) {
  return Number(v || 0);
}

/**
 * Pure PostgreSQL aggregation repository.
 * Every metric is computed inside PostgreSQL (SUM / COUNT / FILTER / DATE_TRUNC)
 * without loading full entity tables into Node.js memory.
 */
export const analyticsRepository = {
  async getDonorAnalytics(donorId) {
    const [donationSummary] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COALESCE(SUM("quantity") FILTER (WHERE "status" <> 'CANCELLED'), 0) AS "totalDonated",
          COALESCE(SUM("quantity") FILTER (WHERE "status" IN ('AVAILABLE', 'PARTIALLY_RESERVED') AND "expiry_at" > NOW()), 0) AS "availableListed",
          COUNT(*) AS "totalListings",
          COUNT(*) FILTER (WHERE "status" = 'EXPIRED') AS "expiredDonations",
          COUNT(*) FILTER (WHERE "status" = 'COMPLETED') AS "completedDonations"
        FROM "donations"
        WHERE "donor_id" = ${donorId}::uuid
      `
    );

    const [reservationSummary] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COUNT(r."id") AS "totalReservations",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" IN ('PENDING', 'CONFIRMED')), 0) AS "reservedQuantity",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'CONFIRMED'), 0) AS "confirmedQuantity",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'COMPLETED'), 0) AS "collectedQuantity"
        FROM "reservations" r
        INNER JOIN "donations" d ON d."id" = r."donation_id"
        WHERE d."donor_id" = ${donorId}::uuid
      `
    );

    const [pickupSummary] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COUNT(p."id") FILTER (WHERE p."pickup_status" = 'COMPLETED') AS "completedPickups",
          COUNT(p."id") FILTER (WHERE p."pickup_status" IN ('SCHEDULED', 'IN_PROGRESS')) AS "pendingPickups"
        FROM "pickups" p
        INNER JOIN "reservations" r ON r."id" = p."reservation_id"
        INNER JOIN "donations" d ON d."id" = r."donation_id"
        WHERE d."donor_id" = ${donorId}::uuid
      `
    );

    const monthlyTrends = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', "created_at"), 'YYYY-MM') AS "month",
          COUNT(*) AS "donationsCount",
          COALESCE(SUM("quantity") FILTER (WHERE "status" <> 'CANCELLED'), 0) AS "quantityListed"
        FROM "donations"
        WHERE "donor_id" = ${donorId}::uuid
          AND "created_at" >= NOW() - INTERVAL '12 months'
        GROUP BY DATE_TRUNC('month', "created_at")
        ORDER BY DATE_TRUNC('month', "created_at") ASC
      `
    );

    const totalListed = num(donationSummary?.totalDonated);
    const reservedQty = num(reservationSummary?.reservedQuantity);
    const collectedQty = num(reservationSummary?.collectedQuantity);

    return {
      totalFoodDonated: totalListed,
      totalListings: int(donationSummary?.totalListings),
      totalReservations: int(reservationSummary?.totalReservations),
      completedPickups: int(pickupSummary?.completedPickups),
      pendingPickups: int(pickupSummary?.pendingPickups),
      availableFoodQuantity: Math.max(0, num(totalListed - reservedQty - collectedQty)),
      reservedQuantity: reservedQty,
      confirmedQuantity: num(reservationSummary?.confirmedQuantity),
      collectedQuantity: collectedQty,
      expiredDonations: int(donationSummary?.expiredDonations),
      completedDonations: int(donationSummary?.completedDonations),
      monthlyTrends: monthlyTrends.map((row) => ({
        month: row.month,
        donationsCount: int(row.donationsCount),
        quantityListed: num(row.quantityListed),
      })),
    };
  },

  async getReceiverAnalytics(receiverId) {
    const [summary] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'COMPLETED'), 0) AS "totalFoodCollected",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" IN ('PENDING', 'CONFIRMED')), 0) AS "activeReserved",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'CONFIRMED'), 0) AS "confirmedQuantity",
          COUNT(r."id") AS "totalReservations"
        FROM "reservations" r
        WHERE r."receiver_id" = ${receiverId}::uuid
      `
    );

    const [pickupSummary] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COUNT(p."id") FILTER (WHERE p."pickup_status" IN ('SCHEDULED', 'IN_PROGRESS')) AS "pendingPickups",
          COUNT(p."id") FILTER (WHERE p."pickup_status" = 'COMPLETED') AS "completedPickups"
        FROM "pickups" p
        INNER JOIN "reservations" r ON r."id" = p."reservation_id"
        WHERE r."receiver_id" = ${receiverId}::uuid
      `
    );

    const categoryDistribution = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          d."food_category" AS "category",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'COMPLETED'), 0) AS "collectedQuantity",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" IN ('PENDING', 'CONFIRMED')), 0) AS "reservedQuantity"
        FROM "reservations" r
        INNER JOIN "donations" d ON d."id" = r."donation_id"
        WHERE r."receiver_id" = ${receiverId}::uuid
        GROUP BY d."food_category"
        ORDER BY "collectedQuantity" DESC, "reservedQuantity" DESC
      `
    );

    const monthlyHistory = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', r."reserved_at"), 'YYYY-MM') AS "month",
          COUNT(r."id") FILTER (WHERE r."status" = 'COMPLETED') AS "completedCount",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'COMPLETED'), 0) AS "collectedQuantity"
        FROM "reservations" r
        WHERE r."receiver_id" = ${receiverId}::uuid
          AND r."reserved_at" >= NOW() - INTERVAL '12 months'
        GROUP BY DATE_TRUNC('month', r."reserved_at")
        ORDER BY DATE_TRUNC('month', r."reserved_at") ASC
      `
    );

    return {
      totalFoodCollected: num(summary?.totalFoodCollected),
      activeReserved: num(summary?.activeReserved),
      confirmedQuantity: num(summary?.confirmedQuantity),
      totalReservations: int(summary?.totalReservations),
      pendingPickups: int(pickupSummary?.pendingPickups),
      completedPickups: int(pickupSummary?.completedPickups),
      categoryDistribution: categoryDistribution.map((row) => ({
        category: row.category,
        collectedQuantity: num(row.collectedQuantity),
        reservedQuantity: num(row.reservedQuantity),
      })),
      monthlyHistory: monthlyHistory.map((row) => ({
        month: row.month,
        completedCount: int(row.completedCount),
        collectedQuantity: num(row.collectedQuantity),
      })),
    };
  },

  async getAdminAnalytics() {
    const [orgStats] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COUNT(*) FILTER (WHERE "role" = 'DONOR') AS "totalDonors",
          COUNT(*) FILTER (WHERE "role" = 'RECEIVER') AS "totalReceivers",
          COUNT(*) FILTER (WHERE "role" <> 'ADMIN' AND "verification_status" = 'PENDING') AS "pendingVerifications",
          COUNT(*) FILTER (WHERE "role" <> 'ADMIN' AND "verification_status" = 'VERIFIED') AS "verifiedOrgs"
        FROM "users"
      `
    );

    const [donationStats] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COUNT(*) AS "totalDonations",
          COUNT(*) FILTER (WHERE "status" = 'COMPLETED') AS "completedDonations",
          COUNT(*) FILTER (WHERE "status" = 'EXPIRED') AS "expiredDonations",
          COUNT(*) FILTER (WHERE "status" = 'CANCELLED') AS "cancelledDonations",
          COALESCE(SUM("quantity") FILTER (WHERE "status" <> 'CANCELLED'), 0) AS "totalListed"
        FROM "donations"
      `
    );

    const [resStats] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COALESCE(SUM("reserved_quantity") FILTER (WHERE "status" IN ('PENDING', 'CONFIRMED')), 0) AS "totalReserved",
          COALESCE(SUM("reserved_quantity") FILTER (WHERE "status" = 'CONFIRMED'), 0) AS "totalConfirmed",
          COALESCE(SUM("reserved_quantity") FILTER (WHERE "status" = 'COMPLETED'), 0) AS "totalCollected"
        FROM "reservations"
      `
    );

    const monthlyActivity = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', "created_at"), 'YYYY-MM') AS "month",
          COUNT(*) AS "donationsCreated",
          COALESCE(SUM("quantity") FILTER (WHERE "status" <> 'CANCELLED'), 0) AS "quantityListed"
        FROM "donations"
        WHERE "created_at" >= NOW() - INTERVAL '12 months'
        GROUP BY DATE_TRUNC('month', "created_at")
        ORDER BY DATE_TRUNC('month', "created_at") ASC
      `
    );

    const totalDonations = int(donationStats?.totalDonations);
    const completedDonations = int(donationStats?.completedDonations);
    const successRate =
      totalDonations > 0 ? Math.round((completedDonations / totalDonations) * 1000) / 10 : 0;

    return {
      totalDonors: int(orgStats?.totalDonors),
      totalReceivers: int(orgStats?.totalReceivers),
      pendingVerifications: int(orgStats?.pendingVerifications),
      verifiedOrgs: int(orgStats?.verifiedOrgs),
      totalDonations,
      completedDonations,
      expiredDonations: int(donationStats?.expiredDonations),
      cancelledDonations: int(donationStats?.cancelledDonations),
      // Only COMPLETED collections count as redistributed!
      totalFoodRedistributed: num(resStats?.totalCollected),
      totalListed: num(donationStats?.totalListed),
      totalReserved: num(resStats?.totalReserved),
      totalConfirmed: num(resStats?.totalConfirmed),
      donationSuccessRate: successRate,
      monthlyActivity: monthlyActivity.map((row) => ({
        month: row.month,
        donationsCreated: int(row.donationsCreated),
        quantityListed: num(row.quantityListed),
      })),
    };
  },

  async getImpactAnalytics() {
    const [totals] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COALESCE(SUM(d."quantity") FILTER (WHERE d."status" <> 'CANCELLED'), 0) AS "foodListed",
          COALESCE(SUM(d."quantity") FILTER (WHERE d."status" = 'EXPIRED'), 0) AS "expiredListed",
          COUNT(d."id") FILTER (WHERE d."status" = 'COMPLETED') AS "completedDonations",
          COUNT(d."id") FILTER (WHERE d."status" = 'EXPIRED') AS "expiredDonations"
        FROM "donations" d
      `
    );

    const [pipeline] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          COALESCE(SUM("reserved_quantity") FILTER (WHERE "status" IN ('PENDING', 'CONFIRMED')), 0) AS "foodReserved",
          COALESCE(SUM("reserved_quantity") FILTER (WHERE "status" = 'CONFIRMED'), 0) AS "foodConfirmed",
          COALESCE(SUM("reserved_quantity") FILTER (WHERE "status" = 'COMPLETED'), 0) AS "foodCollected"
        FROM "reservations"
      `
    );

    const [orgs] = await prisma.$queryRaw(
      Prisma.sql`
        SELECT COUNT(*) FILTER (WHERE "role" <> 'ADMIN' AND "verification_status" = 'VERIFIED') AS "activeOrganizations"
        FROM "users"
      `
    );

    const byCategory = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          d."food_category" AS "category",
          COALESCE(SUM(d."quantity") FILTER (WHERE d."status" <> 'CANCELLED'), 0) AS "listedQuantity",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'COMPLETED'), 0) AS "collectedQuantity"
        FROM "donations" d
        LEFT JOIN "reservations" r ON r."donation_id" = d."id"
        GROUP BY d."food_category"
        ORDER BY "collectedQuantity" DESC, "listedQuantity" DESC
      `
    );

    const monthlyTrends = await prisma.$queryRaw(
      Prisma.sql`
        SELECT
          TO_CHAR(DATE_TRUNC('month', r."reserved_at"), 'YYYY-MM') AS "month",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" = 'COMPLETED'), 0) AS "collectedQuantity",
          COALESCE(SUM(r."reserved_quantity") FILTER (WHERE r."status" IN ('PENDING', 'CONFIRMED')), 0) AS "reservedQuantity"
        FROM "reservations" r
        WHERE r."reserved_at" >= NOW() - INTERVAL '12 months'
        GROUP BY DATE_TRUNC('month', r."reserved_at")
        ORDER BY DATE_TRUNC('month', r."reserved_at") ASC
      `
    );

    const foodListed = num(totals?.foodListed);
    const foodCollected = num(pipeline?.foodCollected);
    const expiredListed = num(totals?.expiredListed);

    return {
      pipeline: {
        foodListed,
        foodReserved: num(pipeline?.foodReserved),
        foodConfirmed: num(pipeline?.foodConfirmed),
        foodCollected,
      },
      completedDonations: int(totals?.completedDonations),
      expiredDonations: int(totals?.expiredDonations),
      expiredQuantity: expiredListed,
      wastageRatePercent:
        foodListed > 0 ? Math.round((expiredListed / foodListed) * 1000) / 10 : 0,
      activeOrganizations: int(orgs?.activeOrganizations),
      byCategory: byCategory.map((row) => ({
        category: row.category,
        listedQuantity: num(row.listedQuantity),
        collectedQuantity: num(row.collectedQuantity),
      })),
      monthlyTrends: monthlyTrends.map((row) => ({
        month: row.month,
        collectedQuantity: num(row.collectedQuantity),
        reservedQuantity: num(row.reservedQuantity),
      })),
      methodologyNote:
        'Only COMPLETED reservations/pickups are counted as successfully collected and redistributed. Reserved and confirmed quantities represent committed stock awaiting handover.',
    };
  },
};
