/**
 * AquaSense AI - Dashboard Statistics
 *
 * Turns stored water records into the figures shown on the dashboard.
 * Pure functions without database access, so they can be tested directly.
 */
import { WATER_SAFETY_LIMITS as LIMITS } from './waterAdvisor.js';
import { writeSummary } from './summaryWriter.js';

// The seven parameters that have a limit, with a short form of the advisor's treatment
export const LIMITED_PARAMETERS = [
  { key: 'ph', label: 'pH', min: LIMITS.MINIMUM_SAFE_PH, max: LIMITS.MAXIMUM_SAFE_PH, unit: '', action: 'neutralization of pH' },
  { key: 'turbidity', label: 'Turbidity', max: LIMITS.MAXIMUM_TURBIDITY_NTU, unit: 'NTU', action: 'coagulation and filtration' },
  { key: 'do', label: 'Dissolved oxygen', min: LIMITS.MINIMUM_DISSOLVED_OXYGEN_MG_L, unit: 'mg/L', action: 'aeration' },
  { key: 'bod', label: 'BOD', max: LIMITS.MAXIMUM_BIOCHEMICAL_DEMAND_MG_L, unit: 'mg/L', action: 'biological filtration or advanced oxidation' },
  { key: 'lead', label: 'Lead', max: LIMITS.MAXIMUM_LEAD_MG_L, unit: 'mg/L', action: 'reverse osmosis or ion exchange' },
  { key: 'mercury', label: 'Mercury', max: LIMITS.MAXIMUM_MERCURY_MG_L, unit: 'mg/L', action: 'activated carbon and reverse osmosis' },
  { key: 'arsenic', label: 'Arsenic', max: LIMITS.MAXIMUM_ARSENIC_MG_L, unit: 'mg/L', action: 'activated alumina or ferric chloride' }
];

// A value this close to its limit is reported before the limit is broken
const NEAR_LIMIT_SHARE = 0.8;
const NEAR_LIMIT_PH_MARGIN = 0.2; // pH is a logarithmic scale, so a share of the limit has no meaning

const RISK_ORDER = { Critical: 0, Moderate: 1, Safe: 2 };
const MAX_DAILY_POINTS = 62;
const RECENT_SAMPLES = 8;

// e.g. "6.5 – 8.5" or "5 NTU"
export const formatLimit = ({ min, max, unit }) =>
  `${[min, max].filter((limit) => limit !== undefined).join(' – ')} ${unit}`.trim();

const percentage = (part, total) => (total ? Number(((part / total) * 100).toFixed(1)) : 0);

/**
 * Lists the limits one record exceeds, in the order of LIMITED_PARAMETERS.
 */
export function findExceededLimits(record) {
  return LIMITED_PARAMETERS.flatMap(({ key, label, min, max, unit, action }) => {
    const value = record[key];
    if (max !== undefined && value > max) return [{ key, label, value, limit: max, direction: 'above', unit, action }];
    if (min !== undefined && value < min) return [{ key, label, value, limit: min, direction: 'below', unit, action }];
    return [];
  });
}

/**
 * Lists the values that are still allowed but close to their limit, closest first.
 */
export function findNearLimits(record) {
  const nearLimits = [];
  for (const { key, label, min, max, unit } of LIMITED_PARAMETERS) {
    const value = record[key];
    if ((max !== undefined && value > max) || (min !== undefined && value < min)) continue;
    const isPh = key === 'ph';
    if (max !== undefined && value >= (isPh ? max - NEAR_LIMIT_PH_MARGIN : max * NEAR_LIMIT_SHARE)) {
      nearLimits.push({ key, label, value, limit: max, limitType: 'maximum', unit, closeness: value / max });
    } else if (min !== undefined && value <= (isPh ? min + NEAR_LIMIT_PH_MARGIN : min / NEAR_LIMIT_SHARE)) {
      nearLimits.push({ key, label, value, limit: min, limitType: 'minimum', unit, closeness: min / value });
    }
  }
  return nearLimits.sort((a, b) => b.closeness - a.closeness);
}

/**
 * Headline figures of one period. A sample complies when no limit is exceeded.
 */
function summarizePeriod(records) {
  const countByStatus = (status) => records.filter((record) => record.riskStatus === status).length;
  const total = records.length;
  const scoreSum = records.reduce((sum, record) => sum + record.drinkabilityScore, 0);
  return {
    total,
    safe: countByStatus('Safe'),
    moderate: countByStatus('Moderate'),
    critical: countByStatus('Critical'),
    anomalies: records.filter((record) => record.isAnomaly).length,
    complianceRate: percentage(records.filter((record) => findExceededLimits(record).length === 0).length, total),
    averageScore: total ? Number((scoreSum / total).toFixed(1)) : 0
  };
}

