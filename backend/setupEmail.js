/**
 * Asks for the Gmail account that sends password codes, tests it, and saves it in backend/.env.
 * Start it in the backend folder with: node setupEmail.js
 */
import fs from 'fs';
import { createInterface } from 'readline/promises';
import dotenv from 'dotenv';
import { sendEmail } from './utils/mailer.js';

const ENV_FILE = new URL('./.env', import.meta.url);
const APP_PASSWORD_PAGE = 'https://myaccount.google.com/apppasswords';

function saveSettings(settings) {
  let content = fs.readFileSync(ENV_FILE, 'utf8');
  for (const [name, value] of Object.entries(settings)) {
    const line = `${name}=${value}`;
    const existingLine = new RegExp(`^${name}=.*$`, 'm');
    content = existingLine.test(content) ? content.replace(existingLine, line) : `${content.trimEnd()}\n${line}\n`;
  }
  fs.writeFileSync(ENV_FILE, content);
}

if (!fs.existsSync(ENV_FILE)) {
  console.error('backend/.env is missing. Create it from backend/.env.example first.');
  process.exit(1);
}
dotenv.config({ path: ENV_FILE });

const terminal = createInterface({ input: process.stdin, output: process.stdout });
console.log(`
AquaSense AI needs a Gmail account to send password codes.

1. Sign in here with that account: ${APP_PASSWORD_PAGE}
   (Google may ask you to turn on 2-Step Verification first.)
2. Type any name, for example AquaSense, and press Create.
3. Copy the 16 letters Google shows and paste them below.
`);

const user = (await terminal.question('Gmail address: ')).trim();
const password = (await terminal.question('16-letter app password: ')).replace(/\s/g, '');
terminal.close();

if (!/^[^\s@]+@[^\s@]+$/.test(user) || !/^[a-z]{16}$/i.test(password)) {
  console.error('\nNothing was saved: the address is not valid, or the app password is not 16 letters.');
  process.exit(1);
}

Object.assign(process.env, { EMAIL_USER: user, EMAIL_PASSWORD: password });
console.log('\nSending a test email to the same address...');
try {
  await sendEmail({ to: user, subject: 'AquaSense AI email works', text: 'Password codes will be sent from this address.' });
} catch (error) {
  console.error(`\nNothing was saved. The email could not be sent: ${error.message}`);
  process.exit(1);
}
saveSettings({ EMAIL_USER: user, EMAIL_PASSWORD: password });
console.log('\nDone. Check the inbox, then restart AquaSense.');
