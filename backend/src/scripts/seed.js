import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { logger } from "../lib/logger.js";
import { seedDemoData, seedEmailTemplates } from "../lib/seed.js";

const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() || undefined;
const adminPassword = process.env.SEED_ADMIN_PASSWORD || undefined;

try {
  await connectDatabase();
  await seedEmailTemplates();
  await seedDemoData(adminEmail, adminPassword);
  const adminReady = Boolean(adminEmail && adminPassword);
  logger.info(
    { adminEmail: adminEmail ?? null },
    adminReady
      ? "Seed complete; administrator ready"
      : "Seed complete; set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create an administrator",
  );
} catch (error) {
  logger.error({ err: error }, "Seeding failed");
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch((error) => {
    logger.error({ err: error }, "Failed to close the database connection");
  });
}
