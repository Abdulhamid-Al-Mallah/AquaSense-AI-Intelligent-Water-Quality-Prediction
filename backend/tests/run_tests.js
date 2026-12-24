/**
 * AquaSense AI - Backend Automated Software Test Suite
 * 
 * Tests core business logic, input validation, WHO safety advisor,
 * and Python ML model integration. Authentication guards require API integration tests.
 */

import assert from 'assert';
import {
  validateAndCleanWaterParameters,
  executePythonPrediction,
  executePythonBatchPrediction,
  partitionSamples
} from '../controllers/predictionController.js';
import { analyzeParameters, WATER_SAFETY_LIMITS } from '../utils/waterAdvisor.js';
import { validateLoginInput, validateRegistrationInput } from '../utils/authValidator.js';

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

console.log('\n--- Test Suite 2: WHO Safety Thresholds & Advisory Logic ---');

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
  assert.ok(advisory.warnings.some(w => w.includes('Multivariate Anomaly Detected')));
});

runTest('Should avoid a Safe status when the sample is flagged as an anomaly', () => {
  const ordinaryParams = {
    ph: 7.2, turbidity: 1.5, temperature: 18.0, do: 8.0, bod: 1.2,
    lead: 0.002, mercury: 0.0002, arsenic: 0.002
  };
  const advisory = analyzeParameters(ordinaryParams, 92.5, true);
  assert.strictEqual(advisory.riskStatus, 'Moderate');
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
  assert.ok(prediction.classProbabilities);
});

await runAsyncTest('Should predict a 1000-sample batch in one process with matching results', async () => {
  const polluted = { ...completeSample, turbidity: 16.5, bod: 8.8 };
  const samples = Array.from({ length: 1000 }, (_, index) => (index % 2 ? polluted : completeSample));
  const predictions = await executePythonBatchPrediction(samples);
  assert.strictEqual(predictions.length, 1000);
  assert.strictEqual(predictions[0].drinkabilityScore, 99.42);
  assert.strictEqual(predictions[999].predictedClass, 2);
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

console.log('\n' + '='.repeat(70));
console.log(` Test Execution Summary: ${passedTests} / ${totalTests} tests passed.`);
console.log('='.repeat(70));

if (passedTests !== totalTests) {
  process.exit(1);
}
