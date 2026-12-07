// Día — app de salud y productividad (PWA). Datos guardados en localStorage.
(() => {
  'use strict';
  const KEY = 'dia-app-v1';
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => [...document.querySelectorAll(s)];

  // ---------- Estado ----------
  const defaults = () => ({
    habits: [],               // {id, name, done: {'YYYY-MM-DD': true}}
    tasks: [],                // {id, text, done, created}
    focus: {},                // {'YYYY-MM-DD': minutos}
    health: {},               // {'YYYY-MM-DD': {water, sleep, mood}}
    settings: { focusMin: 25, breakMin: 5, waterGoal: 8 },
    timer: null,              // {mode, endsAt, remaining, running}
  });

  let state = load();
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return Object.assign(defaults(), JSON.parse(raw));
    } catch (e) { /* almacenamiento no disponible */ }
    return defaults();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignorar */ }
  }

  // ---------- Fechas ----------
  const dayKey = (d = new Date()) => {
    const z = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  };
  const lastDays = (n) => {
    const out = [];
    for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(d); }
    return out;
  };
  const dayLetter = (d) => ['D', 'L', 'M', 'X', 'J', 'V', 'S'][d.getDay()];
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Pestañas ----------
  const titles = { hoy: 'Hoy', foco: 'Foco', salud: 'Salud' };
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    $$('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + b.dataset.tab));
    $('#title').textContent = titles[b.dataset.tab];
    window.scrollTo(0, 0);
  }));

  function renderDate() {
    $('#date').textContent = new Date().toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  // ---------- Tareas ----------
  $('#task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#task-input').value.trim();
    if (!v) return;
    state.tasks.unshift({ id: uid(), text: v, done: false, created: dayKey() });
    $('#task-input').value = '';
    save(); renderTasks();
  });
  $('#clear-done').addEventListener('click', () => {
    state.tasks = state.tasks.filter((t) => !t.done);
    save(); renderTasks();
  });
  function renderTasks() {
    const today = dayKey();
    // Se muestran las pendientes (de cualquier día) y las completadas hoy
    const visible = state.tasks.filter((t) => !t.done || t.doneOn === today);
    const ul = $('#task-list');
    ul.innerHTML = visible.length ? '' : '<li class="empty">Sin tareas. Agrega la primera arriba.</li>';
    visible.forEach((t) => {
      const li = document.createElement('li');
      if (t.done) li.classList.add('done');
      const old = !t.done && t.created < today ? '<span class="old">de antes</span>' : '';
      li.innerHTML = `<button class="check" aria-label="Completar">${t.done ? '✓' : ''}</button><span class="txt">${esc(t.text)}</span>${old}<button class="del" aria-label="Borrar">×</button>`;
      li.querySelector('.check').onclick = () => { t.done = !t.done; t.doneOn = t.done ? today : null; save(); renderTasks(); };
      li.querySelector('.del').onclick = () => { state.tasks = state.tasks.filter((x) => x !== t); save(); renderTasks(); };
      ul.appendChild(li);
    });
    const pend = state.tasks.filter((t) => !t.done).length;
    $('#task-count').textContent = pend ? `${pend} pendiente${pend > 1 ? 's' : ''}` : 'Al día';
  }

  // ---------- Hábitos ----------
  $('#habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#habit-input').value.trim();
    if (!v) return;
    state.habits.push({ id: uid(), name: v, done: {} });
    $('#habit-input').value = '';
    save(); renderHabits();
  });
  function streak(h) {
    let n = 0; const d = new Date();
    if (!h.done[dayKey(d)]) d.setDate(d.getDate() - 1); // la racha no se corta si hoy aún no lo marcas
    while (h.done[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderHabits() {
    const today = dayKey();
    const ul = $('#habit-list');
    ul.innerHTML = state.habits.length ? '' : '<li class="empty">Agrega hábitos que quieras repetir cada día.</li>';
    state.habits.forEach((h) => {
      const on = !!h.done[today];
      const s = streak(h);
      const li = document.createElement('li');
      if (on) li.classList.add('done');
      li.innerHTML = `<button class="check" aria-label="Marcar">${on ? '✓' : ''}</button><span class="txt">${esc(h.name)}</span><span class="streak">${s ? '🔥 ' + s : ''}</span><button class="del" aria-label="Borrar">×</button>`;
      li.querySelector('.check').onclick = () => { if (on) delete h.done[today]; else h.done[today] = true; save(); renderHabits(); };
      li.querySelector('.del').onclick = () => {
        if (confirm(`¿Borrar el hábito "${h.name}" y su historial?`)) { state.habits = state.habits.filter((x) => x !== h); save(); renderHabits(); }
      };
      ul.appendChild(li);
    });
    const done = state.habits.filter((h) => h.done[today]).length;
    $('#habit-count').textContent = state.habits.length ? `${done}/${state.habits.length}` : '';
  }

  // ---------- Pomodoro ----------
  const RING = 2 * Math.PI * 52;
  $('#ring').style.strokeDasharray = RING;
  let tick = null;

  const durationOf = (mode) => (mode === 'focus' ? state.settings.focusMin : state.settings.breakMin) * 60 * 1000;
  function timer() {
    if (!state.timer) state.timer = { mode: 'focus', running: false, remaining: durationOf('focus'), endsAt: 0 };
    return state.timer;
  }
  function remainingMs() {
    const t = timer();
    return t.running ? Math.max(0, t.endsAt - Date.now()) : t.remaining;
  }
  function setMode(mode) {
    state.timer = { mode, running: false, remaining: durationOf(mode), endsAt: 0 };
    save(); renderTimer();
  }
  $$('#mode-seg button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('#timer-start').addEventListener('click', () => {
    const t = timer();
    unlockAudio();
    if (t.running) { t.remaining = remainingMs(); t.running = false; }
    else { t.endsAt = Date.now() + t.remaining; t.running = true; }
    save(); renderTimer();
  });
  $('#timer-reset').addEventListener('click', () => setMode(timer().mode));

  function finish() {
    const t = timer();
    if (t.mode === 'focus') {
      const k = dayKey();
      state.focus[k] = (state.focus[k] || 0) + state.settings.focusMin;
      beep();
      state.timer = { mode: 'break', running: false, remaining: durationOf('break'), endsAt: 0 };
    } else {
      beep();
      state.timer = { mode: 'focus', running: false, remaining: durationOf('focus'), endsAt: 0 };
    }
    save(); renderFocus();
  }
  function renderTimer() {
    const t = timer();
    let ms = remainingMs();
    if (t.running && ms <= 0) { finish(); ms = remainingMs(); }
    const sec = Math.ceil(ms / 1000);
    $('#timer').textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    $('#ring').style.strokeDashoffset = RING * (1 - ms / durationOf(timer().mode));
    $('#timer-start').textContent = timer().running ? 'Pausar' : (ms < durationOf(timer().mode) ? 'Seguir' : 'Iniciar');
    $$('#mode-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === timer().mode));
    document.title = timer().running ? `${$('#timer').textContent} · Día` : 'Día — Salud y productividad';
    clearInterval(tick);
    if (timer().running) tick = setInterval(renderTimer, 500);
  }

  let audioCtx = null;
  function unlockAudio() {
    try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {}
  }
  function beep() {
    try {
      if (!audioCtx) return;
      [0, 0.35, 0.7].forEach((delay) => {
        const o = audioCtx.createOscillator(), g = audioCtx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
        const t0 = audioCtx.currentTime + delay;
        g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
        o.start(t0); o.stop(t0 + 0.3);
      });
    } catch (e) {}
  }

  function renderFocus() {
    const m = state.focus[dayKey()] || 0;
    $('#focus-today').textContent = m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
    bars('#focus-bars', (k) => state.focus[k] || 0, (v) => (v ? v : ''));
  }

  // ---------- Salud ----------
  const H = () => { const k = dayKey(); return (state.health[k] ||= { water: 0, sleep: null, mood: null }); };
  $('#water-plus').addEventListener('click', () => { H().water++; save(); renderHealth(); });
  $('#water-minus').addEventListener('click', () => { H().water = Math.max(0, H().water - 1); save(); renderHealth(); });
  $('#sleep-range').addEventListener('input', (e) => { H().sleep = Number(e.target.value); save(); renderHealth(); });
  $$('#moods button').forEach((b) => b.addEventListener('click', () => {
    const m = Number(b.dataset.m); H().mood = H().mood === m ? null : m; save(); renderHealth();
  }));
  const moodNames = { 1: 'Mal', 2: 'Bajo', 3: 'Normal', 4: 'Bien', 5: 'Muy bien' };
  function renderHealth() {
    const h = state.health[dayKey()] || { water: 0, sleep: null, mood: null };
    const goal = state.settings.waterGoal;
    $('#water-label').textContent = `${h.water} / ${goal}`;
    const n = Math.max(goal, h.water);
    $('#water-glasses').innerHTML = Array.from({ length: n }, (_, i) => `<span class="${i < h.water ? 'on' : ''}">💧</span>`).join('');
    $('#sleep-range').value = h.sleep ?? 0;
    $('#sleep-label').textContent = h.sleep == null ? 'Sin registrar' : `${h.sleep} h`;
    $$('#moods button').forEach((b) => b.classList.toggle('on', Number(b.dataset.m) === h.mood));
    $('#mood-label').textContent = h.mood ? moodNames[h.mood] : 'Sin registrar';
    bars('#water-bars', (k) => state.health[k]?.water || 0, (v) => v || '');
    bars('#sleep-bars', (k) => state.health[k]?.sleep || 0, (v) => v || '');
    bars('#mood-bars', (k) => state.health[k]?.mood || 0, (v) => (v ? ['', '😞', '😕', '😐', '🙂', '😄'][v] : ''), 5);
  }

  function bars(sel, get, label, fixedMax) {
    const days = lastDays(7);
    const vals = days.map((d) => get(dayKey(d)));
    const max = fixedMax || Math.max(1, ...vals);
    const today = dayKey();
    $(sel).innerHTML = days.map((d, i) => {
      const pct = Math.round((vals[i] / max) * 100);
      return `<div class="bar ${dayKey(d) === today ? 'today' : ''}"><b>${label(vals[i])}</b><i style="height:${pct}%"></i>${dayLetter(d)}</div>`;
    }).join('');
  }

  // ---------- Ajustes y respaldo ----------
  const dlg = $('#settings');
  $('#btn-settings').addEventListener('click', () => {
    $('#set-focus').value = state.settings.focusMin;
    $('#set-break').value = state.settings.breakMin;
    $('#set-water').value = state.settings.waterGoal;
    dlg.showModal();
  });
  dlg.addEventListener('close', () => {
    const clamp = (v, lo, hi, d) => { v = parseInt(v, 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    const s = state.settings;
    const old = { ...s };
    s.focusMin = clamp($('#set-focus').value, 1, 120, s.focusMin);
    s.breakMin = clamp($('#set-break').value, 1, 60, s.breakMin);
    s.waterGoal = clamp($('#set-water').value, 1, 20, s.waterGoal);
    if ((old.focusMin !== s.focusMin || old.breakMin !== s.breakMin) && !timer().running) setMode(timer().mode);
    save(); renderAll();
  });
  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `dia-respaldo-${dayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#import').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.habits) || !Array.isArray(data.tasks)) throw new Error('formato');
      if (!confirm('Esto reemplaza todos los datos actuales. ¿Continuar?')) return;
      state = Object.assign(defaults(), data);
      save(); renderAll(); dlg.close();
    } catch (err) { alert('El archivo no es un respaldo válido.'); }
    e.target.value = '';
  });

  // ---------- Inicio ----------
  function renderAll() { renderDate(); renderTasks(); renderHabits(); renderTimer(); renderFocus(); renderHealth(); }
  renderAll();

  // Al volver a la app (o al cambiar de día) se refresca todo
  let lastDay = dayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { renderTimer(); if (dayKey() !== lastDay) { lastDay = dayKey(); renderAll(); } }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
