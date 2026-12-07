# BUTIK PUTRI — Modest Women's Fashion Boutique E-Commerce Platform

A full-stack e-commerce platform for **BUTIK PUTRI**, featuring a curated modest women's clothing catalog, **Dual Authentication** (Email/Password + Google Sign-In), **Midtrans Snap** payment gateway integration, **Free AI Virtual Try-On** (**Hugging Face IDM-VTON** + client-side **MediaPipe Real-Time AR**), **Dark/Light Theme**, and **Indonesian/English** localization.

---

## Technology Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, MediaPipe Pose (`@mediapipe/tasks-vision`)
- **Backend:** Node.js, Express.js, TypeScript, Zod, Helmet, CORS, Express Rate Limit
- **Database:** MySQL 8+ / TiDB Cloud with Prisma ORM
- **Authentication:** Dual Auth — Email/Password (`bcryptjs`) + Google Sign-In (`google-auth-library`) with explicit Google account linking, HTTP-only JWT Access & Refresh Tokens, and Role-Based Access Control (`CUSTOMER` / `ADMIN`)
- **Payment Gateway:** Midtrans Snap API + SHA-512 Webhook Verification (`PENDING_PAYMENT` -> `PROCESSING`)
- **Virtual Try-On (Free):**
  - **AI Image Try-On:** Hugging Face `yisol/IDM-VTON` via `@gradio/client` (no paid API key or local GPU required)
  - **Real-Time AR Preview:** 100% client-side MediaPipe Pose Landmarker + HTML5 Canvas live camera overlay
- **Image Storage:** Local catalog assets (`frontend/public/images/products/`) + optional Cloudinary for admin uploads

---

## Core Features

- **Modest Women's Fashion Catalog:** 4 curated categories (*Kemeja Wanita*, *Tunik & Blus Sopan*, *Gamis & Maxi Dress*, *Outer & Blazer Panjang*) with studio hanger catalog images in `frontend/public/images/products/`.
- **3-Mode Virtual Try-On (`VirtualTryOnModal`):**
  1. **Upload Photo:** Upload JPG/JPEG/PNG (up to 7 MB) and generate an AI try-on result via `yisol/IDM-VTON`.
  2. **Camera Photo:** Capture a still photo directly from the browser webcam (`getUserMedia`) for AI try-on.
  3. **Real-Time AR:** 100% free client-side live garment overlay using `@mediapipe/tasks-vision` Pose Landmarker + HTML5 Canvas with **Capture Snapshot**.
- **Midtrans Snap Checkout & Webhook:** Creates Snap payment tokens, opens the Midtrans Snap popup, and verifies SHA-512 webhook notifications before moving orders from `PENDING_PAYMENT` to `PROCESSING`.
- **Dual Auth & Storefront Experience:** Email/Password + Google Sign-In, Dark/Light theme switcher, Indonesian/English (`id`/`en`) i18n, Cart, Wishlist, Vouchers, Customer & Admin Dashboards, and WhatsApp Concierge.

---

## Project Structure

```
butik-putri/
├── frontend/                  # Next.js boutique storefront & dashboards
│   ├── public/images/products/# Studio hanger product catalog images
│   ├── src/app/               # App Router pages (public, /payment, /dashboard, /admin)
│   ├── src/components/        # Reusable UI components & VirtualTryOnModal
│   ├── src/context/           # Auth, Theme, Language & Store settings context
│   ├── src/lib/               # API client & formatters
│   ├── src/messages/          # Indonesian (id.json) & English (en.json) translations
│   └── src/types/             # Shared TypeScript interfaces
├── backend/                   # Express REST API & Prisma ORM
│   ├── prisma/                # schema.prisma & seed.ts
│   ├── src/config/            # Env, database, Cloudinary
│   ├── src/controllers/       # Request handlers
│   ├── src/middlewares/       # Auth, RBAC, Zod validation, Multer upload, errors
│   ├── src/routes/            # Modular REST route groups (incl. /payments, /vto)
│   ├── src/services/          # Business logic, Midtrans Snap, IDM-VTON & DB transactions
│   ├── src/utils/             # JWT, audit logger, email, response helpers
│   ├── src/validators/        # Zod request schemas
│   └── tests/                 # Vitest + Supertest suite
├── docs/                      # Architecture & integration documentation
└── README.md
```

