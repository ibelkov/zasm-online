#!/usr/bin/env node
// CLI-раннер golden-кейсов из tests/cases/ в стиле tests/run-cases.sh.
// Те же кейсы, что генерирует gen-cases.sh.
//
//   node bin/zvm-cases.js           # все кейсы
//   node bin/zvm-cases.js even-odd  # только один кейс
//
// Переменные окружения:
//   NO_COLOR — отключить цвета

import { listCaseDirs, loadCase, runCase } from '../src/case-loader.js';

const FILTER = process.argv[2] ?? '';
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const C = {
  green: useColor ? '\x1b[32m' : '',
  red:   useColor ? '\x1b[31m' : '',
  yellow:useColor ? '\x1b[33m' : '',
  reset: useColor ? '\x1b[0m' : '',
};

const caseNames = await listCaseDirs();

if (caseNames.length === 0) {
  console.error('Не найдено кейсов в tests/cases/. Сначала запустите gen-cases.sh.');
  process.exit(1);
}

let totalPass = 0, totalFail = 0;
const failedCases = [];

for (const caseName of caseNames) {
  if (FILTER && caseName !== FILTER) continue;

  const c = await loadCase(caseName);
  if (!c) {
    console.log(`SKIP ${caseName} (нет program.zasm или .in)`);
    continue;
  }

  const { pass, fail, details } = runCase(c);
  totalPass += pass;
  totalFail += fail;

  if (fail === 0) {
    console.log(`${C.green}PASS${C.reset} ${caseName} (${pass}/${pass})`);
  } else {
    console.log(`${C.red}FAIL${C.reset} ${caseName} (${pass}/${pass + fail})`);
    for (const d of details) console.log(`    ${C.yellow}${d}${C.reset}`);
    failedCases.push(caseName);
  }
}

console.log();
console.log(`Тестов: ${totalPass} пройдено, ${totalFail} провалено`);

if (totalFail > 0) {
  console.log(`${C.red}Проваленные кейсы:${C.reset}`);
  for (const n of failedCases) console.log(`  - ${n}`);
  process.exit(1);
}