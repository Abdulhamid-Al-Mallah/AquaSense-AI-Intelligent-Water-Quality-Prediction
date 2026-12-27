import { checkLimits } from './explainResult';

// Short sentences that explain a sample and what to do about it

// e.g. "Turbidity 15.2 NTU"
export const formatMeasurement = ({ label, value, unit }) =>
  [label, Number(value.toFixed(4)), unit].filter((part) => part !== '').join(' ');

const HEAVY_METALS = ['lead', 'mercury', 'arsenic'];

// Heavy metals come first, because they make a sample critical
export const sortBySeverity = (exceeded) =>
  [...exceeded].sort((a, b) => HEAVY_METALS.includes(b.key) - HEAVY_METALS.includes(a.key));

export const describeReason = ({ exceeded, isAnomaly }) => {
  if (exceeded.length > 0) {
    return exceeded
      .map((problem) => `${formatMeasurement(problem)} (${problem.direction} ${problem.limit})`)
      .join(', ');
  }
  return isAnomaly
    ? 'No limit exceeded, but the combination of values is unusual'
    : 'No limit exceeded, but the model rates this sample as risky';
};

export const describeSampleResult = (sample) => {
  if (sample.riskStatus === 'Safe') return 'All values are within their limits.';
  const exceeded = checkLimits(sample).filter(({ isOk }) => !isOk);
  return exceeded.length > 0
    ? exceeded.map(({ label, value, limitText }) => `${label} ${value} (limit ${limitText})`).join(', ')
    : describeReason({ ...sample, exceeded });
};
