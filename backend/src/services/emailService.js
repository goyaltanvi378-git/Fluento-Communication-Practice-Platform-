import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

let transporter;
const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.email.smtpHost,
      port: env.email.smtpPort,
      secure: env.email.smtpPort === 465,
      auth: env.email.smtpUser ? { user: env.email.smtpUser, pass: env.email.smtpPass } : undefined,
    });
  }
  return transporter;
};

const wrapHtml = (title, body, linkText, link) => `
<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e5e0ff;border-radius:16px">
  <h2 style="color:#7657F6;margin-top:0">Fluento</h2>
  <h3>${title}</h3>
  <p style="color:#444;line-height:1.5">${body}</p>
  <p><a href="${link}" style="background:#7657F6;color:#fff;padding:12px 22px;border-radius:10px;text-decoration:none;display:inline-block">${linkText}</a></p>
  <p style="color:#888;font-size:12px">If the button does not work, copy this link: ${link}</p>
  <p style="color:#888;font-size:12px">Speak More. Fear Less. Grow Together.</p>
</div>`;

/** Sends an email using the configured provider. Never throws: returns { delivered, provider }. */
export async function sendEmail({ to, subject, html, text }) {
  const { provider } = env.email;
  try {
    if (provider === 'resend') {
      if (!env.email.resendKey) throw new Error('RESEND_API_KEY missing');
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.email.resendKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: env.email.from, to: [to], subject, html, text }),
      });
      if (!res.ok) throw new Error(`Resend responded ${res.status}`);
      return { delivered: true, provider };
    }
    if (provider === 'smtp') {
      if (!env.email.smtpHost) throw new Error('SMTP_HOST missing');
      await getTransporter().sendMail({ from: env.email.from, to, subject, html, text });
      return { delivered: true, provider };
    }
  } catch (err) {
    logger.error(`Email delivery failed via ${provider}: ${err.message}`);
    return { delivered: false, provider, error: err.message };
  }
  // console provider (development): print the message instead of sending
  if (!env.isProd && !env.isTest) logger.info(`[email:console] To: ${to} | ${subject}\n${text}`);
  return { delivered: false, provider: 'console' };
}

const link = (path, token) => `${env.clientUrls[0]}${path}?token=${token}`;

export const sendVerificationEmail = (user, token) => {
  const url = link('/verify-email', token);
  return sendEmail({ to: user.email, subject: 'Verify your Fluento email', text: `Hi ${user.name}, verify your email: ${url}`, html: wrapHtml('Verify your email', `Hi ${user.name}, welcome to Fluento! Please confirm your email address. This link expires in 24 hours.`, 'Verify email', url) });
};

export const sendPasswordResetEmail = (user, token) => {
  const url = link('/reset-password', token);
  return sendEmail({ to: user.email, subject: 'Reset your Fluento password', text: `Reset your password (valid 1 hour): ${url}`, html: wrapHtml('Reset your password', 'We received a request to reset your password. This link expires in 1 hour. If you did not request it, you can ignore this email.', 'Reset password', url) });
};
