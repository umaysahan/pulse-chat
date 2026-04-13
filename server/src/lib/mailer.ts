import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

const transporter =
  env.SMTP_HOST
    ? nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      })
    : null;

export async function sendResetEmail(to: string, token: string): Promise<void> {
  const resetUrl = `${env.CLIENT_URL}?reset_token=${token}`;

  if (!transporter) {
    logger.warn({ to, resetUrl }, "SMTP not configured — logging reset link instead of sending email");
    return;
  }

  await transporter.sendMail({
    from: env.SMTP_FROM,
    to,
    subject: "Pulse - Reset your password",
    text: `You requested a password reset.\n\nClick the link below to set a new password (expires in 15 minutes):\n${resetUrl}\n\nIf you didn't request this, ignore this email.`,
    html: `
      <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
        <h2 style="color:#6366f1">Pulse</h2>
        <p>You requested a password reset.</p>
        <p>Click the button below to set a new password (expires in 15 minutes):</p>
        <a href="${resetUrl}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:#fff;text-decoration:none;border-radius:8px;font-weight:600">
          Reset Password
        </a>
        <p style="margin-top:24px;color:#888;font-size:13px">If you didn't request this, ignore this email.</p>
      </div>
    `,
  });
}
