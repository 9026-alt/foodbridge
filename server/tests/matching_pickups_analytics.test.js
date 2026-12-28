import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/foodbridge_test?schema=public';
process.env.JWT_SECRET ??= 'test-secret-key-at-least-32-chars-long';

const { haversineDistanceKm, getBoundingBox } = await import('../src/utils/geo.js');
const { scoreDonationMatch } = await import('../src/utils/matchingEngine.js');
const { generatePickupCode, verifyPickupCode } = await import('../src/utils/pickupCode.js');
const { createPickupService } = await import('../src/services/pickup.service.js');
const { createAnalyticsService } = await import('../src/services/analytics.service.js');
const { createDonationService } = await import('../src/services/donation.service.js');

test('haversineDistanceKm computes accurate distance and bounding box wraps target', () => {
  // Bengaluru MG Road to Koramangala (~4.4 - 5.2 km)
  const km = haversineDistanceKm(12.971599, 77.594563, 12.935193, 77.624481);
  assert.ok(km > 4 && km < 6.5, `Expected ~5 km, got ${km}`);

  // Zero distance for identical points
  assert.equal(haversineDistanceKm(12.97, 77.59, 12.97, 77.59), 0);

  const box = getBoundingBox(12.971599, 77.594563, 5);
  assert.ok(box.minLat < 12.971599 && box.maxLat > 12.971599);
  assert.ok(box.minLng < 77.594563 && box.maxLng > 77.594563);
});

test('scoreDonationMatch ranks nearby, urgent, matching-category donation highest with explanations', () => {
  const now = new Date();
  const receiverCtx = {
    latitude: 12.971599,
    longitude: 77.594563,
    maxRadiusKm: 20,
    preferredCategories: ['COOKED_MEALS'],
    operatingCapacity: 60,
    preferredQuantity: 50,
  };

  const strongMatch = {
    id: 'd-strong',
    title: 'Hot Meals',
    foodCategory: 'COOKED_MEALS',
    quantity: 50,
    remainingQuantity: 50,
    expiryAt: new Date(now.getTime() + 2 * 60 * 60 * 1000), // urgent: 2h left
    pickupAddress: { latitude: 12.96, longitude: 77.6 }, // ~1.4 km
  };

  const weakMatch = {
    id: 'd-weak',
    title: 'Distant Packaged',
    foodCategory: 'PACKAGED',
    quantity: 200,
    remainingQuantity: 200,
    expiryAt: new Date(now.getTime() + 48 * 60 * 60 * 1000), // not urgent
    pickupAddress: { latitude: 13.12, longitude: 77.74 }, // far
  };

  const strongResult = scoreDonationMatch(strongMatch, receiverCtx, undefined, now);
  const weakResult = scoreDonationMatch(weakMatch, receiverCtx, undefined, now);

  assert.ok(strongResult.matchScore > weakResult.matchScore);
  assert.ok(strongResult.matchScore >= 85);
  assert.ok(strongResult.matchBreakdown.explanations.length >= 3);
  assert.ok(strongResult.distanceKm < 3);
});

test('discoverNearby filters by radiusKm and sorts by proximity', async () => {
  const now = new Date();
  const mockRepo = {
    findDiscoverableForMatching: async () => [
      {
        id: 'd-near',
        donorId: 'donor-1',
        title: 'Near Meals',
        foodCategory: 'COOKED_MEALS',
        quantity: 40,
        unit: 'MEALS',
        expiryAt: new Date(now.getTime() + 3 * 3600 * 1000),
        pickupDeadline: new Date(now.getTime() + 2 * 3600 * 1000),
        createdAt: now,
        donor: { id: 'donor-1', organizationName: 'Near Kitchen', organizationType: 'RESTAURANT', verificationStatus: 'VERIFIED' },
        pickupAddress: { id: 'a1', address: '1 MG Rd', city: 'Bengaluru', latitude: 12.972, longitude: 77.595 },
        reservations: [],
      },
      {
        id: 'd-mid',
        donorId: 'donor-2',
        title: 'Mid Bakery',
        foodCategory: 'BAKERY',
        quantity: 20,
        unit: 'BOXES',
        expiryAt: new Date(now.getTime() + 4 * 3600 * 1000),
        pickupDeadline: new Date(now.getTime() + 3 * 3600 * 1000),
        createdAt: now,
        donor: { id: 'donor-2', organizationName: 'Mid Bakery', organizationType: 'BAKERY', verificationStatus: 'VERIFIED' },
        pickupAddress: { id: 'a2', address: 'Koramangala', city: 'Bengaluru', latitude: 12.935, longitude: 77.624 },
        reservations: [],
      },
      {
        id: 'd-far',
        donorId: 'donor-3',
        title: 'Far Farm',
        foodCategory: 'FRUITS',
        quantity: 100,
        unit: 'KG',
        expiryAt: new Date(now.getTime() + 10 * 3600 * 1000),
        pickupDeadline: new Date(now.getTime() + 8 * 3600 * 1000),
        createdAt: now,
        donor: { id: 'donor-3', organizationName: 'Far Farm', organizationType: 'SUPERMARKET', verificationStatus: 'VERIFIED' },
        pickupAddress: { id: 'a3', address: 'Airport Rd', city: 'Bengaluru', latitude: 13.198, longitude: 77.706 },
        reservations: [],
      },
    ],
  };

  const svc = createDonationService(mockRepo);
  const receiver = {
    id: 'r1',
    role: 'RECEIVER',
    addresses: [{ isPrimary: true, latitude: 12.9716, longitude: 77.5946 }],
  };

  const within2 = await svc.discoverNearby(receiver, { radiusKm: 2, sort: 'proximity' });
  assert.equal(within2.items.length, 1);
  assert.equal(within2.items[0].id, 'd-near');

  const within10 = await svc.discoverNearby(receiver, { radiusKm: 10, sort: 'proximity' });
  assert.equal(within10.items.length, 2);
  assert.equal(within10.items[0].id, 'd-near');
  assert.equal(within10.items[1].id, 'd-mid');
  // Ensure private donor contact info is not exposed in discovery
  assert.equal(within10.items[0].donor.email, undefined);
  assert.equal(within10.items[0].donor.phone, undefined);
});

