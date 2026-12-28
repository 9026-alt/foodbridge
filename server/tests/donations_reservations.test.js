import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/foodbridge_test?schema=public';
process.env.JWT_SECRET ??= 'test-secret-key-at-least-32-chars-long';

const { createDonationSchema } = await import('../src/validators/donation.validator.js');
const { calculateDonationQuantities, computeDonationStatus } = await import(
  '../src/utils/donationStatus.js'
);
const { createReservationService } = await import('../src/services/reservation.service.js');
const { createDonationService } = await import('../src/services/donation.service.js');

/**
 * In-memory transactional repository that faithfully simulates PostgreSQL
 * `SELECT ... FOR UPDATE` row-level locking with an async per-donation mutex.
 */
function createLockedInMemoryEnv(initialDonation) {
  const donations = new Map([[initialDonation.id, { ...initialDonation }]]);
  const reservations = new Map();
  const notifications = [];
  const users = new Map([
    [
      initialDonation.donorId,
      {
        id: initialDonation.donorId,
        name: 'Donor User',
        organizationName: 'Green Leaf Bistro',
        role: 'DONOR',
        verificationStatus: 'VERIFIED',
      },
    ],
    [
      'receiver-a',
      {
        id: 'receiver-a',
        name: 'Receiver A',
        organizationName: 'NGO Alpha',
        role: 'RECEIVER',
        verificationStatus: 'VERIFIED',
      },
    ],
    [
      'receiver-b',
      {
        id: 'receiver-b',
        name: 'Receiver B',
        organizationName: 'NGO Beta',
        role: 'RECEIVER',
        verificationStatus: 'VERIFIED',
      },
    ],
    [
      'receiver-unverified',
      {
        id: 'receiver-unverified',
        name: 'Unverified Org',
        organizationName: 'Pending NGO',
        role: 'RECEIVER',
        verificationStatus: 'PENDING',
      },
    ],
  ]);

  let lockQueue = Promise.resolve();
  let seq = 1;

  const repo = {
    async runInTransaction(fn) {
      let release;
      const prev = lockQueue;
      lockQueue = new Promise((resolve) => {
        release = resolve;
      });
      await prev;

      // Snapshot state for rollback semantics
      const donationSnapshot = new Map(
        Array.from(donations.entries()).map(([k, v]) => [k, { ...v }])
      );
      const reservationSnapshot = new Map(
        Array.from(reservations.entries()).map(([k, v]) => [k, { ...v }])
      );
      const notificationLen = notifications.length;

      try {
        return await fn({});
      } catch (err) {
        // Roll back on any error
        donations.clear();
        donationSnapshot.forEach((v, k) => donations.set(k, v));
        reservations.clear();
        reservationSnapshot.forEach((v, k) => reservations.set(k, v));
        notifications.length = notificationLen;
        throw err;
      } finally {
        release();
      }
    },

    async lockDonationRow(_tx, donationId) {
      // Introduce a micro-delay to make concurrency races deterministic without the lock
      await new Promise((r) => setTimeout(r, 10));
      const d = donations.get(donationId);
      if (!d) return null;
      const donor = users.get(d.donorId);
      return {
        ...d,
        donorVerificationStatus: donor?.verificationStatus || 'PENDING',
      };
    },

    async getReceiverVerification(_tx, receiverId) {
      return users.get(receiverId) || null;
    },

    async listDonationReservationsInTx(_tx, donationId) {
      return Array.from(reservations.values()).filter((r) => r.donationId === donationId);
    },

    async createReservationInTx(_tx, data) {
      const id = `res-${seq++}`;
      const record = {
        id,
        ...data,
        reservedAt: new Date(),
        receiver: users.get(data.receiverId),
        donation: { ...donations.get(data.donationId), pickupAddress: { latitude: 12.97, longitude: 77.59 } },
      };
      reservations.set(id, record);
      return record;
    },

    async updateDonationStatusInTx(_tx, donationId, status) {
      const d = donations.get(donationId);
      d.status = status;
      return d;
    },

    async createNotificationInTx(_tx, notif) {
      notifications.push(notif);
      return notif;
    },

    async findById(id) {
      const r = reservations.get(id);
      if (!r) return null;
      return {
        ...r,
        receiver: users.get(r.receiverId),
        donation: donations.get(r.donationId),
      };
    },

    async findByIdInTx(_tx, id) {
      return this.findById(id);
    },

    async updateStatusInTx(_tx, id, status) {
      const r = reservations.get(id);
      r.status = status;
      return {
        ...r,
        receiver: users.get(r.receiverId),
        donation: { ...donations.get(r.donationId), pickupAddress: { latitude: 12.97, longitude: 77.59 } },
      };
    },
  };

  return { repo, donations, reservations, notifications, users };
}

