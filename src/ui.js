import { EXAMPLES } from './examples.js';

// ==================== storage ====================
// Один-единственный «постоянный» слот — редактор.
// Примеры в localStorage не попадают: они всегда грузятся из examples.js.
const LS_CODE  = 'zvm.editor.code';
const LS_INPUT = 'zvm.editor.input';
const EDITOR_VALUE = '__editor__';

function loadEditor() {
  try {
    return {
      code:  localStorage.getItem(LS_CODE),
      input: localStorage.getItem(LS_INPUT),
    };
  } catch {
    return { code: null, input: null };
  }
}

function saveEditor() {
  try {
    localStorage.setItem(LS_CODE,  $code.value);
    localStorage.setItem(LS_INPUT, $input.value);
  } catch {}
}

// ==================== worker ====================
let worker = null;
let nextReqId = 1;
const pending = new Map();

function createWorker() {
  const url = new URL('./worker.js', import.meta.url);
  const w = new Worker(url, { type: 'module' });
  w.onmessage = (ev) => {
    const { id } = ev.data;
    const cb = pending.get(id);
    if (cb) { pending.delete(id); cb(ev.data); }
  };
  w.onerror = (err) => {
    for (const [, cb] of pending) cb({ ok: false, error: `Worker crashed: ${err.message}` });
    pending.clear();
  };
  return w;
}

function callWorker(cmd, payload) {
  return new Promise((resolve) => {
    if (!worker) worker = createWorker();
    const id = nextReqId++;
    pending.set(id, resolve);
    worker.postMessage({ id, cmd, payload });
  });
}

function killWorker() {
  if (worker) { worker.terminate(); worker = null; }
  for (const [, cb] of pending) cb({ ok: false, error: 'Stopped by user' });
  pending.clear();
}

// ==================== DOM ====================
const $code   = document.getElementById('code');
const $input  = document.getElementById('input');
const $output = document.getElementById('output');
const $status = document.getElementById('status');
const $runBtn = document.getElementById('run-btn');
const $stopBtn = document.getElementById('stop-btn');
const $regs   = document.getElementById('regs');
const $tests  = document.getElementById('tests-panel');
const $select = document.getElementById('example-select');

// ==================== dropdown ====================
// Полностью пересобираем: первым пунктом — «редактор», дальше — примеры из source.
// Плейсхолдер «— загрузить пример —» из HTML затирается.
$select.innerHTML = '';
{
  const opt = document.createElement('option');
  opt.value = EDITOR_VALUE;
  opt.textContent = 'редактор';
  $select.appendChild(opt);

  for (const name of Object.keys(EXAMPLES)) {
    const o = document.createElement('option');
    o.value = name;
    o.textContent = name;
    $select.appendChild(o);
  }
}

// Хинт-строка справа от дропдауна. Оборачиваем select + hint в общий flex-контейнер,
// чтобы pane-header с justify-content: space-between не разбрасывал их по краям.
const $hint = document.createElement('span');
$hint.className = 'example-hint';
$hint.style.display = 'none';

const $selectWrap = document.createElement('div');
$selectWrap.style.cssText = 'display:flex; gap:8px; align-items:center;';
$select.parentNode.insertBefore($selectWrap, $select);
$selectWrap.appendChild($select);
$selectWrap.appendChild($hint);

// ==================== режим ====================
// 'editor'  — содержимое textarea = сохранённый редактор; правки идут в localStorage
// 'example' — содержимое textarea = предпросмотр примера; правки НЕ сохраняются
let mode = 'editor';
let saveTimer = null;

