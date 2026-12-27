import WaterRecord from '../models/WaterRecord.js';
import asyncHandler from 'express-async-handler';
import { buildDashboard, buildStationReport } from '../utils/dashboardStats.js';
import { listProblems } from '../utils/stationProblems.js';

const DASHBOARD_FIELDS =
  'location timestamp ph turbidity do bod lead mercury arsenic drinkabilityScore riskStatus isAnomaly';

const MEASURED_FIELDS = ['ph', 'turbidity', 'do', 'bod', 'lead', 'mercury', 'arsenic', 'drinkabilityScore'];

const MAX_STATION_SAMPLES = 100; // More points than this cannot be read in the small charts

function parseDate(value) {
  if (!value) return null;
  const date = new Date(String(value));
  return isNaN(date.getTime()) ? undefined : date;
}

function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns every dashboard figure for a period and station, plus the headline figures of
 * the equally long period just before it.
 * Route: GET /api/analytics/dashboard?startDate=&endDate=&location=&timeZone=
 */
export const getDashboard = asyncHandler(async (request, response) => {
  const startDate = parseDate(request.query.startDate);
  const endDate = parseDate(request.query.endDate);
  const timeZone = String(request.query.timeZone || 'UTC');
  if (startDate === undefined || endDate === undefined || !isValidTimeZone(timeZone)) {
    response.status(400);
    throw new Error('The dashboard dates or time zone are not valid.');
  }
  if (startDate && endDate && startDate > endDate) {
    response.status(400);
    throw new Error('The start date must be before the end date.');
  }

  const stationFilter = request.query.location ? { location: String(request.query.location) } : {};
  const findRecords = (timestamp) =>
    WaterRecord.find({ ...stationFilter, ...(Object.keys(timestamp).length > 0 && { timestamp }) })
      .select(DASHBOARD_FIELDS)
      .lean();

  const currentPeriod = { ...(startDate && { $gte: startDate }), ...(endDate && { $lte: endDate }) };
  const hasPreviousPeriod = startDate && endDate;
  const [records, previousRecords, lastSamples] = await Promise.all([
    findRecords(currentPeriod),
    hasPreviousPeriod
      ? findRecords({ $gte: new Date(startDate.getTime() - (endDate - startDate)), $lt: startDate })
      : [],
    // Every station ever sampled, so stations missing from the period are noticed
    WaterRecord.aggregate([
      { $group: { _id: '$location', lastSample: { $max: '$timestamp' } } },
      { $project: { _id: 0, location: '$_id', lastSample: 1 } },
      { $sort: { location: 1 } }
    ])
  ]);

  response.status(200).json({
    success: true,
    data: { ...buildDashboard(records, previousRecords, timeZone), lastSamples }
  });
});

/**
 * Writes the summary for the exact samples of a report, which may not be saved yet.
 * Route: POST /api/analytics/written-summary { records, timeZone }
 */
export const createWrittenSummary = asyncHandler(async (request, response) => {
  const timeZone = String(request.body?.timeZone || 'UTC');
  const records = Array.isArray(request.body?.records)
    ? request.body.records.map((record) => ({ ...record, timestamp: new Date(record?.timestamp) }))
    : [];
  const isValidRecord = (record) =>
    !isNaN(record.timestamp.getTime()) &&
    typeof record.location === 'string' &&
    MEASURED_FIELDS.every((field) => Number.isFinite(record[field]));
  if (records.length === 0 || !records.every(isValidRecord) || !isValidTimeZone(timeZone)) {
    response.status(400);
    throw new Error('The samples or time zone are not valid.');
  }
  response.status(200).json({ success: true, data: buildDashboard(records, [], timeZone).writtenSummary });
});

/**
 * Returns the history figures, latest measurements and problems of one station.
 * Route: GET /api/analytics/station?name=
 */
export const getStation = asyncHandler(async (request, response) => {
  const location = String(request.query.name || '');
  const records = await WaterRecord.find({ location })
    .sort({ timestamp: 1, _id: 1 })
    .select(`${DASHBOARD_FIELDS} temperature alkalinity`)
    .lean();
  if (records.length === 0) {
    response.status(404);
    throw new Error(`No samples are saved for the station "${location}".`);
  }
  response.status(200).json({ success: true, data: { ...buildStationReport(records, MAX_STATION_SAMPLES), ...listProblems(records) } });
});

/**
 * Returns overall statistical summary (KPIs) of all water quality samples tested.
 * Route: GET /api/analytics/summary
 */
export const getSummary = asyncHandler(async (request, response) => {
  const totalSamplesTested = await WaterRecord.countDocuments();

  // If database is empty, return a clean default summary
  if (totalSamplesTested === 0) {
    return response.status(200).json({
      success: true,
      data: {
        totalTests: 0,
        averageDrinkability: 0,
        criticalCount: 0,
        moderateCount: 0,
        safeCount: 0,
        latestRecord: null
      }
    });
  }

  // Calculate fleet-wide averages and status counts using MongoDB aggregation
  const statisticsAggregation = await WaterRecord.aggregate([
    {
      $group: {
        _id: null,
        averageDrinkability: { $avg: '$drinkabilityScore' },
        criticalCount: {
          $sum: {
            $cond: [{ $eq: ['$riskStatus', 'Critical'] }, 1, 0]
          }
        },
        moderateCount: {
          $sum: {
            $cond: [{ $eq: ['$riskStatus', 'Moderate'] }, 1, 0]
          }
        },
        safeCount: {
          $sum: {
            $cond: [{ $eq: ['$riskStatus', 'Safe'] }, 1, 0]
          }
        }
      }
    }
  ]);

  // Find the single most recent water test record
  const latestTestRecord = await WaterRecord.findOne()
    .sort({ timestamp: -1 })
    .populate('submittedBy', 'name email role');

  const calculatedStats = statisticsAggregation[0] || {
    averageDrinkability: 0,
    criticalCount: 0,
    moderateCount: 0,
    safeCount: 0
  };

  response.status(200).json({
    success: true,
    data: {
      totalTests: totalSamplesTested,
      averageDrinkability: Number(calculatedStats.averageDrinkability.toFixed(2)),
      criticalCount: calculatedStats.criticalCount,
      moderateCount: calculatedStats.moderateCount,
      safeCount: calculatedStats.safeCount,
      latestRecord: latestTestRecord
    }
  });
});