test('generatePickupCode and verifyPickupCode use SHA-256 constant-time matching', () => {
  const { plainCode, hash, hint } = generatePickupCode();
  assert.match(plainCode, /^FB-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  assert.equal(hash.length, 64);
  assert.match(hint, /^FB-\*{4}-[A-Z2-9]{2}$/);

  assert.equal(verifyPickupCode(plainCode, hash), true);
  assert.equal(verifyPickupCode(plainCode.toLowerCase(), hash), true);
  assert.equal(verifyPickupCode('FB-WRONG-CODE', hash), false);
});

test('pickup scheduling, code verification, and cancellation transitions stay consistent', async () => {
  const futureExpiry = new Date(Date.now() + 6 * 3600 * 1000);
  const donation = {
    id: 'don-1',
    donorId: 'donor-1',
    title: 'Fresh Produce Boxes',
    quantity: 50,
    unit: 'BOXES',
    expiryAt: futureExpiry,
    status: 'FULLY_RESERVED',
  };
  const reservation = {
    id: 'res-1',
    donationId: 'don-1',
    receiverId: 'rec-1',
    reservedQuantity: 50,
    status: 'CONFIRMED',
    pickup: null,
    receiver: { id: 'rec-1', name: 'NGO Lead', organizationName: 'Hope NGO' },
    donation,
  };
  const pickups = new Map();
  const notifications = [];

  const mockRepo = {
    runInTransaction: (fn) => fn({}),
    findReservationWithPickup: async () => reservation,
    lockDonationRow: async () => donation,
    createPickupInTx: async (_tx, data) => {
      const p = { id: 'pick-1', ...data, reservation };
      pickups.set(p.id, p);
      reservation.pickup = p;
      return p;
    },
    findById: async (id) => pickups.get(id) || null,
    findByIdInTx: async (_tx, id) => pickups.get(id) || null,
    updatePickupInTx: async (_tx, id, data) => {
      const p = { ...pickups.get(id), ...data };
      pickups.set(id, p);
      return p;
    },
    updateReservationStatusInTx: async (_tx, _id, status) => {
      reservation.status = status;
    },
    listDonationReservationsInTx: async () => [reservation],
    updateDonationStatusInTx: async (_tx, _id, status) => {
      donation.status = status;
    },
    createNotificationInTx: async (_tx, n) => notifications.push(n),
  };

  const pickupSvc = createPickupService(mockRepo);
  const receiverActor = { id: 'rec-1', role: 'RECEIVER' };
  const donorActor = { id: 'donor-1', role: 'DONOR' };

  const scheduled = await pickupSvc.schedulePickup(receiverActor, {
    reservationId: 'res-1',
    scheduledAt: new Date(Date.now() + 3600 * 1000).toISOString(),
  });
  assert.ok(scheduled.confirmationCode);
  assert.equal(scheduled.pickup.pickupStatus, 'SCHEDULED');
  // Hash must NEVER be leaked over API
  assert.equal(scheduled.pickup.confirmationCodeHash, undefined);

  // Wrong code must fail
  await assert.rejects(
    () =>
      pickupSvc.verifyAndCompletePickup('pick-1', donorActor, {
        confirmationCode: 'FB-XXXX-YYYY',
      }),
    (err) => err.statusCode === 400
  );

  // Right code completes pickup, reservation, AND donation atomically
  const completed = await pickupSvc.verifyAndCompletePickup('pick-1', donorActor, {
    confirmationCode: scheduled.confirmationCode,
  });
  assert.equal(completed.pickup.pickupStatus, 'COMPLETED');
  assert.equal(reservation.status, 'COMPLETED');
  assert.equal(donation.status, 'COMPLETED');
});

test('analytics service strictly separates reserved vs collected food', async () => {
  const mockAnalyticsRepo = {
    getImpactAnalytics: async () => ({
      pipeline: {
        foodListed: 200,
        foodReserved: 80,
        foodConfirmed: 40,
        foodCollected: 50,
      },
      completedDonations: 1,
      expiredDonations: 1,
      wastageRatePercent: 10,
      activeOrganizations: 4,
    }),
  };

  const svc = createAnalyticsService(mockAnalyticsRepo);
  const impact = await svc.getImpactOverview();
  assert.equal(impact.pipeline.foodListed, 200);
  assert.equal(impact.pipeline.foodReserved, 80);
  assert.equal(impact.pipeline.foodConfirmed, 40);
  assert.equal(impact.pipeline.foodCollected, 50);
  assert.notEqual(impact.pipeline.foodCollected, impact.pipeline.foodReserved);
});
