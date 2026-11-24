export const EXAMPLES = {
  'Сумма двух чисел': {
    input: '3 4',
    code: `; Считать два числа, сложить, вывести сумму
read -> r0
read -> r1
add r0, r1 -> r2
write r2
write nl`,
  },

  'Арифметика': {
    input: '',
    code: `; Все арифметические операции
mov 17 -> r0
mov 5  -> r1

add r0, r1 -> r2
write r2

sub r0, r1 -> r2
write r2

mul r0, r1 -> r2
write r2

div r0, r1 -> r2
write r2

mod r0, r1 -> r2
write r2
write nl`,
  },

  'Чётное / нечётное': {
    input: '4',
    code: `; Если чётное — вывести n/2, иначе n-1
read -> r1
mod r1, 2 -> r2
eq r2, 0 -> r3

jumpif r3, even
jump odd

mark even
div r1, 2 -> r4
write r4
write nl
jump end

mark odd
sub r1, 1 -> r4
write r4
write nl
jump end

mark end`,
  },

  'Число в диапазоне [10, 20]': {
    input: '4',
    code: `read -> r0

le 10, r0 -> r7
le r0, 20 -> r8
and r7, r8 -> r9

jumpif r9, ok
jump not_ok

mark ok
write r0
jump end

mark not_ok
mov -1 -> r0
write r0
jump end

mark end`,
  },

  'Числа от 1 до N': {
    input: '5',
    code: `; Вывести числа от 1 до N
read -> r0
mov 1 -> r1

mark loop
    write r1
    add r1, 1 -> r1
    le r1, r0 -> r7
    jumpif r7, loop

write nl`,
  },

  'Квадраты (до 0)': {
    input: '2 3 0',
    code: `; Читать числа и печатать их квадраты, пока не введут 0
mark start
    read -> r1
    eq r1, 0 -> r3
    jumpif r3, end
    mul r1, r1 -> r2
    write r2
    write nl
    jump start

mark end`,
  },

  'Фибоначчи до N': {
    input: '20',
    code: `; Числа Фибоначчи, не превышающие N
read -> r0
mov 0 -> r1
mov 1 -> r2

mark loop
    write r1
    gt r2, r0 -> r3
    jumpif r3, done
    add r1, r2 -> r4
    mov r2 -> r1
    mov r4 -> r2
    jump loop

mark done
write nl`,
  },

  'Сумма массива (память)': {
    input: '',
    code: `; Заполнить массив квадратами индексов и сложить
alloc 5 -> r0

mov 0 -> r1
mark fill
    mul r1, r1 -> r2
    store r2 -> [r0 + r1]
    add r1, 1 -> r1
    lt r1, 5 -> r3
    jumpif r3, fill

mov 0 -> r1
mov 0 -> r4
mark sum
    load [r0 + r1] -> r2
    add r4, r2 -> r4
    add r1, 1 -> r1
    lt r1, 5 -> r3
    jumpif r3, sum

write r4
write nl`,
  },

  'Логические операции': {
    input: '',
    code: `; AND / OR / XOR / NOT на 0/1
mov 1 -> r0
mov 0 -> r1

and r0, r1 -> r2
write r2
or  r0, r1 -> r2
write r2
xor r0, r1 -> r2
write r2
not r0     -> r2
write r2
write nl`,
  },
};