import React from 'react';

// Labelled input with an inline validation message, shared by Login and Register
export const AuthField = ({ id, label, error, onChange, ...inputProps }) => (
  <div>
    <label htmlFor={id} className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
      {label}
    </label>
    <input
      id={id}
      onChange={(event) => onChange(event.target.value)}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      className={`w-full px-3.5 py-2.5 bg-slate-900 border rounded-lg text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 transition-all ${
        error ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700/80 focus:ring-sky-500'
      }`}
      {...inputProps}
    />
    {error && (
      <p id={`${id}-error`} role="alert" className="mt-1.5 text-xs text-rose-400">
        {error}
      </p>
    )}
  </div>
);
