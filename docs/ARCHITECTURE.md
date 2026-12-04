# BUTIK PUTRI — System Architecture & Integration Guide

## 1. Database Schema Overview

Defined in `backend/prisma/schema.prisma` using MySQL and `DECIMAL(12, 2)` for all monetary fields:

- **Identity & Access:** `User`, `UserProfile`, `RefreshToken`, `PasswordResetToken`, `Address`
- **Catalog & Inventory:** `Category`, `Product`, `ProductImage`, `ProductVariant`, `InventoryMovement`
- **Shopping & Orders:** `Cart`, `CartItem`, `Wishlist`, `WishlistItem`, `Voucher`, `VoucherUsage`, `Order`, `OrderItem`, `Payment`, `Shipment`
- **Engagement & Governance:** `Review`, `ReviewImage`, `Notification`, `StoreSetting`, `AuditLog`

Historical order integrity is preserved by snapshotting product name, variant size, color, SKU, and unit price on `OrderItem` at checkout time.

---

## 2. API Endpoint Groups

- **Auth (`/api/auth`):** `POST /google`, `POST /refresh`, `POST /logout`, `GET /me` (Google Sign-In only; Email/Password and registration endpoints are disabled)
- **Catalog (`/api/categories`, `/api/products`):** Public listing/filtering/sorting/pagination + Admin CRUD
- **Cart & Wishlist (`/api/cart`, `/api/wishlist`):** Authenticated customer cart & saved items
- **Orders (`/api/orders`):** `POST /checkout`, `GET /`, `GET /:id`, `POST /:id/cancel`, `PATCH /:id/status` (Admin)
- **Shipping (`/api/shipments`):** `GET /:orderId`, `PATCH /admin/:id`
- **Vouchers (`/api/vouchers`):** `GET /`, `GET /admin/all`, `POST /`, `PATCH /:id`
- **Reviews (`/api/reviews`):** `GET /public/featured`, `GET /product/:productId`, `POST /`, `GET /admin/all`, `PATCH /admin/:id`, `DELETE /admin/:id`
- **Notifications (`/api/notifications`):** `GET /`, `PATCH /:id/read`, `POST /admin/broadcast`
- **Customer (`/api/customer`):** `PATCH /profile`, `PATCH /password`, `GET|POST|PATCH|DELETE /addresses`
- **Admin (`/api/admin`):** `GET /dashboard`, `GET /reports`, `GET /customers`, `GET /customers/:id`, `PATCH /customers/:id/status`, `GET /inventory`, `POST /inventory/adjust`, `GET /audit-logs`, `POST /orders/expire-stale`
- **Settings (`/api/settings`):** `GET /`, `PATCH /` (Admin)
- **Uploads (`/api/uploads`):** `POST /avatar`, `POST /admin` (Cloudinary)

---

## 3. Stock Reservation & Order Lifecycle

1. **Checkout (`PENDING_PAYMENT`):**
   - Inside a Prisma transaction, `ProductVariant` rows are locked with `SELECT ... FOR UPDATE` in deterministic order.
   - Available stock (`stock - reservedStock`) is verified.
   - `reservedStock` is incremented, and an `InventoryMovement` (`RESERVED`) record is written.
   - `Order` is created with `reservationExpiresAt = now + defaultReservationHours` (default 24h) and `Payment.status = UNAVAILABLE`.
2. **Expiration (`EXPIRED`):**
   - A background sweeper (every 5 minutes) and an admin trigger (`POST /api/admin/orders/expire-stale`) release `reservedStock` for expired `PENDING_PAYMENT` orders, record `InventoryMovement` (`RELEASED`), and notify customers.
3. **Unpaid Order Guard:**
   - Orders cannot transition to `PROCESSING`, `PACKED`, `SHIPPED`, or `COMPLETED`, and shipments cannot move past `NOT_SHIPPED`, unless `order.paidAt` is set and `payment.status === 'PAID'`.

---

## 4. Future Payment Gateway Integration

1. Add a payment adapter module in `backend/src/services/payment.service.ts` (e.g., Midtrans or Xendit).
2. Add a webhook endpoint (`POST /api/payments/webhook`) that verifies the provider signature.
3. On verified `PAID` webhook inside a transaction:
   - Update `Payment.status = PAID`, `Order.paidAt = now()`, `Order.status = PROCESSING`.
   - Convert `variant.reservedStock` into sold stock (`stock -= qty`, `reservedStock -= qty`, `product.soldCount += qty`) and log `InventoryMovement` (`SOLD`).

---

## 5. Future AI Virtual Try-On Integration

The product detail page includes a modular "AI Virtual Try-On — Coming Soon" placeholder (`frontend/src/app/products/[slug]/page.tsx`). When activated in the future:
- Add a dedicated `VirtualTryOnSession` model (supporting both temporary and user-saved results with explicit consent and retention policies).
- Route image uploads through a dedicated backend service with MIME/size validation and user-consent checks before calling the chosen VTO model API.
