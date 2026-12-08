# I Build It — Master Architecture & Step-by-Step Build Plan (`PLAN-V1.4`)

> **Plan Version**: `PLAN-V1.4` *(Updated from `V1.3` — Added Per-Phase Model & Thinking Level Guide + End-of-Phase Switch Reminders)*  
> **Project**: **I Build It** — Modern PC Hardware E-Commerce & Interactive Custom PC Builder  
> **Architecture**: TypeScript Monorepo (`pnpm` workspaces) — Next.js Frontend + Node.js/Express REST API + Shared TypeScript Package  
> **Database**: **Docker PostgreSQL 16** (confirmed for local dev) / **Supabase PostgreSQL** (prod) + Prisma ORM (`JSONB` + `GIN` Indexing)  
> **Auth**: Custom Node.js + Express JWT (HTTP-only Cookies) + Multi-Device `RefreshToken` Sessions  
> **Design Direction**: Modern Warm Aesthetic with Light & Dark Mode Toggle (Sand/Cream/Terracotta & Espresso/Charcoal/Copper)  
> **Checkout Model**: Guest & Registered Cash on Delivery (COD) / Manual Order Confirmation + Spam Protection  
> **Media Storage**: Dual-Provider Storage Adapter (`Local Disk Uploads` for dev + **Supabase Storage** for prod + `External Image URLs`)  
> **Execution Mode**: AI builds 100% of the code step-by-step with plain-language architectural explanations & guided walkthroughs after every phase for learning

---

## Plan Changelog

| Version | Date | Summary of Changes |
| :--- | :--- | :--- |
| **`PLAN-V1.4`** | `2026-12-03` | Added a **Model & Thinking Level Guide** for Phases 1–10 and an end-of-phase reminder rule so the user is prompted to switch to the optimal model & thinking level before each upcoming phase. |
| **`PLAN-V1.3`** | `2026-12-03` | Locked in **Docker PostgreSQL 16** (`docker-compose.yml`) as the local development database and added the **How We'll Build & Learn Together** phase-by-phase learning workflow (concept intro → build & verify → guided walkthrough & Q&A pause). |
| **`PLAN-V1.2`** | `2026-12-03` | 1) Switched cloud media & hosted DB to **Hybrid Supabase** (**Supabase PostgreSQL** with `directUrl` + **Supabase Storage** bucket `ibuildit-media`, replacing Cloudinary while keeping custom Express JWT Auth & Local dev uploads); 2) Added Next.js `rewrites()` same-origin API proxy + SSR cookie forwarding note; 3) Upgraded COD stock check to atomic conditional `updateMany` (`stock >= qty`) to prevent `TOCTOU` race conditions; 4) Added `POST /orders/quote`, `expectedTotalAmount` price-drift guard (`409`), and `DEFAULT_SHIPPING_FEE` / `FREE_SHIPPING_THRESHOLD` rules; 5) Restricted `POST /uploads/image` to `Admin` in V1 (customer build photos rate-limited in V2); 6) Switched to non-sequential alphanumeric order numbers (`IBI-2026-8F3K9A`), rate-limited guest builds (`isPublic = false`, immutable), added `unavailableParts` flag on saved builds, and fixed `cooler.specs.coolerType` path in Section 4.3. |
| **`PLAN-V1.1`** | `2026-12-03` | Guest COD checkout + `guestLookupToken` + anti-abuse rules; server-side bundle pricing; multi-device `RefreshToken` sessions; `Json @db.JsonB` + `GIN` index + `$queryRaw`; expanded compatibility rules (`driveBays35`, `atx3Ready`, mixed RAM, AIO + long GPU); dev vs prod storage guidance; Milestone V1 & V2 split. |
| **`PLAN-V1.0`** | `2026-12-03` | Initial architectural blueprint & 10-phase implementation plan. |

---

## Table of Contents

