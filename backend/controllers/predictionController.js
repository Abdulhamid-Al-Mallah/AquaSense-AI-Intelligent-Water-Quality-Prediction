import childProcess from 'child_process';
import path from 'path';
import fileSystem from 'fs';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import asyncHandler from 'express-async-handler';
import WaterRecord from '../models/WaterRecord.js';
import { analyzeParameters } from '../utils/waterAdvisor.js';
import { estimateDoses } from '../utils/treatmentDose.js';

// Setup current directory path for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Dates without a time zone can look up to a day ahead
const CLOCK_TOLERANCE_MS = 24 * 60 * 60 * 1000;

// The 8 model inputs, with the alternative column names accepted from datasets
const WATER_PARAMETERS = [
  { key: 'ph', label: 'pH', aliases: ['pH'] },
  { key: 'turbidity', label: 'Turbidity', aliases: ['Turbidity (NTU)', 'Turbidity'] },
  { key: 'temperature', label: 'Temperature', aliases: ['Temperature (°C)', 'Temperature'] },
  { key: 'do', label: 'Dissolved Oxygen (DO)', aliases: ['DO (mg/L)', 'DO'] },
  { key: 'bod', label: 'Biochemical Oxygen Demand (BOD)', aliases: ['BOD (mg/L)', 'BOD'] },
  { key: 'lead', label: 'Lead', aliases: ['Lead (mg/L)', 'Lead'] },
  { key: 'mercury', label: 'Mercury', aliases: ['Mercury (mg/L)', 'Mercury'] },
  { key: 'arsenic', label: 'Arsenic', aliases: ['Arsenic (mg/L)', 'Arsenic'] }
];

/**
 * Converts one measurement to a number. Number(null) and Number('') are 0 in JavaScript,
 * so missing values are rejected explicitly instead of being read as "none detected".
 */
function parseMeasurement(label, rawValue) {
  const isText = typeof rawValue === 'string' && rawValue.trim() !== '';
  const measurement = isText || typeof rawValue === 'number' ? Number(rawValue) : NaN;
  if (!Number.isFinite(measurement)) {
    throw new Error(`The value for ${label} is missing or is not a valid number.`);
  }
  return measurement;
}

/**
 * Reads an optional value that is only used for the treatment amounts, not by the model.
 */
function parseOptionalValue(label, rawValue) {
  if (rawValue === undefined || rawValue === null || rawValue === '') return null;
  const value = parseMeasurement(label, rawValue);
  if (value < 0) throw new Error(`${label} cannot be a negative value.`);
  return value;
}

/**
 * Reads the sample date, or the current time when it is empty. JavaScript reads 05.12.2026 as
 * 12 May, so dotted dates are read as day.month.year and 05/12/2026, which has two meanings, is refused.
 */
function readTimestamp(rawValue) {
  if (!rawValue) return new Date();
  if (typeof rawValue !== 'string') return new Date(rawValue);
  const text = rawValue.trim();
  const dotted = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/);
  if (dotted) {
    const [day, month, year, hour = 0, minute = 0] = dotted.slice(1).map((part) => (part === undefined ? undefined : Number(part)));
    const date = new Date(year, month - 1, day, hour, minute);
    return date.getMonth() === month - 1 && date.getDate() === day ? date : new Date(NaN);
  }
  return /^\d{1,2}[/-]\d{1,2}[/-]\d{4}/.test(text) ? new Date(NaN) : new Date(text);
}

/**
 * Validates and standardizes water quality lab parameters entered by users.
 * Ensures all numbers are non-negative and within realistic physical ranges.
 * 
 * @param {Object} inputData - Raw water reading submitted from client
 * @returns {Object} Cleaned, validated numbers and metadata
 */