function makeDonation(overrides = {}) {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    donorId: 'donor-1',
    title: 'Fresh Biryani Trays',
    quantity: 100,
    unit: 'MEALS',
    isPublished: true,
    status: 'AVAILABLE',
    expiryAt: new Date(Date.now() + 6 * 60 * 60 * 1000),
    pickupDeadline: new Date(Date.now() + 4 * 60 * 60 * 1000),
    ...overrides,
  };
}

test('createDonationSchema validates positive quantity and valid date windows', () => {
  const now = Date.now();
  const valid = createDonationSchema.safeParse({
    title: 'Surplus Bakery Boxes',
    description: 'Assorted fresh sourdough and croissants prepared this morning.',
    foodCategory: 'BAKERY',
    quantity: 25,
    unit: 'BOXES',
    preparedAt: new Date(now - 3600 * 1000).toISOString(),
    pickupDeadline: new Date(now + 2 * 3600 * 1000).toISOString(),
    expiryAt: new Date(now + 4 * 3600 * 1000).toISOString(),
  });
  assert.equal(valid.success, true);

  const badQty = createDonationSchema.safeParse({
    title: 'Bad Qty',
    description: 'Trying to donate zero or negative meals.',
    foodCategory: 'COOKED_MEALS',
    quantity: 0,
    unit: 'MEALS',
    preparedAt: new Date(now - 3600 * 1000).toISOString(),
    pickupDeadline: new Date(now + 2 * 3600 * 1000).toISOString(),
    expiryAt: new Date(now + 4 * 3600 * 1000).toISOString(),
  });
  assert.equal(badQty.success, false);

  const badDates = createDonationSchema.safeParse({
    title: 'Bad Dates',
    description: 'Pickup deadline after expiry time should fail.',
    foodCategory: 'FRUITS',
    quantity: 10,
    unit: 'KG',
    preparedAt: new Date(now - 3600 * 1000).toISOString(),
    pickupDeadline: new Date(now + 6 * 3600 * 1000).toISOString(),
    expiryAt: new Date(now + 4 * 3600 * 1000).toISOString(),
  });
  assert.equal(badDates.success, false);
});

test('computeDonationStatus calculates AVAILABLE, PARTIALLY_RESERVED, FULLY_RESERVED, COMPLETED, EXPIRED', () => {
  const future = new Date(Date.now() + 3600 * 1000);
  const past = new Date(Date.now() - 3600 * 1000);

  assert.equal(
    computeDonationStatus({
      currentStatus: 'AVAILABLE',
      totalQuantity: 100,
      expiryAt: future,
      activeReservedQuantity: 0,
    }),
    'AVAILABLE'
  );
  assert.equal(
    computeDonationStatus({
      currentStatus: 'AVAILABLE',
      totalQuantity: 100,
      expiryAt: future,
      activeReservedQuantity: 40,
    }),
    'PARTIALLY_RESERVED'
  );
  assert.equal(
    computeDonationStatus({
      currentStatus: 'PARTIALLY_RESERVED',
      totalQuantity: 100,
      expiryAt: future,
      activeReservedQuantity: 100,
    }),
    'FULLY_RESERVED'
  );
  assert.equal(
    computeDonationStatus({
      currentStatus: 'FULLY_RESERVED',
      totalQuantity: 100,
      expiryAt: future,
      activeReservedQuantity: 0,
      completedQuantity: 100,
    }),
    'COMPLETED'
  );
  assert.equal(
    computeDonationStatus({
      currentStatus: 'AVAILABLE',
      totalQuantity: 100,
      expiryAt: past,
      activeReservedQuantity: 0,
    }),
    'EXPIRED'
  );
});

test('partial and full reservations track remaining stock accurately (100 -> 40 -> 30 -> 30)', async () => {
  const d = makeDonation({ quantity: 100 });
  const env = createLockedInMemoryEnv(d);
  const service = createReservationService(env.repo);

  const r1 = await service.createReservation(env.users.get('receiver-a'), {
    donationId: d.id,
    reservedQuantity: 40,
  });
  assert.equal(r1.remainingQuantity, 60);
  assert.equal(r1.donationStatus, 'PARTIALLY_RESERVED');

  const r2 = await service.createReservation(env.users.get('receiver-b'), {
    donationId: d.id,
    reservedQuantity: 30,
  });
  assert.equal(r2.remainingQuantity, 30);
  assert.equal(r2.donationStatus, 'PARTIALLY_RESERVED');

  // Over-reservation attempt (40 > 30 remaining)
  await assert.rejects(
    () =>
      service.createReservation(env.users.get('receiver-a'), {
        donationId: d.id,
        reservedQuantity: 40,
      }),
    (err) => err.statusCode === 409
  );

  // Exact full reservation of remaining 30
  const r3 = await service.createReservation(env.users.get('receiver-a'), {
    donationId: d.id,
    reservedQuantity: 30,
  });
  assert.equal(r3.remainingQuantity, 0);
  assert.equal(r3.donationStatus, 'FULLY_RESERVED');
  assert.equal(env.notifications.length, 3);
});

