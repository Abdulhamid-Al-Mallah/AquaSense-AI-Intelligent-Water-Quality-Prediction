/**
 * AquaSense AI - Backend Automated Software Test Suite
 * 
 * Tests core business logic, input validation, water safety advisor,
 * and Python ML model integration. Authentication guards require API integration tests.
 */

import assert from 'assert';
import {
  validateAndCleanWaterParameters,
  withoutSavedCopies,
  executePythonPrediction,
  executePythonBatchPrediction,
  partitionSamples
} from '../controllers/predictionController.js';
import { analyzeParameters } from '../utils/waterAdvisor.js';
import { calculatePhDose, estimateDoses } from '../utils/treatmentDose.js';
import {
  buildDashboard,
  buildStationReport,
  buildTrend,
  findExceededLimits,
  findNearLimits,
  rankStations
} from '../utils/dashboardStats.js';
import { buildTreatmentPlan, compareSamples, listProblems } from '../utils/stationProblems.js';
import { validateLoginInput, validateRegistrationInput, validateResetPasswordInput } from '../utils/authValidator.js';
import { startPythonPredictor, stopPythonPredictor } from '../utils/pythonPredictor.js';
import { createCode, planNewCode } from '../utils/passwordReset.js';
import { parseSamplesCsv } from '../../frontend/src/utils/parseSamplesCsv.js';

let passedTests = 0;
let totalTests = 0;

function runTest(testName, testFunction) {
  totalTests++;
  try {
    testFunction();
    console.log(`  [PASS] ${testName}`);
    passedTests++;
  } catch (error) {
    console.error(`  [FAIL] ${testName}`);
    console.error(`         Error: ${error.message}`);
  }
}

async function runAsyncTest(testName, testFunction) {
  totalTests++;
  try {
    await testFunction();
    console.log(`  [PASS] ${testName}`);
    passedTests++;
  } catch (error) {
    console.error(`  [FAIL] ${testName}`);
    console.error(`         Error: ${error.message}`);
  }
}

console.log('='.repeat(70));
console.log(' AquaSense AI: Software Test Suite Execution');
console.log('='.repeat(70));

console.log('\n--- Test Suite 1: Water Parameter Validation ---');

runTest('Should cleanly validate realistic laboratory parameters', () => {
  const sampleInput = {
    ph: 7.4,
    turbidity: 2.1,
    temperature: 20.5,
    do: 7.2,
    bod: 2.0,
    lead: 0.003,
    mercury: 0.0004,
    arsenic: 0.002,
    location: 'Central Reservoir'
  };

  const cleaned = validateAndCleanWaterParameters(sampleInput);
  assert.strictEqual(cleaned.ph, 7.4);
  assert.strictEqual(cleaned.turbidity, 2.1);
  assert.strictEqual(cleaned.location, 'Central Reservoir');
});

runTest('Should reject negative turbidity value', () => {
  const invalidInput = {
    ph: 7.0,
    turbidity: -1.5,
    temperature: 20,
    do: 6,
    bod: 3,
    lead: 0.001,
    mercury: 0.0001,
    arsenic: 0.001
  };

  assert.throws(() => {
    validateAndCleanWaterParameters(invalidInput);
  }, /negative/i);
});

runTest('Should reject pH outside standard 0-14 range', () => {
  const invalidPhInput = {
    ph: 15.5,
    turbidity: 2.0,
    temperature: 20,
    do: 6,
    bod: 3,
    lead: 0.001,
    mercury: 0.0001,
    arsenic: 0.001
  };

  assert.throws(() => {
    validateAndCleanWaterParameters(invalidPhInput);
  }, /pH value/i);
});

const completeSample = {
  ph: 7.6, turbidity: 1.8, temperature: 18.5, do: 8.4, bod: 1.5,
  lead: 0.003, mercury: 0.0003, arsenic: 0.003
};

runTest('Should reject missing measurements instead of reading them as zero', () => {
  for (const missing of [null, undefined, '', '  ', 'N/A', true, Infinity]) {
    assert.throws(() => validateAndCleanWaterParameters({ ...completeSample, lead: missing }), /Lead/, String(missing));
  }
  assert.strictEqual(validateAndCleanWaterParameters({ ...completeSample, lead: 0 }).lead, 0);
});

