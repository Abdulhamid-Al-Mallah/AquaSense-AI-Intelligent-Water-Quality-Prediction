// Explains why a sample received its status, in plain words

// Same limits as backend/utils/waterAdvisor.js
const LIMITS = [
  { key: 'ph', label: 'pH', min: 6.5, max: 8.5, unit: '' },
  { key: 'turbidity', label: 'Turbidity', max: 5, unit: 'NTU' },
  { key: 'do', label: 'Dissolved oxygen', min: 5, unit: 'mg/L' },
  { key: 'bod', label: 'BOD', max: 5, unit: 'mg/L' },
  { key: 'lead', label: 'Lead', max: 0.01, unit: 'mg/L' },
  { key: 'mercury', label: 'Mercury', max: 0.006, unit: 'mg/L' },
  { key: 'arsenic', label: 'Arsenic', max: 0.01, unit: 'mg/L' }
];

export const CRITICAL_BELOW = 40;
export const SAFE_FROM = 75;

function describeLimit({ min, max, unit }) {
  const range = min === undefined ? `up to ${max}` : max === undefined ? `at least ${min}` : `${min} to ${max}`;
  return `${range} ${unit}`.trim();
}

/** Every measurement with its limit and "OK", "Too high" or "Too low". */
export const checkLimits = (record) =>
  LIMITS.map((limit) => {
    const value = Number(record[limit.key]);
    const result = value > limit.max ? 'Too high' : value < limit.min ? 'Too low' : 'OK';
    return { key: limit.key, label: limit.label, value, limitText: describeLimit(limit), result, isOk: result === 'OK' };
  });

/** The three checks behind the status. A sample is Safe only when all of them pass. */
export function getChecks(record) {
  const limits = checkLimits(record);
  const outside = limits.filter(({ isOk }) => !isOk);
  return [
    {
      name: 'Limits',
      isOk: outside.length === 0,
      text: outside.length === 0
        ? `All ${limits.length} limited values are within their limits`
        : `${outside.length} of ${limits.length} values outside the limit: ${outside.map(({ label }) => label).join(', ')}`
    },
    {
      name: 'Model score',
      isOk: record.drinkabilityScore >= SAFE_FROM,
      text: `Model score is ${record.drinkabilityScore.toFixed(1)}; Safe needs ${SAFE_FROM} or more`
    },
    {
      name: 'Usual values',
      isOk: !record.isAnomaly,
      text: record.isAnomaly ? 'The values together are unusual' : 'The values together look usual'
    }
  ];
}

/** Headline and one sentence that says what the result means. */
export function explainResult(record) {
  const outside = checkLimits(record).filter(({ isOk }) => !isOk);
  const names = outside.map(({ label }) => label).join(', ');
  const isLowScore = record.drinkabilityScore < SAFE_FROM;

  let reason = 'All three checks passed for these measurements. Bacteria are not part of this analysis.';
  if (outside.length > 0) {
    reason = `${names} ${outside.length === 1 ? 'is outside its limit' : 'are outside their limits'}. See what to do.`;
  } else if (isLowScore) {
    reason = 'Every value is within its limit, but the model does not rate this water as clean. Take a second sample.';
  } else if (record.isAnomaly) {
    reason = 'The values look clean, but this combination is unusual. Check the numbers and test again.';
  }

  const headline = {
    Safe: 'Safe',
    Moderate: outside.length > 0 ? 'Moderate: needs treatment' : 'Moderate: test again',
    Critical: 'Critical: do not drink'
  }[record.riskStatus];
  return { headline, reason };
}