export function validateAndCleanWaterParameters(inputData) {
  if (!inputData || typeof inputData !== 'object' || Array.isArray(inputData)) {
    throw new Error('Each sample must be an object with the 8 water parameters.');
  }

  const cleaned = {};
  for (const { key, label, aliases } of WATER_PARAMETERS) {
    const matchingKey = [key, ...aliases].find((name) => inputData[name] !== undefined);
    cleaned[key] = parseMeasurement(label, inputData[matchingKey]);
  }

  if (cleaned.ph < 0 || cleaned.ph > 14) {
    throw new Error(`pH value (${cleaned.ph}) must be between 0.0 and 14.0.`);
  }
  if (cleaned.temperature < 0 || cleaned.temperature > 100) {
    throw new Error(`Temperature (${cleaned.temperature} °C) must be between 0 and 100.`);
  }
  for (const { key, label } of WATER_PARAMETERS) {
    if (key !== 'temperature' && cleaned[key] < 0) {
      throw new Error(`${label} cannot be a negative value.`);
    }
  }

  const timestamp = readTimestamp(inputData.timestamp);
  if (isNaN(timestamp.getTime())) {
    throw new Error('The sample date is not valid. Write it as 2026-12-25 09:00.');
  }
  // A future date would stay the "latest sample" and hide every real sample after it
  if (timestamp.getTime() > Date.now() + CLOCK_TOLERANCE_MS) {
    throw new Error('The sample date is in the future.');
  }

  return {
    ...cleaned,
    alkalinity: parseOptionalValue('Alkalinity', inputData.alkalinity),
    location: String(inputData.location ?? '').trim() || 'Main Lab',
    timestamp
  };
}

/**
 * Locates the Python executable with machine learning packages installed.
 */
function getPythonExecutablePath() {
  if (process.env.PYTHON_PATH && fileSystem.existsSync(process.env.PYTHON_PATH)) {
    return process.env.PYTHON_PATH;
  }

  const localAppDataPath = process.env.LOCALAPPDATA || '';
  const standardPython312Path = path.join(localAppDataPath, 'Programs', 'Python', 'Python312', 'python.exe');
  if (fileSystem.existsSync(standardPython312Path)) {
    return standardPython312Path;
  }

  return 'python';
}

/**
 * Runs the Python prediction script once for a list of samples, so the model is
 * loaded a single time. Samples are sent through stdin to avoid command-length limits.
 * 
 * @param {Object[]} samples - Validated water parameters
 * @returns {Promise<Object[]>} One prediction per sample, in the same order
 */
export function executePythonBatchPrediction(samples) {
  return new Promise((resolve, reject) => {
    const pythonExecutable = getPythonExecutablePath();
    const scriptPath = path.resolve(__dirname, '..', 'ml-predict', 'predict.py');

    const parametersPayload = JSON.stringify(
      samples.map((sample) => ({
        pH: sample.ph,
        Turbidity: sample.turbidity,
        Temperature: sample.temperature,
        DO: sample.do,
        BOD: sample.bod,
        Lead: sample.lead,
        Mercury: sample.mercury,
        Arsenic: sample.arsenic
      }))
    );

    const pythonChildProcess = childProcess.spawn(pythonExecutable, [scriptPath]);

    let standardOutput = '';
    let standardError = '';

    pythonChildProcess.stdout.on('data', (chunk) => {
      standardOutput += chunk.toString();
    });

    pythonChildProcess.stderr.on('data', (chunk) => {
      standardError += chunk.toString();
    });

    pythonChildProcess.on('close', (exitCode) => {
      if (exitCode !== 0) {
        return reject(
          new Error(`Prediction process failed with exit code ${exitCode}. Details: ${standardError || standardOutput}`)
        );
      }

      try {
        const trimmedOutput = standardOutput.trim();
        const firstBraceIndex = trimmedOutput.indexOf('{');
        const lastBraceIndex = trimmedOutput.lastIndexOf('}');

        if (firstBraceIndex === -1 || lastBraceIndex === -1 || lastBraceIndex < firstBraceIndex) {
          return reject(new Error(`Unable to find JSON in script output: ${standardOutput}`));
        }

        const jsonSubstring = trimmedOutput.substring(firstBraceIndex, lastBraceIndex + 1);
        const parsedResponse = JSON.parse(jsonSubstring);

        if (!parsedResponse.success) {
          return reject(new Error(parsedResponse.error || 'Prediction process reported failure.'));
        }

        if (parsedResponse.predictions?.length !== samples.length) {
          return reject(new Error('Prediction process returned an unexpected number of results.'));
        }

        resolve(parsedResponse.predictions);
      } catch (parseError) {
        reject(new Error(`Error reading prediction response: ${parseError.message}. Output was: ${standardOutput}`));
      }
    });

    pythonChildProcess.on('error', (processError) => {
      reject(new Error(`Could not start Python at "${pythonExecutable}": ${processError.message}`));
    });

    // A failed process is already reported by the 'close' and 'error' handlers
    pythonChildProcess.stdin.on('error', () => {});
    pythonChildProcess.stdin.end(parametersPayload);
  });
}