runTest('Should accept the original dataset column names', () => {
  const cleaned = validateAndCleanWaterParameters({
    pH: 7, 'Turbidity (NTU)': 1, 'Temperature (°C)': 20, 'DO (mg/L)': 8, 'BOD (mg/L)': 2,
    'Lead (mg/L)': 0.001, 'Mercury (mg/L)': 0.0001, 'Arsenic (mg/L)': 0.002
  });
  assert.strictEqual(cleaned.do, 8);
  assert.strictEqual(cleaned.arsenic, 0.002);
});

runTest('Should skip invalid batch rows and report their row numbers', () => {
  const { validSamples, rejected } = partitionSamples([completeSample, { ...completeSample, ph: 99 }, null]);
  assert.strictEqual(validSamples.length, 1);
  assert.deepStrictEqual(rejected.map((item) => item.row), [2, 3]);
});

console.log('\n--- Test Suite 2: Safety Thresholds & Advisory Logic ---');

runTest('Should categorize pure compliant water as Safe', () => {
  const safeParams = {
    ph: 7.2,
    turbidity: 1.5,
    temperature: 18.0,
    do: 8.0,
    bod: 1.2,
    lead: 0.002,
    mercury: 0.0002,
    arsenic: 0.002
  };

  const advisory = analyzeParameters(safeParams, 92.5, false);
  assert.strictEqual(advisory.riskStatus, 'Safe');
  assert.ok(advisory.warnings.length > 0);
  assert.ok(advisory.recommendations.length > 0);
});

runTest('Should trigger Critical alert when lead exceeds WHO limit', () => {
  const toxicParams = {
    ph: 7.2,
    turbidity: 1.5,
    temperature: 18.0,
    do: 8.0,
    bod: 1.2,
    lead: 0.025, // Above 0.010 mg/L limit
    mercury: 0.0002,
    arsenic: 0.002
  };

  const advisory = analyzeParameters(toxicParams, 15.0, false);
  assert.strictEqual(advisory.riskStatus, 'Critical');
  assert.ok(advisory.warnings.some(w => w.includes('Hazardous Lead Toxicity') || w.includes('Lead')));
});

runTest('Should never report Safe when a limit is exceeded, whatever the model score', () => {
  for (const metal of [{ lead: 0.02 }, { mercury: 0.01 }, { arsenic: 1 }]) {
    assert.strictEqual(analyzeParameters({ ...completeSample, ...metal }, 99, false).riskStatus, 'Critical');
  }
  for (const other of [{ ph: 12 }, { turbidity: 6 }, { do: 1 }, { bod: 6 }]) {
    assert.strictEqual(analyzeParameters({ ...completeSample, ...other }, 99, false).riskStatus, 'Moderate');
  }
});

runTest('Should flag multivariate anomaly warning when isAnomaly is true', () => {
  const testParams = {
    ph: 7.0,
    turbidity: 2.0,
    temperature: 20,
    do: 6,
    bod: 2,
    lead: 0.001,
    mercury: 0.0001,
    arsenic: 0.001
  };

  const advisory = analyzeParameters(testParams, 50.0, true);
  assert.ok(advisory.warnings.some(w => w.includes('Unusual Combination of Values')));
});

runTest('Should avoid a Safe status when the sample is flagged as an anomaly', () => {
  const ordinaryParams = {
    ph: 7.2, turbidity: 1.5, temperature: 18.0, do: 8.0, bod: 1.2,
    lead: 0.002, mercury: 0.0002, arsenic: 0.002
  };
  const advisory = analyzeParameters(ordinaryParams, 92.5, true);
  assert.strictEqual(advisory.riskStatus, 'Moderate');
});

runTest('Should calculate the acid and soda ash amounts for pH correction', () => {
  const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < expected * 0.02, `${actual} is not ${expected}`);
  near(calculatePhDose(9, 100), 14.05); // Worked out by hand from the carbonate balance
  near(calculatePhDose(6, 100), 295);
  assert.ok(calculatePhDose(9, 200) > calculatePhDose(9, 100)); // More alkalinity resists the change more
  for (const [ph, alkalinity] of [[4, 100], [12, 100], [10.5, 5], [6, 0]]) {
    assert.strictEqual(calculatePhDose(ph, alkalinity), null, `pH ${ph}`);
  }
});

