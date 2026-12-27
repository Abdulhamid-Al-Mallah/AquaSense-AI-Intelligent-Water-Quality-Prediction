/**
 * AquaSense AI - Email Sending
 */
import nodemailer from 'nodemailer';

export const isEmailConfigured = () => Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);

// Gmail is the default. EMAIL_HOST and EMAIL_PORT are only needed for other providers.
export async function sendEmail({ to, subject, text }) {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_USER, EMAIL_PASSWORD } = process.env;
  const port = Number(EMAIL_PORT) || 465;
  const transporter = nodemailer.createTransport({
    host: EMAIL_HOST || 'smtp.gmail.com',
    port,
    secure: port === 465, // Other ports start plain and must switch to an encrypted connection
    requireTLS: port !== 465,
    auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD }
  });
  await transporter.sendMail({ from: { name: 'AquaSense AI', address: EMAIL_USER }, to, subject, text });
}
