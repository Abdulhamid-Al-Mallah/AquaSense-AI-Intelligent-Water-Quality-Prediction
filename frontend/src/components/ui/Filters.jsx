import React from 'react';

// The row of filters under the title of a page
export const FilterBar = ({ children }) => <div className="card flex flex-wrap items-end gap-4">{children}</div>;

export const SelectFilter = ({ label, value, onChange, options }) => (
  <label className="w-full sm:w-44">
    <span className="label">{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)} className="input">
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>
);

export const DateFilter = ({ label, onChange, ...inputProps }) => (
  <label className="w-full sm:w-40">
    <span className="label">{label}</span>
    <input type="date" {...inputProps} onChange={(event) => onChange(event.target.value)} className="input" />
  </label>
);
