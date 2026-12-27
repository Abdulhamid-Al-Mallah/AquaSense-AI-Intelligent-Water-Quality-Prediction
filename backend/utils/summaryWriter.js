/**
 * AquaSense AI - Written Summary
 *
 * Turns the dashboard figures into a few plain sentences for the dashboard and reports.
 * Fixed rules, no language model: the same figures always give the same text.
 */
const MAX_NAMES = 3;

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const joinNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);

function describeSamples(records, stationCount, timeZone) {
  const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const days = records.map((record) => dayFormat.format(record.timestamp)).sort();
  const period = days[0] === days.at(-1) ? `on ${days[0]}` : `between ${days[0]} and ${days.at(-1)}`;
  return `${plural(records.length, 'sample')} from ${plural(stationCount, 'station')} ${records.length === 1 ? 'was' : 'were'} taken ${period}.`;
}

function describeCompliance({ complianceRate, critical }, previous) {
  const result = `${complianceRate}% of samples are within all limits, and ${critical || 'none'} ${critical === 1 ? 'is' : 'are'} critical.`;
  if (!previous) return result;
  const change = Number((complianceRate - previous.complianceRate).toFixed(1));
  if (change === 0) return `${result} The share within limits did not change from the previous period.`;
  return `${result} The share within limits ${change > 0 ? 'rose' : 'fell'} from ${previous.complianceRate}% in the previous period.`;
}

function describeStations(stations) {
  const unsafe = stations.filter(({ latest }) => latest.riskStatus !== 'Safe');
  if (unsafe.length === 0) return 'The latest sample of every station is safe.';
  const names = joinNames(unsafe.slice(0, MAX_NAMES).map(({ location }) => location));
  const verb = unsafe.length === 1 ? 'needs' : 'need';
  return `${plural(unsafe.length, 'station')} ${verb} action${unsafe.length > MAX_NAMES ? ', starting with' : ':'} ${names}.`;
}

function describeTopProblem(parameters) {
  const highest = Math.max(...parameters.map(({ count }) => count));
  if (highest === 0) return 'No limit was exceeded.';
  const top = parameters.filter(({ count }) => count === highest);
  if (top.length > MAX_NAMES) return `No single problem stands out: ${top.length} limits are exceeded equally often.`;
  return top.length === 1
    ? `The most common problem is ${top[0].label}, outside its limit in ${top[0].percentage}% of samples.`
    : `The most common problems are ${joinNames(top.map(({ label }) => label))}, each outside its limit in ${top[0].percentage}% of samples.`;
}

function describeNearLimits(stations) {
  const warnings = stations
    .flatMap(({ location, latest }) => latest.nearLimits.map((nearLimit) => ({ location, ...nearLimit })))
    .sort((a, b) => b.closeness - a.closeness);
  if (warnings.length === 0) return null;
  const { location, label, value, limit, limitType, unit } = warnings[0];
  const closest = `${label} at ${location} (${Number(value.toFixed(4))}, ${limitType} ${limit}${unit && ` ${unit}`})`;
  return warnings.length === 1
    ? `Early warning: ${closest} is close to its limit.`
    : `Early warning: ${warnings.length} values are close to their limits. The closest is ${closest}.`;
}

/**
 * @param {Object[]} records - The samples of the period
 * @param {Object} figures - The summary, previous, stations and parameters of buildDashboard
 * @returns {string[]} One entry per sentence group, empty without samples
 */
export function writeSummary(records, { summary, previous, stations, parameters }, timeZone = 'UTC') {
  if (records.length === 0) return [];
  return [
    describeSamples(records, stations.length, timeZone),
    describeCompliance(summary, previous),
    describeStations(stations),
    describeTopProblem(parameters),
    describeNearLimits(stations)
  ].filter(Boolean);
}
