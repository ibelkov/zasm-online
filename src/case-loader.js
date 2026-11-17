// Общая логика загрузки golden-кейсов из tests/cases/.
// Используется и в test/cases.test.js (node --test),
// и в bin/zvm-cases.js (CLI в стиле tests/run-cases.sh).
//
// Формат кейса (совпадает с bash-раннером):
//   tests/cases/<case>/program.zasm
//   tests/cases/<case>/<tag>.in
//   tests/cases/<case>/<tag>.out              — ожидаемый stdout
//   tests/cases/<case>/<tag>.expect_failure   — ожидается ошибка; .out не нужен
//
// Семантика сравнения — как в bash:
//   - оба значения сравниваются через $(cat file), т.е. без концевых \n
//   - если нет ни .out, ни .expect_failure — пропускаем без ошибки
//   - expect_failure = программа упала с любой ошибкой

import { readFile, readdir, stat } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseProgram, runProgram } from './interpreter.js';

export const CASES_DIR = fileURLToPath(new URL('../tests/cases/', import.meta.url));

export const stripTrailingNewlines = (s) => s.replace(/\n+$/, '');

export async function pathExists(p) {
  try { await stat(p); return true; } catch { return false; }
}

export async function listCaseDirs() {
  try {
    const entries = await readdir(CASES_DIR, { withFileTypes: true });
    return entries.filter(e => e.isDirectory()).map(e => e.name).sort();
  } catch {
    return [];
  }
}

async function listInputFiles(caseDir) {
  const entries = await readdir(caseDir, { withFileTypes: true });
  return entries
    .filter(e => e.isFile() && e.name.endsWith('.in'))
    .map(e => e.name)
    .sort();
}

/**
 * Загружает один кейс с программой и всеми .in-файлами.
 * Возвращает null, если нет program.zasm или нет ни одного .in
 * (как bash-раннер, который такие кейсы пропускает).
 */
export async function loadCase(caseName) {
  const caseDir = join(CASES_DIR, caseName);
  const progPath = join(caseDir, 'program.zasm');

  if (!(await pathExists(progPath))) return null;

  const inputFiles = await listInputFiles(caseDir);
  if (inputFiles.length === 0) return null;

  const programSource = await readFile(progPath, 'utf8');
  const inputs = [];

  for (const inputFile of inputFiles) {
    const tag = basename(inputFile, '.in');
    const base = join(caseDir, tag);
    const inputData = await readFile(join(caseDir, inputFile), 'utf8');
    const expectFailure = await pathExists(base + '.expect_failure');

    let expectedOutput = null;
    if (!expectFailure) {
      const expectedPath = base + '.out';
      if (await pathExists(expectedPath)) {
        expectedOutput = await readFile(expectedPath, 'utf8');
      }
    }

    inputs.push({ tag, inputData, expectFailure, expectedOutput });
  }

  return { name: caseName, programSource, inputs };
}

/**
 * Прогоняет один кейс (все его .in) через JS-интерпретатор.
 * Возвращает { pass, fail, details[] } — для CLI-отчёта.
 */
export function runCase(c) {
  let pass = 0, fail = 0;
  const details = [];

  for (const inp of c.inputs) {
    let output = null;
    let error = null;
    try {
      const parsed = parseProgram(c.programSource);
      output = runProgram(parsed, inp.inputData).output;
    } catch (e) {
      error = e;
    }

    if (inp.expectFailure) {
      if (error) pass++;
      else {
        fail++;
        details.push(`${inp.tag}: ожидалась ошибка, но программа завершилась успешно. output=${JSON.stringify(output)}`);
      }
      continue;
    }

    if (inp.expectedOutput === null) {
      details.push(`${inp.tag}: нет ни .out, ни .expect_failure (пропущен)`);
      continue;
    }

    if (error) {
      fail++;
      details.push(`${inp.tag}: ошибка — ${error.message ?? error}`);
      continue;
    }

    const a = stripTrailingNewlines(output);
    const e = stripTrailingNewlines(inp.expectedOutput);
    if (a === e) pass++;
    else {
      fail++;
      details.push(`${inp.tag}: ожидалось «${e}», получено «${a}»`);
    }
  }

  return { pass, fail, details };
}