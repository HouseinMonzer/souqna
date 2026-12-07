# Backend

Express 4 + Prisma 6 on PostgreSQL (Neon). Entry point `server/index.js`; the app
itself is built in `server/app.js` so tests can import it without listening.

## Layout

```
server/
  index.js                 # listen, start jobs, graceful shutdown
  app.js                   # middleware + module routers + error handler
  config/env.js            # zod-validated environment (fails fast in production)
  lib/                     # prisma, logger, mailer, storage, money, mappers, validation, router
  middleware/              # auth/RBAC, security (helmet/CORS/limits), request logging, errors
  modules/                 # one router per domain
    auth  catalog  vendor  orders  reviews  wishlist
    addresses  notifications  subscriptions  admin  system
  jobs/subscriptionExpiry.js
  test/                    # node:test + supertest against a real Postgres
```

Routes are declared with `createRouter()` (`lib/router.js`). Each route's zod
`params` / `query` / `body` schemas both validate the request and feed the
OpenAPI document, so the docs cannot drift from the code.

- Interactive docs: `GET /api/docs` (non-production only)
- Spec: `GET /api/docs/openapi.json`
- Liveness: `GET /api/health` · Readiness (pings the DB): `GET /api/ready`

## Conventions

- **Money** is `DECIMAL(12,2)`. Do arithmetic with `decimal()` / `sum()` from
  `lib/money.js`; mappers convert to numbers only at the API boundary.
- **Public products** must use `publicProductWhere` from `modules/catalog.js`
  (active, approved, vendor active, listings not hidden).
- **Errors**: throw `HttpError` (or `notFound`, `forbidden`, …) from `lib/errors.js`.
  Anything else becomes a logged, generic 500.
- **Pagination**: spread `pageQuery` into the query schema and call `paginate()`.
  Page size is clamped to 50.
- **Side effects** that must be consistent (stock, order status, ratings,
  notifications) happen inside one `prisma.$transaction`.
- **Orders** accept an `Idempotency-Key` header (8–100 chars `[A-Za-z0-9_-]`).
  A repeat with the same key returns the original order with `replayed: true`.

## Background jobs

`jobs/subscriptionExpiry.js` runs hourly in each API process:

1. Expires active subscriptions past `endDate` and sets `Vendor.listingsHidden`
   when the vendor has no other active plan (products disappear from the catalog).
2. Sends one reminder (in-app + email) 7 days before `endDate`.

Every state change is a conditional update, so several replicas can run it
safely. Set `DISABLE_JOBS=true` to turn it off for a process.

## Tests

```bash
eval "$(./scripts/test-db.sh start)"   # throwaway local Postgres (CI sets TEST_DATABASE_URL)
npm test
```

Each test file creates its own database, applies the real migrations with
`prisma migrate deploy`, and drops the database afterwards.

## Database migrations — deploying

The migration history matches production: `20260519110000_init` through
`20261204030000_user_token_version` are already recorded there.
`20261207000000_commerce_core` is the only new one. It:

- converts money columns to `DECIMAL(12,2)` (rounded to cents),
- moves reviews from customer to user ownership, keeping every review and its text,
- copies each customer's saved address/city into the new address book, then drops those columns,
- adds order idempotency and status history, wishlist, addresses, notifications,
  `Vendor.listingsHidden`, subscription reminders and trigram search indexes.

Before the first deploy of this version, back up the database (Neon: create a
branch or confirm point-in-time restore). Then deploy as usual; the start or
build command runs:

```bash
npx prisma migrate deploy
```

The API host needs `JWT_SECRET`, `SESSION_SECRET` (32+ characters each),
`CLIENT_ORIGIN`, `API_URL` and `SMTP_HOST` (+ `SMTP_USER`/`SMTP_PASS`): the
server refuses to start in production without them.

- **Railway:** `railway.json` already runs `prisma migrate deploy` before
  `node server/index.js` and checks `/api/health`.
- **Render:** Build Command `npm ci && npx prisma migrate deploy`,
  Start Command `node server/index.js`, Health Check Path `/api/ready`.
  On the free plan the service sleeps after 15 idle minutes, and the hourly
  subscription job only runs while it is awake.

To fix ratings left over from old seed data: `node scripts/recompute-ratings.js`
(dry run) then `--apply`.

Never run `prisma db push` or `migrate reset` against production.
