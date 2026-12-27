import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Droplet, Mail } from 'lucide-react';
import apiClient from '../services/api';
import { useAuth } from '../context/AuthContext';
import { AuthField } from '../components/AuthField';
import { validateForgotPassword, validateResetPassword } from '../utils/authValidation';

// Step 1 asks for the email address. Step 2 takes the emailed code and the new password.
export const ForgotPassword = () => {
  const [values, setValues] = useState({ email: '', code: '', password: '' });
  const [sentMessage, setSentMessage] = useState(''); // Step 2 starts when this is set
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const isCodeStep = Boolean(sentMessage);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    const validationErrors = isCodeStep ? validateResetPassword(values) : validateForgotPassword(values);
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);
    try {
      if (isCodeStep) {
        await resetPassword(values);
        navigate('/');
      } else {
        const response = await apiClient.post('/auth/forgot-password', { email: values.email });
        setSentMessage(response.data.message);
      }
    } catch (error) {
      const serverResponse = error.response?.data;
      if (serverResponse?.fields) setFieldErrors(serverResponse.fields);
      else setErrorMessage(serverResponse?.error || 'The server could not be reached. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const startAgain = () => {
    setSentMessage('');
    setErrorMessage('');
    setFieldErrors({});
    setValues((current) => ({ ...current, code: '', password: '' }));
  };

  const fieldProps = (id) => ({
    id,
    value: values[id],
    error: fieldErrors[id],
    onChange: (value) => {
      setValues((current) => ({ ...current, [id]: value }));
      setFieldErrors((current) => ({ ...current, [id]: undefined }));
    }
  });

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-slate-900 font-sans">
      <div className="auth-card">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 shrink-0 rounded-xl bg-sky-500 flex items-center justify-center">
            <Droplet className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              {isCodeStep ? 'Enter your code' : 'Forgot your password?'}
            </h1>
            <p className="text-xs text-slate-400">
              {isCodeStep ? 'Then choose a new password.' : 'We will email you a 6-digit code.'}
            </p>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="mb-4 p-3 bg-rose-950/40 border border-rose-800/60 rounded-lg flex items-center space-x-2 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {isCodeStep && (
          <div role="status" className="mb-4 p-3 bg-sky-950/40 border border-sky-800/60 rounded-lg flex items-center space-x-2 text-sky-300 text-xs">
            <Mail className="w-4 h-4 shrink-0" />
            <span>{sentMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {isCodeStep ? (
            <>
              <AuthField
                key="code"
                {...fieldProps('code')}
                label="6-Digit Code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="000000"
                autoFocus
              />
              <AuthField
                key="password"
                {...fieldProps('password')}
                label="New Password"
                type="password"
                autoComplete="new-password"
                placeholder="Minimum 6 characters"
              />
            </>
          ) : (
            <AuthField
              key="email"
              {...fieldProps('email')}
              label="Email Address"
              type="email"
              autoComplete="email"
              placeholder="analyst@aquasense.ai"
              autoFocus
            />
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full btn-primary"
          >
            {isSubmitting ? 'Please wait...' : isCodeStep ? 'Change Password & Sign In' : 'Send Code'}
          </button>
        </form>

        <div className="mt-6 flex justify-center space-x-6 text-xs font-semibold text-sky-400">
          {isCodeStep && (
            <button type="button" onClick={startAgain} className="font-semibold hover:underline">
              No code? Send again
            </button>
          )}
          <Link to="/login" className="hover:underline">Back to Sign In</Link>
        </div>
      </div>
    </div>
  );
};
