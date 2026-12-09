# PC Craft

A full-stack Moroccan PC hardware price-comparison platform, 8-slot PC compatibility builder, and community rig showcase built as a pnpm monorepo.

> **Note:** PC Craft does **not** sell hardware directly. It compares live prices in MAD and stock availability across Moroccan PC retailers and links you directly to each store to purchase.

## Features

- **8-Slot PC Builder & Compatibility Engine (`@ibuildit/shared`)**: Validates CPU ↔ Motherboard socket, DDR4/DDR5 memory types, RAM capacity/slots, GPU length & cooler height clearances against the case, radiator support, storage interfaces, and PSU wattage headroom.
- **Moroccan Store Price Comparison**: Aggregates live offers across Moroccan hardware retailers with scheduled 6-hour scraping, automated offer discovery (WooCommerce Store API, sitemaps, HTML search), and multi-merchant build optimization that finds the cheapest single-store or split-store total.
- **Storefront, Bundles & Community Showcase**: Filterable catalog, curated hardware configurations, user-published builds with upvotes and showcase photo uploads, wishlists, and product reviews.
- **Admin Dashboard**: Manage products, Moroccan merchants, merchant offers, bundles, and scraper/discovery runs.

## Monorepo Structure

```text
pc-craft/
├── apps/
│   ├── api/            # Express 5 + Prisma + PostgreSQL REST API (/api/v1)
│   └── web/            # Next.js 15 (App Router) + React 19 + Tailwind CSS v4 frontend
├── packages/
│   └── shared/         # Zod DTOs, 8-category hardware spec schemas, compatibility engine
├── docker-compose.yml  # Local PostgreSQL 16 container (port 5433)
└── pnpm-workspace.yaml
```

## Tech Stack

- **Runtime & Package Manager**: Node.js `>= 20`, pnpm `>= 9` (`pnpm@10.6.5`)
- **Frontend (`apps/web`)**: Next.js 15, React 19, TypeScript, Tailwind CSS v4, TanStack Query, Zustand, Lucide Icons
- **Backend (`apps/api`)**: Express 5, TypeScript, Prisma ORM, PostgreSQL 16, Zod, Cheerio, JWT (HttpOnly cookies), Multer, Supabase Storage (optional)
- **Shared (`packages/shared`)**: TypeScript, Zod, Vitest

## Prerequisites

- [Node.js](https://nodejs.org/) `>= 20.0.0`
- [pnpm](https://pnpm.io/) `>= 9.0.0`
- [Docker](https://www.docker.com/) (or a local/remote PostgreSQL 16 instance)

## Getting Started

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy the root and API environment examples:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

Update `apps/api/.env` with your PostgreSQL connection string (`DATABASE_URL` and `DIRECT_URL`), JWT secrets, and optional Supabase Storage credentials if `DEFAULT_UPLOAD_PROVIDER="SUPABASE"`.

### 3. Start PostgreSQL

```bash
pnpm db:up
```

This starts PostgreSQL 16 via Docker Compose on port `5433` (database `ibuildit` by default).

### 4. Run database migrations & seed data

```bash
pnpm db:migrate
pnpm db:seed
```

### 5. Start development servers

```bash
pnpm dev
```

- **Web App**: `http://localhost:3000`
- **API Server**: `http://localhost:4000` (health check at `GET /api/v1/health`)

You can also run each app individually:

```bash
pnpm dev:api
pnpm dev:web
```

## Available Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Run all workspace dev servers in parallel |
| `pnpm dev:api` | Start the Express API in watch mode (`tsx watch`) |
| `pnpm dev:web` | Start the Next.js frontend with Turbopack |
| `pnpm build` | Build `@ibuildit/shared`, `@ibuildit/api`, and `@ibuildit/web` in order |
| `pnpm test` | Run Vitest suites across all workspace packages |
| `pnpm typecheck` | Run `tsc --noEmit` across all workspace packages |
| `pnpm lint` | Run linting across all workspace packages |
| `pnpm db:up` | Start local PostgreSQL container (`docker compose up -d`) |
| `pnpm db:down` | Stop local PostgreSQL container (`docker compose down`) |
| `pnpm db:migrate` | Run Prisma migrations (`prisma migrate dev`) |
| `pnpm db:seed` | Seed initial hardware catalog, Moroccan merchants, and sample data |

## Environment Variables (`apps/api/.env`)

| Variable | Description | Default |
| :--- | :--- | :--- |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `PORT` | API server port | `4000` |
| `DATABASE_URL` | PostgreSQL connection URL | `postgresql://postgres:postgres@localhost:5433/ibuildit?schema=public` |
| `DIRECT_URL` | Direct PostgreSQL URL for Prisma migrations | Same as `DATABASE_URL` |
| `CORS_ORIGIN` | Allowed frontend origin | `http://localhost:3000` |
| `JWT_ACCESS_SECRET` | Secret for 15m access tokens (`>= 32` chars in prod) | Dev secret |
| `JWT_REFRESH_SECRET` | Secret for 7d refresh tokens (`>= 32` chars in prod) | Dev secret |
| `DEFAULT_UPLOAD_PROVIDER` | Media storage backend (`LOCAL` or `SUPABASE`) | `LOCAL` |
| `SUPABASE_URL` | Supabase project URL (required for `SUPABASE` uploads) | `""` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key | `""` |
| `SUPABASE_STORAGE_BUCKET` | Supabase Storage bucket name | `ibuildit-media` |
