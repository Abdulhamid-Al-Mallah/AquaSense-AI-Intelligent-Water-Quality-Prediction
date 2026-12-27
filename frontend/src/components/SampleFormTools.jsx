import React from 'react';
import { Eraser } from 'lucide-react';
import { REQUIRED_MEASUREMENTS, countEntered } from '../utils/samplePresets';

// Fills the form with a ready example. The list always returns to its title, so it can be used again.
export const PresetSelect = ({ onSelect }) => (
  <label className="block">
    <span className="label">Ready example</span>
    <select
      value=""
      onChange={(event) => onSelect(event.target.value)}
      className="input"
    >
      <option value="" disabled>Load a sample preset</option>
      <option value="cleanSpringWater">Clean Natural Spring Water (Safe)</option>
      <option value="urbanRiverWater">Urban River Water (Moderate)</option>
      <option value="industrialEffluent">Industrial Heavy Metals (Critical)</option>
    </select>
  </label>
);

export const EnteredCount = ({ values, onClear }) => {
  const count = countEntered(values);
  return (
    <div className="flex items-center justify-between gap-3">
      <p className={`text-sm font-semibold ${count === REQUIRED_MEASUREMENTS.length ? 'text-emerald-700' : 'text-amber-700'}`}>
        {count} of {REQUIRED_MEASUREMENTS.length} values entered
      </p>
      <button
        type="button"
        onClick={onClear}
        className="btn-secondary"
      >
        <Eraser className="w-4 h-4" />
        Clear all fields
      </button>
    </div>
  );
};
