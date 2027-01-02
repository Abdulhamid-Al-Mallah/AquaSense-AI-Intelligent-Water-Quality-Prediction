/**
 * AquaSense AI - Demonstration Data
 *
 * Fills the database with the invented samples of demo-samples/demo_history.csv, so the
 * dashboard and station pages have something to show. The dates are moved so that the newest
 * sample is from yesterday. Every sample goes through the real models and safety checks.
 *
 *   npm run seed              adds the samples, or replaces the ones added earlier
 *   npm run seed -- --remove  removes them again
 *
 * Only samples added by this script are ever changed or removed.
 */
import fileSystem from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import WaterRecord from './models/WaterRecord.js';
import { buildWaterRecord, executePythonBatchPrediction, partitionSamples } from './controllers/predictionController.js';
import { parseSamplesCsv } from '../frontend/src/utils/parseSamplesCsv.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SAMPLES_PATH = path.join(__dirname, '..', 'demo-samples', 'demo_history.csv');
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

// Fixed ids tell these samples apart from real ones. Generated ids start with the current
// time in seconds, and this prefix stands for 1970.
const ID_PREFIX = '00000000a95a5eed';
const seedId = (number) => new mongoose.Types.ObjectId(ID_PREFIX + number.toString(16).padStart(8, '0'));
const SEEDED_RECORDS = { _id: { $gte: seedId(0), $lte: seedId(0xffffffff) } };

const startOfDay = (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

/** Moves all samples by the same number of days, so the newest one is from yesterday. */
function moveToRecentDates(samples) {
  const newest = new Date(Math.max(...samples.map(({ timestamp }) => timestamp.getTime())));
  const days = Math.round((startOfDay(new Date()) - startOfDay(newest)) / MILLISECONDS_PER_DAY) - 1;
  return samples.map((sample) => {
    const timestamp = new Date(sample.timestamp);
    timestamp.setDate(timestamp.getDate() + days);
    return { ...sample, timestamp };
  });
}

async function buildSeedRecords() {
  const { validSamples, rejected } = partitionSamples(parseSamplesCsv(fileSystem.readFileSync(SAMPLES_PATH, 'utf8')));
  if (rejected.length > 0) throw new Error(`Row ${rejected[0].row}: ${rejected[0].error}`);
  const samples = moveToRecentDates(validSamples);
  const predictions = await executePythonBatchPrediction(samples);
  return samples.map((sample, index) => ({
    _id: seedId(index + 1),
    ...buildWaterRecord(sample, predictions[index], null)
  }));
}

dotenv.config({ path: path.join(__dirname, '.env') });

try {
  const isRemoving = process.argv.includes('--remove');
  // The new samples are ready before the old ones are removed
  const records = isRemoving ? [] : await buildSeedRecords();

  await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 10000 });
  const { deletedCount } = await WaterRecord.deleteMany(SEEDED_RECORDS);
  await WaterRecord.insertMany(records);

  const countByStatus = (status) => records.filter(({ riskStatus }) => riskStatus === status).length;
  console.log(`Removed ${deletedCount} earlier demonstration samples.`);
  if (!isRemoving) {
    console.log(`Added ${records.length}: ${countByStatus('Safe')} Safe, ${countByStatus('Moderate')} Moderate, ${countByStatus('Critical')} Critical.`);
  }
  console.log(`The database now holds ${await WaterRecord.countDocuments()} samples.`);
} catch (error) {
  console.error(`The demonstration data was not changed correctly: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
