import jwt from 'jsonwebtoken';
import asyncHandler from 'express-async-handler';
import User from '../models/User.js';
import {
  validateForgotPasswordInput,
  validateLoginInput,
  validateRegistrationInput,
  validateResetPasswordInput
} from '../utils/authValidator.js';
import { isEmailConfigured, sendEmail } from '../utils/mailer.js';
import { CODE_MINUTES, MAX_ATTEMPTS, createCode, hashCode, planNewCode } from '../utils/passwordReset.js';

// Sends one readable message plus per-field messages for the client forms
function sendValidationErrors(response, errors) {
  return response.status(400).json({
    success: false,
    error: Object.values(errors).join(' '),
    fields: errors
  });
}

/**
 * Creates a signed JSON Web Token (JWT) valid for 30 days.
 * 
 * @param {string} userId - Database ID of the user
 * @returns {string} Signed JWT token
 */
function createAuthenticationToken(userId) {
  const secretKey = process.env.JWT_SECRET;
  if (!secretKey || secretKey.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return jwt.sign({ id: userId }, secretKey, { expiresIn: '30d' });
}

// Signs the user in: every successful login, registration and password reset answers like this
function sendSession(response, statusCode, user) {
  response.status(statusCode).json({
    success: true,
    token: createAuthenticationToken(user._id),
    user: { _id: user._id, name: user.name, email: user.email, role: user.role }
  });
}

/**
 * Register a new user account.
 * Route: POST /api/auth/register
 */
export const registerUser = asyncHandler(async (request, response) => {
  const { isValid, errors, values } = validateRegistrationInput(request.body);
  if (!isValid) return sendValidationErrors(response, errors);
  const { name, email, password } = values;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    response.status(400);
    throw new Error('An account with this email address already exists.');
  }

  const newUser = await User.create({
    name,
    email,
    password,
    role: 'analyst'
  });

  sendSession(response, 201, newUser);
});

/**
 * Log in an existing user with email and password.
 * Route: POST /api/auth/login
 */
export const loginUser = asyncHandler(async (request, response) => {
  const { isValid, errors, values } = validateLoginInput(request.body);
  if (!isValid) return sendValidationErrors(response, errors);
  const { email, password } = values;

  // Lookup user and explicitly include password for bcrypt comparison
  const userRecord = await User.findOne({ email }).select('+password');
  if (!userRecord) {
    response.status(401);
    throw new Error('Invalid email address or password.');
  }

  const isPasswordCorrect = await userRecord.matchPassword(password);
  if (!isPasswordCorrect) {
    response.status(401);
    throw new Error('Invalid email address or password.');
  }

  sendSession(response, 200, userRecord);
});

/**
 * Emails a 6-digit code. The answer is the same for every address, so it never reveals who has an account.
 * Route: POST /api/auth/forgot-password { email }
 */
export const forgotPassword = asyncHandler(async (request, response) => {
  const { isValid, errors, values } = validateForgotPasswordInput(request.body);
  if (!isValid) return sendValidationErrors(response, errors);
  const { email } = values;

  const user = await User.findOne({ email }).select('+passwordReset');
  const plan = planNewCode(user?.passwordReset);
  if (user && plan.isAllowed) {
    const code = createCode();
    user.passwordReset = { codeHash: hashCode(email, code), expiresAt: plan.expiresAt, attempts: plan.attempts };
    await user.save();

    if (isEmailConfigured()) {
      // Not awaited: a slower answer would show that the account exists
      sendEmail({
        to: email,
        subject: `${code} is your AquaSense AI code`,
        text: `Your code to change your password is:\n\n${code}\n\nIt works for ${CODE_MINUTES} minutes. If you did not ask for it, ignore this email.`
      }).catch((error) => console.error('[Password Reset] The email could not be sent:', error.message));
    } else {
      console.log(`[Password Reset] Email is not set up. Code for ${email}: ${code}`);
    }
  }

  response.status(200).json({
    success: true,
    message: isEmailConfigured()
      ? `If ${email} has an account, a 6-digit code is on its way. Check the spam folder too.`
      : 'Email is not set up on this server, so the code is shown in the backend window.'
  });
});

/**
 * Sets a new password with the emailed code and signs the user in. Older sessions stop working.
 * Route: POST /api/auth/reset-password { email, code, password }
 */
export const resetPassword = asyncHandler(async (request, response) => {
  const { isValid, errors, values } = validateResetPasswordInput(request.body);
  if (!isValid) return sendValidationErrors(response, errors);
  const { email, code, password } = values;

  // The try is counted before the code is compared, so parallel requests cannot get extra tries
  const user = await User.findOneAndUpdate(
    { email, 'passwordReset.expiresAt': { $gt: new Date() }, 'passwordReset.attempts': { $lt: MAX_ATTEMPTS } },
    { $inc: { 'passwordReset.attempts': 1 } }
  ).select('+passwordReset');
  if (!user || user.passwordReset.codeHash !== hashCode(email, code)) {
    return sendValidationErrors(response, {
      code: `This code is wrong or has expired. After ${MAX_ATTEMPTS} wrong tries, wait ${CODE_MINUTES} minutes and ask for a new one.`
    });
  }

  user.password = password;
  user.passwordChangedAt = new Date();
  user.passwordReset = undefined;
  await user.save();
  sendSession(response, 200, user);
});

/**
 * Returns current logged-in user profile from verified token.
 * Route: GET /api/auth/me
 */
export const getMe = asyncHandler(async (request, response) => {
  const currentUser = await User.findById(request.user._id);
  response.status(200).json({
    success: true,
    user: currentUser
  });
});