/**
 * One entry per station, worst current condition first. The latest sample defines the
 * current condition, so a station leaves the top once a newer sample is safe.
 */
export function rankStations(records) {
  const recordsByStation = new Map();
  for (const record of records) {
    if (!recordsByStation.has(record.location)) recordsByStation.set(record.location, []);
    recordsByStation.get(record.location).push(record);
  }

  return [...recordsByStation.entries()]
    .map(([location, stationRecords]) => {
      const latest = stationRecords.reduce((newest, record) => (record.timestamp >= newest.timestamp ? record : newest));
      const exceededParameters = countExceededParameters(stationRecords);
      const topIssue = exceededParameters[0];
      return {
        location,
        ...summarizePeriod(stationRecords),
        exceededRates: Object.fromEntries(exceededParameters.map(({ key, percentage }) => [key, percentage])),
        topIssue: topIssue?.count > 0 ? topIssue.label : null,
        recent: [...stationRecords]
          .sort((a, b) => a.timestamp - b.timestamp)
          .slice(-RECENT_SAMPLES)
          .map(({ timestamp, riskStatus }) => ({ timestamp, riskStatus })),
        latest: {
          timestamp: latest.timestamp,
          riskStatus: latest.riskStatus,
          drinkabilityScore: latest.drinkabilityScore,
          isAnomaly: Boolean(latest.isAnomaly),
          exceeded: findExceededLimits(latest),
          nearLimits: findNearLimits(latest)
        }
      };
    })
    .sort(
      (a, b) =>
        RISK_ORDER[a.latest.riskStatus] - RISK_ORDER[b.latest.riskStatus] ||
        b.latest.exceeded.length - a.latest.exceeded.length ||
        a.complianceRate - b.complianceRate ||
        a.location.localeCompare(b.location)
    );
}

/**
 * How many samples exceed each limit, most frequent first.
 */
function countExceededParameters(records) {
  const counts = Object.fromEntries(LIMITED_PARAMETERS.map(({ key }) => [key, 0]));
  for (const record of records) {
    for (const { key } of findExceededLimits(record)) counts[key]++;
  }
  return LIMITED_PARAMETERS.map(({ key, label, min, max, unit }) => ({
    key,
    label,
    limit: formatLimit({ min, max, unit }),
    limitType: min !== undefined && max !== undefined ? 'range' : max !== undefined ? 'maximum' : 'minimum',
    count: counts[key],
    percentage: percentage(counts[key], records.length)
  })).sort((a, b) => b.count - a.count);
}

/**
 * Risk counts per day, or per month when there are too many days to read.
 */
export function buildTrend(records, timeZone = 'UTC') {
  const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  const days = records.map((record) => dayFormat.format(record.timestamp));
  const isMonthly = new Set(days).size > MAX_DAILY_POINTS;

  const points = new Map();
  records.forEach((record, index) => {
    const period = isMonthly ? days[index].slice(0, 7) : days[index];
    if (!points.has(period)) points.set(period, { period, Safe: 0, Moderate: 0, Critical: 0 });
    points.get(period)[record.riskStatus]++;
  });
  return {
    unit: isMonthly ? 'month' : 'day',
    points: [...points.values()].sort((a, b) => a.period.localeCompare(b.period))
  };
}

/**
 * Everything the page of one station shows. Records must be sorted from oldest to newest.
 */
export function buildStationReport(records, maxSamples) {
  const [station] = rankStations(records);
  return {
    ...station,
    firstSample: records[0].timestamp,
    parameters: countExceededParameters(records),
    limits: Object.fromEntries(LIMITED_PARAMETERS.map(({ key, min, max }) => [key, { min, max }])),
    samples: records.slice(-maxSamples).map((record) => ({ ...record, exceeded: findExceededLimits(record) }))
  };
}

export function buildDashboard(records, previousRecords, timeZone) {
  const stations = rankStations(records);
  const figures = {
    summary: {
      ...summarizePeriod(records),
      stationCount: stations.length,
      stationsNeedingAttention: stations.filter((station) => station.latest.riskStatus !== 'Safe').length
    },
    previous: previousRecords.length > 0 ? summarizePeriod(previousRecords) : null,
    stations,
    parameters: countExceededParameters(records)
  };
  return {
    ...figures,
    trend: buildTrend(records, timeZone),
    writtenSummary: writeSummary(records, figures, timeZone)
  };
}
