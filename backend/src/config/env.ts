import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_URL: z.string().url().default('http://localhost:4000'),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-access-secret-change-in-production-32chars'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-refresh-secret-change-in-production-32chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECRET: z.string().min(8).default('dev-cookie-secret'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  DEFAULT_WHATSAPP_NUMBER: z.string().default('6281234567890'),
  DEFAULT_RESERVATION_HOURS: z.coerce.number().int().positive().default(24),
  SMTP_HOST: z.string().optional().default(''),
  SMTP_PORT: z.coerce.number().int().positive().default(587),
  SMTP_USER: z.string().optional().default(''),
  SMTP_PASS: z.string().optional().default(''),
  SMTP_FROM: z.string().default('Butik Putri <no-reply@butikputri.com>'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GOOGLE_CLOUD_PROJECT: z.string().optional().default(''),
  GOOGLE_CLOUD_LOCATION: z.string().optional().default('global'),
  GEMINI_VTO_MODEL: z.string().default('gemini-3.1-flash-image'),
  FASHN_VTO_URL: z.string().url().default('http://127.0.0.1:8001'),
  OPENROUTER_API_KEY: z.string().optional().default(''),
  OPENROUTER_VTO_MODEL: z.string().default('google/gemini-2.5-flash-image'),
  HF_VTO_SPACE: z.string().default('yisol/IDM-VTON'),
  HF_TOKEN: z.string().optional().default(''),
  MIDTRANS_IS_PRODUCTION: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  MIDTRANS_SERVER_KEY: z.string().optional().default(''),
  MIDTRANS_CLIENT_KEY: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const env = parsed.data;
