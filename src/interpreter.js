// Чистое ядро ZVM. Никаких зависимостей от DOM/Worker —
// импортируется как в браузерном Worker, так и в Node.
// Экспортирует: DEFAULTS, INT64_MIN, INT64_MAX, parseProgram, parseInstruction, runProgram.

export const INT64_MIN = -(1n << 63n);
export const INT64_MAX = (1n << 63n) - 1n;

export const DEFAULTS = {
  maxInstructions: 10_000_000,
  maxMemory: 1_000_000,
  maxOutput: 10_000_000,
  timeLimitMs: 10_000,
};

const I64 = (x) => BigInt.asIntN(64, x);

// ---------- парсинг операндов ----------

function parseOperand(s) {
  s = s.trim();
  if (/^[Rr](1[0-5]|[0-9])$/.test(s)) {
    return { type: 'reg', idx: parseInt(s.slice(1), 10) };
  }
  if (/^-?\d+$/.test(s)) {
    const v = BigInt(s);
    if (v < INT64_MIN || v > INT64_MAX) {
      throw new Error(`Integer literal out of range: ${s}`);
    }
    return { type: 'num', value: v };
  }
  throw new Error(`Invalid operand: "${s}"`);
}

function parseReg(s) {
  s = s.trim();
  if (!/^[Rr](1[0-5]|[0-9])$/.test(s)) {
    throw new Error(`Expected register, got: "${s}"`);
  }
  return parseInt(s.slice(1), 10);
}

function parseAddress(s) {
  s = s.trim();
  if (!s) throw new Error('Empty address');
  const terms = [];
  let i = 0, sign = 1;
  while (i < s.length && /\s/.test(s[i])) i++;
  if (s[i] === '-') { sign = -1; i++; }
  else if (s[i] === '+') { i++; }
  while (i < s.length) {
    while (i < s.length && /\s/.test(s[i])) i++;
    const start = i;
    while (i < s.length && /[A-Za-z0-9_]/.test(s[i])) i++;
    const tok = s.slice(start, i);
    if (!tok) throw new Error(`Invalid address: "${s}"`);
    terms.push({ sign, operand: parseOperand(tok) });
    while (i < s.length && /\s/.test(s[i])) i++;
    if (i >= s.length) break;
    if (s[i] === '+') { sign = 1; i++; }
    else if (s[i] === '-') { sign = -1; i++; }
    else throw new Error(`Invalid address: "${s}"`);
  }
  if (terms.length === 0) throw new Error(`Invalid address: "${s}"`);
  return terms;
}

const BIN_OPS = new Set([
  'ADD', 'SUB', 'MUL', 'DIV', 'MOD', 'EQ', 'NE', 'LT', 'GT', 'LE', 'GE',
  'AND', 'OR', 'XOR',
]);

// ---------- парсинг инструкций ----------

/**
 * Парсит одну инструкцию (строка уже без комментария и trim'нутая).
 * Экспортируется отдельно — пригодится для гранулярных тестов парсера.
 */
export function parseInstruction(line) {
  let m;
  if ((m = line.match(/^MARK\s+([A-Za-z_][A-Za-z0-9_]*)$/i)))
    return { op: 'MARK', name: m[1] };
  if ((m = line.match(/^JUMP\s+([A-Za-z_][A-Za-z0-9_]*)$/i)))
    return { op: 'JUMP', label: m[1] };
  if ((m = line.match(/^JUMPIF\s+(.+?)\s*,\s*([A-Za-z_][A-Za-z0-9_]*)$/i)))
    return { op: 'JUMPIF', src: parseOperand(m[1]), label: m[2] };
  if ((m = line.match(/^READ\s*->\s*(.+)$/i)))
    return { op: 'READ', dst: parseReg(m[1]) };
  if ((m = line.match(/^WRITE\s+(.+)$/i))) {
    const arg = m[1].trim();
    if (/^NL$/i.test(arg)) return { op: 'WRITE_NL' };
    return { op: 'WRITE', src: parseOperand(arg) };
  }
  if ((m = line.match(/^MOV\s+(.+?)\s*->\s*(.+)$/i)))
    return { op: 'MOV', src: parseOperand(m[1]), dst: parseReg(m[2]) };
  if ((m = line.match(/^([A-Za-z]+)\s+(.+?)\s*,\s*(.+?)\s*->\s*(.+)$/i))
      && BIN_OPS.has(m[1].toUpperCase())) {
    return {
      op: m[1].toUpperCase(),
      a: parseOperand(m[2]), b: parseOperand(m[3]),
      dst: parseReg(m[4]),
    };
  }
  if ((m = line.match(/^NOT\s+(.+?)\s*->\s*(.+)$/i)))
    return { op: 'NOT', a: parseOperand(m[1]), dst: parseReg(m[2]) };
  if ((m = line.match(/^ALLOC\s+(.+?)\s*->\s*(.+)$/i)))
    return { op: 'ALLOC', a: parseOperand(m[1]), dst: parseReg(m[2]) };
  if ((m = line.match(/^LOAD\s+\[(.+)\]\s*->\s*(.+)$/i)))
    return { op: 'LOAD', addr: parseAddress(m[1]), dst: parseReg(m[2]) };
  if ((m = line.match(/^STORE\s+(.+?)\s*->\s*\[(.+)\]$/i)))
    return { op: 'STORE', src: parseOperand(m[1]), addr: parseAddress(m[2]) };
  throw new Error(`Unknown instruction: "${line}"`);
}

