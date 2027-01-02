import childProcess from 'child_process';
import fileSystem from 'fs';
import path from 'path';
import readline from 'readline';
import { fileURLToPath } from 'url';

const SCRIPT_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'ml-predict', 'predict.py');

// Covers a slow first start, when Python still has to load its libraries
const REPLY_TIMEOUT_MS = 60 * 1000;
const MAX_ERROR_TEXT = 2000;

// The running Python process, or null. It is started again by the next request if it stops.
let worker = null;
let nextRequestId = 1;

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
 * An idle Python process must not keep Node open, but a pending prediction must.
 */
function keepNodeOpen(target, isNeeded) {
  for (const handle of [target.process, target.process.stdin, target.process.stdout, target.process.stderr]) {
    if (isNeeded) handle.ref?.();
    else handle.unref?.();
  }
}

/**
 * Forgets a stopped process and fails the predictions that were waiting for it.
 */
function discardWorker(target, error) {
  if (worker === target) worker = null;
  for (const { reject, timer } of target.pending.values()) {
    clearTimeout(timer);
    reject(error);
  }
  target.pending.clear();
}

function handleReply(target, line) {
  let reply;
  try {
    reply = JSON.parse(line);
  } catch {
    return; // Not a reply
  }

  const request = target.pending.get(reply?.id);
  if (!request) return;
  target.pending.delete(reply.id);
  clearTimeout(request.timer);
  if (target.pending.size === 0) keepNodeOpen(target, false);

  if (!reply.success) {
    request.reject(new Error(reply.error || 'Prediction process reported failure.'));
  } else if (reply.predictions?.length !== request.sampleCount) {
    request.reject(new Error('Prediction process returned an unexpected number of results.'));
  } else {
    request.resolve(reply.predictions);
  }
}

/**
 * Starts Python if it is not running. The server calls this at start-up, so the
 * libraries and models are already loaded when the first sample arrives.
 */
export function startPythonPredictor() {
  if (worker) return worker;

  const pythonExecutable = getPythonExecutablePath();
  const started = {
    process: childProcess.spawn(pythonExecutable, [SCRIPT_PATH], { windowsHide: true }),
    pending: new Map(),
    errorText: ''
  };
  worker = started;

  readline.createInterface({ input: started.process.stdout }).on('line', (line) => handleReply(started, line));
  started.process.stderr.on('data', (chunk) => {
    started.errorText = (started.errorText + chunk).slice(-MAX_ERROR_TEXT);
  });
  // A failed process is already reported by the 'close' and 'error' handlers
  started.process.stdin.on('error', () => {});
  started.process.on('error', (error) => {
    discardWorker(started, new Error(`Could not start Python at "${pythonExecutable}": ${error.message}`));
  });
  started.process.on('close', (exitCode) => {
    if (worker === started && started.errorText) {
      console.error(`[AquaSense AI] Python stopped (exit code ${exitCode}): ${started.errorText}`);
    }
    discardWorker(started, new Error(`Prediction process stopped with exit code ${exitCode}. ${started.errorText}`.trim()));
  });

  keepNodeOpen(started, false);
  return started;
}

/**
 * Sends samples to the running Python process, one JSON line per request.
 *
 * @param {Object[]} samples - Samples with the feature names used in training
 * @returns {Promise<Object[]>} One prediction per sample, in the same order
 */
export function requestPredictions(samples) {
  return new Promise((resolve, reject) => {
    const target = startPythonPredictor();
    const id = nextRequestId++;
    const timer = setTimeout(() => {
      discardWorker(target, new Error('The prediction took too long and was stopped.'));
      target.process.kill();
    }, REPLY_TIMEOUT_MS);

    target.pending.set(id, { resolve, reject, timer, sampleCount: samples.length });
    keepNodeOpen(target, true);
    target.process.stdin.write(`${JSON.stringify({ id, samples })}\n`);
  });
}

/**
 * Stops Python. The next prediction starts it again.
 */
export function stopPythonPredictor() {
  if (!worker) return;
  const target = worker;
  discardWorker(target, new Error('The prediction process was stopped.'));
  target.process.kill();
}