runTest('Should give one amount for every exceeded limit and none for safe water', () => {
  assert.deepStrictEqual(estimateDoses({ ...completeSample, ph: 7.2, turbidity: 1, do: 8, bod: 1, lead: 0.002, mercury: 0.0002, arsenic: 0.002 }), []);
  const doses = estimateDoses({ ph: 9, turbidity: 16, do: 3, bod: 9, lead: 0.024, mercury: 0.0085, arsenic: 0.022 });
  assert.strictEqual(doses.length, 7);
  const find = (problem) => doses.find((dose) => dose.problem === problem);
  assert.strictEqual(Math.round(find('High turbidity').minMgPerLiter), 22);
  assert.strictEqual(Math.round(find('High turbidity').maxMgPerLiter), 55);
  assert.strictEqual(find('Low dissolved oxygen').minMgPerLiter, 2);
  assert.strictEqual(find('High BOD').minMgPerLiter.toFixed(1), '8.5');
  assert.strictEqual(find('High lead').removalPercent, 59);
  assert.match(find('High pH').note, /assumed alkalinity of 100/);
  assert.match(estimateDoses({ ...completeSample, ph: 9, alkalinity: 150 })[0].note, /measured alkalinity of 150/);
});

runTest('Should accept the optional alkalinity', () => {
  const cleaned = validateAndCleanWaterParameters({ ...completeSample, alkalinity: '80' });
  assert.strictEqual(cleaned.alkalinity, 80);
  assert.strictEqual(validateAndCleanWaterParameters({ ...completeSample, alkalinity: '' }).alkalinity, null);
  assert.throws(() => validateAndCleanWaterParameters({ ...completeSample, alkalinity: -5 }), /Alkalinity/);
  assert.throws(() => validateAndCleanWaterParameters({ ...completeSample, alkalinity: 'abc' }), /Alkalinity/);
});

console.log('\n--- Test Suite 3: Python Machine Learning Inference Pipeline ---');

await runAsyncTest('Should execute XGBoost prediction and return scores + anomaly status', async () => {
  const sampleParams = {
    ph: 7.4,
    turbidity: 2.5,
    temperature: 21.0,
    do: 7.0,
    bod: 2.5,
    lead: 0.004,
    mercury: 0.0005,
    arsenic: 0.003
  };

  const prediction = await executePythonPrediction(sampleParams);
  assert.strictEqual(typeof prediction.drinkabilityScore, 'number');
  assert.ok(prediction.drinkabilityScore >= 0 && prediction.drinkabilityScore <= 100);
  assert.ok([0, 1, 2].includes(prediction.predictedClass));
  assert.strictEqual(typeof prediction.isAnomaly, 'boolean');
  assert.ok(prediction.anomalyScore >= 0 && prediction.anomalyScore <= 1);
  assert.strictEqual(typeof prediction.anomalyScore, 'number');
});

await runAsyncTest('Should predict a 1000-sample batch in one process with matching results', async () => {
  const polluted = { ...completeSample, turbidity: 16.5, bod: 8.8 };
  const samples = Array.from({ length: 1000 }, (_, index) => (index % 2 ? polluted : completeSample));
  const predictions = await executePythonBatchPrediction(samples);
  assert.strictEqual(predictions.length, 1000);
  assert.strictEqual(predictions[0].drinkabilityScore, 99.42);
  assert.strictEqual(predictions[999].predictedClass, 2);
});

await runAsyncTest('Should keep one Python process and match replies to parallel requests', async () => {
  const { process: pythonProcess } = startPythonPredictor();
  const polluted = { ...completeSample, turbidity: 16.5, bod: 8.8 };
  const samples = Array.from({ length: 20 }, (_, index) => (index % 2 ? polluted : completeSample));
  const predictions = await Promise.all(samples.map(executePythonPrediction));
  predictions.forEach(({ drinkabilityScore, predictedClass }, index) => {
    if (index % 2) assert.strictEqual(predictedClass, 2);
    else assert.strictEqual(drinkabilityScore, 99.42);
  });
  assert.strictEqual(startPythonPredictor().process, pythonProcess);
});