/**
 * Парсит программу целиком. Возвращает { instructions, labels }.
 * Метки разрешаются в индексы инструкций (MARK не занимает индекс).
 */
export function parseProgram(source) {
  const instructions = [];
  const labels = new Map();
  const lines = source.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    let line = lines[i];
    const semi = line.indexOf(';');
    if (semi >= 0) line = line.slice(0, semi);
    line = line.trim();
    if (!line) continue;

    let ins;
    try {
      ins = parseInstruction(line);
    } catch (e) {
      throw new Error(`Line ${lineNo}: ${e.message}`);
    }

    if (ins.op === 'MARK') {
      if (labels.has(ins.name))
        throw new Error(`Line ${lineNo}: duplicate label "${ins.name}"`);
      labels.set(ins.name, instructions.length);
    } else {
      instructions.push({ ...ins, lineNo });
    }
  }

  for (const ins of instructions) {
    if (ins.op === 'JUMP' || ins.op === 'JUMPIF') {
      if (!labels.has(ins.label))
        throw new Error(`Line ${ins.lineNo}: unknown label "${ins.label}"`);
      ins.target = labels.get(ins.label);
    }
  }

  return { instructions, labels };
}

// ---------- исполнение ----------

/**
 * Исполняет распарсенную программу.
 * @param {{instructions: Array, labels: Map}} parsed
 * @param {string} inputStr — входные данные (числа через пробел/переводы строк)
 * @param {object} [opts] — переопределения DEFAULTS
 * @returns {{output: string, regs: string[], memoryLength: number, steps: number}}
 */
