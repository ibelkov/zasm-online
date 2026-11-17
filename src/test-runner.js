// Прогон golden-кейсов. Используется и браузерным воркером (кнопка «тесты»),
// и Node-тестами — единая точка правды.
import { parseProgram, runProgram } from './interpreter.js';
import { TEST_CASES } from './test-cases.js';

/**
 * @param {Array<object>} [cases] — по умолчанию TEST_CASES, можно переопределить
 * @returns {Array<{name: string, ok: boolean, msg?: string}>}
 */
export function runAllTests(cases = TEST_CASES) {
  const results = [];
  for (const t of cases) {
    try {
      const parsed = parseProgram(t.source);
      const res = runProgram(parsed, t.input ?? '', {});

      if (t.error) {
        results.push({
          name: t.name, ok: false,
          msg: `expected error "${t.error}", but got output ${JSON.stringify(res.output)}`,
        });
      } else if (res.output !== t.output) {
        results.push({
          name: t.name, ok: false,
          msg: `expected ${JSON.stringify(t.output)}, got ${JSON.stringify(res.output)}`,
        });
      } else {
        results.push({ name: t.name, ok: true });
      }
    } catch (e) {
      const msg = String(e.message ?? e);
      if (t.error) {
        const ok = msg.toLowerCase().includes(t.error.toLowerCase());
        results.push({
          name: t.name, ok,
          msg: ok ? undefined : `wrong error: expected "${t.error}", got "${msg}"`,
        });
      } else {
        results.push({ name: t.name, ok: false, msg: `unexpected error: ${msg}` });
      }
    }
  }
  return results;
}