function cancelPendingSave() {
  if (saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
}

function scheduleSaveEditor() {
  cancelPendingSave();
  saveTimer = setTimeout(() => {
    saveTimer = null;
    if (mode === 'editor') saveEditor();
  }, 200);
}

function enterEditorMode() {
  cancelPendingSave();
  mode = 'editor';
  const saved = loadEditor();
  if (saved.code !== null)  $code.value  = saved.code;
  if (saved.input !== null) $input.value = saved.input;
  $select.value = EDITOR_VALUE;
  $hint.style.display = 'none';
  $hint.innerHTML = '';
}

function enterExampleMode(name) {
  cancelPendingSave();
  // уходя из редактора — досохранить отложенные правки
  if (mode === 'editor') saveEditor();

  mode = 'example';
  $code.value  = EXAMPLES[name].code;
  $input.value = EXAMPLES[name].input;
  $select.value = name;

  $hint.style.display = 'inline';
  $hint.innerHTML = `пример: изменения не сохраняются · <a href="#" id="promote-btn">сделать редактором</a>`;
  const promote = document.getElementById('promote-btn');
  if (promote) {
    promote.addEventListener('click', (e) => {
      e.preventDefault();
      // копируем текущее содержимое textarea в постоянный слот и переключаемся
      try {
        localStorage.setItem(LS_CODE,  $code.value);
        localStorage.setItem(LS_INPUT, $input.value);
      } catch {}
      mode = 'editor';
      $select.value = EDITOR_VALUE;
      $hint.style.display = 'none';
      $hint.innerHTML = '';
    });
  }
}

// ==================== начальное состояние ====================
// Первый визит — подставляем первый пример как отправную точку и сразу сохраняем,
// чтобы слот редактора был заполнен.
// Последующие визиты — восстанавливаем редактор.
{
  const saved = loadEditor();
  if (saved.code === null) {
    const first = Object.keys(EXAMPLES)[0];
    $code.value  = EXAMPLES[first].code;
    $input.value = EXAMPLES[first].input;
    try {
      localStorage.setItem(LS_CODE,  $code.value);
      localStorage.setItem(LS_INPUT, $input.value);
    } catch {}
  } else {
    $code.value  = saved.code;
    $input.value = saved.input ?? '';
  }
  $select.value = EDITOR_VALUE;
  mode = 'editor';
}

// ==================== обработчики ====================
$code.addEventListener('input', () => {
  if (mode === 'editor') scheduleSaveEditor();
});
$input.addEventListener('input', () => {
  if (mode === 'editor') scheduleSaveEditor();
});

$select.addEventListener('change', () => {
  const v = $select.value;
  if (v === EDITOR_VALUE) {
    enterEditorMode();
  } else if (EXAMPLES[v]) {
    enterExampleMode(v);
  }
});

// ==================== отрисовка ====================
function setStatus(text, kind) {
  $status.textContent = text;
  $status.className = 'status' + (kind ? ' ' + kind : '');
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderState(data) {
  if (!data || !data.regs) { $regs.innerHTML = ''; return; }
  const rows = [];
  for (let i = 0; i < 16; i++) {
    rows.push(`<span class="r">R${i}</span><span class="v">${escapeHtml(data.regs[i])}</span>`);
  }
  rows.push(`<span class="r">mem</span><span class="v">${data.memoryLength} cells</span>`);
  rows.push(`<span class="r">steps</span><span class="v">${data.steps}</span>`);
  $regs.innerHTML = rows.join('');
}

// ==================== действия ====================
async function run() {
  $runBtn.disabled = true;
  $stopBtn.disabled = false;
  $output.textContent = '';
  $regs.innerHTML = '';
  setStatus('выполняется…');

  const t0 = performance.now();
  const res = await callWorker('run', {
    source: $code.value,
    input: $input.value,
  });
  const dt = (performance.now() - t0).toFixed(1);

  $runBtn.disabled = false;
  $stopBtn.disabled = true;

  if (res.ok) {
    $output.textContent = res.output;
    renderState(res);
    setStatus(`готово · ${res.steps} шагов · ${dt} мс`, 'success');
  } else {
    $output.textContent = (res.output || '') + '⚠ ' + res.error;
    renderState(res);
    setStatus(res.error, 'error');
  }
}

async function runTests() {
  $tests.classList.add('open');
  document.getElementById('tests-toggle').textContent = '▾ встроенные тесты';
  $tests.textContent = 'запуск…';

  const res = await callWorker('runtests', {});
  if (!res.ok) {
    $tests.innerHTML = `<span class="t-fail">ошибка: ${escapeHtml(res.error)}</span>`;
    return;
  }

  let pass = 0, fail = 0;
  const lines = res.results.map(r => {
    if (r.ok) { pass++; return `<span class="t-pass">✓ ${escapeHtml(r.name)}</span>`; }
    fail++;
    return `<span class="t-fail">✗ ${escapeHtml(r.name)} — ${escapeHtml(r.msg)}</span>`;
  });
  lines.unshift(`<span>${pass} passed, ${fail} failed</span>`);
  $tests.innerHTML = lines.join('<br>');
}

$runBtn.addEventListener('click', run);
$stopBtn.addEventListener('click', () => {
  killWorker();
  $runBtn.disabled = false;
  $stopBtn.disabled = true;
  setStatus('остановлено', 'error');
});
document.getElementById('state-toggle').addEventListener('click', (e) => {
  $regs.classList.toggle('open');
  e.target.textContent = ($regs.classList.contains('open') ? '▾' : '▸') + ' регистры и память';
});
document.getElementById('tests-toggle').addEventListener('click', runTests);

document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !$runBtn.disabled) {
    e.preventDefault();
    run();
  }
});