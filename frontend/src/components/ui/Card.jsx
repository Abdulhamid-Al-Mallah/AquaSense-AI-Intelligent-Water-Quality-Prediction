import React from 'react';

// The white card used on every page, with an optional title, explanation and action
export const Card = ({ title, description, action, className = '', children }) => (
  <section className={`card ${className}`}>
    {title && (
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="card-title">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
        </div>
        {action}
      </div>
    )}
    {children}
  </section>
);

// One figure with its name, e.g. "Critical samples 6"
export const StatCard = ({ label, value, children }) => (
  <div className="card">
    <p className="text-xs font-semibold text-slate-500">{label}</p>
    <p className="mt-1 text-2xl font-black text-slate-900">{value}</p>
    {children && <p className="mt-1 text-xs text-slate-500">{children}</p>}
  </div>
);
