import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { AppError } from './errors.js';

export function isSmtpConfigured(): boolean {
  return Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);
}

export async function sendPasswordResetEmail(
  toEmail: string,
  resetUrl: string
): Promise<void> {
  if (!isSmtpConfigured()) {
    throw new AppError(
      'Email delivery service is not configured. Please contact support.',
      503,
      'EMAIL_SERVICE_UNAVAILABLE'
    );
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: {
      user: env.SMTP_USER,
      pass: env.SMTP_PASS,
    },
  });

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to: toEmail,
    subject: 'BUTIK PUTRI — Reset Your Password',
    html: `
      <div style="font-family: Georgia, serif; color: #2E2522; background: #FAF5F2; padding: 32px;">
        <div style="max-width: 520px; margin: 0 auto; background: #FFFFFF; border-radius: 16px; padding: 32px; border: 1px solid #EFE5E0;">
          <h2 style="margin-top: 0; color: #2E2522;">BUTIK PUTRI</h2>
          <p style="font-family: sans-serif; line-height: 1.6;">
            We received a request to reset your password. Click the button below to choose a new password.
            This link is valid for 1 hour.
          </p>
          <p style="margin: 24px 0;">
            <a href="${resetUrl}" style="display: inline-block; background: #E87A90; color: #FFFFFF; text-decoration: none; padding: 12px 24px; border-radius: 999px; font-family: sans-serif; font-weight: 600;">
              Reset Password
            </a>
          </p>
          <p style="font-family: sans-serif; font-size: 12px; color: #7B6D68;">
            If you did not request this, you can safely ignore this email.
          </p>
        </div>
      </div>
    `,
  });
}