await runAsyncTest('Should report a bad sample and keep working', async () => {
  const { process: pythonProcess } = startPythonPredictor();
  await assert.rejects(executePythonPrediction({ ...completeSample, ph: undefined }), /pH/);
  assert.strictEqual((await executePythonPrediction(completeSample)).drinkabilityScore, 99.42);
  assert.strictEqual(startPythonPredictor().process, pythonProcess);
});

await runAsyncTest('Should fail a waiting request when Python stops, then start it again', async () => {
  const { process: stoppedProcess } = startPythonPredictor();
  const waiting = executePythonPrediction(completeSample);
  stoppedProcess.kill();
  await assert.rejects(waiting, /stopped/);
  assert.strictEqual((await executePythonPrediction(completeSample)).drinkabilityScore, 99.42);
  assert.notStrictEqual(startPythonPredictor().process, stoppedProcess);
  stopPythonPredictor();
});

console.log('\n--- Test Suite 4: Login & Registration Validation ---');

const validRegistration = { name: ' Jane Doe ', email: ' Jane.Doe+lab@Example.info ', password: 'sample-pass' };

runTest('Should accept and normalize valid registration input', () => {
  const result = validateRegistrationInput(validRegistration);
  assert.strictEqual(result.isValid, true);
  assert.strictEqual(result.values.name, 'Jane Doe');
  assert.strictEqual(result.values.email, 'jane.doe+lab@example.info');
});

runTest('Should report every missing registration field', () => {
  for (const input of [undefined, {}, { name: '  ', email: ' ', password: '      ' }]) {
    assert.deepStrictEqual(Object.keys(validateRegistrationInput(input).errors), ['name', 'email', 'password']);
  }
});

runTest('Should reject malformed email addresses', () => {
  for (const email of ['plain', 'a@b', 'a b@c.com', 'a@b..com', '@b.com', 'a@@b.com']) {
    assert.ok(validateRegistrationInput({ ...validRegistration, email }).errors.email, email);
    assert.ok(validateLoginInput({ email, password: 'x' }).errors.email, email);
  }
});

runTest('Should enforce name and password length limits', () => {
  assert.ok(validateRegistrationInput({ ...validRegistration, name: 'J' }).errors.name);
  assert.ok(validateRegistrationInput({ ...validRegistration, name: 'J'.repeat(51) }).errors.name);
  assert.ok(validateRegistrationInput({ ...validRegistration, password: '12345' }).errors.password);
  assert.ok(validateRegistrationInput({ ...validRegistration, password: 'x'.repeat(73) }).errors.password);
});

runTest('Should reject object values used for NoSQL injection', () => {
  const result = validateLoginInput({ email: { $ne: null }, password: { $ne: null } });
  assert.deepStrictEqual(Object.keys(result.errors), ['email', 'password']);
});

const cleanRecord = {
  location: 'A', timestamp: new Date('2026-12-10T10:00:00Z'), ph: 7.4, turbidity: 2, do: 7.8, bod: 1.8,
  lead: 0.003, mercury: 0.0003, arsenic: 0.003, drinkabilityScore: 99, riskStatus: 'Safe', isAnomaly: false
};
const leadRecord = { ...cleanRecord, lead: 0.019, drinkabilityScore: 3, riskStatus: 'Critical' };

runTest('Should list exceeded limits and accept values exactly at a limit', () => {
  const atLimits = { ...cleanRecord, ph: 8.5, turbidity: 5, do: 5, bod: 5, lead: 0.01, mercury: 0.006, arsenic: 0.01 };
  assert.deepStrictEqual(findExceededLimits(atLimits), []);
  const exceeded = findExceededLimits({ ...cleanRecord, ph: 6, do: 4, lead: 0.02 });
  assert.deepStrictEqual(exceeded.map(({ key, direction }) => [key, direction]), [['ph', 'below'], ['do', 'below'], ['lead', 'above']]);
});

runTest('Dashboard limits should always agree with the advisory engine', () => {
  const samples = [
    cleanRecord, leadRecord, { ...cleanRecord, ph: 9 }, { ...cleanRecord, turbidity: 6 }, { ...cleanRecord, do: 4 },
    { ...cleanRecord, bod: 6 }, { ...cleanRecord, mercury: 0.007 }, { ...cleanRecord, arsenic: 0.02 }
  ];
  for (const sample of samples) {
    const isSafe = analyzeParameters({ ...sample, temperature: 20 }, 99).riskStatus === 'Safe';
    assert.strictEqual(findExceededLimits(sample).length === 0, isSafe);
  }
});

