/**
 * AquaSense AI - Treatment Amounts
 *
 * Estimates how much of each treatment material a sample needs, in mg per liter of water.
 * These are starting values for a jar test, not final doses.
 */
import { WATER_SAFETY_LIMITS } from './waterAdvisor.js';

// Used when the laboratory did not measure alkalinity (mg/L as CaCO3)
export const DEFAULT_ALKALINITY = 100;

// Outside this range the carbonate equation is not reliable and a titration is needed
const CALCULABLE_PH = { min: 5.5, max: 10.5 };
// The nearest end of the advised 7.0-7.5 range, so no more material is used than needed
const TARGET_PH = { acidicWater: 7.0, alkalineWater: 7.5 };

// Carbonic acid and citric acid constants at 25 °C
const CARBONIC_PK = [6.35, 10.33];
const CITRIC_PK = [3.13, 4.76, 6.4];
const MOLAR_MASS = { citricAcid: 192.12, sodaAsh: 105.99 }; // g/mol

// WHO typical coagulant doses: 2-5 mg/L as aluminium or 4-10 mg/L as iron
const ALUMINIUM_SHARE_OF_ALUM = 0.0908; // Al2(SO4)3·14H2O
const IRON_SHARE_OF_FERRIC_CHLORIDE = 0.344; // FeCl3
const ALUM_DOSE = [2 / ALUMINIUM_SHARE_OF_ALUM, 5 / ALUMINIUM_SHARE_OF_ALUM];
const FERRIC_CHLORIDE_DOSE = [4 / IRON_SHARE_OF_FERRIC_CHLORIDE, 10 / IRON_SHARE_OF_FERRIC_CHLORIDE];

// 2 H2O2 -> 2 H2O + O2: 68 g of peroxide supply 32 g of oxygen
const PEROXIDE_PER_OXYGEN = 68.03 / 32;

/** Average negative charge per molecule of an acid at a pH, from its pK values. */
function averageCharge(pkValues, ph) {
  let term = 1;
  let total = 1;
  let charge = 0;
  pkValues.forEach((pk, index) => {
    term *= 10 ** (ph - pk);
    total += term;
    charge += (index + 1) * term;
  });
  return charge / total;
}

const hydroxideMinusHydrogen = (ph) => 10 ** (ph - 14) - 10 ** -ph;

/**
 * Material needed to bring the pH to its target, from a carbonate balance in a closed system.
 * @returns {number|null} mg/L of citric acid or soda ash, or null when it cannot be calculated
 */
export function calculatePhDose(ph, alkalinity = DEFAULT_ALKALINITY) {
  if (alkalinity <= 0 || ph < CALCULABLE_PH.min || ph > CALCULABLE_PH.max) return null;

  const alkalinityEq = alkalinity / 50000; // mg/L as CaCO3 to eq/L
  const totalCarbonate = (alkalinityEq - hydroxideMinusHydrogen(ph)) / averageCharge(CARBONIC_PK, ph);
  if (totalCarbonate <= 0) return null;

  const isAcidic = ph < TARGET_PH.acidicWater;
  const target = isAcidic ? TARGET_PH.acidicWater : TARGET_PH.alkalineWater;
  const targetCharge = averageCharge(CARBONIC_PK, target);
  const alkalinityChange = totalCarbonate * targetCharge + hydroxideMinusHydrogen(target) - alkalinityEq;

  if (isAcidic) {
    // Soda ash adds alkalinity (2 eq/mol) and also carbonate (1 mol/mol)
    return (alkalinityChange / (2 - targetCharge)) * MOLAR_MASS.sodaAsh * 1000;
  }
  return (-alkalinityChange / averageCharge(CITRIC_PK, target)) * MOLAR_MASS.citricAcid * 1000;
}

/**
 * Lists the estimated amount for every exceeded limit.
 * @param {Object} sample - The 8 measurements and, if measured, the alkalinity
 */
