import React, { useId } from 'react';

const FIELDS = [
  { key: 'ph', label: 'pH Level', step: '0.01', hint: 'EPA/WHO range: 6.5 – 8.5' },
  { key: 'turbidity', label: 'Turbidity (NTU)', step: '0.01', hint: 'WHO small supplies: ≤ 5.0 NTU' },
  { key: 'temperature', label: 'Temperature (°C)', step: '0.1', hint: 'No limit, usually 15°C – 25°C' },
  { key: 'do', label: 'Dissolved Oxygen (DO)', unit: 'mg/L', step: '0.01', hint: 'Surface water: ≥ 5.0 mg/L' },
  { key: 'bod', label: 'Oxygen Demand (BOD)', unit: 'mg/L', step: '0.01', hint: 'Surface water: ≤ 5.0 mg/L' },
  { key: 'lead', label: 'Lead', unit: 'mg/L', step: '0.0001', hint: 'WHO guideline: ≤ 0.010 mg/L' },
  { key: 'mercury', label: 'Mercury', unit: 'mg/L', step: '0.0001', hint: 'WHO guideline: ≤ 0.006 mg/L' },
  { key: 'arsenic', label: 'Arsenic', unit: 'mg/L', step: '0.0001', hint: 'WHO guideline: ≤ 0.010 mg/L' }
];

const Field = ({ label, unit, hint, ...inputProps }) => {
  const id = useId();
  return (
    <div>
      <div className="flex justify-between items-baseline">
        <label htmlFor={id} className="label">{label}</label>
        {unit && <span className="text-xs text-slate-500">{unit}</span>}
      </div>
      <input
        id={id}
        type="number"
        {...inputProps}
        className="input"
      />
      <p className="text-xs text-slate-500 mt-1">{hint}</p>
    </div>
  );
};

// The 8 measurements of a sample and the optional alkalinity
export const SampleFields = ({ values, onChange }) => (
  <>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
      {FIELDS.map(({ key, ...field }) => (
        <Field key={key} {...field} required placeholder="Not entered" value={values[key]} onChange={(event) => onChange(key, event.target.value)} />
      ))}
    </div>
    <div className="space-y-2 pt-4 border-t border-slate-200">
      <p className="text-xs text-slate-600">For the pH treatment amount only. It does not change the score.</p>
      <Field
        label="Alkalinity"
        unit="mg/L as CaCO₃"
        hint="Optional. Needed for an exact pH dose; 100 is assumed if empty."
        min="0"
        step="any"
        placeholder="Not measured"
        value={values.alkalinity}
        onChange={(event) => onChange('alkalinity', event.target.value)}
      />
    </div>
  </>
);
