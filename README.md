# Vyntage Marketplace

This repository contains a Next.js web app, an Express API, shared Zod schemas, PostgreSQL, Redis, Razorpay checkout, and a BullMQ email worker.

## Local setup

From this directory:

```bash
npm install
cp -n apps/api/.env.example apps/api/.env
cp -n apps/web/.env.example apps/web/.env.local
```

Add valid local credentials to `apps/api/.env`. Razorpay, Resend, and Cloudinary values are required only for their related features. Do not commit `.env` files.

Start Docker. On this Mac’s Colima setup, use:

```bash
colima start
docker-compose up -d
```

PostgreSQL is exposed on port `5433` because Postgres.app already uses `5432`; Redis is exposed on `6379`.

Apply the Prisma migrations:

```bash
npm run db:migrate
```

Run the API, email worker, and web app in separate terminals:

```bash
npm run dev:api
npm run dev:worker
npm run dev:web
```

The web app uses `NEXT_PUBLIC_API_URL`, which defaults to `http://localhost:4000`. Configure a Razorpay webhook for `payment.captured` at `/api/webhooks/razorpay` and set its signing secret in the API environment.

Run both workspace TypeScript checks with `npm run typecheck`.
