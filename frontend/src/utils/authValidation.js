// Mirrors backend/utils/authValidator.js. The backend remains the final authority.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

const keepErrors = (errors) =>
  Object.fromEntries(Object.entries(errors).filter(([, message]) => message));

function getEmailError(value) {
  const email = value.trim();
  if (!email) return 'Email address is required.';
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) return 'Please enter a valid email address.';
  return null;
}

export function validateLogin({ email, password }) {
  return keepErrors({
    email: getEmailError(email),
    password: password ? null : 'Password is required.'
  });
}

export function validateRegistration({ name, email, password }) {
  const trimmedName = name.trim();

  let nameError = null;
  if (!trimmedName) nameError = 'Full name is required.';
  else if (trimmedName.length < 2 || trimmedName.length > 50) nameError = 'Full name must be 2 to 50 characters.';

  let passwordError = null;
  if (!password.trim()) passwordError = 'Password is required.';
  else if (password.length < 6) passwordError = 'Password must be at least 6 characters.';
  else if (new TextEncoder().encode(password).length > 72) passwordError = 'Password is too long.';

  return keepErrors({ name: nameError, email: getEmailError(email), password: passwordError });
}
