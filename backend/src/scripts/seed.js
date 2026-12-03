import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { logger } from "../lib/logger.js";
import { seedDemoData, seedEmailTemplates, seedRoleAccounts } from "../lib/seed.js";

const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() || undefined;
const adminPassword = process.env.SEED_ADMIN_PASSWORD || undefined;
const staffEmail = process.env.SEED_STAFF_EMAIL?.trim() || undefined;
const staffPassword = process.env.SEED_STAFF_PASSWORD || undefined;
const userEmail = process.env.SEED_USER_EMAIL?.trim() || undefined;
const userPassword = process.env.SEED_USER_PASSWORD || undefined;

try {
  await connectDatabase();
  await seedEmailTemplates();
  await seedDemoData(adminEmail, adminPassword);
  const seededAccounts = await seedRoleAccounts({
    admin: { email: adminEmail, password: adminPassword },
    staff: { email: staffEmail, password: staffPassword },
    user: { email: userEmail, password: userPassword },
  });
  logger.info(
    { seededAccounts },
    seededAccounts.length > 0
      ? "Seed complete; role accounts ready"
      : "Seed complete; set SEED_ADMIN_EMAIL/PASSWORD, SEED_STAFF_EMAIL/PASSWORD, SEED_USER_EMAIL/PASSWORD to create accounts",
  );
} catch (error) {
  logger.error({ err: error }, "Seeding failed");
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch((error) => {
    logger.error({ err: error }, "Failed to close the database connection");
  });
}