1. [Project Vision & Core Features](#1-project-vision--core-features)
2. [Tech Stack & Monorepo Structure](#2-tech-stack--monorepo-structure)
3. [Design System: Modern Warm Aesthetic](#3-design-system-modern-warm-aesthetic)
4. [Hardware Categories, Spec Schemas & Compatibility Engine](#4-hardware-categories-spec-schemas--compatibility-engine)
5. [Database Schema Blueprint (PostgreSQL + Prisma)](#5-database-schema-blueprint-postgresql--prisma)
6. [Dual Media Storage Architecture (Local + Supabase Storage + URL)](#6-dual-media-storage-architecture-local--supabase-storage--url)
7. [Express REST API Specification](#7-express-rest-api-specification)
8. [Frontend Pages & State Architecture](#8-frontend-pages--state-architecture)
9. [Environment Variables Reference](#9-environment-variables-reference)
10. [Step-by-Step Implementation Roadmap (Milestone V1 & Milestone V2)](#10-step-by-step-implementation-roadmap-milestone-v1--milestone-v2)

---

## 1. Project Vision & Core Features

**I Build It** empowers both first-time PC builders and seasoned hardware enthusiasts to shop individual PC components, configure 100% compatible custom rigs without guesswork, explore pre-built bundles, and share completed builds with the community.

### Core Capabilities
1. **Hardware Storefront & Smart Spec Filtering**:
   - Browse the **8 Core PC Hardware Categories**: `CPU`, `CPU_COOLER`, `MOTHERBOARD`, `RAM`, `STORAGE`, `GPU`, `CASE`, `PSU`.
   - Full-text search, brand/price filtering, sorting, and category-specific technical facet filters backed by PostgreSQL `JSONB` + `GIN` indexing (e.g., Socket `AM5`/`LGA1700`, Memory `DDR4`/`DDR5`, VRAM `16GB`, PSU `850W 80+ Gold`).
2. **Interactive PC Builder (`/builder`)**:
   - Guided 8-slot configurator with **"Only Show Compatible Parts"** smart toggle.
   - Real-time deterministic **Compatibility Checker** (sockets, DDR generation, mixed RAM kit speeds/latencies, case motherboard form factor, GPU length & front-AIO radiator clearance, cooler height/radiator support, M.2/SATA ports, 3.5" HDD drive bays, and ATX 3.0 / 12VHPWR PSU readiness).
   - Live **System Wattage Estimator** + **Recommended PSU Headroom Meter**.
   - Save builds to user account, copy shareable URL (detecting archived/out-of-stock parts on load), or add the entire build to cart in one click.
3. **Pre-Built PC Bundles & Curated Rigs (`/bundles`)**:
   - Curated builds organized by tier (`1080p Esports`, `1440p Sweet Spot`, `4K Ultra`, `Creator Workstation`).
   - Authoritative server-side bundle discount pricing with **One-Click Add to Cart** OR **"Customize in PC Builder"** (pre-loads all 8 slots into the builder for tweaking).
4. **Reviews, Ratings & Community Build Showcase (`/community`)** *(Milestone V2)*:
   - Verified buyer badge on product star ratings & written reviews.
   - Public gallery where builders publish their rigs with build photos, part breakdown, total price, wattage, and community upvotes, plus **"Clone This Build"**.
5. **Customer Accounts & Multi-Device Sessions (`/account`)**:
   - Custom Node.js/Express JWT authentication (HTTP-only cookies via same-origin Next.js proxy) backed by hashed multi-device `RefreshToken` sessions, saved custom builds, product wishlist, shipping address book, and live COD order status tracking.
6. **Guest & Registered Cash on Delivery (COD) Checkout + Anti-Abuse (`/checkout`)**:
   - Supports both **Guest Checkout** (with secure `guestLookupToken` + phone lookup for order status tracking) and **Logged-In Customer Checkout**.
   - Live server-side cart quote (`POST /orders/quote`), `expectedTotalAmount` price-drift guard (`409`), atomic conditional stock decrement (`stock >= qty`), non-sequential order numbers (`IBI-YYYY-XXXXXX`), COD rate-limiting, max active `PENDING` orders cap per phone/IP, and automatic **48-hour expiry** of unconfirmed `PENDING` orders with stock restoration.
7. **Admin Dashboard (`/admin`)**:
   - Revenue/orders/low-stock KPI cards, Product CRUD with dynamic per-category spec forms, Dual Image Uploader (`Local` for dev, **Supabase Storage** for prod, or `URL`), Pre-built Bundle editor, and COD Order fulfillment board (`PENDING` → `CONFIRMED` → `PACKING` → `SHIPPED` → `DELIVERED` / `CANCELLED`).

---

## 2. Tech Stack & Monorepo Structure

### Technology Choices
| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Monorepo Manager** | `pnpm` Workspaces | Fast shared dependency management across `apps/*` and `packages/*` |
| **Shared Package** | TypeScript + `zod` (`@ibuildit/shared`) | Single source of truth for DTOs, 8-part hardware specs, and pure compatibility/wattage engine |
| **Backend API** | Node.js + Express + TypeScript (`apps/api`) | RESTful API, auth, rate-limiting, dual file uploads, transactional orders, scheduled jobs |
| **ORM & Database** | Prisma ORM + PostgreSQL 16 (Local Docker / **Supabase Postgres**) | Relational integrity + `Json @db.JsonB` with `GIN` index & `$queryRaw` for complex spec filters |
| **Authentication** | `jsonwebtoken` + `bcryptjs` + HTTP-only Cookies | Short-lived Access JWT + rotated hashed `RefreshToken` table supporting multi-device login & RBAC |
| **File Uploads** | `multer` + `sharp` (optional) + `@supabase/supabase-js` | Local disk (`/uploads`, dev only) + **Supabase Storage** CDN bucket (production) + direct external URLs |
| **Frontend Framework** | Next.js (App Router) + React + TypeScript (`apps/web`) | SSR/SEO, same-origin API `rewrites()` proxy, and snappy client interactivity for PC Builder |
| **Styling & UI** | Tailwind CSS + `next-themes` + `lucide-react` | Warm Light & Dark palettes, accessible dialogs/drawers, responsive layout |
| **Frontend State** | `zustand` (persisted Builder & Cart) + `@tanstack/react-query` | Instant client state for builder/cart + cached server state & mutations |
| **Testing** | `vitest` + `supertest` | Unit tests for compatibility engine & integration tests for Express API routes |

### Directory Layout

```text
i-build-it/
├── PLAN.md                          # This master step-by-step build blueprint (PLAN-V1.2)
├── package.json                     # Root workspace scripts (dev, build, lint, test, db:*)
├── pnpm-workspace.yaml              # Defines packages/* and apps/*
├── tsconfig.base.json               # Shared strict TypeScript compiler options
├── docker-compose.yml               # Local PostgreSQL 16 container (or point .env to Supabase Postgres)
├── .env.example                     # Root environment template
│
├── packages/
│   └── shared/                      # @ibuildit/shared
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── categories.ts        # HardwareCategory enum, labels, slot order, icons
│           ├── specs.schemas.ts     # Zod schemas & TS types for all 8 hardware categories
│           ├── compatibility.ts     # Deterministic Compatibility & Wattage Engine
│           ├── dto.schemas.ts       # Auth, Product, Bundle, Build, Review, Quote & Order DTOs
│           └── index.ts             # Barrel exports
│
└── apps/
    ├── api/                         # @ibuildit/api (Express + Node.js + Prisma)
    │   ├── package.json
    │   ├── tsconfig.json
    │   ├── .env.example
    │   ├── prisma/
    │   │   ├── schema.prisma        # PostgreSQL schema (directUrl, JSONB GIN, RefreshToken, Guest Order)
    │   │   └── seed.ts              # 45+ realistic PC parts, 4 bundles, users & reviews
    │   ├── uploads/                 # Dev-only local uploaded files served at /uploads/*
    │   └── src/
    │       ├── config/
    │       │   ├── env.ts           # Zod-validated environment config
    │       │   ├── prisma.ts        # Singleton PrismaClient instance
    │       │   └── supabase.ts      # Server-side Supabase Storage client (service role key)
    │       ├── jobs/
    │       │   └── expirePendingOrders.job.ts # Periodic 48h unconfirmed PENDING COD auto-cancel + stock restore
    │       ├── middlewares/
    │       │   ├── auth.middleware.ts      # requireAuth, optionalAuth, requireAdmin
    │       │   ├── rateLimit.middleware.ts # COD checkout, order tracking, guest build & auth limiters
    │       │   ├── validate.middleware.ts  # Zod request body/query/params validator
    │       │   ├── upload.middleware.ts    # Multer memory/disk handler & MIME checks
    │       │   └── error.middleware.ts     # Centralized AppError & HTTP error formatter
    │       ├── modules/
    │       │   ├── auth/            # Register, login, multi-device refresh rotation, logout, me
    │       │   ├── uploads/         # StorageAdapter (LocalDisk [dev] + Supabase Storage [prod] + External URL)
    │       │   ├── products/        # Catalog search, JSONB/$queryRaw spec filters & facets, admin CRUD
    │       │   ├── builder/         # Validate build, save custom build, share link, unavailable part checks
    │       │   ├── bundles/         # Curated pre-built PCs CRUD & listing
    │       │   ├── community/       # Public builds feed, upvotes, clone build (V2)
    │       │   ├── reviews/         # Verified buyer check, star ratings, review CRUD (V2)
    │       │   ├── wishlist/        # Toggle & list wishlisted hardware (V2)
    │       │   ├── orders/          # Live quote, atomic Guest/User COD checkout, server bundle pricing, anti-spam
    │       │   └── admin/           # Dashboard KPI metrics, stock alerts, order fulfillment
    │       ├── app.ts               # Express app setup (CORS, helmet, cookie-parser, routes)
    │       └── server.ts            # HTTP server bootstrap + background expiry scheduler (port 4000)
    │
    └── web/                         # @ibuildit/web (Next.js App Router + Tailwind CSS)
        ├── next.config.ts           # Same-origin /api/v1/* & /uploads/* rewrites + Supabase image remotePatterns
        ├── package.json
        ├── tsconfig.json
        ├── .env.example
        └── src/
            ├── app/
            │   ├── layout.tsx       # Root fonts, ThemeProvider, QueryProvider, Toaster
            │   ├── globals.css      # Warm CSS custom properties (Light & Dark tokens)
            │   ├── (store)/
            │   │   ├── layout.tsx           # Storefront Header, Warm Theme Toggle, Cart Drawer, Footer
            │   │   ├── page.tsx             # Home: Hero, Category Bar, Featured Bundles, Community Picks
            │   │   ├── products/
            │   │   │   ├── page.tsx         # Hardware catalog + dynamic spec filter sidebar
            │   │   │   └── [slug]/page.tsx  # Product gallery, specs table, reviews, "Add to Build/Cart"
            │   │   ├── builder/
            │   │   │   ├── page.tsx         # Interactive 8-slot PC Builder + Wattage & Compat bar
            │   │   │   └── [slug]/page.tsx  # Shared / saved build view (with unavailable part alerts)
            │   │   ├── bundles/
            │   │   │   ├── page.tsx         # Pre-built bundles catalog by tier
            │   │   │   └── [slug]/page.tsx  # Bundle breakdown + Buy Bundle or Customize in Builder
            │   │   ├── community/
            │   │   │   ├── page.tsx         # Community builds gallery (V2)
            │   │   │   └── [slug]/page.tsx  # Community rig showcase, photos, parts table, upvote, clone (V2)
            │   │   ├── cart/page.tsx        # Full cart page synced with live /orders/quote
            │   │   ├── orders/
            │   │   │   └── track/page.tsx   # Guest & User COD order lookup by orderNumber + token/phone
            │   │   └── checkout/
            │   │       ├── page.tsx         # Guest or Logged-in COD Checkout with live server quote
            │   │       └── success/[orderNumber]/page.tsx
            │   ├── (auth)/
            │   │   ├── login/page.tsx
            │   │   └── register/page.tsx
            │   ├── account/
            │   │   ├── layout.tsx           # Authenticated customer sidebar layout
            │   │   ├── page.tsx             # Profile, active sessions & quick stats
            │   │   ├── orders/page.tsx      # COD Order history & live status timeline
            │   │   ├── builds/page.tsx      # Saved custom builds & publish to community toggle
            │   │   └── wishlist/page.tsx    # Saved parts with live stock/price (V2)
            │   └── admin/
            │       ├── layout.tsx           # Admin guard & sidebar navigation
            │       ├── page.tsx             # KPI overview, revenue chart, low-stock alerts
            │       ├── products/            # Product list, Create/Edit dynamic spec form + Image Uploader
            │       ├── bundles/             # Pre-built bundle builder & pricing manager (V2)
            │       └── orders/              # COD Order management & status transitions
            ├── components/
            │   ├── ui/                      # Button, Badge, Card, Modal, Drawer, Input, Select, Tabs
            │   ├── layout/                  # Navbar, MegaMenu, ThemeToggle, Footer, SearchModal
            │   ├── product/                 # ProductCard, SpecFilterSidebar, SpecTable, ReviewList
            │   ├── builder/                 # BuilderSlotRow, PartPickerModal, WattageMeter, CompatAlertBox
            │   ├── cart/                    # CartDrawer, CartItemRow
            │   └── admin/                   # DualImageUploader, DynamicCategorySpecFields, OrderStatusBadge
            ├── stores/
            │   ├── useBuilderStore.ts       # Persisted 8-slot PC Builder state + live @ibuildit/shared compat
            │   └── useCartStore.ts          # Persisted shopping cart state (parts + bundleIds)
            └── lib/
                ├── api-client.ts            # Same-origin typed fetch wrapper + SSR cookie forwarding helper
                └── format.ts                # Currency, wattage, and date formatters
```

---

## 3. Design System: Modern Warm Aesthetic

Most PC hardware websites use harsh neon blue/green cyberpunk themes. **I Build It** stands out with an architectural, tactile **Warm Craftsmanship** aesthetic—evoking brushed copper heatsinks, walnut desk setups, anodized bronze, and warm ambient lighting—with seamless **Light & Dark Mode** support.

### Color Tokens (`globals.css`)

| CSS Variable | Light Mode (Warm Sand & Terracotta) | Dark Mode (Espresso & Molten Copper) | Purpose |
| :--- | :--- | :--- | :--- |
| `--bg-primary` | `#FAF7F2` (Warm Alabaster) | `#14110F` (Deep Espresso) | Page canvas |
| `--bg-surface` | `#F3EDE2` (Soft Sand) | `#1E1916` (Warm Charcoal) | Cards, filter sidebars, builder rows |
| `--bg-elevated` | `#FFFFFF` (Warm Crisp White) | `#28211D` (Roasted Umber) | Popovers, modals, sticky bars |
| `--bg-muted` | `#EAE1D3` (Oatmeal) | `#241E1A` (Dark Bark) | Skeleton loaders, subtle pills |
| `--text-primary` | `#1C1613` (Rich Roast) | `#F5EFE6` (Warm Ivory) | Headings, titles, prices |
| `--text-secondary` | `#6E5D53` (Muted Walnut) | `#B5A499` (Warm Stone) | Spec keys, descriptions |
| `--accent-primary` | `#D95D24` (Burnt Terracotta) | `#F0753A` (Luminous Copper) | Primary CTAs, active states |
| `--accent-hover` | `#BF4E1B` (Deep Terracotta) | `#FF884D` (Bright Copper) | Primary button hover |
| `--accent-secondary` | `#C88A2B` (Warm Bronze/Amber) | `#E5A93C` (Molten Amber) | Wattage bar, star ratings, highlights |
| `--border-subtle` | `#E4DACE` (Sandstone) | `#332A24` (Dark Bronze) | Card & table borders |
| `--status-ok` | `#2E7D5B` (Sage Emerald) | `#4ADE80` (Warm Mint) | Compatible badge, In Stock |
| `--status-warn` | `#D97706` (Amber Caution) | `#FBBF24` (Golden Warning) | PSU headroom / clearance / adapter warning |
| `--status-error` | `#C93B2B` (Crimson Clay) | `#F87171` (Coral Red) | Socket mismatch / bay overflow / Out of Stock |

### Typography & Micro-Interactions
- **Display & Headings**: `Plus Jakarta Sans` (`600` / `700` weights, tight tracking `-0.02em`).
- **Body UI**: `DM Sans` or `Inter` (`400` / `500` weights).
- **Specs, Prices, SKUs & Wattage**: `JetBrains Mono` (`tabular-nums` enabled so numbers never jitter when adding parts).
- **Elevation & Surfaces**: `rounded-xl` cards with crisp `1px solid var(--border-subtle)`, subtle warm glow on active PC Builder slots, and sticky bottom/side summary panel on `/builder`.

---

## 4. Hardware Categories, Spec Schemas & Compatibility Engine

All 8 core hardware categories and compatibility rules live in `packages/shared` so both Next.js and Express validate against identical rules.

### 4.1 The 8 Core Categories (`HardwareCategory`)
1. `CPU` — Processor
2. `CPU_COOLER` — Air or AIO Liquid Cooler
3. `MOTHERBOARD` — Motherboard
4. `RAM` — Memory Kit (Builder supports up to 2 kits, e.g., expanding 2×16GB to 4×16GB)
5. `STORAGE` — NVMe M.2 / SATA SSD / HDD (Builder supports multiple storage drives, e.g., up to 4 drives)
6. `GPU` — Graphics Card
7. `CASE` — PC Chassis
8. `PSU` — Power Supply Unit

### 4.2 Category-Specific Spec Schemas (`specs.schemas.ts`)

```typescript
// CPU Specs
interface CpuSpecs {
  socket: 'AM5' | 'AM4' | 'LGA1700' | 'LGA1851';
  cores: number;
  threads: number;
  baseClockGhz: number;
  boostClockGhz: number;
  l3CacheMb: number;
  tdpWatts: number;
  supportedMemoryTypes: ('DDR4' | 'DDR5')[];
  integratedGraphics: boolean;
  includesCooler: boolean;
}

// CPU Cooler Specs
interface CpuCoolerSpecs {
  coolerType: 'AIR' | 'AIO';
  supportedSockets: string[];       // ['AM5', 'AM4', 'LGA1700', 'LGA1851']
  heightMm: number;                 // Relevant for AIR coolers (pump block height for AIO)
  radiatorSizeMm: 120 | 240 | 280 | 360 | 420 | null;
  maxTdpWatts: number;
  noiseLevelDb?: number;
}

// Motherboard Specs
interface MotherboardSpecs {
  socket: 'AM5' | 'AM4' | 'LGA1700' | 'LGA1851';
  chipset: string;                  // e.g., 'B650', 'X870E', 'Z790'
  formFactor: 'E_ATX' | 'ATX' | 'MICRO_ATX' | 'MINI_ITX';
  memoryType: 'DDR4' | 'DDR5';
  memorySlots: number;              // 2 or 4
  maxMemoryGb: number;              // e.g., 128, 192
  m2Slots: number;                  // e.g., 2, 3, 4
  sataPorts: number;                // e.g., 4, 6
  wifiIncluded: boolean;
  pcieGpuGeneration: '4.0' | '5.0';
}

// RAM Specs
interface RamSpecs {
  memoryType: 'DDR4' | 'DDR5';
  speedMhz: number;                 // e.g., 3200, 6000, 6400
  modulesCount: number;             // e.g., 2 (for 2x16GB)
  moduleCapacityGb: number;         // e.g., 16
  totalCapacityGb: number;          // e.g., 32
  casLatency: string;               // e.g., 'CL30'
  rgb: boolean;
}

// Storage Specs
interface StorageSpecs {
  storageType: 'NVME_M2' | 'SATA_SSD' | 'HDD_35';
  capacityGb: number;               // e.g., 1000, 2000
  interface: 'PCIe 5.0 x4' | 'PCIe 4.0 x4' | 'PCIe 3.0 x4' | 'SATA III';
  formFactor: 'M.2 2280' | '2.5-inch' | '3.5-inch';
  readSpeedMb: number;
  writeSpeedMb: number;
}

// GPU Specs
interface GpuSpecs {
  chipsetBrand: 'NVIDIA' | 'AMD' | 'INTEL';
  chipset: string;                  // e.g., 'GeForce RTX 4070 Super', 'Radeon RX 7800 XT'
  vramGb: number;
  vramType: 'GDDR6' | 'GDDR6X' | 'GDDR7';
  lengthMm: number;                 // Checked against Case maxGpuLengthMm
  slotWidth: number;                // e.g., 2.5, 3
  tdpWatts: number;
  recommendedPsuWatts: number;
  boostClockMhz: number;
}

// Case Specs
interface CaseSpecs {
  caseType: 'FULL_TOWER' | 'MID_TOWER' | 'MINI_TOWER' | 'SFF';
  supportedFormFactors: ('E_ATX' | 'ATX' | 'MICRO_ATX' | 'MINI_ITX')[];
  maxGpuLengthMm: number;
  maxCpuCoolerHeightMm: number;
  supportedRadiatorSizesMm: number[]; // e.g., [120, 240, 280, 360]
  driveBays35: number;                // Physical 3.5" HDD bays (e.g., 0 on SFF, 2 on Mid-Tower)
  psuFormFactor: ('ATX' | 'SFX')[];
  includedFansCount: number;
}

// PSU Specs
interface PsuSpecs {
  wattage: number;                  // e.g., 650, 750, 850, 1000
  efficiencyRating: '80+ White' | '80+ Bronze' | '80+ Gold' | '80+ Platinum' | '80+ Titanium';
  modular: 'FULL' | 'SEMI' | 'NON';
  formFactor: 'ATX' | 'SFX';
  atx3Ready: boolean;               // Native 12VHPWR / 12V-2x6 support
}
```

### 4.3 Compatibility & Wattage Rules (`compatibility.ts`)

`evaluateBuildCompatibility(parts)` returns:
- `isCompatible: boolean` (true if zero `ERROR` issues)
- `issues: CompatibilityIssue[]` (`severity: 'ERROR' | 'WARNING'`, `code`, `message`, `involvedCategories`)
- `wattageBreakdown`: `{ cpu, gpu, motherboard, ram, storage, cooling, estimatedTotalWatts, recommendedPsuWatts }`

#### Hard Errors (`severity: 'ERROR'`)
1. **CPU ↔ Motherboard Socket**: `cpu.specs.socket !== motherboard.specs.socket`
2. **CPU ↔ Memory Generation**: `!cpu.specs.supportedMemoryTypes.includes(ram.specs.memoryType)`
3. **Motherboard ↔ RAM Generation**: `motherboard.specs.memoryType !== ram.specs.memoryType`
4. **RAM Slot / Capacity Overflow**: Total RAM sticks > `motherboard.specs.memorySlots` OR total RAM GB > `motherboard.specs.maxMemoryGb`
5. **Cooler ↔ CPU Socket**: `!cooler.specs.supportedSockets.includes(cpu.specs.socket)`
6. **Motherboard ↔ Case Form Factor**: `!pcCase.specs.supportedFormFactors.includes(motherboard.specs.formFactor)`
7. **GPU ↔ Case Length Clearance**: `gpu.specs.lengthMm > pcCase.specs.maxGpuLengthMm`
8. **Air Cooler ↔ Case Height Clearance**: `cooler.specs.coolerType === 'AIR' && cooler.specs.heightMm > pcCase.specs.maxCpuCoolerHeightMm`
9. **AIO Radiator ↔ Case Support**: `cooler.specs.coolerType === 'AIO' && cooler.specs.radiatorSizeMm !== null && !pcCase.specs.supportedRadiatorSizesMm.includes(cooler.specs.radiatorSizeMm)`
10. **Storage Port Overflow**: Selected `NVME_M2` count > `motherboard.specs.m2Slots` OR (`SATA_SSD` + `HDD_35`) count > `motherboard.specs.sataPorts`
11. **3.5" HDD Bay Overflow**: Selected `HDD_35` drive count > `pcCase.specs.driveBays35` (critical for modern compact/SFF cases with `0` or `1` 3.5" bay)
12. **PSU ↔ Case Form Factor**: `!pcCase.specs.psuFormFactor.includes(psu.specs.formFactor)`
13. **Insufficient PSU Wattage**: `psu.specs.wattage < estimatedTotalWatts`

#### Helpful Warnings (`severity: 'WARNING'`)
1. **Missing CPU Cooler**: `cpu` selected, `!cpu.specs.includesCooler`, and no `CPU_COOLER` selected.
2. **Cooler Thermal Headroom**: `cpu.specs.tdpWatts > cooler.specs.maxTdpWatts`.
3. **No Display Output**: `cpu` has `integratedGraphics === false` and no dedicated `GPU` selected.
4. **Tight PSU Headroom**: `psu.specs.wattage >= estimatedTotalWatts` BUT `psu.specs.wattage < recommendedPsuWatts` (less than 30% transient spike buffer) OR `psu.specs.wattage < gpu.specs.recommendedPsuWatts`.
5. **High-Wattage NVIDIA GPU on Non-ATX 3.0 PSU**: `gpu.specs.chipsetBrand === 'NVIDIA' && gpu.specs.tdpWatts >= 220 && psu.specs.atx3Ready === false` (warns that a PCIe 8-pin to `12VHPWR`/`12V-2x6` adapter cable will be required and recommends an `ATX 3.0+` PSU for cleaner native power delivery).
6. **Mismatched Multi-Kit RAM**: Multiple RAM kits are selected where `speedMhz` or `casLatency` differ across kits (warns that all memory modules will downclock to the slowest kit's frequency/timings and EXPO/XMP stability may require manual tuning).
7. **AIO Radiator + Long GPU Clearance**: `cooler.specs.coolerType === 'AIO'` AND `gpu.specs.lengthMm > (pcCase.specs.maxGpuLengthMm - 35)` (warns that front-mounting an AIO radiator + fans typically reduces effective `maxGpuLengthMm` clearance by ~`27–55mm`, so top-mounting the radiator or verifying chassis layout is advised).

#### Wattage Calculation Formula
- `Motherboard Base`: `55W` (if motherboard present)
- `CPU`: `cpu.specs.tdpWatts`
- `GPU`: `gpu.specs.tdpWatts`
- `RAM`: `5W * totalModulesCount`
- `Storage`: `8W * nvmeCount + 6W * sataSsdCount + 12W * hddCount`
- `Cooler`: `10W` (Air) or `25W` (AIO pump + fans)
- `Estimated Total` = sum of above
- `Recommended PSU` = `Math.ceil((EstimatedTotal * 1.3) / 50) * 50` (minimum `450W` if discrete GPU is present)

---

## 5. Database Schema Blueprint (PostgreSQL + Prisma)

File target: `apps/api/prisma/schema.prisma`

Key architectural highlights in `schema.prisma`:
- **Supabase Postgres Ready**: Declares both `url = env("DATABASE_URL")` (Supabase Supavisor pooled connection) and `directUrl = env("DIRECT_URL")` (direct port `5432` for Prisma migrations). Works seamlessly with both local Docker Postgres and Supabase Postgres.
- **Multi-Device Sessions**: `RefreshToken` stores SHA-256 `tokenHash`, optional `userAgent` & `ipAddress`, `expiresAt`, and `revokedAt`—never storing plain tokens and allowing simultaneous desktop + mobile logins.
- **Hardware `JSONB` + `GIN` Index**: `Product.specs` uses `Json @db.JsonB` with `@@index([specs], type: Gin)` for fast containment (`@>`) and `$queryRaw` spec queries.
- **Guest & Registered COD Orders**: `Order.userId` is nullable (`String?`), paired with `guestEmail` (optional), `guestLookupToken` (cryptographic random token returned on checkout for guest status tracking), `ipAddress`, and `expiresAt`.

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

enum UserRole {
  CUSTOMER
  ADMIN
}

enum HardwareCategory {
  CPU
  CPU_COOLER
  MOTHERBOARD
  RAM
  STORAGE
  GPU
  CASE
  PSU
}

enum StorageProvider {
  LOCAL
  SUPABASE
  EXTERNAL_URL
}

enum OrderStatus {
  PENDING
  CONFIRMED
  PACKING
  SHIPPED
  DELIVERED
  CANCELLED
}

model User {
  id             String         @id @default(cuid())
  name           String
  email          String         @unique
  passwordHash   String
  role           UserRole       @default(CUSTOMER)
  phone          String?
  city           String?
  streetAddress  String?
  avatarUrl      String?
  createdAt      DateTime       @default(now())
  updatedAt      DateTime       @updatedAt

  refreshTokens  RefreshToken[]
  builds         CustomBuild[]
  orders         Order[]
  reviews        Review[]
  wishlistItems  WishlistItem[]
  buildLikes     BuildLike[]
}

model RefreshToken {
  id          String    @id @default(cuid())
  userId      String
  tokenHash   String    @unique // SHA-256 hash of opaque/JWT refresh token (never plain text)
  userAgent   String?
  ipAddress   String?
  expiresAt   DateTime
  revokedAt   DateTime?
  createdAt   DateTime  @default(now())

  user        User      @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, expiresAt])
}

model Product {
  id             String           @id @default(cuid())
  name           String
  slug           String           @unique
  sku            String           @unique
  brand          String
  category       HardwareCategory
  description    String
  price          Decimal          @db.Decimal(10, 2)
  discountPrice  Decimal?         @db.Decimal(10, 2)
  stock          Int              @default(0)
  specs          Json             @db.JsonB // Validated via @ibuildit/shared category Zod schema
  averageRating  Float            @default(0)
  reviewCount    Int              @default(0)
  isFeatured     Boolean          @default(false)
  isActive       Boolean          @default(true)
  createdAt      DateTime         @default(now())
  updatedAt      DateTime         @updatedAt

  images         ProductImage[]
  buildItems     BuildItem[]
  bundleItems    BundleItem[]
  orderItems     OrderItem[]
  reviews        Review[]
  wishlistItems  WishlistItem[]

  @@index([category, isActive])
  @@index([brand])
  @@index([price])
  @@index([specs], type: Gin)
}

model ProductImage {
  id              String          @id @default(cuid())
  productId       String
  url             String
  storageProvider StorageProvider @default(EXTERNAL_URL)
  storageKey      String?         // Relative path for LOCAL or object path inside Supabase Storage bucket
  altText         String?
  isPrimary       Boolean         @default(false)
  sortOrder       Int             @default(0)

  product         Product         @relation(fields: [productId], references: [id], onDelete: Cascade)
}

model CustomBuild {
  id               String          @id @default(cuid())
  userId           String?         // Nullable so guests can generate read-only share links before signing up
  name             String
  slug             String          @unique
  description      String?
  totalPrice       Decimal         @db.Decimal(10, 2)
  estimatedWattage Int
  isCompatible     Boolean         @default(true)
  isPublic         Boolean         @default(false) // Must remain false when userId is null; V2 community gallery
  showcaseImages   Json?           @db.JsonB       // Array of { url, storageProvider, storageKey }
  likesCount       Int             @default(0)
  createdAt        DateTime        @default(now())
  updatedAt        DateTime        @updatedAt

  user             User?           @relation(fields: [userId], references: [id], onDelete: SetNull)
  items            BuildItem[]
  likes            BuildLike[]

  @@index([isPublic, likesCount])
  @@index([userId])
}

model BuildItem {
  id            String           @id @default(cuid())
  buildId       String
  productId     String
  slotCategory  HardwareCategory
  quantity      Int              @default(1) // Allows multiple RAM kits or multiple Storage drives

  build         CustomBuild      @relation(fields: [buildId], references: [id], onDelete: Cascade)
  product       Product          @relation(fields: [productId], references: [id])
}

model BuildLike {
  id        String      @id @default(cuid())
  buildId   String
  userId    String
  createdAt DateTime    @default(now())

  build     CustomBuild @relation(fields: [buildId], references: [id], onDelete: Cascade)
  user      User        @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([buildId, userId])
}

model PrebuiltBundle {
  id             String          @id @default(cuid())
  name           String
  slug           String          @unique
  tagline        String
  description    String
  targetTier     String          // e.g., "1080p Gaming", "1440p Enthusiast", "4K Ultra", "Workstation"
  bundlePrice    Decimal         @db.Decimal(10, 2)
  coverImageUrl  String
  imageProvider  StorageProvider @default(EXTERNAL_URL)
  imageStorageKey String?
  isFeatured     Boolean         @default(false)
  isActive       Boolean         @default(true)
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt

  items          BundleItem[]
}

model BundleItem {
  id           String           @id @default(cuid())
  bundleId     String
  productId    String
  slotCategory HardwareCategory
  quantity     Int              @default(1)

  bundle       PrebuiltBundle   @relation(fields: [bundleId], references: [id], onDelete: Cascade)
  product      Product          @relation(fields: [productId], references: [id])
}

model Review {
  id                 String   @id @default(cuid())
  productId          String
  userId             String
  rating             Int      // 1 to 5
  title              String
  comment            String
  isVerifiedPurchase Boolean  @default(false)
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  product            Product  @relation(fields: [productId], references: [id], onDelete: Cascade)
  user               User     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([productId, userId])
}

model WishlistItem {
  id        String   @id @default(cuid())
  userId    String
  productId String
  createdAt DateTime @default(now())

  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
  product   Product  @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@unique([userId, productId])
}

model Order {
  id               String      @id @default(cuid())
  orderNumber      String      @unique // Non-sequential random format: e.g., IBI-2026-8F3K9A
  userId           String?     // Nullable to support Guest COD Checkout
  guestEmail       String?
  guestLookupToken String?     @unique // Secret token allowing guest order confirmation & tracking
  ipAddress        String?     // Recorded for COD anti-abuse pending order caps
  status           OrderStatus @default(PENDING)
  paymentMethod    String      @default("COD")
  recipientName    String
  phone            String
  city             String
  streetAddress    String
  postalCode       String?
  deliveryNotes    String?
  adminNotes       String?
  subtotal         Decimal     @db.Decimal(10, 2)
  shippingFee      Decimal     @db.Decimal(10, 2)
  discountAmount   Decimal     @db.Decimal(10, 2) @default(0)
  totalAmount      Decimal     @db.Decimal(10, 2)
  expiresAt        DateTime?   // Set to createdAt + 48h while PENDING; auto-cancelled if unconfirmed
  confirmedAt      DateTime?
  shippedAt        DateTime?
  deliveredAt      DateTime?
  cancelledAt      DateTime?
  createdAt        DateTime    @default(now())
  updatedAt        DateTime    @updatedAt

  user             User?       @relation(fields: [userId], references: [id], onDelete: SetNull)
  items            OrderItem[]

  @@index([userId, createdAt])
  @@index([status, expiresAt])
  @@index([phone, status])
  @@index([ipAddress, status])
}

model OrderItem {
  id              String   @id @default(cuid())
  orderId         String
  productId       String
  productNameSnap String   // Snapshot at purchase time
  productSkuSnap  String
  unitPrice       Decimal  @db.Decimal(10, 2)
  quantity        Int
  sourceLabel     String?  // e.g., "Custom Build: Warm Beast" or "Bundle: 1440p Pro"

  order           Order    @relation(fields: [orderId], references: [id], onDelete: Cascade)
  product         Product  @relation(fields: [productId], references: [id])
}
```

---

## 6. Dual Media Storage Architecture (Local + Supabase Storage + URL)

To combine zero-config offline development with unified cloud storage in production (no separate Cloudinary account needed), `apps/api/src/modules/uploads` implements a unified `MediaStorageService`:

> **Important — Local vs. Production Storage**:  
> `LOCAL` disk storage (`apps/api/uploads`) is intended **for local development only**. Ephemeral cloud containers (Render, Railway, Fly.io, Docker deployments) wipe the local filesystem on every redeploy or restart. In production, always set `DEFAULT_UPLOAD_PROVIDER="SUPABASE"` (using your public `ibuildit-media` bucket) unless you explicitly mount and back up a persistent disk volume at `apps/api/uploads`.

1. **Supported Modes**:
   - `LOCAL` *(Local Development)*: Saves uploaded images (`jpg`, `png`, `webp`, `avif`, max `5MB`) via `multer` to `apps/api/uploads/<folder>/<timestamp>-<uuid>.<ext>` and serves them statically at `GET /uploads/...`.
   - `SUPABASE` *(Recommended for Production)*: Uploads buffers via server-side `@supabase/supabase-js` (using `SUPABASE_SERVICE_ROLE_KEY`, never exposed to the browser) into the public Supabase Storage bucket (`SUPABASE_STORAGE_BUCKET="ibuildit-media"`) under `<folder>/<timestamp>-<uuid>.<ext>`, returning the CDN public URL + `storageKey`.
   - `EXTERNAL_URL`: Validates `https://...` URLs directly without uploading files.
2. **Access Control & Runtime Selection**:
   - **Milestone V1**: `POST /api/v1/uploads/image` is restricted to **`Admin` only** (`requireAdmin`) to prevent storage abuse before community photos launch.
   - **Milestone V2 (Phase 10)**: Adds a rate-limited customer upload route (`POST /api/v1/builds/:id/images`, max `3` showcase photos per build, max `10` uploads/hour per customer) restricted strictly to the `builds/` folder.
   - `POST /api/v1/uploads/image` accepts `multipart/form-data` with optional field `provider=LOCAL|SUPABASE` (defaults to `env.DEFAULT_UPLOAD_PROVIDER`). If `NODE_ENV === 'production'` and `LOCAL` is requested without `ALLOW_LOCAL_UPLOADS_IN_PROD=true`, the API rejects the request to prevent accidental data loss.
   - Returns `{ url, storageProvider, storageKey }`.
   - `GET /api/v1/uploads/config` tells the Admin **DualImageUploader** UI whether Supabase Storage credentials are active so it can enable/disable "Upload to Supabase Storage" alongside "Save to Local Server (Dev)" and "Paste Image URL".
3. **Clean Deletion**:
   - Deleting a product image or replacing a bundle cover removes the file from `apps/api/uploads/...` (if `LOCAL`) or calls `supabase.storage.from(bucket).remove([storageKey])` (if `SUPABASE`).

---

## 7. Express REST API Specification

Base URL: `/api/v1` (proxied same-origin via Next.js `rewrites()` → `http://localhost:4000/api/v1` in dev or `${API_INTERNAL_URL}/api/v1` in prod)

### 7.1 Auth & Multi-Device Sessions (`/auth`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public (Rate-Limited) | Register customer account, create hashed `RefreshToken` row, set HTTP-only JWT cookies |
| `POST` | `/auth/login` | Public (Rate-Limited) | Authenticate email/password, create device-scoped `RefreshToken` (`tokenHash`, `userAgent`, `ipAddress`), set cookies |
| `POST` | `/auth/refresh` | Public | Verify refresh cookie against `RefreshToken.tokenHash` (`revokedAt IS NULL`, unexpired) and rotate token |
| `POST` | `/auth/logout` | Auth | Clear cookies & set `revokedAt = now()` on the current device's `RefreshToken` |
| `POST` | `/auth/logout-all` | Auth | Revoke all active `RefreshToken` rows for `userId` across all devices |
| `GET` | `/auth/me` | Auth | Return current authenticated user profile |
| `PATCH` | `/auth/profile` | Auth | Update name, phone, default shipping address |

> **Same-Origin Cookie & SSR Architecture Note**:  
> To prevent third-party cookie blocking in Safari/Brave/Chrome when `apps/web` and `apps/api` are deployed separately, `apps/web/next.config.ts` proxies `/api/v1/:path*` and `/uploads/:path*` to `${API_INTERNAL_URL}`. All browser requests hit the Next.js origin (`SameSite=Lax`, `HttpOnly`, `Secure` in prod). For protected Next.js Server Components (`/account`, `/admin`), the SSR fetch helper explicitly forwards `cookies()` from `next/headers` in the `Cookie` request header.

### 7.2 Products & JSONB Spec Filtering (`/products`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/products` | Public | Paginated list with `category`, `q`, `brands`, `minPrice`, `maxPrice`, `inStock`, `sort`, plus dynamic spec filters (e.g. `socket=AM5`, `memoryType=DDR5`, `minWattage=750`, `supportedSockets=AM5`) |
| `GET` | `/products/facets` | Public | Returns available brands, min/max price, and dynamic spec filter values/counts for a category |
| `GET` | `/products/:slug` | Public | Full product detail, images, technical specs, and paginated reviews |
| `POST` | `/products` | Admin | Create product (validates `specs` against category Zod schema) |
| `PATCH` | `/products/:id` | Admin | Update product details, specs, stock, or images |
| `DELETE` | `/products/:id` | Admin | Soft-archive (`isActive = false`) if referenced in any `OrderItem`, `BundleItem`, or `BuildItem`; hard-delete only if unreferenced |

> **JSONB Query Implementation Note**:  
> Prisma's built-in `Json` filter API is limited when combining numeric JSONB range comparisons (e.g., `(specs->>'wattage')::int >= 750`, `(specs->>'lengthMm')::int <= 320`), JSONB array containment (`specs @> '{"supportedSockets": ["AM5"]}'::jsonb` leveraging the `GIN` index), and facet aggregations (`GROUP BY specs->>'socket'`). Therefore, `GET /products` (when spec range/array filters are present) and `GET /products/facets` use parameterized `prisma.$queryRaw` (`Prisma.sql`) to prevent SQL injection while utilizing the `Product_specs_idx` `GIN` index at full speed.

### 7.3 Interactive PC Builder & Community (`/builds`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/builds/validate` | Public | Server-side compatibility & wattage check for a list of product IDs |
| `POST` | `/builds` | Optional Auth (Rate-Limited) | Save custom build & generate unique shareable `slug`. Guest builds (`userId = null`) force `isPublic = false` and are immutable read-only snapshots. |
| `GET` | `/builds/community` | Public | Paginated public community builds (`sort=popular\|newest\|price_asc`, `q`) *(V2)* |
| `GET` | `/builds/mine` | Auth | Current user's saved builds (private & public) |
| `GET` | `/builds/:slug` | Public | Get full build with live part prices, stock status, compatibility report, and `unavailableParts` list (flagging any archived `isActive = false` or `stock = 0` parts so the Builder UI prompts a swap) |
| `PATCH` | `/builds/:id` | Auth (Owner) | Update build parts, title, description, showcase images, or `isPublic` |
| `DELETE` | `/builds/:id` | Auth (Owner/Admin) | Delete saved build |
| `POST` | `/builds/:id/like` | Auth | Toggle upvote on a public community build *(V2)* |
| `POST` | `/builds/:id/images` | Auth (Owner, Rate-Limited) | Upload up to `3` showcase photos per build to the `builds/` storage folder *(V2)* |

### 7.4 Pre-Built Bundles (`/bundles`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/bundles` | Public | List active curated bundles (filter by `targetTier`, `featured`) |
| `GET` | `/bundles/:slug` | Public | Bundle detail with all 8 component specs, sum-of-parts savings & computed available stock |
| `POST` | `/bundles` | Admin | Create pre-built bundle (auto-validates internal part compatibility!) *(V2 UI)* |
| `PATCH` | `/bundles/:id` | Admin | Update bundle parts, price, tier, or active status *(V2 UI)* |
| `DELETE` | `/bundles/:id` | Admin | Archive/remove bundle *(V2 UI)* |

### 7.5 Reviews & Wishlist (`/reviews`, `/wishlist`) *(Milestone V2)*
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/products/:id/reviews` | Auth | Submit/update 1–5 star review (auto-sets `isVerifiedPurchase` if user has a `DELIVERED` order containing the product) |
| `DELETE` | `/reviews/:id` | Auth (Owner/Admin) | Delete review & recalculate product `averageRating` |
| `GET` | `/wishlist` | Auth | List user's wishlisted products |
| `POST` | `/wishlist/:productId` | Auth | Toggle product in user's wishlist |

### 7.6 COD Orders, Live Quote, Anti-Abuse & Admin (`/orders`, `/admin`, `/uploads`)
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/orders/quote` | Public | Re-price cart `items` + `bundles` against live DB prices, compute bundle savings & shipping fee, and flag any out-of-stock or inactive items before checkout |
| `POST` | `/orders/cod` | Optional Auth (Rate-Limited) | Place Guest or User Cash on Delivery order inside Prisma `$transaction` using `items` + `bundles` + `expectedTotalAmount` |
| `GET` | `/orders/mine` | Auth | Logged-in customer's order history |
| `GET` | `/orders/:orderNumber` | Optional Auth (Rate-Limited) | Order receipt & status timeline (authorized if logged-in owner/Admin, OR if valid `?token=<guestLookupToken>` or matching `?phone=<phone>` is supplied) |
| `PATCH` | `/orders/:id/cancel` | Optional Auth | Cancel order if still `PENDING` (authorized via owner JWT or `guestLookupToken`; restores stock automatically) |
| `GET` | `/admin/stats` | Admin | Revenue, pending COD confirmations count, order breakdown, low-stock parts (`stock <= 5`) |
| `GET` | `/admin/orders` | Admin | Filterable COD order queue (`status`, `q`, `phone`, date range) |
| `PATCH` | `/admin/orders/:id/status` | Admin | Transition COD status (`CONFIRMED`, `PACKING`, `SHIPPED`, `DELIVERED`, `CANCELLED`—restoring stock on cancel) + `adminNotes` |
| `GET` | `/uploads/config` | Admin | Report enabled upload providers (`LOCAL`, `SUPABASE`) |
| `POST` | `/uploads/image` | Admin | Upload product/bundle image via `LOCAL` (dev) or `SUPABASE` (prod) |

#### Authoritative Server-Side Checkout, Bundle Pricing & Shipping Rules (`POST /orders/cod`)
- **Request Payload**:
  ```json
  {
    "items": [{ "productId": "clx...", "quantity": 1, "sourceLabel": "Custom Build: Warm AM5" }],
    "bundles": [{ "bundleId": "clx_bundle...", "quantity": 1 }],
    "expectedTotalAmount": 1499.00,
    "shipping": {
      "recipientName": "Sami Benali",
      "phone": "+213555123456",
      "guestEmail": "sami@example.com",
      "city": "Algiers",
      "streetAddress": "14 Rue Didouche Mourad",
      "postalCode": "16000",
      "deliveryNotes": "Call 15m before arrival"
    }
  }
  ```
- **Deterministic Shipping Rule**:
  - `netMerchandiseTotal = subtotal - discountAmount`
  - `shippingFee = netMerchandiseTotal >= FREE_SHIPPING_THRESHOLD ? 0 : DEFAULT_SHIPPING_FEE` (configured in `.env`, returned identically by `POST /orders/quote` and `POST /orders/cod`).
- **Zero Trust & Concurrency-Safe Stock Transaction**:
  1. Loads all referenced individual `Product` records (`isActive = true`) using effective DB unit price (`discountPrice ?? price`) and all referenced active `PrebuiltBundle` records (`isActive = true`) with their `BundleItem -> Product` components.
  2. Computes `subtotal`, total bundle savings (`Order.discountAmount = sum((sumOfBundlePartEffectivePrices - PrebuiltBundle.bundlePrice) * bundleQty)`), `shippingFee`, and `totalAmount`.
  3. **Price-Drift Guard**: If `expectedTotalAmount` is provided and `Math.abs(computedTotal - expectedTotalAmount) > 0.01`, aborts before touching stock and returns `409 Conflict` with the fresh quote so the UI prompts the customer to confirm the updated price.
  4. **Atomic Conditional Stock Decrement** (prevents `TOCTOU` negative-stock race conditions under concurrent checkouts): Aggregates total required quantity per `productId` across standalone `items` + `bundles`, and inside `prisma.$transaction` executes:
     ```typescript
     const updated = await tx.product.updateMany({
       where: { id: productId, isActive: true, stock: { gte: requiredQty } },
       data: { stock: { decrement: requiredQty } },
     });
     if (updated.count === 0) {
       throw new AppError(409, `Insufficient stock for ${product.name}`);
     }
     ```
  5. Writes `Order` with a non-sequential alphanumeric `orderNumber` (`IBI-YYYY-XXXXXX`), `guestLookupToken`, `expiresAt = now() + 48 hours`, and `OrderItem` snapshots with `sourceLabel = "Bundle: <Bundle Name>"` for warehouse pick-lists.

#### COD Anti-Abuse & Stock Protection Rules
1. **Endpoint Rate Limiting**: `POST /api/v1/orders/cod` is protected by `express-rate-limit` (e.g., max `5` checkout attempts per `15 minutes` per IP); `GET /api/v1/orders/:orderNumber` is also rate-limited to prevent brute-force tracking lookups.
2. **Active `PENDING` Order Cap**: Before opening the stock transaction, reject with `429 Too Many Requests` if the normalized `phone` number OR client `ipAddress` already has **`>= 2` active `PENDING` orders** awaiting confirmation.
3. **48-Hour Unconfirmed Auto-Cancel**: Background job `expirePendingOrders.job.ts` runs every `15 minutes` (and can also be triggered by admin), finding all orders where `status = 'PENDING' AND expiresAt < now()`, transitioning them to `CANCELLED` (`adminNotes = 'Auto-cancelled after 48h without confirmation'`), and **atomically restoring `Product.stock`** for every `OrderItem`.

---

## 8. Frontend Pages & State Architecture

### State Management Split
1. **`useBuilderStore` (`zustand` + `localStorage` persistence)**:
   - Holds slots: `cpu`, `cpuCooler`, `motherboard`, `ram` (array up to 2 kits), `storage` (array up to 4 drives), `gpu`, `case`, `psu`.
   - Calls `evaluateBuildCompatibility()` from `@ibuildit/shared` synchronously on every slot change for **instant 0ms UI updates** on the Wattage Bar and Compatibility Banner (including 3.5" bay checks, mixed RAM warnings, `ATX 3.0` GPU cable warnings, and AIO + long GPU notes).
   - Actions: `setPart(category, product)`, `addMultiPart('STORAGE' | 'RAM', product)`, `removePart`, `loadFromBundle(bundle)`, `loadFromSavedBuild(build)`, `clearBuild()`.
2. **`useCartStore` (`zustand` + `localStorage` persistence)**:
   - Stores `{ items: CartProductItem[], bundles: CartBundleItem[] }` separately. `/cart` and `/checkout` hydrate live prices, bundle discounts, stock availability, and shipping via `POST /api/v1/orders/quote`, and submit `expectedTotalAmount` to `POST /api/v1/orders/cod`.
3. **TanStack Query (`@tanstack/react-query`)**:
   - Handles server caching, filter URL sync (`useSearchParams`), optimistic wishlist/upvote toggles, and admin table invalidation.

### Key UX Flows
- **Smart PC Builder Slot Picker**: Clicking "+ Choose Motherboard" after picking an AMD Ryzen 7 7800X3D (`AM5`) opens a slide-over drawer pre-filtered to `socket=AM5` with a visible toggle: `[x] Compatible with my CPU (AM5)`. If unchecked, incompatible parts show a clear warm-amber/coral badge explaining *why* (e.g., `LGA1700 mismatches AM5`).
- **Unavailable Parts Recovery on Saved Builds**: Opening a saved/shared `/builder/[slug]` link highlights any `unavailableParts` (archived or out of stock) with a 1-click **"Swap Compatible Replacement"** button.
- **"Customize in Builder" on Bundles**: Clicking "Customize Build" on any Pre-built PC loads its exact parts into `/builder` so customers can swap the GPU or case before buying.
- **Guest & Logged-In COD Checkout**: Guests can complete `/checkout` without creating an account; `/checkout/success/[orderNumber]?token=...` displays the 5-step progress tracker (`Order Placed` → `Phone Confirmation within 48h` → `Assembly/Packing` → `Out for Delivery` → `Paid Cash on Delivery`), a copyable guest tracking link, and `/orders/track` lets guests check status anytime via Order Number + Phone/Token.

---

## 9. Environment Variables Reference

> **Production Storage & Database Reminder**:  
> - **Database**: In local development you can use local Docker Postgres (`DATABASE_URL` = `DIRECT_URL`), or point directly to your **Supabase PostgreSQL** project (pooled URL in `DATABASE_URL` + direct port `5432` URL in `DIRECT_URL`).  
> - **Media Storage**: Never rely on `DEFAULT_UPLOAD_PROVIDER="LOCAL"` in ephemeral cloud hosting (Railway, Render, Fly.io, etc.), as container restarts erase local disk uploads. Configure your **Supabase Storage** credentials and set `DEFAULT_UPLOAD_PROVIDER="SUPABASE"` in production.

### `apps/api/.env.example`
```env
NODE_ENV=development
PORT=4000

# PostgreSQL (Local Docker OR Supabase Postgres pooled + direct URLs)
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ibuildit?schema=public"
DIRECT_URL="postgresql://postgres:postgres@localhost:5432/ibuildit?schema=public"

# Frontend CORS Origin (for direct API calls; Next.js rewrites keep browser traffic same-origin)
CORS_ORIGIN="http://localhost:3000"

# JWT Secrets
JWT_ACCESS_SECRET="replace-with-strong-access-secret-min-32-chars"
JWT_REFRESH_SECRET="replace-with-strong-refresh-secret-min-32-chars"
JWT_ACCESS_EXPIRES_IN="15m"
JWT_REFRESH_EXPIRES_IN="7d"

# Shipping & COD Anti-Abuse Settings
DEFAULT_SHIPPING_FEE=15.00
FREE_SHIPPING_THRESHOLD=500.00
COD_MAX_PENDING_PER_PHONE_OR_IP=2
COD_PENDING_EXPIRY_HOURS=48

# Media Storage:
# Use "LOCAL" for local dev only. Set to "SUPABASE" in production!
DEFAULT_UPLOAD_PROVIDER="LOCAL"
ALLOW_LOCAL_UPLOADS_IN_PROD="false"
PUBLIC_API_URL="http://localhost:4000"

# Supabase Storage Config (Required when DEFAULT_UPLOAD_PROVIDER="SUPABASE")
SUPABASE_URL=""
SUPABASE_SERVICE_ROLE_KEY=""
SUPABASE_STORAGE_BUCKET="ibuildit-media"
```

### `apps/web/.env.example`
```env
# Server-side proxy target used by next.config.ts rewrites()
API_INTERNAL_URL="http://localhost:4000"

# Browser calls stay same-origin via Next.js rewrites
NEXT_PUBLIC_API_URL="/api/v1"
NEXT_PUBLIC_SITE_NAME="I Build It"
```

---

## 10. Step-by-Step Implementation Roadmap (Milestone V1 & Milestone V2)

### How We'll Build & Learn Together
Because the AI writes 100% of the code and the goal is to **learn how a production full-stack TypeScript application is engineered**, every phase follows this 4-step rhythm:
1. **Before coding each phase**: Briefly explain *what* is being built and *why* it is structured that way (e.g., why monorepos share TypeScript packages, how HTTP-only cookie auth works, why atomic SQL updates prevent stock bugs).
2. **Build & verify**: Write the code cleanly, run automated tests/typechecks/builds, and verify everything works.
3. **Guided walkthrough & pause**: Point to the key files created, explain the core concepts in plain language, show how to test/preview it yourself, and pause for questions before starting the next phase.
4. **Model & Thinking Level Reminder**: At the end of every phase, explicitly remind you which **Model** and **Thinking Level** to switch to before saying *"Start Phase N+1"*.

### Model & Thinking Level Guide (Phases 1–10)
| Phase | Focus Area | Recommended Model & Thinking | Why |
| :--- | :--- | :--- | :--- |
| **Phase 1 (V1)** | Monorepo, Tooling & Docker Postgres | **Gemini 4 Hydrogen (Medium)** | Fast, clean scaffolding for configs, `docker-compose.yml`, and Next.js proxy. |
| **Phase 2 (V1)** | Compatibility Engine & Specs (`@ibuildit/shared`) | **Gemini 4 Carbon (High)** | Complex deterministic rules (13 errors, 7 warnings), wattage math, and thorough unit tests. |
| **Phase 3 (V1)** | Prisma Schema (`GIN`, `RefreshToken`) & Seed | **Gemini 4 Neon (Medium)** | Balanced accuracy for relational schema + seeding 45–50 realistic PC parts. |
| **Phase 4 (V1)** | Multi-Device Auth, Dual Uploads & `$queryRaw` | **Gemini 4 Carbon (Medium)** | Security-sensitive JWT rotation, RBAC, storage adapter, and raw SQL `JSONB` queries. |
| **Phase 5 (V1)** | Live Quote, Server Bundle Pricing & Atomic COD | **Gemini 4 Carbon (High)** | Highest-risk backend logic: atomic `stock >= qty` updates, price-drift guard, anti-abuse, 48h job. |
| **Phase 6 (V1)** | Warm Design System, Storefront & Catalog UI | **Gemini 4 Neon (Medium)** | Strong UI/UX polish for Light/Dark warm themes, Mega-Menu, and dynamic facet filters. |
| **Phase 7 (V1)** | 8-Slot PC Builder, Cart & Guest/User Checkout | **Gemini 4 Carbon (Medium)** | Stateful interactive configurator (`useBuilderStore`), live compatibility drawer, and checkout sync. |
| **Phase 8 (V1)** | Admin Dashboard (KPIs, Products, COD Orders) | **Gemini 4 Neon (Medium)** | Structured CRUD forms, `DualImageUploader`, and order status fulfillment board. |
| **Phase 9 (V2)** | Admin Bundles Composer, Wishlist & Reviews | **Gemini 4 Neon (Medium)** | Visual bundle builder, optimistic wishlist toggles, and verified buyer review logic. |
| **Phase 10 (V2)** | Community Showcase, Upvotes & Final QA | **Gemini 4 Neon (Medium)** *(or **Carbon (Medium)** for QA)* | Gallery, build photo uploads, SEO `generateMetadata`, and full monorepo build verification. |

To ship a rock-solid e-commerce store and PC Builder quickly before layering social & secondary features, the 10 implementation phases are grouped into **Milestone V1 (Core Launch — Phases 1–8)** and **Milestone V2 (Growth & Community — Phases 9–10)**.

---

### Milestone V1 — Core Launch (Phases 1–8)
*Scope: Monorepo, Shared Compatibility Engine, Docker PostgreSQL 16 (dev) / Supabase (prod) + JSONB GIN + Seed, Multi-Device Auth, Dual Uploads (Local/Supabase Storage), Hardware Catalog, 8-Slot PC Builder, Cart + Live Quote, Guest/User COD Checkout + Anti-Abuse, and Admin Products + COD Orders.*

#### Phase 1 (V1): Monorepo, Workspace Tooling & Docker PostgreSQL Setup
**Recommended Model & Thinking**: `Gemini 4 Hydrogen (Medium)`  
**Goal**: Scaffold a clean, type-safe `pnpm` monorepo with shared TypeScript configs, Next.js same-origin proxy, and local **Docker PostgreSQL 16**.
- [x] Verify local tooling (`node`, `pnpm`, `docker`) and create `package.json`, `pnpm-workspace.yaml`, `.gitignore`, `tsconfig.base.json`, and `docker-compose.yml` (PostgreSQL 16 with persistent volume).
- [x] Initialize `packages/shared` (`@ibuildit/shared`) with TypeScript build & `vitest`.
- [x] Initialize `apps/api` (`@ibuildit/api`) with Express, TypeScript (`tsx` watch mode), CORS, Helmet, Cookie-Parser, and `/api/v1/health` endpoint.
- [x] Initialize `apps/web` (`@ibuildit/web`) with Next.js App Router, TypeScript, Tailwind CSS, `@ibuildit/shared` link, and `next.config.ts` `rewrites()` proxying `/api/v1/*` and `/uploads/*` to `API_INTERNAL_URL`.
- **Verification**:
  - `pnpm install` succeeds cleanly.
  - `docker compose up -d` starts the local PostgreSQL 16 container cleanly.
  - `pnpm dev` runs both `apps/api` and `apps/web`, and `http://localhost:3000/api/v1/health` returns `200 OK` via the Next.js proxy.

#### Phase 2 (V1): Shared Hardware Schemas & Expanded Compatibility Engine (`@ibuildit/shared`)
**Recommended Model & Thinking**: `Gemini 4 Carbon (High)`  
**Goal**: Build and unit-test all 8 PC part spec schemas, DTOs, compatibility rules, and wattage math.
- [x] Implement `categories.ts` (`HardwareCategory` enum, display names, builder slot metadata).
- [x] Implement `specs.schemas.ts` with strict Zod schemas for `CPU`, `CPU_COOLER`, `MOTHERBOARD`, `RAM`, `STORAGE`, `GPU`, `CASE` (including `driveBays35`), and `PSU` (including `atx3Ready`).
- [x] Implement `compatibility.ts`:
  - Hard `ERROR` rules: Socket, DDR type, RAM slots/max capacity, motherboard/case form factor, GPU length, cooler height/radiator size (`cooler.specs.coolerType`), M.2/SATA port counts, **3.5" `HDD_35` count vs `driveBays35`**, PSU form factor, and insufficient PSU wattage.
  - `WARNING` rules: Missing cooler, cooler TDP headroom, missing GPU/iGPU, tight PSU headroom, **high-wattage NVIDIA GPU on `atx3Ready === false` PSU**, **mismatched multi-kit RAM `speedMhz` / `casLatency`**, and **AIO radiator + long GPU front-mount clearance**.
  - System wattage estimator + recommended PSU calculator + `isCandidateCompatibleWithBuild()`.
- [x] Implement `dto.schemas.ts` including Cart Quote and Guest/User COD checkout payloads (`items` + `bundles` + `expectedTotalAmount`).
- [x] Write `vitest` unit tests covering every `ERROR` and `WARNING` rule.
- **Verification**:
  - `pnpm --filter @ibuildit/shared test` passes 100% of compatibility and wattage test cases.

#### Phase 3 (V1): Prisma Schema (`directUrl`, `JSONB` GIN, `RefreshToken`, Guest Orders) & Hardware Seed
**Recommended Model & Thinking**: `Gemini 4 Neon (Medium)`  
**Goal**: Create the PostgreSQL tables with GIN indexing and populate realistic PC hardware across all 8 categories.
- [x] Create `apps/api/prisma/schema.prisma` with `directUrl`, `StorageProvider` (`LOCAL`, `SUPABASE`, `EXTERNAL_URL`), `RefreshToken` (`tokenHash`), `Product.specs` (`Json @db.JsonB` + `@@index([specs], type: Gin)`), and nullable `Order.userId` + `guestLookupToken` + `expiresAt`.
- [x] Run initial Prisma migration (`pnpm --filter @ibuildit/api prisma migrate dev --name init`) and verify the PostgreSQL `GIN` index is created.
- [x] Build `apps/api/prisma/seed.ts` containing:
  - 1 Admin (`admin@ibuildit.com`) & 2 Demo Customers (`builder@ibuildit.com`).
  - **45–50 real-world PC components** across AM5, AM4, and LGA1700 ecosystems (including `driveBays35` on all cases and `atx3Ready` on PSUs).
  - **4 Curated Pre-Built Bundles** & sample builds.
- **Verification**:
  - `pnpm --filter @ibuildit/api db:seed` completes without errors; every seeded product passes `@ibuildit/shared` Zod spec validation.

#### Phase 4 (V1): Backend Core — Multi-Device Auth, Dual Local/Supabase Storage & `JSONB` Catalog API
**Recommended Model & Thinking**: `Gemini 4 Carbon (Medium)`  
**Goal**: Deliver multi-device session auth, dev/prod media storage, and high-speed `JSONB` hardware filtering.
- [x] Implement centralized error handling (`AppError`), Zod validation middleware, rate-limiting middleware, and JWT cookie auth (`requireAuth`, `optionalAuth`, `requireAdmin`).
- [x] Build `/api/v1/auth/*` using hashed `RefreshToken` rows (`tokenHash`, `userAgent`, `ipAddress`, rotation on `/refresh`, single-device `/logout` & all-device `/logout-all`).
- [x] Build Admin-only `/api/v1/uploads/*` with `MediaStorageService` (`LOCAL` for dev, **Supabase Storage** bucket `ibuildit-media` via `@supabase/supabase-js` for prod, `EXTERNAL_URL`, plus production guard when `ALLOW_LOCAL_UPLOADS_IN_PROD=false`).
- [x] Build `/api/v1/products/*`:
  - Search, brand/price filters, sort options, and parameterized `prisma.$queryRaw` (`Prisma.sql`) queries leveraging the `GIN` index for complex `JSONB` range/array filters (`minWattage`, `maxLengthMm`, `supportedSockets`, `socket`, `memoryType`) and `/products/facets`.
  - Admin product CRUD validating category `specs` via `@ibuildit/shared` and soft-archiving referenced products on delete.
- **Verification**:
  - Multi-device login works simultaneously across two sessions without invalidating the other; Admin upload works to `LOCAL` (and `SUPABASE` when configured); `$queryRaw` spec filters and `/products/facets` return accurate results cleanly.

#### Phase 5 (V1): Backend Commerce — Builder Save, Live Quote, Server Bundle Pricing & Protected COD Orders
**Recommended Model & Thinking**: `Gemini 4 Carbon (High)`  
**Goal**: Complete build validation/saving, live cart quoting, authoritative bundle pricing, atomic Guest/User COD checkout, and COD anti-abuse protections.
- [x] Build `/api/v1/builds` (validate, rate-limited save with shareable `slug` where guest builds enforce `isPublic = false`, list `/builds/mine`, fetch `/builds/:slug` with `unavailableParts` detection).
- [x] Build public `/api/v1/bundles` & `/bundles/:slug` read endpoints (so curated bundles work at launch and in checkout).
- [x] Build `/api/v1/orders/quote` & `/api/v1/orders/cod` (`Optional Auth`) + anti-spam rules:
  - Rate-limit `POST /orders/cod` and `GET /orders/:orderNumber`, enforce max `2` active `PENDING` orders per `phone` or `ipAddress`, generate non-sequential `IBI-YYYY-XXXXXX` order numbers, and set `expiresAt = now() + 48h`.
  - Inside `prisma.$transaction`: compute authoritative DB prices, bundle discounts, and `shippingFee`; verify `expectedTotalAmount` (`409` on drift); perform atomic conditional `updateMany` (`stock >= qty`) for all standalone + bundle parts; write `OrderItem` snapshots with `sourceLabel`; generate `guestLookupToken`.
  - Support `GET /orders/:orderNumber` & `PATCH /orders/:id/cancel` for both logged-in owners and guests presenting `guestLookupToken` / `phone`.
  - Implement `expirePendingOrders.job.ts` to auto-cancel unconfirmed `PENDING` orders older than 48h and restore stock.
- [x] Build `/api/v1/admin/stats` & `/api/v1/admin/orders` status management (`CONFIRMED` → `PACKING` → `SHIPPED` → `DELIVERED` / `CANCELLED` with stock restoration).
- **Verification**:
  - Concurrent COD checkouts for the last item in stock never produce negative stock; price-drift returns `409`; 3rd `PENDING` order from same phone/IP is blocked (`429`); expired/cancelled orders restore part stock cleanly.

#### Phase 6 (V1): Frontend Foundation, Warm Design System & Storefront Catalog (`apps/web`)
**Recommended Model & Thinking**: `Gemini 4 Neon (Medium)`  
**Goal**: Establish the warm Light/Dark visual identity, same-origin API client + SSR cookie forwarding, auth pages, and filterable hardware catalog.
- [x] Configure Google Fonts (`Plus Jakarta Sans`, `DM Sans`, `JetBrains Mono`), Warm Light/Dark CSS tokens, UI primitives, `api-client.ts` (same-origin `/api/v1` + SSR `cookies()` helper), `useCartStore` (`items` + `bundles`), and `useBuilderStore`.
- [x] Build Storefront Header (Category Mega-Menu, Search Modal, Builder wattage/price pill, Cart Drawer, Theme Toggle), Footer, `/login`, and `/register`.
- [x] Build Landing Page (`/`), Hardware Catalog (`/products` with dynamic facet sidebar), and Product Detail Page (`/products/[slug]` with specs table, "Add to Cart", and "+ Add to PC Builder").
- **Verification**:
  - Light/Dark warm themes toggle cleanly; filtering `/products?category=PSU&minWattage=750` updates results & URL seamlessly; HTTP-only auth cookies work identically in CSR and SSR.

#### Phase 7 (V1): Interactive 8-Slot PC Builder, Cart & Guest/User COD Checkout
**Recommended Model & Thinking**: `Gemini 4 Carbon (Medium)`  
**Goal**: Launch the end-to-end custom PC building and Guest/Registered COD purchase experience.
- [x] Build `/builder` & `/builder/[slug]`:
  - 8-Slot configurator (including multi-RAM & multi-Storage slots), Smart Part Picker Drawer with **"Compatible Parts Only"** toggle, live **Wattage Meter**, Compatibility `ERROR`/`WARNING` breakdown banner, unavailable-part swap prompts on saved builds, Save/Share link, and **"Add Full Build to Cart"**.
- [x] Build `/bundles` & `/bundles/[slug]` storefront views ("Add Bundle to Cart" + "Customize in PC Builder").
- [x] Build `/cart` & `/checkout` backed by `POST /orders/quote` (live prices, bundle discounts, shipping, price-change banner, works for both Guests and Logged-In Customers), `/checkout/success/[orderNumber]` (with guest magic tracking link & 48h confirmation notice), `/orders/track`, and `/account` (`My Orders`, `My Saved Builds`, `Profile & Sessions`).
- **Verification**:
  - Both a Guest and a Registered Customer can configure an 8-part PC (or pick a bundle), see live quoted shipping/bundle totals, place a COD order, and track its status live.

#### Phase 8 (V1): Admin Dashboard Core (KPIs, Products CRUD & COD Order Fulfillment)
**Recommended Model & Thinking**: `Gemini 4 Neon (Medium)`  
**Goal**: Equip store admins to manage hardware inventory, upload images (Local or Supabase Storage), and confirm/fulfill COD orders for V1 launch.
- [x] Build protected `/admin` layout (`role === 'ADMIN'` guard) and KPI Overview (`/admin` revenue, pending COD confirmations, low-stock table).
- [x] Build `/admin/products` list + Create/Edit Product form with dynamic category spec inputs (`driveBays35`, `atx3Ready`, etc.) and **DualImageUploader** (`Local [Dev]`, `Supabase Storage [Prod]`, or `External URL`).
- [x] Build `/admin/orders` fulfillment queue (filter by status/phone, inspect items & `sourceLabel` pick-list, add `adminNotes`, transition `PENDING` → `CONFIRMED` → `DELIVERED` / `CANCELLED`).
- **Verification (Milestone V1 Sign-Off)**:
  - Run `pnpm -r typecheck`, `pnpm -r test`, and `pnpm -r build`. Core store, 8-slot builder, guest/user COD checkout, and admin fulfillment are 100% operational.

---

### Milestone V2 — Growth, Bundles Composer & Community (Phases 9–10)
*Scope: Visual Admin Bundles Composer, Community Build Showcase, Rate-Limited Build Photo Uploads & Upvotes, Customer Wishlist, Verified Buyer Reviews, and SEO/Performance Polish.*

#### Phase 9 (V2): Admin Bundles Composer, Wishlist & Verified Buyer Reviews
**Recommended Model & Thinking**: `Gemini 4 Neon (Medium)`  
**Goal**: Empower admins to compose discounted bundles visually and add social proof + wishlists to products.
- [x] Build `/api/v1/bundles` Admin CRUD endpoints + `/admin/bundles` visual composer with live `@ibuildit/shared` compatibility validation and sum-of-parts vs `bundlePrice` margin preview.
- [x] Build `/api/v1/wishlist/*` endpoints, optimistic heart toggles on `ProductCard` / Product Detail, and `/account/wishlist` page.
- [x] Build `/api/v1/products/:id/reviews` & `DELETE /reviews/:id` (automatically marking `isVerifiedPurchase = true` when the user has a `DELIVERED` order containing that `productId` and recalculating `Product.averageRating` & `reviewCount`), plus the interactive review section on `/products/[slug]`.
- **Verification**:
  - Admin creates a new discounted bundle in `/admin/bundles`; customer wishlists parts and posts a `Verified Purchase` review on a delivered component.

#### Phase 10 (V2): Community Build Showcase, Upvotes & Final Production Polish
**Recommended Model & Thinking**: `Gemini 4 Neon (Medium)` *(switch to `Gemini 4 Carbon (Medium)` for final full-repo QA)*  
**Goal**: Launch the public community rig gallery and finalize SEO, metadata, and production readiness.
- [x] Build `/api/v1/builds/community`, `POST /api/v1/builds/:id/like`, and rate-limited `POST /api/v1/builds/:id/images` (max `3` photos per build uploaded to the `builds/` folder).
- [x] Build `/community` gallery (filter by budget/CPU/GPU, sort by Popular/Newest) and `/community/[slug]` detail page (build photos, warm spec breakdown, live pricing, upvote button, and **"Clone to My Builder"**).
- [x] Add "Publish to Community" toggle & build photo uploader inside `/account/builds`.
- [x] Final V2 Polish & Production Readiness:
  - Add dynamic OpenGraph / SEO metadata (`generateMetadata`) across `/products/[slug]`, `/bundles/[slug]`, `/builder/[slug]`, and `/community/[slug]`.
  - Verify `DEFAULT_UPLOAD_PROVIDER="SUPABASE"` + Supabase Postgres `DATABASE_URL` / `DIRECT_URL` workflow and run full monorepo `typecheck`, `lint`, `test`, and `build`.
- **Verification (Milestone V2 Sign-Off)**:
  - Builder publishes a saved build with photos to `/community`, another user upvotes and clones it into `/builder`, and all automated checks pass cleanly.
