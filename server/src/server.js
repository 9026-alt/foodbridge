import app from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { registerScheduledJobs } from './jobs/index.js';

const server = app.listen(env.PORT, () => {
  console.log(`FoodBridge API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  registerScheduledJobs();
});

async function shutdown(signal) {
  console.log(`\n${signal} received. Closing server gracefully...`);
  server.close(async () => {
    try {
      await prisma.$disconnect();
      console.log('Database connection closed.');
      process.exit(0);
    } catch (err) {
      console.error('Error during shutdown:', err);
      process.exit(1);
    }
  });

  setTimeout(() => {
    console.error('Forced shutdown after timeout.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