export function runProgram(parsed, inputStr, opts = {}) {
  const maxInstr  = opts.maxInstructions ?? DEFAULTS.maxInstructions;
  const maxMemory = opts.maxMemory        ?? DEFAULTS.maxMemory;
  const maxOutput = opts.maxOutput        ?? DEFAULTS.maxOutput;
  const timeLimit = opts.timeLimitMs      ?? DEFAULTS.timeLimitMs;

  const instructions = parsed.instructions;
  const regs = new Array(16).fill(0n);
  const memory = []; // растущая лента BigInt-ячеек

  let pc = 0;
  let output = '';
  let lineHasContent = false;
  let steps = 0;
  const startTime = Date.now();

  const inputTokens = inputStr.trim()
    ? inputStr.trim().split(/\s+/).filter(t => t.length > 0)
    : [];
  let inputIdx = 0;

  const readOperand = (o) => o.type === 'reg' ? regs[o.idx] : o.value;

  const readInput = () => {
    if (inputIdx >= inputTokens.length)
      throw new Error('READ: no more input available');
    const t = inputTokens[inputIdx++];
    if (!/^-?\d+$/.test(t))
      throw new Error(`READ: invalid integer "${t}"`);
    const v = BigInt(t);
    if (v < INT64_MIN || v > INT64_MAX)
      throw new Error(`READ: integer out of int64 range "${t}"`);
    return v;
  };

  const evalAddress = (terms) => {
    let a = 0n;
    for (const t of terms) {
      const v = readOperand(t.operand);
      a += t.sign === 1 ? v : -v;
    }
    return a;
  };

  const checkBounds = (a, what) => {
    if (a < 0n || a >= BigInt(memory.length))
      throw new Error(`${what}: address ${a} out of bounds (allocated ${memory.length})`);
    return Number(a);
  };

  while (pc < instructions.length) {
    if (++steps > maxInstr)
      throw new Error(`Instruction limit exceeded (${maxInstr})`);
    // проверка времени — не на каждом шаге, чтобы не терять производительность
    if ((steps & 0xffff) === 0 && Date.now() - startTime > timeLimit)
      throw new Error(`Time limit exceeded (${timeLimit} ms)`);

    const ins = instructions[pc];
    pc++;

    switch (ins.op) {
      case 'READ': regs[ins.dst] = readInput(); break;

      case 'WRITE': {
        const v = readOperand(ins.src);
        if (lineHasContent) output += ' ';
        output += v.toString();
        lineHasContent = true;
        if (output.length > maxOutput)
          throw new Error(`Output limit exceeded (${maxOutput} chars)`);
        break;
      }

      case 'WRITE_NL':
        output += '\n';
        lineHasContent = false;
        if (output.length > maxOutput)
          throw new Error(`Output limit exceeded (${maxOutput} chars)`);
        break;

      case 'MOV':
        regs[ins.dst] = readOperand(ins.src);
        break;

      case 'ADD':
        regs[ins.dst] = I64(readOperand(ins.a) + readOperand(ins.b)); break;
      case 'SUB':
        regs[ins.dst] = I64(readOperand(ins.a) - readOperand(ins.b)); break;
      case 'MUL':
        regs[ins.dst] = I64(readOperand(ins.a) * readOperand(ins.b)); break;
      case 'DIV': {
        const b = readOperand(ins.b);
        if (b === 0n) throw new Error('Division by zero');
        regs[ins.dst] = I64(readOperand(ins.a) / b);
        break;
      }
      case 'MOD': {
        const b = readOperand(ins.b);
        if (b === 0n) throw new Error('Division by zero');
        regs[ins.dst] = I64(readOperand(ins.a) % b);
        break;
      }

      case 'EQ': regs[ins.dst] = readOperand(ins.a) === readOperand(ins.b) ? 1n : 0n; break;
      case 'NE': regs[ins.dst] = readOperand(ins.a) !== readOperand(ins.b) ? 1n : 0n; break;
      case 'LT': regs[ins.dst] = readOperand(ins.a) <  readOperand(ins.b) ? 1n : 0n; break;
      case 'GT': regs[ins.dst] = readOperand(ins.a) >  readOperand(ins.b) ? 1n : 0n; break;
      case 'LE': regs[ins.dst] = readOperand(ins.a) <= readOperand(ins.b) ? 1n : 0n; break;
      case 'GE': regs[ins.dst] = readOperand(ins.a) >= readOperand(ins.b) ? 1n : 0n; break;

      case 'AND':
        regs[ins.dst] = (readOperand(ins.a) !== 0n && readOperand(ins.b) !== 0n) ? 1n : 0n;
        break;
      case 'OR':
        regs[ins.dst] = (readOperand(ins.a) !== 0n || readOperand(ins.b) !== 0n) ? 1n : 0n;
        break;
      case 'XOR':
        regs[ins.dst] = ((readOperand(ins.a) !== 0n) !== (readOperand(ins.b) !== 0n)) ? 1n : 0n;
        break;
      case 'NOT':
        regs[ins.dst] = readOperand(ins.a) === 0n ? 1n : 0n;
        break;

      case 'ALLOC': {
        const n = readOperand(ins.a);
        if (n < 0n) throw new Error('ALLOC: negative size');
        if (n > BigInt(maxMemory))
          throw new Error(`ALLOC: size ${n} exceeds memory limit ${maxMemory}`);
        const size = Number(n);
        if (memory.length + size > maxMemory)
          throw new Error(`ALLOC: total memory would exceed limit ${maxMemory}`);
        const addr = memory.length;
        for (let j = 0; j < size; j++) memory.push(0n);
        regs[ins.dst] = BigInt(addr);
        break;
      }

      case 'LOAD': {
        const a = checkBounds(evalAddress(ins.addr), 'LOAD');
        regs[ins.dst] = memory[a];
        break;
      }
      case 'STORE': {
        const a = checkBounds(evalAddress(ins.addr), 'STORE');
        memory[a] = readOperand(ins.src);
        break;
      }

      case 'JUMP':
        pc = ins.target;
        break;
      case 'JUMPIF':
        if (readOperand(ins.src) !== 0n) pc = ins.target;
        break;

      default:
        throw new Error(`Unknown op: ${ins.op}`);
    }
  }

  return {
    output,
    regs: regs.map(x => x.toString()),
    memoryLength: memory.length,
    steps,
  };
}