/**
 * Predicts a single validated sample.
 */
export async function executePythonPrediction(cleanParameters) {
  const [prediction] = await executePythonBatchPrediction([cleanParameters]);
  return prediction;
}

/**
 * Combines measurements, model output and guideline checks into one record.
 */
function buildWaterRecord(cleanParams, prediction, submittedBy) {
  const advisory = analyzeParameters(cleanParams, prediction.drinkabilityScore, prediction.isAnomaly);
  return {
    ...cleanParams,
    submittedBy,
    drinkabilityScore: prediction.drinkabilityScore,
    predictedClass: prediction.predictedClass,
    riskStatus: advisory.riskStatus,
    isAnomaly: Boolean(prediction.isAnomaly),
    anomalyScore: Number(prediction.anomalyScore || 0),
    warnings: advisory.warnings,
    recommendations: advisory.recommendations,
    doses: estimateDoses(cleanParams)
  };
}

/**
 * Validates samples and separates the usable ones from the rejected ones.
 */
export function partitionSamples(sampleList) {
  const validSamples = [];
  const rejected = [];
  sampleList.forEach((rawSample, index) => {
    try {
      validSamples.push(validateAndCleanWaterParameters(rawSample));
    } catch (validationError) {
      rejected.push({ row: index + 1, error: validationError.message });
    }
  });
  return { validSamples, rejected };
}

/**
 * Predict water quality for a single lab sample or a batch list of samples.
 * Route: POST /api/predict
 */
export const predictWaterQuality = asyncHandler(async (request, response) => {
  const requestPayload = request.body;
  const isBatchRequest = Array.isArray(requestPayload);
  const sampleList = isBatchRequest ? requestPayload : [requestPayload];

  if (sampleList.length === 0) {
    response.status(400);
    throw new Error('Please provide at least one sample with water parameters.');
  }

  const { validSamples, rejected } = partitionSamples(sampleList);
  if (rejected.length > 0) {
    response.status(400);
    throw new Error(isBatchRequest ? `Row ${rejected[0].row}: ${rejected[0].error}` : rejected[0].error);
  }

  const predictions = await executePythonBatchPrediction(validSamples);
  const savedRecords = await WaterRecord.insertMany(
    validSamples.map((sample, index) => buildWaterRecord(sample, predictions[index], request.user._id))
  );

  response.status(201).json({
    success: true,
    count: savedRecords.length,
    data: isBatchRequest ? savedRecords : savedRecords[0]
  });
});

/**
 * Predict a single sample without saving it. Used for manual analysis and the "What-If" simulator.
 * Route: POST /api/predict/simulate
 */
export const simulateWaterQuality = asyncHandler(async (request, response) => {
  const { validSamples, rejected } = partitionSamples([request.body]);
  if (rejected.length > 0) {
    response.status(400);
    throw new Error(rejected[0].error);
  }

  const prediction = await executePythonPrediction(validSamples[0]);
  response.status(200).json({
    success: true,
    data: buildWaterRecord(validSamples[0], prediction, request.user._id)
  });
});

/**
 * Get historical water test records with optional search and date filters.
 * Route: GET /api/history
 */
export const getHistory = asyncHandler(async (request, response) => {
  const {
    location,
    riskStatus,
    startDate,
    endDate,
    limit = 100,
    page = 1
  } = request.query;

  const filterCriteria = {};

  if (location) {
    // Station names are matched as plain text, so characters like ( or + are not regex syntax
    const escapedLocation = String(location).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filterCriteria.location = { $regex: escapedLocation, $options: 'i' };
  }

  if (riskStatus) {
    filterCriteria.riskStatus = riskStatus;
  }

  if (startDate || endDate) {
    filterCriteria.timestamp = {};
    if (startDate) filterCriteria.timestamp.$gte = new Date(startDate);
    if (endDate) filterCriteria.timestamp.$lte = new Date(endDate);
  }

  const pageNumber = Math.max(1, Math.trunc(Number(page)) || 1);
  const pageSize = Math.max(1, Math.trunc(Number(limit)) || 100);
  const skipCount = (pageNumber - 1) * pageSize;

  const totalCount = await WaterRecord.countDocuments(filterCriteria);
  const records = await WaterRecord.find(filterCriteria)
    .sort({ timestamp: -1, _id: -1 }) // _id keeps pages stable when timestamps are equal
    .skip(skipCount)
    .limit(pageSize)
    .populate('submittedBy', 'name email role');

  response.status(200).json({
    success: true,
    total: totalCount,
    page: pageNumber,
    pages: Math.ceil(totalCount / pageSize),
    count: records.length,
    data: records
  });
});

