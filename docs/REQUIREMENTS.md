# Loom & Line – Development Requirements

## Runtime

| Component | Minimum Version | Notes |
|-----------|-----------------|-------|
| **Node.js** | 22.12.0+ | Required for native test runner, ESM support, `node --test` |
| **MongoDB** | 7.0+ | Must run as a **replica set** (even single-node) for transaction support |
| **npm** | 10+ | Ships with Node 22 |

## Replica Set (required)

MongoDB transactions require a replica set. For local development, start a single-node replica set:

```bash
# Option 1: mongosh (MongoDB 7+)
mongosh --eval "rs.initiate()"

# Option 2: mongod config
mongod --replSet rs0 --dbpath /data/db
# then in mongosh:
rs.initiate()
```

For tests, `mongodb-memory-server` starts a replica set automatically — no local MongoDB needed.

## Environment Variables

Copy `.env.example` to `.env` for local development:

```bash
cp .env.example .env
```

**Tests do NOT require a `.env` file.** The test harness injects all required variables automatically via `test/setup/env.js`.

## Quick Start

```bash
cd backend
npm install

# Run all tests (no .env or MongoDB needed)
npm test

# Run only unit tests
npm run test:unit

# Run only integration tests (uses in-memory MongoDB)
npm run test:integration

# Development server (requires .env and MongoDB)
npm run dev
```

## CI

GitHub Actions runs on every push/PR to `main` and `develop`:

1. `npm run lint` — ESLint
2. `npm run format:check` — Prettier
3. `npm run test:unit` — Unit tests
4. `npm run test:integration` — Integration tests with in-memory MongoDB
5. `npm audit` — Security advisory check

## Project Structure (test/)

```
test/
├── setup/
│   ├── env.js          # Self-contained env vars for tests
│   ├── db.js           # In-memory MongoDB replica set helper
│   └── harness.js      # Express + supertest + user seeding
├── helpers/
│   └── permissionMatrix.js  # Permission matrix test runner
├── integration/
│   └── core.test.js    # Core integration tests
├── email-delivery.test.js   # Existing unit test
├── google-auth.test.js      # Existing unit test
├── payment-webhooks.test.js # Existing unit test
└── secrets.test.js          # Existing unit test
```