runTest('Should rank stations by the condition of their latest sample', () => {
  const later = new Date('2026-12-12T10:00:00Z');
  const stations = rankStations([
    { ...cleanRecord, location: 'Recovered', timestamp: later },
    { ...leadRecord, location: 'Recovered' },
    { ...cleanRecord, location: 'Worse' },
    { ...leadRecord, location: 'Worse', timestamp: later }
  ]);
  assert.deepStrictEqual(stations.map(({ location }) => location), ['Worse', 'Recovered']);
  assert.strictEqual(stations[1].latest.riskStatus, 'Safe');
  assert.strictEqual(stations[1].complianceRate, 50);
  assert.strictEqual(stations[1].topIssue, 'Lead');
});

runTest('Should build dashboard totals, comparison and an empty state', () => {
  const dashboard = buildDashboard([cleanRecord, leadRecord], [cleanRecord], 'UTC');
  assert.strictEqual(dashboard.summary.complianceRate, 50);
  assert.strictEqual(dashboard.previous.complianceRate, 100);
  assert.strictEqual(dashboard.parameters[0].key, 'lead');
  const empty = buildDashboard([], [], 'UTC');
  assert.strictEqual(empty.summary.total, 0);
  assert.strictEqual(empty.previous, null);
  assert.deepStrictEqual(empty.trend.points, []);
});

runTest('Should warn about values close to a limit, but not about safe or exceeded values', () => {
  assert.deepStrictEqual(findNearLimits(cleanRecord), []);
  const near = findNearLimits({ ...cleanRecord, ph: 6.6, do: 5.5, lead: 0.009, arsenic: 0.02 });
  assert.deepStrictEqual(near.map(({ key, limitType }) => [key, limitType]), [
    ['ph', 'minimum'], ['do', 'minimum'], ['lead', 'maximum']
  ]);
  assert.strictEqual(findNearLimits({ ...cleanRecord, turbidity: 5 })[0].key, 'turbidity');
});

runTest('Should report exceeded rates per station and parameter', () => {
  const [station] = rankStations([cleanRecord, leadRecord]);
  assert.strictEqual(station.exceededRates.lead, 50);
  assert.strictEqual(station.exceededRates.ph, 0);
});

runTest('Should build a station page from all records but only list the newest samples', () => {
  const later = { ...leadRecord, timestamp: new Date('2026-12-12T10:00:00Z') };
  const report = buildStationReport([cleanRecord, later], 1);
  assert.strictEqual(report.total, 2);
  assert.strictEqual(report.samples.length, 1);
  assert.strictEqual(report.samples[0].exceeded[0].key, 'lead');
  assert.strictEqual(report.latest.riskStatus, 'Critical');
  assert.deepStrictEqual(report.limits.ph, { min: 6.5, max: 8.5 });
});

runTest('Should write a summary that agrees with the figures', () => {
  const nearLead = { ...cleanRecord, location: 'B', lead: 0.009 };
  const text = buildDashboard([cleanRecord, leadRecord, nearLead], [leadRecord], 'UTC').writtenSummary;
  assert.deepStrictEqual(text, [
    '3 samples from 2 stations were taken on 2026-12-10.',
    '66.7% of samples are within all limits, and 1 is critical. The share within limits rose from 0% in the previous period.',
    '1 station needs action: A.',
    'The most common problem is Lead, outside its limit in 33.3% of samples.',
    'Early warning: Lead at B (0.009, maximum 0.01 mg/L) is close to its limit.'
  ]);
  const safe = buildDashboard([cleanRecord], [], 'UTC').writtenSummary.join(' ');
  assert.ok(safe.includes('none are critical') && safe.includes('every station is safe') && safe.includes('No limit was exceeded'));
  assert.deepStrictEqual(buildDashboard([], [], 'UTC').writtenSummary, []);
});

