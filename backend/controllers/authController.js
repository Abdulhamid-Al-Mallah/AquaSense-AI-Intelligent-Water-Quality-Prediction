import jwt from 'jsonwebtoken';
import asyncHandler from 'express-async-handler';
import User from '../models/User.js';
import { validateLoginInput, validateRegistrationInput } from '../utils/authValidator.js';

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
export function createAuthenticationToken(userId) {
  const secretKey = process.env.JWT_SECRET;
  if (!secretKey || secretKey.length < 32) {
    throw new Error('JWT_SECRET must be configured with at least 32 characters.');
  }
  return jwt.sign({ id: userId }, secretKey, { expiresIn: '30d' });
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

  const authToken = createAuthenticationToken(newUser._id);

  response.status(201).json({
    success: true,
    token: authToken,
    user: {
      _id: newUser._id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role
    }
  });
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

  const authToken = createAuthenticationToken(userRecord._id);

  response.status(200).json({
    success: true,
    token: authToken,
    user: {
      _id: userRecord._id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role
    }
  });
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
