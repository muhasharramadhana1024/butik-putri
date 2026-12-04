# BUTIK PUTRI — Women's Fashion Boutique E-Commerce Platform

A full-stack, production-oriented e-commerce platform for **BUTIK PUTRI**, built with **Next.js**, **TypeScript**, **Tailwind CSS**, **Express.js**, **Prisma ORM**, and **MySQL**.

---

## Technology Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons
- **Backend:** Node.js, Express.js, TypeScript, Zod, Helmet, CORS, Express Rate Limit
- **Database:** MySQL 8+ with Prisma ORM
- **Authentication:** Google Sign-In exclusively (`google-auth-library` ID Token verification), HTTP-only JWT Access & Refresh Tokens, Role-Based Access Control (`CUSTOMER` / `ADMIN`)
- **Image Storage:** Cloudinary (URLs & metadata stored in MySQL)

---

## Project Structure

```
butik-putri/
├── frontend/              # Next.js boutique storefront & dashboards
│   ├── src/app/           # App Router pages (public, /dashboard, /admin)
│   ├── src/components/    # Reusable UI components
│   ├── src/context/       # Auth & store settings context
│   ├── src/lib/           # API client & formatters
│   └── src/types/         # Shared TypeScript interfaces
├── backend/               # Express REST API & Prisma ORM
│   ├── prisma/            # schema.prisma & seed.ts
│   ├── src/config/        # Env, database, Cloudinary
│   ├── src/controllers/   # Request handlers
│   ├── src/middlewares/   # Auth, RBAC, Zod validation, Multer upload, errors
│   ├── src/routes/        # Modular REST route groups
│   ├── src/services/      # Business logic & DB transactions
│   ├── src/utils/         # JWT, audit logger, email, response helpers
│   ├── src/validators/    # Zod request schemas
│   └── tests/             # Vitest + Supertest suite
├── docs/                  # Architecture & integration documentation
└── README.md
```

---

## Prerequisites

- **Node.js** 20+ (LTS)
- **MySQL** 8.0+
- **Cloudinary** account (optional for local dev; required for image uploads)
- **Google OAuth Client ID** (optional; required for Google Sign-In)

---

## Setup & Installation

### 1. Google Cloud Console Setup (Required for Authentication)

Both customers and administrators authenticate exclusively with **Google Sign-In**:

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. Go to **APIs & Services → OAuth consent screen**, configure your app name (**BUTIK PUTRI**), support email, and scopes (`openid`, `email`, `profile`).
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
4. Choose **Web application**:
   - **Authorized JavaScript origins:** `http://localhost:3000` (and your production domain)
   - **Authorized redirect URIs:** `http://localhost:3000`
5. Copy the **Client ID** into:
   - `backend/.env` as `GOOGLE_CLIENT_ID`
   - `frontend/.env.local` as `NEXT_PUBLIC_GOOGLE_CLIENT_ID`
6. Set `ADMIN_EMAIL` (and optionally `ADMIN_GOOGLE_ID`) in `backend/.env` to the Google email of the authorized administrator before running `npm run prisma:seed`.

### 2. Configure Environment Variables

Copy the example environment files:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

Update `backend/.env` with your MySQL connection string (`DATABASE_URL`), strong random JWT secrets, admin seed credentials (`ADMIN_EMAIL`, `ADMIN_PASSWORD`), and optional Google/Cloudinary keys.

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

## Key Policies & Architecture Notes

- **Payment Gateway Pending:** All payment methods are intentionally **inactive**. Checkout creates orders in `PENDING_PAYMENT` status, reserves variant stock for 24 hours (configurable in Admin Settings), and displays a clear notice. Unpaid orders cannot move into fulfillment or shipping.
- **AI Virtual Try-On (VTO):** Powered by open-source **FASHN VTON v1.5** (`https://github.com/fashn-AI/fashn-vton-1.5`) running via a local Python FastAPI microservice (`vto-service/`), supporting device photo upload (JPG/JPEG/PNG up to 7 MB) and browser still-photo camera capture (`getUserMedia`). Personal photos are processed temporarily in memory with explicit user consent and never saved to the database or Cloudinary.
- **WhatsApp Concierge:** Integrated via WhatsApp Click-to-Chat links (`https://wa.me/...`).
- **Security:** Public registration always assigns `CUSTOMER`. The single `ADMIN` account is created exclusively via `prisma/seed.ts`.

### FASHN VTON v1.5 Local Service Setup

Requires **Python 3.10+** and **Git** (NVIDIA GPU with 8–12 GB VRAM recommended; CPU also supported):

```powershell
cd vto-service
.\setup.ps1
.\.venv\Scripts\uvicorn app:app --host 127.0.0.1 --port 8001
```

Ensure `FASHN_VTO_URL="http://127.0.0.1:8001"` is set in `backend/.env`.

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) for detailed database, API, and future integration documentation.
