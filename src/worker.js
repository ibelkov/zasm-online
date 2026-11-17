// Тонкий модульный Web Worker. Вся логика — в interpreter.js / test-runner.js.
import { parseProgram, runProgram } from './interpreter.js';
import { runAllTests } from './test-runner.js';

self.onmessage = (ev) => {
  const { id, cmd, payload } = ev.data;

  if (cmd === 'run') {
    try {
      const parsed = parseProgram(payload.source);
      const res = runProgram(parsed, payload.input ?? '', {
        maxInstructions: payload.maxInstructions,
        maxMemory:       payload.maxMemory,
        maxOutput:       payload.maxOutput,
        timeLimitMs:     payload.timeLimitMs,
      });
      self.postMessage({ id, ok: true, ...res });
    } catch (e) {
      self.postMessage({ id, ok: false, error: String(e.message ?? e) });
    }
    return;
  }

  if (cmd === 'runtests') {
    try {
      self.postMessage({ id, ok: true, results: runAllTests() });
    } catch (e) {
      self.postMessage({ id, ok: false, error: String(e.message ?? e) });
    }
    return;
  }

  self.postMessage({ id, ok: false, error: `Unknown command: ${cmd}` });
};