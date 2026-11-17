export const EXAMPLES = {
  'Сумма двух чисел': {
    input: '3 4',
    code: `; Считать два числа, сложить, вывести сумму
READ -> R0
READ -> R1
ADD R0, R1 -> R2
WRITE R2
WRITE NL`,
  },

  'Чётное / нечётное': {
    input: '4',
    code: `READ -> R1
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
  },

  'Квадраты (до 0)': {
    input: '2 3 0',
    code: `MARK START
    READ -> R1
    EQ R1, 0 -> R3
    JUMPIF R3, END
    MUL R1, R1 -> R2
    WRITE R2
    JUMP START

MARK END
WRITE NL`,
  },

  'Числа от 1 до N': {
    input: '5',
    code: `; Список чисел от 1 до N
READ -> R0
MOV 1 -> R2
MARK LOOP
    GT R2, R0 -> R3
    JUMPIF R3, DONE
    WRITE R2
    ADD R2, 1 -> R2
    JUMP LOOP
MARK DONE
WRITE NL`,
  },

  'Сумма массива (память)': {
    input: '',
    code: `; Заполнить массив квадратами индексов и сложить
ALLOC 5 -> R0

MOV 0 -> R1
MARK FILL
    MUL R1, R1 -> R2
    STORE R2 -> [R0 + R1]
    ADD R1, 1 -> R1
    LT R1, 5 -> R3
    JUMPIF R3, FILL

MOV 0 -> R1
MOV 0 -> R4
MARK SUM
    LOAD [R0 + R1] -> R2
    ADD R4, R2 -> R4
    ADD R1, 1 -> R1
    LT R1, 5 -> R3
    JUMPIF R3, SUM

WRITE R4
WRITE NL`,
  },

  'Проверка 0 ≤ n ≤ 100': {
    input: '42',
    code: `READ -> R0
LE 0,   R0  -> R1
LE R0,  100 -> R2
AND R1, R2  -> R3
JUMPIF R3, OK
WRITE 0
WRITE NL
JUMP END
MARK OK
WRITE 1
WRITE NL
MARK END`,
  },
};