/**
 * Get the full saved result of one sample.
 * Route: GET /api/history/:id
 */
export const getRecord = asyncHandler(async (request, response) => {
  const { id } = request.params;
  const record = mongoose.isValidObjectId(id) && (await WaterRecord.findById(id).populate('submittedBy', 'name'));
  if (!record) {
    response.status(404);
    throw new Error('This sample was not found. It may have been deleted.');
  }
  response.status(200).json({ success: true, data: record });
});

/**
 * List the station names, so a new sample can use the same spelling as the earlier ones.
 * Route: GET /api/stations
 */
export const getStationNames = asyncHandler(async (request, response) => {
  const names = await WaterRecord.distinct('location');
  response.status(200).json({ success: true, data: names.sort((a, b) => a.localeCompare(b)) });
});

/**
 * Delete a specific record by its database ID.
 * Route: DELETE /api/history/:id
 */
export const deleteRecord = asyncHandler(async (request, response) => {
  const recordId = request.params.id;
  const existingRecord = await WaterRecord.findById(recordId);

  if (!existingRecord) {
    response.status(404);
    throw new Error(`No record found with ID: ${recordId}`);
  }

  await existingRecord.deleteOne();

  response.status(200).json({
    success: true,
    message: 'Water record deleted successfully.',
    data: {}
  });
});

/**
 * Validates and predicts an uploaded batch. Invalid rows are skipped and reported.
 */
async function analyzeBatchRequest(request, response) {
  const { samples } = request.body;
  const sampleList = Array.isArray(samples) ? samples : (Array.isArray(request.body) ? request.body : []);

  if (sampleList.length === 0) {
    response.status(400);
    throw new Error('Please provide an array of samples under "samples" or in the request body.');
  }

  const { validSamples, rejected } = partitionSamples(sampleList);
  if (validSamples.length === 0) {
    response.status(400);
    throw new Error(`None of the submitted samples are valid. Row ${rejected[0].row}: ${rejected[0].error}`);
  }

  const predictions = await executePythonBatchPrediction(validSamples);
  const records = validSamples.map((sample, index) =>
    buildWaterRecord(sample, predictions[index], request.user._id)
  );
  return { records, rejected };
}

function formatBatchResponse(records, rejected) {
  const countByStatus = (status) => records.filter((record) => record.riskStatus === status).length;
  return {
    success: true,
    totalSubmitted: records.length + rejected.length,
    totalProcessed: records.length,
    rejected,
    statistics: {
      safe: countByStatus('Safe'),
      moderate: countByStatus('Moderate'),
      critical: countByStatus('Critical'),
      anomaliesDetected: records.filter((record) => record.isAnomaly).length
    },
    data: records
  };
}

/**
 * Leaves out samples that are already saved with the same station, time and values,
 * so uploading a file twice does not count its samples twice.
 */
export function withoutSavedCopies(records, earlierRecords) {
  const identify = (record) =>
    JSON.stringify([record.location, record.timestamp.getTime(), ...WATER_PARAMETERS.map(({ key }) => record[key])]);
  const saved = new Set(earlierRecords.map(identify));
  return records.filter((record) => !saved.has(identify(record)));
}

/**
 * Batch import: predicts every sample and saves the results.
 * Route: POST /api/predict/batch
 */
export const batchPredictWaterQuality = asyncHandler(async (request, response) => {
  const { records, rejected } = await analyzeBatchRequest(request, response);
  const earlierRecords = await WaterRecord.find({
    location: { $in: [...new Set(records.map(({ location }) => location))] },
    timestamp: { $in: records.map(({ timestamp }) => timestamp) }
  }).lean();
  const newRecords = withoutSavedCopies(records, earlierRecords);
  const savedRecords = await WaterRecord.insertMany(newRecords);
  response.status(201).json({
    ...formatBatchResponse(savedRecords, rejected),
    alreadySaved: records.length - newRecords.length
  });
});

/**
 * Predicts every sample of a batch without saving anything.
 * Route: POST /api/predict/batch/simulate
 */
export const simulateBatchWaterQuality = asyncHandler(async (request, response) => {
  const { records, rejected } = await analyzeBatchRequest(request, response);
  response.status(200).json(formatBatchResponse(records, rejected));
});
