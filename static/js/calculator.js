/* ============================================================
   Pylc — Python Calculator · frontend
   The keypad builds an expression string; every result is computed
   on the server in Python (/api/calc). Live preview + commit on "=".
   ============================================================ */
(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const exprEl = $('#expr');
  const resultEl = $('#result');
  const displayEl = $('#display');

  let expr = '';
  let justEvaluated = false;
  let previewTimer = null;

  const TERM_START = /^(\(|sin\(|cos\(|tan\(|ln\(|log\(|sqrt\(|π|e)$/;
  const lastChar = () => expr.slice(-1);

  /* ---------- server call ---------- */
  async function callCalc(expression) {
    try {
      const r = await fetch('/api/calc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expression }),
      });
      return await r.json();
    } catch {
      return { ok: false, error: 'network error' };
    }
  }

  /* ---------- display ---------- */
  function render() {
    exprEl.textContent = expr || ' ';
    exprEl.scrollLeft = exprEl.scrollWidth;
    displayEl.classList.remove('is-error');
    schedulePreview();
  }

  function schedulePreview() {
    clearTimeout(previewTimer);
    if (!expr.trim()) { resultEl.textContent = '0'; return; }
    previewTimer = setTimeout(async () => {
      const data = await callCalc(expr);
      if (data.ok) resultEl.textContent = data.result;   // quiet live preview
    }, 220);
  }

  /* ---------- input model ---------- */
  function insert(v) {
    if (justEvaluated) {
      // a number / paren / function / constant starts a fresh calculation;
      // an operator continues from the previous result.
      if (/[0-9.]/.test(v[0]) || TERM_START.test(v)) expr = '';
      justEvaluated = false;
    }
    const prev = lastChar();
    const startsTerm = TERM_START.test(v);
    if (startsTerm && (/[0-9)]/.test(prev) || prev === 'π' || prev === 'e')) {
      expr += '×';                       // implicit multiply: 2π -> 2×π
    }
    expr += v;
    render();
  }

  function clearAll() {
    expr = ''; justEvaluated = false;
    exprEl.textContent = ' ';
    resultEl.textContent = '0';
    displayEl.classList.remove('is-error');
  }

  function del() {
    if (justEvaluated) { clearAll(); return; }
    expr = expr.slice(0, -1);
    render();
  }

  function percent() {
    expr = expr.replace(/(\d+\.?\d*)$/, '($1/100)');
    render();
  }

  function negate() {
    const wrapped = /\(-(\d+\.?\d*)\)$/;
    if (wrapped.test(expr)) expr = expr.replace(wrapped, '$1');
    else if (/(\d+\.?\d*)$/.test(expr)) expr = expr.replace(/(\d+\.?\d*)$/, '(-$1)');
    render();
  }

  function factorial() {
    if (/(\d+\.?\d*)$/.test(expr)) expr = expr.replace(/(\d+\.?\d*)$/, 'factorial($1)');
    else insert('factorial(');
    render();
  }

  async function equals() {
    if (!expr.trim()) return;
    const data = await callCalc(expr);
    if (data.ok) {
      const used = expr;
      resultEl.textContent = data.result;
      exprEl.textContent = used + ' =';
      displayEl.classList.remove('is-error');
      displayEl.classList.add('flash');
      setTimeout(() => displayEl.classList.remove('flash'), 220);
      pushHistory(used, data.result);
      expr = data.result;          // chain from the answer
      justEvaluated = true;
    } else {
      resultEl.textContent = data.error || 'error';
      displayEl.classList.add('is-error', 'shake');
      setTimeout(() => displayEl.classList.remove('shake'), 340);
      showToast(data.error || 'could not evaluate');
    }
  }

  /* ---------- history (localStorage) ---------- */
  const HKEY = 'pylc_history';
  let history = [];
  try { history = JSON.parse(localStorage.getItem(HKEY) || '[]'); } catch { history = []; }

  function pushHistory(e, r) {
    history.unshift({ e, r, t: Date.now() });
    history = history.slice(0, 50);
    try { localStorage.setItem(HKEY, JSON.stringify(history)); } catch {}
    renderHistory();
  }

  function renderHistory() {
    const list = $('#histList'); const empty = $('#histEmpty');
    list.innerHTML = '';
    if (!history.length) { empty.style.display = ''; return; }
    empty.style.display = 'none';
    history.forEach((h) => {
      const li = document.createElement('li');
      li.className = 'hist-item';
      li.innerHTML = `<div class="h-expr"></div><div class="h-res"></div>`;
      li.querySelector('.h-expr').textContent = h.e + ' =';
      li.querySelector('.h-res').textContent = h.r;
      li.addEventListener('click', () => { expr = h.r; justEvaluated = true; exprEl.textContent = h.e + ' ='; resultEl.textContent = h.r; });
      list.appendChild(li);
    });
  }

  $('#clearHistory').addEventListener('click', () => {
    history = []; try { localStorage.removeItem(HKEY); } catch {}
    renderHistory();
  });
  renderHistory();

  /* ---------- error toast (Bootstrap) ---------- */
  let toast = null;
  function showToast(msg) {
    $('#errToastBody').textContent = msg;
    if (!toast && window.bootstrap) toast = new bootstrap.Toast($('#errToast'));
    toast?.show();
  }

  /* ---------- keypad clicks ---------- */
  document.querySelectorAll('.key').forEach((btn) => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      const val = btn.dataset.val;
      if (action === 'clear') clearAll();
      else if (action === 'delete') del();
      else if (action === 'equals') equals();
      else if (action === 'percent') percent();
      else if (action === 'negate') negate();
      else if (action === 'factorial') factorial();
      else if (val != null) insert(val);
    });
  });

  /* ---------- mode toggle ---------- */
  const modeToggle = $('.mode-toggle');
  const sciPad = $('#sciPad');
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('is-active', t === tab));
      const mode = tab.dataset.mode;
      modeToggle.dataset.mode = mode;
      sciPad.hidden = mode !== 'scientific';
      try { localStorage.setItem('pylc_mode', mode); } catch {}
    });
  });
  if (localStorage.getItem('pylc_mode') === 'scientific') {
    document.querySelector('.mode-tab[data-mode="scientific"]').click();
  }

  /* ---------- theme toggle ---------- */
  const themeBtn = $('#themeBtn');
  function applyTheme(t) {
    document.documentElement.dataset.theme = t;
    themeBtn.querySelector('.theme-ico').textContent = t === 'light' ? '☀' : '☾';
    try { localStorage.setItem('pylc_theme', t); } catch {}
  }
  applyTheme(localStorage.getItem('pylc_theme') || 'dark');
  themeBtn.addEventListener('click', () => applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'));

  /* ---------- keyboard ---------- */
  const KEYMAP = { '*': '×', '/': '÷', '-': '−' };
  window.addEventListener('keydown', (e) => {
    const k = e.key;
    if (k >= '0' && k <= '9') { insert(k); return; }
    if (k === '.') { insert('.'); return; }
    if (k === '+' ) { insert('+'); return; }
    if (k === '*' || k === '/' || k === '-') { insert(KEYMAP[k]); return; }
    if (k === '(' || k === ')') { insert(k); return; }
    if (k === '^') { insert('^'); return; }
    if (k === '%') { e.preventDefault(); percent(); return; }
    if (k === 'Enter' || k === '=') { e.preventDefault(); equals(); return; }
    if (k === 'Backspace') { e.preventDefault(); del(); return; }
    if (k === 'Escape') { clearAll(); return; }
    if (k === 'h' || k === 'H') { $('#historyBtn').click(); return; }
    if (k === 't' || k === 'T') { themeBtn.click(); return; }
  });

  // press feedback for physical keyboard
  function flashKey(selector) {
    const el = document.querySelector(selector);
    if (!el) return;
    el.classList.add('pressed');
    setTimeout(() => el.classList.remove('pressed'), 110);
  }
  window.addEventListener('keydown', (e) => {
    const map = { '+': '[data-val="+"]', '/': '[data-val="÷"]', '*': '[data-val="×"]', '-': '[data-val="−"]', 'Enter': '[data-action="equals"]', 'Backspace': '[data-action="delete"]' };
    if (/[0-9.]/.test(e.key)) flashKey(`[data-val="${e.key}"]`);
    else if (map[e.key]) flashKey(map[e.key]);
  });
})();
