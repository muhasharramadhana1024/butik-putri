import { createApp } from './app.js';
import { prisma } from './config/database.js';
import { env } from './config/env.js';
import { expireStaleReservations } from './services/order.service.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`BUTIK PUTRI API listening on http://localhost:${env.PORT}`);
});

// Periodically expire unpaid reservations every 5 minutes
const EXPIRATION_INTERVAL_MS = 5 * 60 * 1000;
const timer = setInterval(async () => {
  try {
    const count = await expireStaleReservations();
    if (count > 0) {
      console.log(`[Reservation Sweeper] Expired ${count} stale order(s)`);
    }
  } catch (err) {
    console.error('[Reservation Sweeper] Error:', err);
  }
}, EXPIRATION_INTERVAL_MS);

async function shutdown() {
  clearInterval(timer);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
