/**
 * Validates and normalizes login and registration input.
 * Non-string values are rejected so objects can never reach a MongoDB query.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;
export const AUTH_LIMITS = {
  NAME_MIN: 2,
  NAME_MAX: 50,
  EMAIL_MAX: 254,
  PASSWORD_MIN: 6,
  PASSWORD_MAX_BYTES: 72 // bcrypt ignores everything after 72 bytes
};

const toTrimmedText = (value) => (typeof value === 'string' ? value.trim() : '');

function getEmailError(email) {
  if (!email) return 'Email address is required.';
  if (email.length > AUTH_LIMITS.EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

function buildResult(values, fieldErrors) {
  const errors = Object.fromEntries(Object.entries(fieldErrors).filter(([, message]) => message));
  return { isValid: Object.keys(errors).length === 0, errors, values };
}

export function validateLoginInput(input) {
  const email = toTrimmedText(input?.email).toLowerCase();
  const password = typeof input?.password === 'string' ? input.password : '';

  // Password rules are not checked here: login only compares against the stored hash.
  return buildResult(
    { email, password },
    { email: getEmailError(email), password: password ? null : 'Password is required.' }
  );
}

export function validateRegistrationInput(input) {
  const name = toTrimmedText(input?.name);
  const email = toTrimmedText(input?.email).toLowerCase();
  const password = typeof input?.password === 'string' ? input.password : '';

  let nameError = null;
  if (!name) nameError = 'Full name is required.';
  else if (name.length < AUTH_LIMITS.NAME_MIN || name.length > AUTH_LIMITS.NAME_MAX) {
    nameError = `Full name must be ${AUTH_LIMITS.NAME_MIN} to ${AUTH_LIMITS.NAME_MAX} characters.`;
  }

  let passwordError = null;
  if (!password.trim()) passwordError = 'Password is required.';
  else if (password.length < AUTH_LIMITS.PASSWORD_MIN) {
    passwordError = `Password must be at least ${AUTH_LIMITS.PASSWORD_MIN} characters.`;
  } else if (Buffer.byteLength(password, 'utf8') > AUTH_LIMITS.PASSWORD_MAX_BYTES) {
    passwordError = 'Password is too long.';
  }

  return buildResult(
    { name, email, password },
    { name: nameError, email: getEmailError(email), password: passwordError }
  );
}