---

## Prerequisites

- **Node.js** 20+ (LTS)
- **MySQL** 8.0+ (or **TiDB Cloud** Serverless Free Tier)
- **Midtrans Sandbox** account (Server Key & Client Key for Snap payments)
- **Google OAuth Client ID** (optional; required only for Google Sign-In)
- **Cloudinary** account (optional; required only for admin image uploads)

---

## Setup & Installation

### 1. Configure Environment Variables

Copy the example environment files:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Update `backend/.env` with:
- `DATABASE_URL` (MySQL connection string)
- `JWT_SECRET` & `JWT_REFRESH_SECRET`
- `ADMIN_EMAIL` & `ADMIN_PASSWORD` (for initial admin seeding)
- `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION=false`
- Optional: `GOOGLE_CLIENT_ID`, `HF_TOKEN`, Cloudinary & SMTP credentials

Update `frontend/.env.local` with:
- `NEXT_PUBLIC_API_URL=http://localhost:4000/api`
- `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`
- `NEXT_PUBLIC_MIDTRANS_SNAP_URL=https://app.sandbox.midtrans.com/snap/snap.js`
- Optional: `NEXT_PUBLIC_GOOGLE_CLIENT_ID`

### 2. MySQL Database & Prisma Setup

Create the MySQL database:

```sql
CREATE DATABASE butik_putri CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Install backend dependencies, run migrations, and seed the database:

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run prisma:seed
```

### 3. Install Frontend Dependencies

```bash
cd ../frontend
npm install
```

---

## Running the Application

### Development

Start the backend API (`http://localhost:4000`):

```bash
cd backend
npm run dev
```

Start the frontend (`http://localhost:3000`):

```bash
cd frontend
npm run dev
```

### Production Build

Backend:
```bash
cd backend
npm run build
npm start
```

Frontend:
```bash
cd frontend
npm run build
npm start
```

---

## Running Tests

```bash
cd backend
npm test
```

---

## Free Cloud Deployment Guide (Recommended)

Because this app runs a **Node.js/Express** backend and **Next.js** frontend (which PHP-only shared hosts like InfinityFree do not support), you can deploy it **100% free** using:

1. **Database (TiDB Cloud Serverless Free):** Create a MySQL-compatible cluster, copy the `DATABASE_URL`, and run `npm run prisma:migrate:deploy && npm run prisma:seed`.
2. **Backend (Render Free Web Service):**
   - **Root Directory:** `backend`
   - **Build Command:** `npm install && npm run prisma:generate && npm run build`
   - **Start Command:** `npm start`
3. **Frontend (Vercel Hobby / Netlify Starter):**
   - **Root Directory:** `frontend`
   - Set `NEXT_PUBLIC_API_URL` to your Render backend URL + `/api`.

---

## Key Policies & Architecture Notes

- **Payment Gateway (Midtrans Snap):** Integrated via `POST /api/payments/midtrans/snap` and `POST /api/payments/midtrans/webhook` with SHA-512 signature verification. When Midtrans confirms payment (`settlement`/`capture`), reserved stock is atomically converted to sold stock and the order moves from `PENDING_PAYMENT` to `PROCESSING`.
- **AI Virtual Try-On (VTO) & Real-Time AR:**
  - **AI Try-On** uses **Hugging Face IDM-VTON** (`yisol/IDM-VTON` via `@gradio/client`), working both locally and in production with zero API billing. Supports photo upload (JPG/JPEG/PNG up to 7 MB) and browser camera capture. Personal photos are processed in memory with explicit user consent and never stored in the database or Cloudinary.
  - **Real-Time AR** runs 100% in the browser via MediaPipe Pose Landmarker + HTML5 Canvas.
- **Security:** Public registration always assigns `CUSTOMER`. The `ADMIN` account is created via `prisma/seed.ts`.

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for detailed database and API documentation.