export function estimateDoses(sample) {
  const limits = WATER_SAFETY_LIMITS;
  const doses = [];
  const addDose = (problem, material, [min, max], note) =>
    doses.push({ problem, material, kind: 'dose', minMgPerLiter: min, maxMgPerLiter: max, note });

  if (sample.ph < limits.MINIMUM_SAFE_PH || sample.ph > limits.MAXIMUM_SAFE_PH) {
    const isAcidic = sample.ph < limits.MINIMUM_SAFE_PH;
    const problem = isAcidic ? 'Low pH' : 'High pH';
    const material = isAcidic ? 'Soda ash (sodium carbonate)' : 'Citric acid (anhydrous, food grade)';
    const isMeasured = sample.alkalinity !== null && sample.alkalinity !== undefined;
    const alkalinity = isMeasured ? sample.alkalinity : DEFAULT_ALKALINITY;
    const amount = calculatePhDose(sample.ph, alkalinity);
    if (amount === null) {
      doses.push({ problem, material, kind: 'unavailable', note: 'Cannot be calculated for this pH and alkalinity; a laboratory titration is needed.' });
    } else {
      const target = isAcidic ? TARGET_PH.acidicWater : TARGET_PH.alkalineWater;
      const basis = isMeasured
        ? `with the measured alkalinity of ${alkalinity} mg/L`
        : `with an assumed alkalinity of ${alkalinity} mg/L; enter the measured value for a better result`;
      const aeration = isAcidic ? ' Aerate the water first: removing dissolved CO2 lowers the amount.' : '';
      addDose(problem, material, [amount, amount], `To reach pH ${target.toFixed(1)}, ${basis}.${aeration}`);
    }
  }

  if (sample.turbidity > limits.MAXIMUM_TURBIDITY_NTU) {
    addDose('High turbidity', 'Alum (aluminium sulfate)', ALUM_DOSE, 'Typical WHO range; a jar test gives the exact dose. Filter the water afterwards.');
  }

  if (sample.do < limits.MINIMUM_DISSOLVED_OXYGEN_MG_L) {
    const missing = limits.MINIMUM_DISSOLVED_OXYGEN_MG_L - sample.do;
    addDose('Low dissolved oxygen', 'Oxygen (by aeration)', [missing, missing], 'Oxygen that must dissolve to reach the limit. The aerator must supply more, because not all of it dissolves.');
  }

  if (sample.bod > limits.MAXIMUM_BIOCHEMICAL_DEMAND_MG_L) {
    const amount = (sample.bod - limits.MAXIMUM_BIOCHEMICAL_DEMAND_MG_L) * PEROXIDE_PER_OXYGEN;
    addDose('High BOD', 'Hydrogen peroxide (as 100%)', [amount, amount], 'Theoretical amount for the BOD above the limit. Use it with UV light and check the remaining peroxide.');
  }

  if (sample.arsenic > limits.MAXIMUM_ARSENIC_MG_L) {
    addDose('High arsenic', 'Ferric chloride (as FeCl3)', FERRIC_CHLORIDE_DOSE, 'Typical WHO coagulant range; a jar test must confirm the arsenic removal. Filter the water afterwards.');
  }

  const addRemoval = (problem, material, value, limit) => {
    if (value <= limit) return;
    doses.push({
      problem,
      material,
      kind: 'removal',
      minMgPerLiter: value - limit,
      maxMgPerLiter: value - limit,
      removalPercent: Math.ceil(((value - limit) / value) * 100),
      note: 'This is a filter, so nothing is added to the water. Choose one with at least this removal.'
    });
  };
  addRemoval('High lead', 'Reverse osmosis or ion exchange', sample.lead, limits.MAXIMUM_LEAD_MG_L);
  addRemoval('High mercury', 'Activated carbon and reverse osmosis', sample.mercury, limits.MAXIMUM_MERCURY_MG_L);

  return doses;
}
