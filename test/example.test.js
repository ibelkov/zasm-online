// Заглушка, чтобы `npm test` сразу что-то запускал.
// Формат реальных тестов определишь ты — я подстроюсь.
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProgram, runProgram } from '../src/interpreter.js';
import { runAllTests } from '../src/test-runner.js';

test('sum 3+4', () => {
  const parsed = parseProgram('READ -> R0\nREAD -> R1\nADD R0, R1 -> R2\nWRITE R2\nWRITE NL');
  const res = runProgram(parsed, '3 4');
  assert.equal(res.output, '7\n');
});

test('all golden cases from test-cases.js pass', () => {
  const results = runAllTests();
  const failed = results.filter(r => !r.ok);
  assert.deepEqual(failed, [], JSON.stringify(failed, null, 2));
});