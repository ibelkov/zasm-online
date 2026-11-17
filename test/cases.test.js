import test from 'node:test';
import assert from 'node:assert/strict';

import { parseProgram, runProgram } from '../src/interpreter.js';
import {
  listCaseDirs, loadCase, stripTrailingNewlines,
} from '../src/case-loader.js';

const caseNames = await listCaseDirs();

if (caseNames.length === 0) {
  test('tests/cases/ — нет кейсов', { skip: 'сгенерируйте их через gen-cases.sh' }, () => {});
} else {
  for (const caseName of caseNames) {
    const c = await loadCase(caseName);
    if (!c) {
      test(`${caseName} (пропущен)`, { skip: 'нет program.zasm или .in' }, () => {});
      continue;
    }

    test(caseName, async (t) => {
      for (const inp of c.inputs) {
        await t.test(inp.tag, async () => {
          let output = null;
          let error = null;
          try {
            const parsed = parseProgram(c.programSource);
            output = runProgram(parsed, inp.inputData).output;
          } catch (e) {
            error = e;
          }

          if (inp.expectFailure) {
            assert.ok(error,
              `ожидалась ошибка, но программа успешно вывела ${JSON.stringify(output)}`);
            return;
          }

          if (inp.expectedOutput === null) return; // как bash: молча пропускаем

          assert.equal(error, null,
            `неожиданная ошибка: ${error?.message ?? error}`);
          assert.equal(
            stripTrailingNewlines(output),
            stripTrailingNewlines(inp.expectedOutput),
          );
        });
      }
    });
  }
}