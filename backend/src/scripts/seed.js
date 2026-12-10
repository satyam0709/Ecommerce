import { connectDatabase, disconnectDatabase } from "../config/database.js";
import { logger } from "../lib/logger.js";
import { seedDemoData, seedEmailTemplates, seedRoleAccounts } from "../lib/seed.js";

const REQUIRED_SEED_VARS = [
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
  "SEED_STAFF_EMAIL",
  "SEED_STAFF_PASSWORD",
  "SEED_USER_EMAIL",
  "SEED_USER_PASSWORD",
  "SEED_VIEWER_EMAIL",
  "SEED_VIEWER_PASSWORD",
];

const missingVars = REQUIRED_SEED_VARS.filter((key) => !process.env[key]?.trim());

const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() || undefined;
const adminPassword = process.env.SEED_ADMIN_PASSWORD || undefined;
const staffEmail = process.env.SEED_STAFF_EMAIL?.trim() || undefined;
const staffPassword = process.env.SEED_STAFF_PASSWORD || undefined;
const userEmail = process.env.SEED_USER_EMAIL?.trim() || undefined;
const userPassword = process.env.SEED_USER_PASSWORD || undefined;
const viewerEmail = process.env.SEED_VIEWER_EMAIL?.trim() || undefined;
const viewerPassword = process.env.SEED_VIEWER_PASSWORD || undefined;

try {
  await connectDatabase();
  await seedEmailTemplates();
  await seedDemoData();
  const accountResults = await seedRoleAccounts({
    admin: { email: adminEmail, password: adminPassword },
    staff: { email: staffEmail, password: staffPassword },
    user: { email: userEmail, password: userPassword },
    viewer: { email: viewerEmail, password: viewerPassword },
  });

  if (missingVars.length > 0) {
    logger.warn(
      { missingVars },
      "Seed skipped some or all accounts due to missing environment variables",
    );
  }
  logger.info(
    {
      roles: {
        superadmin: "verified",
        staff: "verified",
        customer: "verified",
        viewer: "read-only",
      },
      accounts: accountResults.map(({ label, role, status }) => ({ label, role, status })),
    },
    "Seed completed successfully.",
  );
} catch (error) {
  logger.error({ err: error }, "Seeding failed");
  process.exitCode = 1;
} finally {
  await disconnectDatabase().catch((error) => {
    logger.error({ err: error }, "Failed to close the database connection");
  });
}
