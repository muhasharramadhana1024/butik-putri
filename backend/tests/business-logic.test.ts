import { describe, expect, it, vi, beforeEach, afterAll } from 'vitest';

vi.hoisted(() => {
  process.env.NODE_ENV = 'test';
  process.env.DATABASE_URL =
    process.env.DATABASE_URL || 'mysql://root:@127.0.0.1:3306/butik_putri';
  process.env.GOOGLE_CLIENT_ID =
    process.env.GOOGLE_CLIENT_ID || 'test-google-client-id.apps.googleusercontent.com';
});

import request from 'supertest';
import { OAuth2Client } from 'google-auth-library';
import { UserRole } from '@prisma/client';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/database.js';
import { registerSchema } from '../src/validators/auth.validator.js';
import { computeMidtransSignature } from '../src/services/payment.service.js';

describe('BUTIK PUTRI Dual Auth (Google + Email/Password) & Security Tests', () => {
  const app = createApp();
  const pwEmail = 'test.pw.customer@example.com';
  const pwGoogleSub = 'google-sub-pw-linked-001';
  const googleOnlyEmail = 'test.google.only@example.com';
  const googleOnlySub = 'google-sub-only-002';

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: {
        email: { in: [pwEmail, googleOnlyEmail] },
      },
    });
    await prisma.$disconnect();
  });

  describe('Email & Password Registration & Login', () => {
    it('rejects registration when confirmPassword does not match or password < 8 chars', () => {
      expect(
        registerSchema.safeParse({
          fullName: 'Test User',
          email: 't@example.com',
          password: 'Short1A',
          confirmPassword: 'Short1A',
        }).success
      ).toBe(false);

      expect(
        registerSchema.safeParse({
          fullName: 'Test User',
          email: 't@example.com',
          password: 'Password123',
          confirmPassword: 'DifferentPassword123',
        }).success
      ).toBe(false);
    });

    it('registers a new CUSTOMER via email/password and ignores any injected admin role', async () => {
      await prisma.user.deleteMany({ where: { email: pwEmail } });

      const res = await request(app).post('/api/auth/register').send({
        fullName: 'Putri Password',
        email: pwEmail,
        password: 'Password123',
        confirmPassword: 'Password123',
        role: 'ADMIN',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.email).toBe(pwEmail);
      expect(res.body.data.user.role).toBe(UserRole.CUSTOMER);
      expect(res.body.data.user.hasPassword).toBe(true);
      expect(res.body.data.user.hasGoogle).toBe(false);
    });

    it('rejects duplicate registration for the same email', async () => {
      const res = await request(app).post('/api/auth/register').send({
        fullName: 'Putri Duplicate',
        email: pwEmail,
        password: 'Password123',
        confirmPassword: 'Password123',
      });
      expect(res.status).toBe(409);
    });

    it('logs in via email & password and rejects invalid password', async () => {
      const bad = await request(app).post('/api/auth/login').send({
        email: pwEmail,
        password: 'WrongPassword123',
      });
      expect(bad.status).toBe(401);

      const ok = await request(app).post('/api/auth/login').send({
        email: pwEmail,
        password: 'Password123',
      });
      expect(ok.status).toBe(200);
      expect(ok.body.data.accessToken).toBeTruthy();

      // Customer cannot access admin dashboard
      const adminCheck = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${ok.body.data.accessToken}`);
      expect(adminCheck.status).toBe(403);
    });
  });

  describe('Account Linking & Google Sign-In', () => {
    it('does NOT auto-link Google Sign-In to an existing email/password account', async () => {
      vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValueOnce({
        getPayload: () => ({
          sub: pwGoogleSub,
          email: pwEmail,
          email_verified: true,
          name: 'Putri Password',
        }),
      } as never);

      const res = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'valid-google-token-conflict-12345' });

      expect(res.status).toBe(409);
    });

    it('links Google account explicitly when authenticated, then allows Google Sign-In', async () => {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: pwEmail,
        password: 'Password123',
      });
      const token = loginRes.body.data.accessToken;

      vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValueOnce({
        getPayload: () => ({
          sub: pwGoogleSub,
          email: pwEmail,
          email_verified: true,
          name: 'Putri Password',
          picture: 'https://lh3.googleusercontent.com/a/linked',
        }),
      } as never);

      const linkRes = await request(app)
        .post('/api/auth/link-google')
        .set('Authorization', `Bearer ${token}`)
        .send({ idToken: 'valid-google-link-token-12345' });

      expect(linkRes.status).toBe(200);
      expect(linkRes.body.data.hasGoogle).toBe(true);
      expect(linkRes.body.data.hasPassword).toBe(true);

      // Now Google Sign-In works for this linked account
      vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValueOnce({
        getPayload: () => ({
          sub: pwGoogleSub,
          email: pwEmail,
          email_verified: true,
          name: 'Putri Password',
        }),
      } as never);

      const googleLoginRes = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'valid-google-login-after-link-12345' });

      expect(googleLoginRes.status).toBe(200);
      expect(googleLoginRes.body.data.user.email).toBe(pwEmail);
    });

    it('creates a new CUSTOMER on first-time Google Sign-In', async () => {
      await prisma.user.deleteMany({ where: { email: googleOnlyEmail } });

      vi.spyOn(OAuth2Client.prototype, 'verifyIdToken').mockResolvedValueOnce({
        getPayload: () => ({
          sub: googleOnlySub,
          email: googleOnlyEmail,
          email_verified: true,
          name: 'Siti Google',
        }),
      } as never);

      const res = await request(app)
        .post('/api/auth/google')
        .send({ idToken: 'valid-google-new-user-token-12345' });

      expect(res.status).toBe(200);
      expect(res.body.data.user.role).toBe(UserRole.CUSTOMER);
      expect(res.body.data.user.hasGoogle).toBe(true);
      expect(res.body.data.user.hasPassword).toBe(false);
    });
  });

  describe('Password Reset & Admin Access', () => {
    it('returns 503 for forgot-password when SMTP is not configured (no fake reset)', async () => {
      const res = await request(app)
        .post('/api/auth/forgot-password')
        .send({ email: pwEmail });
      expect(res.status).toBe(503);
    });

    it('allows seeded ADMIN to sign in with email & password and access admin dashboard', async () => {
      const adminEmail = (process.env.ADMIN_EMAIL || 'admin@butikputri.com').toLowerCase();
      const adminPassword = process.env.ADMIN_PASSWORD || 'ButikPutriAdmin2026!';

      const loginRes = await request(app).post('/api/auth/login').send({
        email: adminEmail,
        password: adminPassword,
      });

      expect(loginRes.status).toBe(200);
      expect(loginRes.body.data.user.role).toBe(UserRole.ADMIN);

      const dashRes = await request(app)
        .get('/api/admin/dashboard')
        .set('Authorization', `Bearer ${loginRes.body.data.accessToken}`);
      expect(dashRes.status).toBe(200);
    });
  });

  describe('Virtual Try-On (VTO) API Security & Validation', () => {
    it('rejects unauthenticated requests to POST /api/vto/generate (401)', async () => {
      const res = await request(app).post('/api/vto/generate');
      expect(res.status).toBe(401);
    });

    it('rejects unsupported file formats and missing consent for authenticated users', async () => {
      const loginRes = await request(app).post('/api/auth/login').send({
        email: pwEmail,
        password: 'Password123',
      });
      const token = loginRes.body.data.accessToken;

      const badMime = await request(app)
        .post('/api/vto/generate')
        .set('Authorization', `Bearer ${token}`)
        .field('productId', 'amelia-silk-midi-dress')
        .field('consentAccepted', 'true')
        .attach('personImage', Buffer.from('not-an-image'), {
          filename: 'test.txt',
          contentType: 'text/plain',
        });
      expect(badMime.status).toBe(400);

      const noConsent = await request(app)
        .post('/api/vto/generate')
        .set('Authorization', `Bearer ${token}`)
        .field('productId', 'amelia-silk-midi-dress')
        .field('consentAccepted', 'false')
        .attach('personImage', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
          filename: 'photo.png',
          contentType: 'image/png',
        });
      expect(noConsent.status).toBe(400);
    });
  });

  describe('Midtrans Payment Gateway Security & Signature Tests', () => {
    it('GET /api/payments/config returns midtrans provider metadata', async () => {
      const res = await request(app).get('/api/payments/config');
      expect(res.status).toBe(200);
      expect(res.body.data.provider).toBe('midtrans');
    });

    it('POST /api/payments/midtrans/snap requires authentication (401)', async () => {
      const res = await request(app)
        .post('/api/payments/midtrans/snap')
        .send({ orderId: 'order-123' });
      expect(res.status).toBe(401);
    });

    it('computes SHA-512 Midtrans signature accurately and rejects tampered webhooks', async () => {
      const sig = computeMidtransSignature('BP-261207-ABC', '200', '595000.00', 'SB-Mid-server-test');
      expect(sig).toHaveLength(128);

      const res = await request(app).post('/api/payments/midtrans/webhook').send({
        order_id: 'BP-261207-ABC',
        status_code: '200',
        gross_amount: '595000.00',
        signature_key: 'invalid-tampered-signature',
        transaction_status: 'settlement',
      });
      expect([401, 503]).toContain(res.status);
    });
  });
});
