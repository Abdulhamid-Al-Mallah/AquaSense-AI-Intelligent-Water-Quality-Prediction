import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Droplet, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { AuthField } from '../components/AuthField';
import { validateRegistration } from '../utils/authValidation';

export const Register = () => {
  const [fullName, setFullName] = useState('');
  const [emailAddress, setEmailAddress] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  // Update a field and clear its error while the user corrects it
  const handleFieldChange = (fieldName, setValue, value) => {
    setValue(value);
    setFieldErrors((previousErrors) => ({ ...previousErrors, [fieldName]: undefined }));
  };

  const handleRegisterSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const validationErrors = validateRegistration({ name: fullName, email: emailAddress, password });
    setFieldErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setIsSubmitting(true);

    try {
      await register(fullName, emailAddress, password);
      navigate('/');
    } catch (error) {
      const serverFieldErrors = error.response?.data?.fields;
      if (serverFieldErrors) {
        setFieldErrors(serverFieldErrors);
        return;
      }
      const displayMessage = error.response?.data?.error || error.message || 'Registration failed.';
      setErrorMessage(displayMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-8 bg-slate-900 font-sans">
      <div className="w-full max-w-md bg-slate-950/80 border border-slate-800 rounded-2xl p-8 shadow-2xl backdrop-blur-sm">
        <div className="flex items-center space-x-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-sky-500 flex items-center justify-center shadow-lg shadow-sky-500/30">
            <Droplet className="w-6 h-6 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">Register Analyst Profile</h2>
            <p className="text-xs text-slate-400">Join the AquaSense AI Decision Support Suite</p>
          </div>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 bg-rose-950/40 border border-rose-800/60 rounded-xl flex items-center space-x-2 text-rose-300 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleRegisterSubmit} noValidate className="space-y-4">
          <AuthField
            id="name"
            label="Full Name"
            type="text"
            value={fullName}
            onChange={(value) => handleFieldChange('name', setFullName, value)}
            placeholder="e.g. Dr. Jane Doe"
            autoComplete="name"
            error={fieldErrors.name}
          />

          <AuthField
            id="email"
            label="Email Address"
            type="email"
            value={emailAddress}
            onChange={(value) => handleFieldChange('email', setEmailAddress, value)}
            placeholder="jane.doe@lab.org"
            autoComplete="email"
            error={fieldErrors.email}
          />

          <AuthField
            id="password"
            label="Password"
            type="password"
            value={password}
            onChange={(value) => handleFieldChange('password', setPassword, value)}
            placeholder="Minimum 6 characters"
            autoComplete="new-password"
            error={fieldErrors.password}
          />

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full mt-2 py-2.5 px-4 bg-sky-600 hover:bg-sky-500 text-white font-semibold rounded-lg text-sm transition-all flex items-center justify-center space-x-2 shadow-lg shadow-sky-600/20 disabled:opacity-50"
          >
            {isSubmitting ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <span>Create Account</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="text-sky-400 hover:underline font-semibold">
            Sign In here
          </Link>
        </p>
      </div>
    </div>
  );
};
