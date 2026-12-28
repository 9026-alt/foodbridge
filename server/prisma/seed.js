import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const ADMIN_EMAIL = (process.env.SEED_ADMIN_EMAIL || 'admin@foodbridge.org').toLowerCase();
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD || 'Password123!';

const SEED_USERS = [
  {
    name: 'Platform Administrator',
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    phone: '+91-80-4000-0001',
    role: 'ADMIN',
    organizationName: 'FoodBridge Operations',
    organizationType: 'PLATFORM',
    verificationStatus: 'VERIFIED',
    address: {
      address: '100 MG Road, Indiranagar',
      city: 'Bengaluru',
      latitude: 12.971599,
      longitude: 77.594563,
    },
    notifications: [
      {
        title: 'Admin Console Ready',
        message: 'Two organizations are currently pending verification in your queue.',
        isRead: false,
      },
    ],
  },
  {
    name: 'Meera Nair',
    email: 'greenbistro@example.org',
    password: DEMO_PASSWORD,
    phone: '+91-80-4111-2201',
    role: 'DONOR',
    organizationName: 'Green Leaf Bistro',
    organizationType: 'RESTAURANT',
    verificationStatus: 'VERIFIED',
    address: {
      address: '42 12th Main Road, Koramangala',
      city: 'Bengaluru',
      latitude: 12.935193,
      longitude: 77.624481,
    },
    notifications: [
      {
        title: 'Organization Verified',
        message: 'Green Leaf Bistro has been verified and is approved to publish surplus donations.',
        isRead: true,
      },
      {
        title: 'Welcome to FoodBridge',
        message: 'Thank you for joining our mission to reduce surplus food waste across the city.',
        isRead: false,
      },
    ],
  },
  {
    name: 'Rohan Kulkarni',
    email: 'sunrisebakery@example.org',
    password: DEMO_PASSWORD,
    phone: '+91-80-4111-2202',
    role: 'DONOR',
    organizationName: 'Sunrise Artisan Bakery',
    organizationType: 'BAKERY',
    verificationStatus: 'PENDING',
    address: {
      address: '18 Church Street, Shanthala Nagar',
      city: 'Bengaluru',
      latitude: 12.975046,
      longitude: 77.604618,
    },
    notifications: [
      {
        title: 'Verification Under Review',
        message: 'Your bakery profile has been submitted. An administrator will verify it shortly.',
        isRead: false,
      },
    ],
  },
  {
    name: 'Ananya Deshmukh',
    email: 'hopefoodbank@example.org',
    password: DEMO_PASSWORD,
    phone: '+91-80-4222-3301',
    role: 'RECEIVER',
    organizationName: 'Hope Community Food Bank',
    organizationType: 'FOOD_BANK',
    verificationStatus: 'VERIFIED',
    address: {
      address: '77 Jayanagar 4th Block',
      city: 'Bengaluru',
      latitude: 12.925007,
      longitude: 77.593803,
    },
    notifications: [
      {
        title: 'Organization Verified',
        message: 'Hope Community Food Bank is verified and ready to reserve surplus donations.',
        isRead: true,
      },
    ],
  },
  {
    name: 'David Mathew',
    email: 'cityshelter@example.org',
    password: DEMO_PASSWORD,
    phone: '+91-80-4222-3302',
    role: 'RECEIVER',
    organizationName: 'City Care NGO',
    organizationType: 'NGO',
    verificationStatus: 'PENDING',
    address: {
      address: '91 Whitefield Main Road',
      city: 'Bengaluru',
      latitude: 12.96982,
      longitude: 77.749972,
    },
    notifications: [
      {
        title: 'Welcome to FoodBridge',
        message: 'Your NGO registration is pending administrator review.',
        isRead: false,
      },
    ],
  },
];

async function main() {
  console.log('Seeding FoodBridge database...');

  for (const entry of SEED_USERS) {
    const email = entry.email.toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      console.log(`  - Skipping existing user: ${email}`);
      continue;
    }

    const passwordHash = await bcrypt.hash(entry.password, 12);

    await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: entry.name,
          email,
          passwordHash,
          phone: entry.phone,
          role: entry.role,
          organizationName: entry.organizationName,
          organizationType: entry.organizationType,
          verificationStatus: entry.verificationStatus,
        },
      });

      await tx.address.create({
        data: {
          userId: user.id,
          address: entry.address.address,
          city: entry.address.city,
          latitude: entry.address.latitude,
          longitude: entry.address.longitude,
          isPrimary: true,
        },
      });

      if (entry.notifications?.length) {
        await tx.notification.createMany({
          data: entry.notifications.map((n) => ({
            userId: user.id,
            title: n.title,
            message: n.message,
            isRead: n.isRead,
          })),
        });
      }

      console.log(`  + Created ${entry.role} (${entry.verificationStatus}): ${email}`);
    });
  }

  console.log('Seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
