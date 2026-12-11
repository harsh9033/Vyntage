# Vyntage

Vyntage is a full-stack, peer-to-peer (C2C) buyer-seller marketplace built as a TypeScript monorepo. It is designed to handle the complete e-commerce lifecycle—from listing creation and cloud media uploads to multi-step checkout, real payment processing, and asynchronous transactional emails.

The platform is built around three core packages that share a single type-safe contract:

- a **Next.js 16 web app** (`apps/web`) combining static prerendering with dynamic SSR for browsing, selling, cart management, and checkout
- an **Express.js REST API** (`apps/api`) that owns authentication, listings, orders, Razorpay payments, Redis caching, rate limiting, and BullMQ background workers
- a **shared package** (`packages/shared`) holding Zod validation schemas and TypeScript interfaces consumed by both client and server

**Live App:** [https://vyntage.vercel.app](https://vyntage.vercel.app)  
**API Endpoint:** [https://vyntage-f35w.onrender.com](https://vyntage-f35w.onrender.com)

---

## What Vyntage does

1. Register or sign in with email and password (`/register`, `/login`), backed by JWT authentication and Next.js route middleware.
2. Browse the live marketplace storefront (`/`), inspect individual items (`/listing/[id]`), bookmark favorites (`/saved`), or view seller profiles (`/profile/[username]`).
3. List an item for sale (`/sell`) with product images uploaded directly to Cloudinary.
4. Add items to a persistent cart (`/cart`) managed with Zustand.
5. Move through a structured multi-step checkout: select or add a delivery address (`/checkout/address`), review the itemized bill (`/checkout/bill`), and pay via Razorpay (`/checkout`).
6. Receive instant order confirmation (`/checkout/result`) while BullMQ workers dispatch transactional emails in the background via Resend / Brevo SMTP.
7. Track order history and manage saved shipping addresses from `/orders` and `/account/addresses`.

---

## Technical flow

*(Tip: Replace this block with an Excalidraw diagram exported to `docs/images/architecture.png` once you draw it.)*

```text
Next.js (Vercel)  ──►  Express API (Render)  ──►  PostgreSQL (Neon / Prisma)
  SSR + Static           JWT + CORS + Zod     ──►  Redis (Upstash) -> Cache & Rate Limit
  Zustand + Middleware                        ──►  BullMQ Workers  -> Resend / Brevo SMTP
                                              ──►  External SDKs   -> Razorpay & Cloudinary
```

The flow covers the end-to-end path from browser request through Next.js middleware, Express route validation (using `packages/shared`), PostgreSQL persistence via Prisma, Redis caching/queuing, payment verification, and asynchronous email delivery.

---

## Why it is built this way

Most demo marketplaces stop at basic CRUD and local state. Vyntage is structured like a real production system.

Typical portfolio projects usually fall into one of two extremes:

- monolithic prototypes where frontend and backend logic are tightly coupled and hard to scale independently
- basic CRUD apps that skip real payments, cloud media pipelines, caching, rate limiting, and non-blocking background jobs

Vyntage sits in the middle: a decoupled client-server architecture deployed across separate cloud providers (Vercel + Render), kept strictly in sync through a shared TypeScript/Zod monorepo package.

---

## Main features

### Authentication & route protection
First-party email/password authentication with `/register`, `/login`, and `/forgot-password`. Sessions are verified against `/api/auth/me` using JWTs, with Next.js middleware guarding private routes (`/account`, `/orders`, `/sell`, `/checkout`).

### Storefront & hybrid rendering
Built on Next.js 16 (App Router + Turbopack). Lightweight and auth routes (`/login`, `/register`, `/cart`, `/saved`, `/sell`) are statically prerendered (`○`), while data-driven pages (`/`, `/listing/[id]`, `/orders/[id]`, `/profile/[username]`) are dynamically server-rendered (`ƒ`) on demand.

### Seller listings & media pipeline
Sellers publish listings through `/sell`. Product images are uploaded and served via Cloudinary CDN rather than stored on the API server, keeping the Express backend stateless.

### Multi-step checkout & Razorpay integration
Buyers move through a dedicated checkout flow:
- `/cart` — persistent cart state via Zustand
- `/checkout/address` — select an existing address or create one at `/account/addresses/new`
- `/checkout/bill` — order summary and pricing breakdown
- `/checkout` — Razorpay payment order creation and signature verification
- `/checkout/result` — post-payment confirmation state

### Caching, rate limiting & async email queues
Redis (Upstash) serves three roles: caching frequent read queries, enforcing API rate limits, and acting as the broker for BullMQ. Transactional emails (order confirmations, password resets) are pushed to a BullMQ queue and sent asynchronously via Resend / Brevo SMTP so slow mail servers never block HTTP responses.

### End-to-end type safety
`packages/shared` exports shared DTOs, TypeScript types, and Zod validation schemas. Both `apps/web` (React Hook Form + Zod) and `apps/api` (request body validation) import from the same package, preventing API contract drift.

---

## Repository layout

```text
Vyntage/
├── apps/
│   ├── web/              Next.js 16 app: storefront, auth, cart, checkout, middleware
│   └── api/              Express.js API: routes, controllers, Prisma, Redis/BullMQ workers
├── packages/
│   └── shared/           Shared TypeScript types, DTOs, and Zod schemas
├── package.json          Monorepo workspace scripts
└── tsconfig.json         Root TypeScript configuration
```

---

## Local development

### Prerequisites
- Node.js 18+
- PostgreSQL database (local or [Neon](https://neon.tech))
- Redis instance (local or [Upstash](https://upstash.com))
- [Cloudinary](https://cloudinary.com) and [Razorpay](https://razorpay.com) (Test Mode) credentials

### Install dependencies
From the repository root:

```bash
npm install
```

### Push database schema
```bash
cd apps/api
npx prisma generate
npx prisma db push
cd ../..
```

### Run the API
```bash
npm run dev --workspace=api
```
The Express API runs on port `4000` by default.

### Run the web app
```bash
npm run dev --workspace=web
```
The Next.js app runs on port `3000` by default.

---

## Environment configuration

Start by copying the example files:

```bash
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Important environment groups:

- **database:** `DATABASE_URL` (PostgreSQL / Neon connection string)
- **cache & queues:** `REDIS_URL` (Upstash `rediss://` TLS URL or local Redis)
- **auth & cors:** `JWT_SECRET`, `FRONTEND_URL`, `NODE_ENV`
- **media storage:** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **payments:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- **email:** `RESEND_API_KEY` (or Brevo SMTP credentials)
- **frontend (`apps/web`):** `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_RAZORPAY_KEY_ID`

---

## Backend API map

Core endpoints:

- `POST /api/auth/register` creates a new user account
- `POST /api/auth/login` authenticates a user and issues a session token
- `GET /api/auth/me` verifies and returns the active user session
- `GET /api/listings` lists active marketplace items
- `POST /api/listings` creates a new seller listing
- `GET /api/listings/:id` loads a single listing's details
- `GET /api/orders` lists the authenticated user's order history
- `POST /api/checkout` initializes Razorpay payment and creates an order

---

## Common checks

Web production build:

```bash
cd apps/web
npm run build
```

CORS & API liveness check against production:

```bash
curl -i -H "Origin: [https://vyntage.vercel.app](https://vyntage.vercel.app)" [https://vyntage-f35w.onrender.com/api/auth/me](https://vyntage-f35w.onrender.com/api/auth/me)
```

---

## Notes for contributors

- Keep all shared request/response types and Zod schemas in `packages/shared` so `apps/web` and `apps/api` stay in sync.
- Never commit `.env` or `.env.local` files; update `.env.example` whenever a new environment variable is added.
- When deploying cross-origin (Vercel + Render), ensure `FRONTEND_URL` has no trailing slash and `NEXT_PUBLIC_API_URL` is configured as a build-time Config variable in Vercel.
- Run `npm run build` in `apps/web` before pushing to catch TypeScript or Next.js prerendering issues early.
