#!/usr/bin/env node
// Простой CLI: node bin/zvm-js.js program.zasm  [< input.txt]
import { readFile } from 'node:fs/promises';
import { parseProgram, runProgram } from '../src/interpreter.js';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node bin/zvm-js.js <file.zasm>  (stdin: числа через пробел)');
  process.exit(1);
}

let input = '';
if (!process.stdin.isTTY) {
  for await (const chunk of process.stdin) input += chunk;
}

try {
  const source = await readFile(file, 'utf8');
  const parsed = parseProgram(source);
  const res = runProgram(parsed, input);
  process.stdout.write(res.output);
} catch (e) {
  console.error('Error: ' + (e.message ?? e));
  process.exit(1);
}