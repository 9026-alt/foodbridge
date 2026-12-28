import { prisma } from '../config/prisma.js';
import { donationRepository } from '../repositories/donation.repository.js';

/**
 * Helper to avoid uncontrolled duplicate notifications inside a cooldown window.
 */
export async function createNotificationIfNotRecent({
  userId,
  title,
  message,
  cooldownHours = 6,
  db = prisma,
}) {
  const since = new Date(Date.now() - cooldownHours * 60 * 60 * 1000);
  const existing = await db.notification.findFirst({
    where: { userId, title, createdAt: { gte: since } },
    select: { id: true },
  });
  if (existing) return false;

  await db.notification.create({
    data: { userId, title, message },
  });
  return true;
}

/**
 * 1. Marks overdue donations EXPIRED and sends expiry warnings (6h dedup window).
 */
export async function runExpirySweep() {
  const expiredResult = await donationRepository.markOverdueAsExpired(new Date());
  const expiringSoon = await donationRepository.findExpiringSoon(2);

  let warningsCreated = 0;
  for (const donation of expiringSoon) {
    const created = await createNotificationIfNotRecent({
      userId: donation.donorId,
      title: `Expiry Warning: ${donation.title}`,
      message: `Your donation "${donation.title}" is scheduled to expire soon. Please coordinate pending pickups or update the listing.`,
      cooldownHours: 6,
    });
    if (created) warningsCreated += 1;
  }

  return { expiredCount: expiredResult.count, warningsCreated };
}

/**
 * 2. Sends pickup reminders for pickups scheduled in the next 2 hours (4h dedup window).
 */
export async function runPickupReminders() {
  const now = new Date();
  const soon = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  const upcoming = await prisma.pickup.findMany({
    where: {
      pickupStatus: 'SCHEDULED',
      scheduledAt: { gt: now, lte: soon },
    },
    include: {
      reservation: {
        select: {
          receiverId: true,
          donation: { select: { title: true, donorId: true } },
        },
      },
    },
  });

  let remindersSent = 0;
  for (const pickup of upcoming) {
    const title = `Upcoming Pickup Reminder: ${pickup.reservation.donation.title}`;
    const when = new Date(pickup.scheduledAt).toLocaleString();

    const receiverSent = await createNotificationIfNotRecent({
      userId: pickup.reservation.receiverId,
      title,
      message: `Reminder: Your scheduled pickup for "${pickup.reservation.donation.title}" is at ${when}. Bring your confirmation code.`,
      cooldownHours: 4,
    });
    const donorSent = await createNotificationIfNotRecent({
      userId: pickup.reservation.donation.donorId,
      title,
      message: `Reminder: A receiver pickup for "${pickup.reservation.donation.title}" is scheduled at ${when}.`,
      cooldownHours: 4,
    });

    if (receiverSent) remindersSent += 1;
    if (donorSent) remindersSent += 1;
  }

  return { remindersSent };
}

/**
 * 3. Reminds admins about organizations pending verification for >24 hours (24h dedup window).
 */
export async function runPendingVerificationReminders() {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const staleCount = await prisma.user.count({
    where: {
      role: { not: 'ADMIN' },
      verificationStatus: 'PENDING',
      createdAt: { lte: cutoff },
    },
  });

  if (staleCount === 0) return { remindersSent: 0 };

  const admins = await prisma.user.findMany({
    where: { role: 'ADMIN' },
    select: { id: true },
  });

  let remindersSent = 0;
  for (const admin of admins) {
    const sent = await createNotificationIfNotRecent({
      userId: admin.id,
      title: 'Pending Verification Reminder',
      message: `${staleCount} organization(s) have been awaiting verification for over 24 hours.`,
      cooldownHours: 24,
    });
    if (sent) remindersSent += 1;
  }

  return { remindersSent };
}

let intervalHandle = null;

export function registerScheduledJobs() {
  if (intervalHandle) return { activeJobs: ['expiry-sweep', 'pickup-reminders', 'verification-reminders'] };

  intervalHandle = setInterval(() => {
    Promise.allSettled([
      runExpirySweep(),
      runPickupReminders(),
      runPendingVerificationReminders(),
    ]).catch((err) => {
      console.warn('[scheduler] skipped:', err.message);
    });
  }, 15 * 60 * 1000);

  if (intervalHandle.unref) intervalHandle.unref();

  return {
    activeJobs: ['expiry-sweep', 'pickup-reminders', 'verification-reminders'],
    intervalMinutes: 15,
  };
}
