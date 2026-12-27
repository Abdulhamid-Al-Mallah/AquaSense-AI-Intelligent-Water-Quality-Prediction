/**
 * AquaSense AI - Station Problems
 *
 * A problem starts with an unsafe sample and ends with the next safe sample of the same station.
 * It is read from the samples alone, so nobody has to open or close it.
 */
import { LIMITED_PARAMETERS, findExceededLimits, formatLimit } from './dashboardStats.js';
import { estimateDoses } from './treatmentDose.js';
import { analyzeParameters } from './waterAdvisor.js';

/** What to do about a sample: the same steps and material amounts as on the analysis page. */
export function buildTreatmentPlan(sample) {
  return {
    steps: analyzeParameters(sample, sample.drinkabilityScore, sample.isAnomaly).recommendations,
    doses: estimateDoses(sample)
  };
}

// How far a value is outside its limit; 0 when it is within it
const distanceOutside = (value, { min = -Infinity, max = Infinity }) => Math.max(min - value, value - max, 0);

/**
 * Compares the worst value of each parameter during a problem with the newest sample.
 * The worst value is used because a problem can grow after its first sample.
 */
export function compareSamples(earlierSamples, newest) {
  const parameters = LIMITED_PARAMETERS.map(({ key, label, ...limits }) => {
    const worst = earlierSamples.reduce((worstSoFar, sample) =>
      distanceOutside(sample[key], limits) >= distanceOutside(worstSoFar[key], limits) ? sample : worstSoFar
    );
    const wasOutside = distanceOutside(worst[key], limits) > 0;
    const isOutside = distanceOutside(newest[key], limits) > 0;
    return {
      key,
      label,
      limit: formatLimit(limits),
      before: worst[key],
      after: newest[key],
      result: isOutside ? (wasOutside ? 'outside' : 'new') : wasOutside ? 'fixed' : null
    };
  });
  return {
    score: { before: Math.min(...earlierSamples.map(({ drinkabilityScore }) => drinkabilityScore)), after: newest.drinkabilityScore },
    parameters: parameters.filter(({ result }) => result)
  };
}

function describeProblem(samples) {
  const newest = samples[samples.length - 1];
  return {
    samples: samples.map(({ timestamp, riskStatus }) => ({ timestamp, riskStatus })),
    comparison: samples.length > 1 ? compareSamples(samples.slice(0, -1), newest) : null
  };
}

/**
 * Splits the samples of one station into its open problem, if there is one, and its solved ones.
 *
 * @param {Object[]} records - All samples of the station, oldest first
 */
export function listProblems(records) {
  const solvedProblems = [];
  let current = [];
  for (const record of records) {
    const isSafe = record.riskStatus === 'Safe';
    if (isSafe && current.length === 0) continue;
    current.push(record);
    if (isSafe) {
      solvedProblems.unshift(describeProblem(current));
      current = [];
    }
  }
  const openProblem =
    current.length > 0 ? { ...describeProblem(current), plan: buildTreatmentPlan(current[current.length - 1]) } : null;
  return { openProblem, solvedProblems };
}
