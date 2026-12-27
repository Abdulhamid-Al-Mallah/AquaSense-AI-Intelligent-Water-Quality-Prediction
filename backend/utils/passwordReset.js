/**
 * AquaSense AI - Password Reset Codes
 *
 * A 6-digit code is easy to type but also easy to guess, so it expires quickly and
 * allows only a few tries.
 */
import crypto from 'crypto';

export const CODE_MINUTES = 15;
export const MAX_ATTEMPTS = 5;
const RESEND_WAIT_SECONDS = 60;

// Keyed with the server secret: a plain hash of 6 digits could be reversed from a copy of the database
export const hashCode = (email, code) =>
  crypto.createHmac('sha256', process.env.JWT_SECRET).update(`${email}:${code}`).digest('hex');

export const createCode = () => String(crypto.randomInt(1000000)).padStart(6, '0');

/**
 * Decides whether a new code may be sent. Wrong tries are kept while the last code is
 * still running, so asking for new codes does not give unlimited guesses.
 *
 * @param {{ expiresAt: Date, attempts: number }|undefined} previous - The last code of this account
 */
export function planNewCode(previous, now = Date.now()) {
  const isRunning = Boolean(previous?.expiresAt) && previous.expiresAt.getTime() > now;
  const attempts = isRunning ? previous.attempts || 0 : 0;
  const age = isRunning ? now - (previous.expiresAt.getTime() - CODE_MINUTES * 60000) : Infinity;
  return {
    isAllowed: attempts < MAX_ATTEMPTS && age >= RESEND_WAIT_SECONDS * 1000,
    attempts,
    expiresAt: new Date(now + CODE_MINUTES * 60000)
  };
}