runTest('Should compare measurements before and after treatment', () => {
  const { parameters } = compareSamples([{ ...leadRecord, bod: 8 }], { ...cleanRecord, bod: 6, ph: 9 });
  assert.deepStrictEqual(parameters.map(({ key, result }) => [key, result]), [['ph', 'new'], ['bod', 'outside'], ['lead', 'fixed']]);
});

runTest('Should list the newest 8 samples of a station, oldest first', () => {
  const samples = Array.from({ length: 10 }, (_, day) => ({ ...cleanRecord, timestamp: new Date(Date.UTC(2026, 11, day + 1)) }));
  const [station] = buildDashboard([...samples].reverse(), [], 'UTC').stations;
  assert.deepStrictEqual(station.recent.map(({ timestamp }) => timestamp.getUTCDate()), [3, 4, 5, 6, 7, 8, 9, 10]);
});

runTest('Should compare the newest sample with the worst value of the problem, not the first', () => {
  const { parameters, score } = compareSamples([{ ...cleanRecord, lead: 0.012, drinkabilityScore: 30 }, { ...leadRecord, ph: 5 }, { ...leadRecord, lead: 0.015, ph: 6 }], cleanRecord);
  assert.deepStrictEqual(parameters.map(({ key, before, result }) => [key, before, result]), [['ph', 5, 'fixed'], ['lead', 0.019, 'fixed']]);
  assert.deepStrictEqual(score, { before: 3, after: 99 });
});

runTest('Should open a problem with an unsafe sample and solve it with the next safe one', () => {
  const at = (day, changes = {}) => ({ ...cleanRecord, ...changes, timestamp: new Date(Date.UTC(2026, 11, day)) });
  const critical = { lead: 0.019, turbidity: 9, riskStatus: 'Critical' };
  const moderate = { turbidity: 6, riskStatus: 'Moderate' };
  const statuses = (problem) => problem.samples.map(({ riskStatus }) => riskStatus);

  assert.deepStrictEqual(listProblems([at(1), at(2)]), { openProblem: null, solvedProblems: [] });

  const first = listProblems([at(1), at(2, critical)]).openProblem;
  assert.deepStrictEqual(first.plan.doses.map(({ problem }) => problem), ['High turbidity', 'High lead']);
  assert.strictEqual(first.comparison, null);

  // One problem, and the plan covers only what is still wrong
  const second = listProblems([at(2, critical), at(3, moderate)]);
  assert.deepStrictEqual(statuses(second.openProblem), ['Critical', 'Moderate']);
  assert.deepStrictEqual(second.openProblem.plan.doses.map(({ problem }) => problem), ['High turbidity']);
  assert.strictEqual(second.solvedProblems.length, 0);

  const solved = listProblems([at(2, critical), at(3, moderate), at(4), at(5), at(6, moderate)]);
  assert.deepStrictEqual(solved.solvedProblems.map(statuses), [['Critical', 'Moderate', 'Safe']]);
  assert.deepStrictEqual(statuses(solved.openProblem), ['Moderate']);
});

runTest('Should ask for a second sample when only the model score is low', () => {
  const { steps, doses } = buildTreatmentPlan({ ...cleanRecord, drinkabilityScore: 60 });
  assert.strictEqual(steps.length, 1);
  assert.match(steps[0], /second sample/);
  assert.strictEqual(doses.length, 0);
});

runTest('Should reject future dates and impossible temperatures, and name an empty station', () => {
  const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  assert.throws(() => validateAndCleanWaterParameters({ ...completeSample, timestamp: future }), /future/);
  assert.throws(() => validateAndCleanWaterParameters({ ...completeSample, temperature: 140 }), /Temperature/);
  assert.strictEqual(validateAndCleanWaterParameters({ ...completeSample, location: '   ' }).location, 'Main Lab');
});

runTest('Should read dotted dates as day.month.year and refuse dates with two meanings', () => {
  const read = (timestamp) => validateAndCleanWaterParameters({ ...completeSample, timestamp }).timestamp;
  assert.strictEqual(read('05.12.2026 09:30').getTime(), new Date(2026, 11, 5, 9, 30).getTime());
  assert.strictEqual(read('2026-12-05 09:30:00').getTime(), new Date(2026, 11, 5, 9, 30).getTime());
  for (const wrong of ['05/12/2026', '31.02.2026', '12-05-2026 09:00']) assert.throws(() => read(wrong), /not valid/, wrong);
});