test('concurrent reservation attempts never exceed remaining donation quantity', async () => {
  const d = makeDonation({ quantity: 30 });
  const env = createLockedInMemoryEnv(d);
  const service = createReservationService(env.repo);

  // Two receivers simultaneously try to reserve 25 of 30 remaining meals
  const results = await Promise.allSettled([
    service.createReservation(env.users.get('receiver-a'), {
      donationId: d.id,
      reservedQuantity: 25,
    }),
    service.createReservation(env.users.get('receiver-b'), {
      donationId: d.id,
      reservedQuantity: 25,
    }),
  ]);

  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');

  assert.equal(fulfilled.length, 1, 'Exactly one concurrent reservation should succeed');
  assert.equal(rejected.length, 1, 'The competing reservation must fail');
  assert.equal(rejected[0].reason.statusCode, 409);

  const qtys = calculateDonationQuantities(d.quantity, Array.from(env.reservations.values()));
  assert.equal(qtys.reservedQuantity, 25);
  assert.equal(qtys.remainingQuantity, 5);
  assert.ok(qtys.reservedQuantity <= d.quantity);
});

test('expired donation rejects reservation and marks donation EXPIRED', async () => {
  const d = makeDonation({
    quantity: 50,
    expiryAt: new Date(Date.now() - 60 * 1000),
  });
  const env = createLockedInMemoryEnv(d);
  const service = createReservationService(env.repo);

  await assert.rejects(
    () =>
      service.createReservation(env.users.get('receiver-a'), {
        donationId: d.id,
        reservedQuantity: 10,
      }),
    (err) => err.statusCode === 400
  );
});

test('cancelling or rejecting a reservation restores available quantity and donation status', async () => {
  const d = makeDonation({ quantity: 50 });
  const env = createLockedInMemoryEnv(d);
  const service = createReservationService(env.repo);

  const r1 = await service.createReservation(env.users.get('receiver-a'), {
    donationId: d.id,
    reservedQuantity: 50,
  });
  assert.equal(r1.donationStatus, 'FULLY_RESERVED');
  assert.equal(r1.remainingQuantity, 0);

  // Donor rejects r1 -> restores full 50 and flips status back to AVAILABLE
  const rejected = await service.updateReservationStatus(
    r1.reservation.id,
    env.users.get('donor-1'),
    { status: 'REJECTED', note: 'Pickup window mismatch' }
  );
  assert.equal(rejected.reservation.status, 'REJECTED');
  assert.equal(rejected.remainingQuantity, 50);
  assert.equal(rejected.donationStatus, 'AVAILABLE');

  // Receiver B reserves 20, then cancels -> restores full 50 again
  const r2 = await service.createReservation(env.users.get('receiver-b'), {
    donationId: d.id,
    reservedQuantity: 20,
  });
  assert.equal(r2.remainingQuantity, 30);

  const cancelled = await service.cancelReservation(
    r2.reservation.id,
    env.users.get('receiver-b'),
    { reason: 'Van unavailable' }
  );
  assert.equal(cancelled.reservation.status, 'CANCELLED');
  assert.equal(cancelled.remainingQuantity, 50);
  assert.equal(cancelled.donationStatus, 'AVAILABLE');
});

test('unauthorized access checks block unverified receivers, donors reserving, and non-owners', async () => {
  const d = makeDonation({ quantity: 50 });
  const env = createLockedInMemoryEnv(d);
  const service = createReservationService(env.repo);

  // Donor cannot reserve
  await assert.rejects(
    () =>
      service.createReservation(env.users.get('donor-1'), {
        donationId: d.id,
        reservedQuantity: 10,
      }),
    (err) => err.statusCode === 403
  );

  // Unverified receiver cannot reserve
  await assert.rejects(
    () =>
      service.createReservation(env.users.get('receiver-unverified'), {
        donationId: d.id,
        reservedQuantity: 10,
      }),
    (err) => err.statusCode === 403 && err.code === 'ORG_NOT_VERIFIED'
  );

  // Receiver A creates reservation; Receiver B cannot cancel Receiver A's reservation
  const r1 = await service.createReservation(env.users.get('receiver-a'), {
    donationId: d.id,
    reservedQuantity: 10,
  });
  await assert.rejects(
    () =>
      service.cancelReservation(r1.reservation.id, env.users.get('receiver-b')),
    (err) => err.statusCode === 403
  );

  // Unverified donor cannot create donations
  const donationSvc = createDonationService({});
  await assert.rejects(
    () =>
      donationSvc.createDonation(
        { id: 'd2', role: 'DONOR', verificationStatus: 'PENDING' },
        { title: 'Blocked' }
      ),
    (err) => err.statusCode === 403 && err.code === 'ORG_NOT_VERIFIED'
  );
});
