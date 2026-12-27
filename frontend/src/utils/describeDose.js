// Turns the calculated treatment amounts into text with units

// Amounts are estimates, so two significant digits are enough
const round = (value) => Number(value.toPrecision(2)).toLocaleString('en-US', { maximumFractionDigits: 6 });

function pickUnit(milligrams) {
  if (milligrams >= 1e6) return [1e6, 'kg'];
  if (milligrams >= 1000) return [1000, 'g'];
  return [1, 'mg'];
}

// Material for a number of liters: "1.4 g", or "2.2–5.5 g" for a range
export function amountFor(dose, liters) {
  const [divisor, unit] = pickUnit(dose.maxMgPerLiter * liters);
  const min = round((dose.minMgPerLiter * liters) / divisor);
  const max = round((dose.maxMgPerLiter * liters) / divisor);
  return `${min === max ? max : `${min}–${max}`} ${unit}`;
}

// One line per amount, for the exported files and the saved records
export function describeDose(dose) {
  const title = `${dose.problem}: ${dose.material}`;
  if (dose.kind === 'unavailable') return `${title}. ${dose.note}`;
  if (dose.kind === 'removal') {
    return `${title}, at least ${dose.removalPercent}% removal (${amountFor(dose, 1)} per liter must be removed)`;
  }
  return `${title}, ${amountFor(dose, 1)} per liter, ${amountFor(dose, 100)} per 100 L. ${dose.note}`;
}

// The shortest useful form, for a card
export function describeAmount(dose) {
  if (dose.kind === 'unavailable') return `${dose.material}: needs a laboratory titration`;
  if (dose.kind === 'removal') return `${dose.material}: remove at least ${dose.removalPercent}%`;
  return `${dose.material}: ${amountFor(dose, 1)} per liter, ${amountFor(dose, 100)} per 100 L`;
}

export const describeDoses = (record) => (record.doses || []).map(describeDose);

// Filters add nothing to the water, so the notice is only for materials
export const hasMaterialDose = (record) => (record.doses || []).some((dose) => dose.kind === 'dose');

export const DOSE_NOTICE =
  'Estimated for the pure material. Confirm with a jar test on a small sample before treating the water, and add one material at a time, because each one can change the pH.';