runTest('Should not save the same sample twice', () => {
  const sample = { ...completeSample, location: 'A', timestamp: new Date('2026-12-10T10:00:00Z') };
  const corrected = { ...sample, lead: 0.02 };
  assert.deepStrictEqual(withoutSavedCopies([sample, corrected], [{ ...sample }]), [corrected]);
  assert.strictEqual(withoutSavedCopies([sample], []).length, 1);
});

runTest('Should read CSV files with quotes, semicolons and decimal commas', () => {
  const header = ['Date', 'Location', 'pH', 'Turbidity', 'Temperature', 'DO (mg/L)', 'BOD', 'Lead', 'Mercury', 'Arsenic'];
  const [quoted, short] = parseSamplesCsv(`\uFEFF${header.join(',')}\r\n2026-12-05,"River, North",7.4,1.2,19,7.8,1.4,0.002,0.0002,0.002\r\n2026-12-05,Short,7.4\r\n`);
  assert.strictEqual(quoted.location, 'River, North');
  assert.deepStrictEqual([quoted.ph, quoted.do, quoted.arsenic], [7.4, 7.8, 0.002]);
  assert.deepStrictEqual([short.location, short.ph, short.lead], ['Short', 7.4, null]);
  const [excel] = parseSamplesCsv(`${header.join(';')}\n05.12.2026;Kuyu;7,4;1,2;19;7,8;1,4;0,002;0,0002;0,002`);
  assert.deepStrictEqual([excel.ph, excel.lead, excel.mercury], [7.4, 0.002, 0.0002]);
  assert.throws(() => parseSamplesCsv('Location,pH\nA,7'), /Turbidity.*Arsenic/);
  assert.throws(() => parseSamplesCsv(header.join(',')), /at least one sample/);
});

runTest('Should group the trend by local day, then by month for long periods', () => {
  const lateEvening = { ...cleanRecord, timestamp: new Date('2026-12-10T22:30:00Z') };
  assert.strictEqual(buildTrend([lateEvening], 'Europe/Istanbul').points[0].period, '2026-12-11');
  const manyDays = Array.from({ length: 70 }, (_, day) => ({
    ...cleanRecord, timestamp: new Date(Date.UTC(2026, 0, 1 + day))
  }));
  assert.deepStrictEqual(buildTrend(manyDays, 'UTC').points.map(({ period }) => period), ['2026-01', '2026-02', '2026-03']);
});

runTest('Should limit how often reset codes are sent and guessed', () => {
  const now = Date.UTC(2026, 11, 27);
  const minutes = (count) => new Date(now + count * 60000);
  assert.match(createCode(), /^\d{6}$/);
  assert.deepStrictEqual(planNewCode(undefined, now), { isAllowed: true, attempts: 0, expiresAt: minutes(15) });
  assert.ok(!planNewCode({ expiresAt: minutes(14.5), attempts: 0 }, now).isAllowed); // Sent 30 seconds ago
  assert.strictEqual(planNewCode({ expiresAt: minutes(10), attempts: 3 }, now).attempts, 3); // Tries are kept
  assert.ok(!planNewCode({ expiresAt: minutes(10), attempts: 5 }, now).isAllowed);
  assert.deepStrictEqual(planNewCode({ expiresAt: minutes(-1), attempts: 5 }, now), planNewCode(undefined, now));
});

runTest('Should validate the reset code and new password', () => {
  const valid = { email: ' Jane@Lab.org ', code: ' 012345 ', password: 'secret1' };
  assert.deepStrictEqual(validateResetPasswordInput(valid).values, { email: 'jane@lab.org', code: '012345', password: 'secret1' });
  assert.ok(validateResetPasswordInput({ ...valid, password: '12345' }).errors.password);
  for (const code of ['12345', '1234567', 'abcdef', 123456, { $ne: null }, undefined]) {
    assert.ok(validateResetPasswordInput({ ...valid, code }).errors.code, String(code));
  }
});

console.log('\n' + '='.repeat(70));
console.log(` Test Execution Summary: ${passedTests} / ${totalTests} tests passed.`);
console.log('='.repeat(70));

if (passedTests !== totalTests) {
  process.exit(1);
}
