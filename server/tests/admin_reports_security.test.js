import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ??= 'postgresql://test:test@localhost:5432/foodbridge_test?schema=public';
process.env.JWT_SECRET ??= 'test-secret-key-at-least-32-chars-long';

const { createReportSchema, resolveReportSchema } = await import(
  '../src/validators/report.validator.js'
);
const { createReportService } = await import('../src/services/report.service.js');
const { createNotificationIfNotRecent } = await import('../src/jobs/index.js');
const { createReservationService } = await import('../src/services/reservation.service.js');
const { createPickupService } = await import('../src/services/pickup.service.js');
const { scoreDonationMatch } = await import('../src/utils/matchingEngine.js');
const { hashPassword, comparePassword } = await import('../src/utils/password.js');
const { signAuthToken, verifyAuthToken } = await import('../src/utils/jwt.js');

test('report validators accept all platform misuse reasons and validate description', () => {
  const valid = createReportSchema.safeParse({
    donationId: '11111111-1111-4111-8111-111111111111',
    reason: 'FAKE_ORGANIZATION',
    description: 'The listed organization address does not exist at this location.',
  });
  assert.equal(valid.success, true);

  const tooShort = createReportSchema.safeParse({
    donationId: '11111111-1111-4111-8111-111111111111',
    reason: 'FOOD_SAFETY',
    description: 'Bad',
  });
  assert.equal(tooShort.success, false);

  assert.equal(
    resolveReportSchema.safeParse({ status: 'RESOLVED', resolutionNote: 'Suspended donor' }).success,
    true
  );
  assert.equal(resolveReportSchema.safeParse({ status: 'INVALID' }).success, false);
});

test('reportService creates reports and records resolution with audit trail', async () => {
  const auditLogs = [];
  const notifications = [];
  const reports = new Map();

  const mockRepo = {
    findDonationById: async (id) =>
      id === 'don-1' ? { id: 'don-1', title: 'Expired Pastry Box', donorId: 'd1' } : null,
    create: async (data) => {
      const r = { id: 'rep-1', ...data, donation: { title: 'Expired Pastry Box' } };
      reports.set(r.id, r);
      return r;
    },
    findById: async (id) => reports.get(id) || null,
    resolveWithAuditAndNotification: async ({ reportId, actorId, status, resolutionNote, reporterId, donationTitle }) => {
      const r = reports.get(reportId);
      r.status = status;
      r.resolutionNote = resolutionNote;
      auditLogs.push({ actorId, action: `REPORT_${status}`, entityType: 'REPORT', entityId: reportId });
      notifications.push({ userId: reporterId, title: `Report Update: ${status}`, message: donationTitle });
      return r;
    },
  };

  const svc = createReportService(mockRepo);
  const created = await svc.createReport(
    { id: 'rec-1' },
    { donationId: 'don-1', reason: 'FOOD_SAFETY', description: 'Packaging was unsealed and warm.' }
  );
  assert.equal(created.status, 'OPEN');

  const resolved = await svc.resolveReport(created.id, { id: 'admin-1' }, {
    status: 'RESOLVED',
    resolutionNote: 'Donor warned and listing removed.',
  });
  assert.equal(resolved.status, 'RESOLVED');
  assert.equal(auditLogs.length, 1);
  assert.equal(auditLogs[0].action, 'REPORT_RESOLVED');
  assert.equal(notifications.length, 1);
});

test('createNotificationIfNotRecent prevents uncontrolled duplicate reminders', async () => {
  const store = [];
  const mockDb = {
    notification: {
      findFirst: async ({ where }) =>
        store.find(
          (n) =>
            n.userId === where.userId &&
            n.title === where.title &&
            n.createdAt >= where.createdAt.gte
        ) || null,
      create: async ({ data }) => {
        const record = { ...data, createdAt: new Date() };
        store.push(record);
        return record;
      },
    },
  };

  const first = await createNotificationIfNotRecent({
    userId: 'u1',
    title: 'Expiry Warning: Rice',
    message: 'Expiring soon',
    cooldownHours: 6,
    db: mockDb,
  });
  const second = await createNotificationIfNotRecent({
    userId: 'u1',
    title: 'Expiry Warning: Rice',
    message: 'Expiring soon',
    cooldownHours: 6,
    db: mockDb,
  });

  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(store.length, 1);
});

