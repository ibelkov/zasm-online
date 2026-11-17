// Golden-кейсы. Один и тот же набор используется в браузере (кнопка «тесты»)
// и в Node-тестах (test/*.test.js через test-runner.js).
//
// Формат кейса:
//   { name, source, input?, output? }  — успешный прогон, ожидается output
//   { name, source, input?, error? }   — ожидается ошибка, error ищется подстрокой
export const TEST_CASES = [
  { name: 'sum 3+4',
    source: 'READ -> R0\nREAD -> R1\nADD R0, R1 -> R2\nWRITE R2\nWRITE NL',
    input: '3 4', output: '7\n' },

  { name: 'even-odd even',
    source: `READ -> R1
MOD R1, 2 -> R2
EQ R2, 0 -> R3
JUMPIF R3, EVEN
JUMP ODD
MARK EVEN
DIV R1, 2 -> R4
WRITE R4
WRITE NL
JUMP END
MARK ODD
SUB R1, 1 -> R4
WRITE R4
WRITE NL
JUMP END
MARK END`,
    input: '4', output: '2\n' },

  { name: 'even-odd odd',
    source: `READ -> R1
MOD R1, 2 -> R2
EQ R2, 0 -> R3
JUMPIF R3, EVEN
JUMP ODD
MARK EVEN
DIV R1, 2 -> R4
WRITE R4
WRITE NL
JUMP END
MARK ODD
SUB R1, 1 -> R4
WRITE R4
WRITE NL
JUMP END
MARK END`,
    input: '5', output: '4\n' },

  { name: 'squares until 0',
    source: `MARK START
READ -> R1
EQ R1, 0 -> R3
JUMPIF R3, END
MUL R1, R1 -> R2
WRITE R2
WRITE NL
JUMP START
MARK END`,
    input: '2 3 0', output: '4\n9\n' },

  { name: 'int64 wrap on ADD',
    source: 'MOV 9223372036854775807 -> R0\nADD R0, 1 -> R1\nWRITE R1\nWRITE NL',
    output: '-9223372036854775808\n' },

  { name: 'C++ division semantics (-7/2)',
    source: `MOV -7 -> R0
MOV 2 -> R1
DIV R0, R1 -> R2
MOD R0, R1 -> R3
WRITE R2
WRITE R3
WRITE NL`,
    output: '-3 -1\n' },

  { name: 'logical ops -> 0/1',
    source: 'AND 2, 3 -> R0\nNOT 0 -> R1\nWRITE R0\nWRITE R1\nWRITE NL',
    output: '1 1\n' },

  { name: 'memory store/load',
    source: `ALLOC 3 -> R0
MOV 42 -> R1
STORE R1 -> [R0 + 1]
LOAD [R0 + 1] -> R2
WRITE R2
WRITE NL`,
    output: '42\n' },

  { name: 'division by zero',
    source: 'MOV 1 -> R0\nMOV 0 -> R1\nDIV R0, R1 -> R2',
    error: 'Division by zero' },

  { name: 'unknown label',
    source: 'JUMP NOWHERE',
    error: 'unknown label' },

  { name: 'duplicate label',
    source: 'MARK A\nMARK A',
    error: 'duplicate label' },

  { name: 'negative ALLOC',
    source: 'MOV -1 -> R0\nALLOC R0 -> R1',
    error: 'negative size' },

  { name: 'out-of-bounds LOAD',
    source: 'LOAD [5] -> R0',
    error: 'out of bounds' },

  { name: 'READ with no input',
    source: 'READ -> R0',
    input: '', error: 'no more input' },

  { name: 'WRITE spacing reset by NL',
    source: 'MOV 5 -> R0\nWRITE R0\nWRITE NL\nWRITE R0\nWRITE NL',
    output: '5\n5\n' },

  { name: 'comments are ignored',
    source: 'MOV 5 -> R0 ; ставим пять\nWRITE R0 ; выводим\nWRITE NL',
    output: '5\n' },
];