test('full lifecycle workflow: auth -> verify -> match -> reserve -> confirm -> pickup -> complete', async () => {
  // 1. Register / Login primitives
  const pwHash = await hashPassword('Workflow123');
  assert.equal(await comparePassword('Workflow123', pwHash), true);
  const token = signAuthToken({ sub: 'rec-1', role: 'RECEIVER' }, process.env.JWT_SECRET, '1h');
  assert.equal(verifyAuthToken(token, process.env.JWT_SECRET).role, 'RECEIVER');

  // 2. Verified Donor & Receiver + Donation
  const users = new Map([
    ['donor-1', { id: 'donor-1', name: 'Chef', organizationName: 'Green Bistro', role: 'DONOR', verificationStatus: 'VERIFIED' }],
    ['rec-1', { id: 'rec-1', name: 'Lead', organizationName: 'Hope NGO', role: 'RECEIVER', verificationStatus: 'VERIFIED' }],
  ]);
  const donation = {
    id: 'don-flow',
    donorId: 'donor-1',
    title: 'Cooked Dal & Rice',
    foodCategory: 'COOKED_MEALS',
    quantity: 50,
    remainingQuantity: 50,
    unit: 'MEALS',
    isPublished: true,
    status: 'AVAILABLE',
    expiryAt: new Date(Date.now() + 3 * 3600 * 1000),
    pickupAddress: { latitude: 12.97, longitude: 77.6 },
  };

  // 3. Smart Matching ranks this donation highly
  const match = scoreDonationMatch(donation, {
    latitude: 12.9716,
    longitude: 77.5946,
    maxRadiusKm: 10,
    preferredCategories: ['COOKED_MEALS'],
    operatingCapacity: 60,
  });
  assert.ok(match.matchScore >= 85);

  // 4. Shared state for reservation + pickup transactions
  const reservations = new Map();
  const pickups = new Map();
  const reservationRepo = {
    runInTransaction: (fn) => fn({}),
    lockDonationRow: async () => ({ ...donation, donorVerificationStatus: users.get('donor-1').verificationStatus }),
    getReceiverVerification: async (_tx, id) => users.get(id),
    listDonationReservationsInTx: async () => Array.from(reservations.values()),
    createReservationInTx: async (_tx, data) => {
      const r = { id: 'res-flow', ...data, reservedAt: new Date(), receiver: users.get(data.receiverId), donation };
      reservations.set(r.id, r);
      return r;
    },
    updateDonationStatusInTx: async (_tx, _id, status) => {
      donation.status = status;
    },
    createNotificationInTx: async () => {},
    findById: async (id) => reservations.get(id) || null,
    findByIdInTx: async (_tx, id) => reservations.get(id) || null,
    updateStatusInTx: async (_tx, id, status) => {
      const r = reservations.get(id);
      r.status = status;
      return r;
    },
  };

  const pickupRepo = {
    runInTransaction: (fn) => fn({}),
    findReservationWithPickup: async (_tx, id) => ({ ...reservations.get(id), pickup: pickups.get('pick-flow') || null }),
    lockDonationRow: async () => donation,
    createPickupInTx: async (_tx, data) => {
      const p = { id: 'pick-flow', ...data, reservation: reservations.get(data.reservationId) };
      pickups.set(p.id, p);
      return p;
    },
    findById: async (id) => pickups.get(id) || null,
    findByIdInTx: async (_tx, id) => pickups.get(id) || null,
    updatePickupInTx: async (_tx, id, data) => {
      const p = { ...pickups.get(id), ...data };
      pickups.set(id, p);
      return p;
    },
    updateReservationStatusInTx: async (_tx, id, status) => {
      reservations.get(id).status = status;
    },
    listDonationReservationsInTx: async () => Array.from(reservations.values()),
    updateDonationStatusInTx: async (_tx, _id, status) => {
      donation.status = status;
    },
    createNotificationInTx: async () => {},
  };

  const resSvc = createReservationService(reservationRepo);
  const pickSvc = createPickupService(pickupRepo);

  // 5. Reserve 50 meals -> FULLY_RESERVED
  const reserved = await resSvc.createReservation(users.get('rec-1'), {
    donationId: donation.id,
    reservedQuantity: 50,
  });
  assert.equal(reserved.donationStatus, 'FULLY_RESERVED');
  assert.equal(reserved.remainingQuantity, 0);

  // 6. Donor confirms reservation
  const confirmed = await resSvc.updateReservationStatus(
    reserved.reservation.id,
    users.get('donor-1'),
    { status: 'CONFIRMED' }
  );
  assert.equal(confirmed.reservation.status, 'CONFIRMED');

  // 7. Receiver schedules pickup -> gets secure code
  const scheduled = await pickSvc.schedulePickup(users.get('rec-1'), {
    reservationId: reserved.reservation.id,
    scheduledAt: new Date(Date.now() + 3600 * 1000).toISOString(),
  });
  assert.ok(scheduled.confirmationCode);

  // 8. Donor verifies pickup code -> Pickup, Reservation, Donation ALL COMPLETED
  const completed = await pickSvc.verifyAndCompletePickup(
    scheduled.pickup.id,
    users.get('donor-1'),
    { confirmationCode: scheduled.confirmationCode }
  );
  assert.equal(completed.pickup.pickupStatus, 'COMPLETED');
  assert.equal(reservations.get('res-flow').status, 'COMPLETED');
  assert.equal(donation.status, 'COMPLETED');
});
