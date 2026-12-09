// Phi Tasks — app de salud y productividad (PWA). Datos guardados en localStorage.
(() => {
  'use strict';
  const KEY = 'dia-app-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>';
  const CHEVRON = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
  const TOMATO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 3h5"/></svg>';
  const EST_OPTIONS = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180];
  const PROJECT_COLORS = ['#6EA1C0', '#C7B49F', '#8EBFA8', '#A9A3C4', '#D99A8F', '#9FB7C9'];
  const REPEAT_LABEL = { daily: 'Cada día', weekdays: 'Días hábiles', weekly: 'Cada semana' };

  // ---------- Estado ----------
  const defaults = () => ({
    v: 3,
    tasks: [],      // {id, title, date|null, est, done, doneOn, order, subs:[], focusMin, project, recurId}
    recurring: [],  // {id, title, est, project, subs:[títulos], rule, dow, start, made:{fecha:true}}
    projects: [],   // etiquetas: {id, name, color}
    profile: { name: '', occupation: '', onboarded: false },
    habits: [],     // {id, name, group, done: {fecha: true}}
    focus: {},      // {fecha: minutos}
    health: {},     // {fecha: {water, sleep, mood}}
    workdays: {},   // {fecha: {start: ms, end: ms|null}}
    settings: { focusMin: 25, breakMin: 5, waterGoal: 8, workStart: '09:00', workEnd: '18:00', workDays: [1, 2, 3, 4, 5], report: 'weekly', theme: 'auto' },
    timer: null,
    focusTask: null,
    lastProject: null,
    filter: 'all',
    schedule: false,
  });

  let state = load();
  function load() {
    let s = defaults();
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const parsed = JSON.parse(raw); s = Object.assign(defaults(), parsed, { v: parsed.v || 1 }); }
    } catch (e) { /* sin almacenamiento */ }
    return migrate(s);
  }
  function migrate(s) {
    const d = defaults();
    if (s.v < 2) {
      s.tasks = (s.tasks || []).map((t, i) => ({
        id: t.id || uid(), title: t.title || t.text || '', date: t.date || t.created || dayKey(),
        est: t.est || 25, done: !!t.done, doneOn: t.doneOn || null, order: t.order ?? i, subs: t.subs || [], focusMin: t.focusMin || 0,
      }));
      s.habits = (s.habits || []).map((h) => ({ ...h, group: h.group || 'morning' }));
    }
    s.tasks = s.tasks.map((t) => ({ project: null, recurId: null, ...t }));
    s.settings = { ...d.settings, ...s.settings };
    s.recurring ||= []; s.goals ||= []; s.achievements ||= {}; s.workdays ||= {}; s.projects ||= []; s.profile = { ...d.profile, ...(s.profile || {}) };
    s.v = 3;
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  // ---------- Tema claro / oscuro ----------
  function applyTheme() {
    const t = state.settings.theme || 'auto';
    if (t === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
    try { localStorage.setItem('delta-theme', t); } catch (e) {}
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    const m = document.querySelector('meta[name=theme-color]'); if (m && bg) m.setAttribute('content', bg);
  }
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => applyTheme());

  // ---------- Utilidades ----------
  const z = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtMin = (m) => { m = Math.round(m); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
  const fmtShort = (m) => { m = Math.round(m); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${z(m % 60)}`; };
  const fmtClock = (date) => `${z(date.getHours())}:${z(date.getMinutes())}`;
  const atTime = (k, hhmm) => { const d = parseKey(k); const [h, m] = hhmm.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };
  const estLabel = (m) => (m < 60 ? m + ' min' : m / 60 + ' h');
  const DOW = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const DOW_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const monthName = (d, opts) => opts ? d.toLocaleDateString('es-CL', opts) : `${d.toLocaleDateString('es-CL', { month: 'long' })} ${d.getFullYear()}`;
  const longDate = (k) => parseKey(k).toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' });
  const projectOf = (id) => state.projects.find((p) => p.id === id) || null;

  let selected = dayKey();          // día seleccionado en Tasks, o 'inbox'
  let calMode = 'week';
  let calCursor = new Date();
  let sumCursor = new Date();
  let sumSelected = dayKey();
  let reportDay = dayKey();
  const openTasks = new Set();

  // ---------- Toast con deshacer ----------
  const PRAISE = ['¡Bien hecho! ✨', '¡Una menos! Sigue así', 'Excelente trabajo 💪', '¡Vas muy bien!', 'Paso a paso se llega lejos', '¡Tarea cumplida!', 'Eso es constancia 👏', '¡Genial! Date un respiro si lo necesitas', 'Cada tarea cuenta 🌱', '¡Bien! Lo estás logrando'];
  let toastTimer = null;
  function toast(msg, undoSnapshot) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${undoSnapshot ? '<button type="button">Deshacer</button>' : ''}`;
    el.classList.add('on');
    if (undoSnapshot) {
      $('button', el).onclick = () => {
        state = JSON.parse(undoSnapshot); save(); renderAll();
        el.classList.remove('on');
      };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), undoSnapshot ? 5000 : 2200);
  }
  const snapshot = () => JSON.stringify(state);
  const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

  // ---------- Navegación ----------
  const titles = { tasks: 'Tasks', focus: 'Focus', habits: 'Habits', goals: 'Goals', health: 'Health', summary: 'Summary', report: 'Reporte' };
  function showTab(name) {
    $$('.tabbar button').forEach((x) => x.classList.toggle('on', x.dataset.tab === name));
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
    $('#title').textContent = titles[name];
    $('#btn-month').style.visibility = name === 'tasks' ? 'visible' : 'hidden';
    if (name === 'summary') renderSummary();
    if (name === 'focus') renderFocus();
    if (name === 'report') renderReport();
    if (name === 'habits') renderHabits();
    if (name === 'goals') renderGoals();
    window.scrollTo(0, 0);
  }
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  const drawer = $('#drawer'), scrim = $('#scrim');
  const openDrawer = (on) => { drawer.classList.toggle('on', on); scrim.classList.toggle('on', on); drawer.setAttribute('aria-hidden', !on); };
  $('#btn-menu').addEventListener('click', () => openDrawer(true));
  scrim.addEventListener('click', () => openDrawer(false));
  $$('.drawer-nav button').forEach((b) => b.addEventListener('click', () => {
    openDrawer(false);
    const go = b.dataset.go;
    if (go === 'calendar') { showTab('tasks'); setCalMode('month'); }
    else if (go === 'inbox') { showTab('tasks'); selectDay('inbox'); }

    else if (go === 'settings') openSettings();
    else if (go === 'profile') openOnboarding(true);
    else if (go === 'report') { reportDay = dayKey(); showTab('report'); }
    else showTab(go);
  }));
  let edgeX = null;
  document.addEventListener('touchstart', (e) => { const t = e.touches[0]; edgeX = t.clientX < 14 ? t.clientX : null; }, { passive: true });
  document.addEventListener('touchmove', (e) => { if (edgeX !== null && e.touches[0].clientX - edgeX > 60) { openDrawer(true); edgeX = null; } }, { passive: true });

  // ---------- Tareas recurrentes ----------
  const ruleMatches = (tpl, d) => tpl.rule === 'daily' || (tpl.rule === 'weekdays' && d.getDay() >= 1 && d.getDay() <= 5) || (tpl.rule === 'weekly' && d.getDay() === tpl.dow);
  function ensureRecurring(keys) {
    const today = dayKey();
    let changed = false;
    keys.forEach((k) => {
      if (!k || k === 'inbox' || k < today) return;
      state.recurring.forEach((tpl) => {
        if (k < tpl.start || tpl.made[k] || !ruleMatches(tpl, parseKey(k))) return;
        const maxOrder = state.tasks.filter((t) => t.date === k).reduce((m, t) => Math.max(m, t.order), -1);
        state.tasks.push({ id: uid(), title: tpl.title, date: k, est: tpl.est, done: false, doneOn: null, order: maxOrder + 1, subs: tpl.subs.map((s) => ({ id: uid(), title: s, done: false })), focusMin: 0, project: tpl.project, recurId: tpl.id });
        tpl.made[k] = true; changed = true;
      });
    });
    if (changed) save();
  }
  function setRepeat(t, rule) {
    const today = dayKey();
    let tpl = state.recurring.find((r) => r.id === t.recurId);
    const dropFuture = (tp) => {
      state.tasks = state.tasks.filter((x) => !(x.recurId === tp.id && !x.done && x.date > today && x !== t));
      Object.keys(tp.made).forEach((k) => { if (k > today && k !== t.date) delete tp.made[k]; });
    };
    if (rule === 'none') {
      if (tpl) { dropFuture(tpl); state.recurring = state.recurring.filter((r) => r !== tpl); }
      state.tasks.forEach((x) => { if (tpl && x.recurId === tpl.id) x.recurId = null; });
      t.recurId = null;
    } else if (tpl) {
      dropFuture(tpl); tpl.rule = rule; tpl.dow = parseKey(t.date).getDay();
    } else {
      tpl = { id: uid(), title: t.title, est: t.est, project: t.project, subs: t.subs.map((s) => s.title), rule, dow: parseKey(t.date).getDay(), start: t.date, made: { [t.date]: true } };
      state.recurring.push(tpl); t.recurId = tpl.id;
    }
    save();
  }

  // ---------- Calendario ----------
  const tasksOn = (k) => state.tasks.filter((t) => t.date === k);
  function setCalMode(m) {
    calMode = m; calCursor = selected === 'inbox' ? new Date() : parseKey(selected);
    renderCal();
  }
  $('#btn-month').addEventListener('click', () => setCalMode(calMode === 'week' ? 'month' : 'week'));
  $('#cal-prev').addEventListener('click', () => { calCursor = calMode === 'week' ? addDays(calCursor, -7) : new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1); renderCal(); });
  $('#cal-next').addEventListener('click', () => { calCursor = calMode === 'week' ? addDays(calCursor, 7) : new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1); renderCal(); });
  $('#inbox-btn').addEventListener('click', () => selectDay(selected === 'inbox' ? dayKey() : 'inbox'));

  function selectDay(k) {
    selected = k; openTasks.clear();
    if (k !== 'inbox') ensureRecurring([k]);
    renderCal(); renderTasks();
  }
  function renderCal() {
    const today = dayKey();
    const body = $('#cal-body');
    const ref = selected === 'inbox' ? new Date() : parseKey(selected);
    $('#month-label').textContent = calMode === 'week' ? 'Ver mes' : 'Ver semana';
    const inboxN = state.tasks.filter((t) => !t.date && !t.done).length;
    $('#inbox-btn').innerHTML = selected === 'inbox' ? '← Volver al día' : `Sin fecha${inboxN ? ` (${inboxN})` : ''}`;
    $('#inbox-btn').classList.toggle('on', selected === 'inbox');
    if (calMode === 'week') {
      const mon = mondayOf(calCursor);
      const end = addDays(mon, 6);
      ensureRecurring(Array.from({ length: 7 }, (_, i) => dayKey(addDays(mon, i))));
      $('#cal-title').textContent = mon.getMonth() === end.getMonth() ? monthName(mon) : `${monthName(mon, { month: 'short' })} – ${monthName(end, { month: 'short', year: 'numeric' })}`.replace(/\./g, '');
      body.className = 'week';
      body.innerHTML = Array.from({ length: 7 }, (_, i) => {
        const d = addDays(mon, i), k = dayKey(d);
        const list = tasksOn(k), pend = list.filter((t) => !t.done).length;
        const label = list.length ? `<i class="${pend ? '' : 'done'}" title="${pend ? pend + ' pendientes' : 'listo'}"></i>` : '';
        return `<button class="dchip ${k === today ? 'today' : ''} ${k === selected ? 'sel' : ''}" data-k="${k}">
          <span class="dw">${DOW_SHORT[d.getDay()]}</span><span class="dn">${d.getDate()}</span><span class="dc">${label}</span></button>`;
      }).join('');
    } else {
      const first = new Date(calCursor.getFullYear(), calCursor.getMonth(), 1);
      $('#cal-title').textContent = monthName(first);
      const start = mondayOf(first);
      body.className = 'month';
      let html = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => `<span class="dow">${d}</span>`).join('');
      for (let i = 0; i < 42; i++) {
        const d = addDays(start, i), k = dayKey(d);
        if (i >= 35 && d.getMonth() !== first.getMonth()) break;
        const list = tasksOn(k);
        const dot = list.length ? `<i class="${list.every((t) => t.done) ? 'done' : ''}"></i>` : '';
        html += `<button class="mday ${d.getMonth() !== first.getMonth() ? 'out' : ''} ${k === today ? 'today' : ''} ${k === selected ? 'sel' : ''}" data-k="${k}">${d.getDate()}${dot}</button>`;
      }
      body.innerHTML = html;
    }
    $$('[data-k]', body).forEach((b) => b.addEventListener('click', () => selectDay(b.dataset.k)));
  }

  // ---------- Jornada laboral ----------
  function renderWorkday() {
    const box = $('#workday');
    const today = dayKey();
    if (selected === 'inbox') { box.style.display = 'none'; return; }
    box.style.display = '';
    const w = state.workdays[selected];
    const st = state.settings;
    const isWorkDay = st.workDays.includes(parseKey(selected).getDay());
    const plan = Math.max(1, (atTime(today, st.workEnd) - atTime(today, st.workStart)) / 60000);
    const schedule = `<button type="button" class="wd-hours" id="wd-hours" aria-label="Editar horario laboral">Horario ${st.workStart}–${st.workEnd} <span>✎</span></button>`;
    let title = '', detail = '', action = '', mins = null;
    if (w) {
      mins = ((w.end || Date.now()) - w.start) / 60000;
      if (!w.end) { title = `Trabajando · ${fmtMin(mins)}`; detail = `Desde las ${fmtClock(new Date(w.start))}`; action = '<button type="button" class="wd-act" id="wd-end">Terminar</button>'; }
      else { title = `Trabajaste ${fmtMin(mins)}`; detail = `${fmtClock(new Date(w.start))} → ${fmtClock(new Date(w.end))}`; if (selected === today) action = '<button type="button" class="wd-act muted" id="wd-reopen">Reanudar</button>'; }
    } else if (!isWorkDay) { title = 'Día libre'; if (selected === today) action = '<button type="button" class="wd-act muted" id="wd-start">Trabajar igual</button>'; }
    else if (selected > today) title = 'Jornada laboral';
    else if (selected < today) title = 'Jornada no registrada';
    else { title = 'Jornada laboral'; action = '<button type="button" class="wd-act" id="wd-start">Iniciar</button>'; }
    const pct = mins == null ? 0 : Math.min(100, (mins / plan) * 100);
    const over = mins != null && mins > plan;
    box.innerHTML = `
      <div class="wd-top"><span class="wd-title">${title}</span>${action}</div>
      ${mins != null ? `<div class="wd-bar ${over ? 'over' : ''}" title="${Math.round((mins / plan) * 100)}% de tu horario"><i style="width:${pct}%"></i></div>` : ''}
      <div class="wd-sub">${detail ? `<span>${detail}</span><span class="dot">·</span>` : ''}${!w && !isWorkDay ? '' : schedule}</div>`;
    const a = $('#wd-start', box), e = $('#wd-end', box), r = $('#wd-reopen', box), h = $('#wd-hours', box);
    if (a) a.onclick = () => { state.workdays[today] = { start: Date.now(), end: null }; save(); renderWorkday(); renderTasks(); toast('Jornada iniciada. ¡Buen día! ☀︎'); };
    if (e) e.onclick = () => { const snap = snapshot(); state.workdays[today].end = Date.now(); save(); renderWorkday(); toast('Jornada terminada. Tu reporte está en el menú', snap); };
    if (r) r.onclick = () => { state.workdays[today].end = null; save(); renderWorkday(); };
    if (h) h.onclick = openHours;
  }
  const hoursDlg = $('#hours');
  function openHours() { $('#h-start').value = state.settings.workStart; $('#h-end').value = state.settings.workEnd; hoursDlg.showModal(); }
  hoursDlg.addEventListener('close', () => {
    if (hoursDlg.returnValue !== 'save') return;
    if (/^\d\d:\d\d$/.test($('#h-start').value)) state.settings.workStart = $('#h-start').value;
    if (/^\d\d:\d\d$/.test($('#h-end').value)) state.settings.workEnd = $('#h-end').value;
    save(); renderTasks(); toast('Horario laboral actualizado');
  });
  setInterval(() => { const w = state.workdays[dayKey()]; if (w && !w.end && selected === dayKey()) renderWorkday(); }, 60000);

  // ---------- Tareas ----------
  $('#task-est').innerHTML = EST_OPTIONS.map((m) => `<option value="${m}" ${m === 25 ? 'selected' : ''}>${estLabel(m)}</option>`).join('');
  function renderProjectPick() {
    $('#proj-pick').innerHTML = [{ id: '', name: 'Sin etiqueta', color: 'transparent' }, ...state.projects].map((p) =>
      `<button type="button" class="pchip ${(state.lastProject || '') === p.id ? 'on' : ''}" data-p="${p.id}">${p.id ? `<i style="background:${p.color}"></i>` : ''}${esc(p.name)}</button>`).join('');
    $$('#proj-pick .pchip').forEach((b) => { b.onmousedown = (e) => e.preventDefault(); b.onclick = () => { state.lastProject = b.dataset.p || null; save(); renderProjectPick(); $('#task-input').focus(); }; });
  }
  function renderFilter() {
    const used = new Set(dayTasks().map((t) => t.project).filter(Boolean));
    const opts = [{ id: 'all', name: 'Todos' }, ...state.projects.filter((p) => used.has(p.id))];
    if (state.filter !== 'all' && !used.has(state.filter)) state.filter = 'all';
    $('#proj-filter').innerHTML = (opts.length > 1 ? opts.map((p) =>
      `<button type="button" class="ftab ${state.filter === p.id ? 'on' : ''}" data-f="${p.id}">${esc(p.name)}</button>`).join('') : '<span></span>') +
      (selected === 'inbox' || selected < dayKey() || !dayTasks().some((t) => !t.done) ? '' : `<button type="button" class="ftab hours ${state.schedule ? 'on' : ''}" id="sched-toggle">${state.schedule ? 'Ocultar horas' : 'Ver horas'}</button>`);
    if ($('#proj-filter').children.length === 1 && !$('#proj-filter').firstElementChild.textContent) $('#proj-filter').innerHTML = '';
    $$('#proj-filter [data-f]').forEach((b) => b.onclick = () => { state.filter = b.dataset.f; save(); renderTasks(); });
    const st = $('#sched-toggle'); if (st) st.onclick = () => { state.schedule = !state.schedule; save(); renderTasks(); if (state.schedule) toast('Cada tarea muestra a qué hora la empezarías'); };
  }
  const tf = $('#task-form');
  const showOpts = () => tf.classList.toggle('typing', document.activeElement === $('#task-input') || $('#task-input').value.trim() !== '');
  $('#task-input').addEventListener('focus', showOpts);
  $('#task-input').addEventListener('input', showOpts);
  $('#task-input').addEventListener('blur', () => setTimeout(showOpts, 150));
  $('#task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#task-input').value.trim();
    if (!v) return;
    const date = selected === 'inbox' ? null : selected;
    const maxOrder = dayTasks().reduce((m, t) => Math.max(m, t.order), -1);
    state.tasks.push({ id: uid(), title: v, date, est: Number($('#task-est').value), done: false, doneOn: null, order: maxOrder + 1, subs: [], focusMin: 0, project: state.lastProject, recurId: null });
    $('#task-input').value = '';
    save(); renderTasks(); renderCal();
    $('#task-input').focus(); showOpts();
  });

  // Hoy muestra también las pendientes atrasadas; la bandeja muestra las sin fecha
  function dayTasks() {
    const today = dayKey();
    if (selected === 'inbox') return state.tasks.filter((t) => !t.date);
    return state.tasks.filter((t) => t.date === selected || (selected === today && !t.done && t.date && t.date < today));
  }
  function dayTasksSorted() {
    let list = dayTasks();
    if (state.filter !== 'all') list = list.filter((t) => t.project === state.filter);
    const pend = list.filter((t) => !t.done).sort((a, b) => a.order - b.order);
    const done = list.filter((t) => t.done).sort((a, b) => a.order - b.order);
    return [...pend, ...done];
  }
  // Hora de inicio para planificar: ahora (si es hoy) o el inicio del horario laboral
  function planStart() {
    const today = dayKey();
    if (selected === today) {
      let base = new Date();
      const ws = atTime(today, state.settings.workStart);
      if (!state.workdays[today] && base < ws) base = ws;
      base.setMinutes(Math.ceil(base.getMinutes() / 5) * 5, 0, 0);
      return base;
    }
    return atTime(selected, state.settings.workStart);
  }

  function renderTasks() {
    const today = dayKey();
    const inbox = selected === 'inbox';
    const h = new Date().getHours();
    $('#greeting').textContent = state.profile.name && selected === today ? `${h < 12 ? 'Buenos días' : h < 20 ? 'Buenas tardes' : 'Buenas noches'}, ${state.profile.name}` : '';
    if (inbox) $('#day-title').textContent = 'Sin fecha';
    else {
      const d = parseKey(selected);
      const rel = selected === today ? 'Hoy' : selected === dayKey(addDays(new Date(), 1)) ? 'Mañana' : selected === dayKey(addDays(new Date(), -1)) ? 'Ayer' : '';
      $('#day-title').textContent = (rel ? rel + ', ' : '') + d.toLocaleDateString('es-CL', { weekday: rel ? undefined : 'long', day: 'numeric', month: 'long' });
    }
    renderWorkday(); renderProjectPick(); renderFilter();
    const list = dayTasksSorted();
    const pend = list.filter((t) => !t.done);
    const totalEst = list.reduce((s, t) => s + t.est, 0);
    const pendEst = pend.reduce((s, t) => s + t.est, 0);
    // Hora estimada de término
    let endTxt = '';
    if (!inbox && pend.length && selected >= today) {
      const endAt = new Date(planStart().getTime() + pendEst * 60000);
      const limit = atTime(selected, state.settings.workEnd);
      const over = (endAt - limit) / 60000;
      endTxt = `Terminas ~${fmtClock(endAt)}${endAt.toDateString() !== parseKey(selected).toDateString() ? ' (+1 día)' : ''}`;
      if (over > 0) endTxt += ` · ${fmtMin(over)} sobre tu horario`;
    }
    $('#day-sub').textContent = inbox
      ? (list.length ? `${pend.length} pendientes · asígnales un día cuando quieras` : 'Anota aquí ideas o tareas sin día')
      : !list.length ? 'Sin tareas para este día'
      : pend.length ? `${list.length - pend.length} de ${list.length} hechas · quedan ≈ ${fmtMin(pendEst)}` : `¡Día completo! ${list.length} de ${list.length} hechas`;
    void totalEst;
    $('#day-end').textContent = endTxt;
    $('#day-end').classList.toggle('warn', endTxt.includes('sobre'));
    // Pasar pendientes a mañana (al terminar la jornada o después del horario)
    const wd = state.workdays[today];
    const showCarry = selected === today && pend.length && ((wd && wd.end) || new Date() >= atTime(today, state.settings.workEnd));
    $('#carry').style.display = showCarry ? 'block' : 'none';
    if (showCarry) $('#carry').textContent = `Pasar ${pend.length} pendiente${pend.length > 1 ? 's' : ''} a mañana →`;
    $('#drag-hint').style.display = list.length && !state.hintSeen ? 'block' : 'none';
    $('#sched-note').style.display = state.schedule && !inbox && pend.length ? 'block' : 'none';

    const ul = $('#task-list');
    if (!list.length) { ul.innerHTML = ''; return; }
    ul.innerHTML = '';
    let clock = state.schedule && !inbox ? planStart() : null;
    list.forEach((t) => {
      const li = document.createElement('li');
      const proj = projectOf(t.project);
      const tpl = state.recurring.find((r) => r.id === t.recurId);
      li.className = 'task' + (t.done ? ' done' : '') + (openTasks.has(t.id) ? ' open' : '') + (clock ? ' timed' : '');
      li.dataset.id = t.id;
      const subsDone = t.subs.filter((s) => s.done).length;
      let lead = t.done ? '' : pend.indexOf(t) + 1;
      if (clock && !t.done) { lead = fmtClock(clock); clock = new Date(clock.getTime() + t.est * 60000); }
      const real = t.focusMin || 0;
      const ratio = real / t.est;
      li.innerHTML = `
        <div class="swipe-bg">Borrar</div>
        <div class="task-inner" style="--pc:${proj ? proj.color : 'transparent'}">
          <div class="task-main">
            <span class="prio">${lead}</span>
            <button class="check ${t.done ? 'on' : ''}" aria-label="Completar">${CHECK_SVG}</button>
            <div class="task-body">
              <div class="task-title">${esc(t.title)}</div>
              <div class="task-meta">${[
                proj ? `<span class="m-proj"><i style="background:${proj.color}"></i>${esc(proj.name)}</span>` : '',
                `<span>${real ? `🍅 ${fmtMin(real)} de ${fmtMin(t.est)}` : fmtMin(t.est)}</span>`,
                t.subs.length ? `<span>${subsDone}/${t.subs.length} subtareas</span>` : '',
                tpl ? `<span>↻ ${REPEAT_LABEL[tpl.rule].toLowerCase()}</span>` : '',
                !t.done && t.date && t.date < today ? '<span class="late">atrasada</span>' : '',
              ].filter(Boolean).join('<span class="sep">·</span>')}</div>
            </div>
            <button class="more" aria-label="Opciones">${CHEVRON}</button>
          </div>
          <div class="task-panel">
            ${real ? `<div class="evr"><div class="evr-bar"><i style="width:${Math.min(100, ratio * 100)}%" class="${ratio > 1 ? 'over' : ''}"></i></div>
              <span>Real ${fmtMin(real)} de ${fmtMin(t.est)} estimados${ratio > 1 ? ` · +${fmtMin(real - t.est)}` : ''}</span></div>` : ''}
            <input class="title-edit" value="${esc(t.title)}" maxlength="120" aria-label="Nombre de la tarea" enterkeyhint="done">
            <ul class="subs">${t.subs.map((s) => `
              <li class="sub ${s.done ? 'done' : ''}" data-sid="${s.id}">
                <button class="check ${s.done ? 'on' : ''}" aria-label="Completar subtarea">${CHECK_SVG}</button>
                <span>${esc(s.title)}</span><button class="del" aria-label="Borrar subtarea">×</button>
              </li>`).join('')}</ul>
            <form class="sub-form"><input placeholder="Agregar subtarea…" maxlength="100"><button type="submit" aria-label="Agregar subtarea">+</button></form>
            ${t.done ? '' : `<button class="pomo-btn">${TOMATO} Hacer pomodoro para esta tarea</button>`}
            <div class="panel-grid">
              <label>Etiqueta<select class="proj-edit"><option value="">Sin etiqueta</option>${state.projects.map((p) => `<option value="${p.id}" ${p.id === t.project ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
              <label>Estimado<select class="est-edit">${EST_OPTIONS.map((m) => `<option value="${m}" ${m === t.est ? 'selected' : ''}>${estLabel(m)}</option>`).join('')}</select></label>
              <label>Día<input type="date" class="date-edit" value="${t.date || ''}"></label>
              ${t.date ? `<label>Repetir<select class="rep-edit"><option value="none">No</option>${Object.entries(REPEAT_LABEL).map(([k, v]) => `<option value="${k}" ${tpl && tpl.rule === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>` : ''}
            </div>
            <div class="panel-actions">
              ${t.date ? '<button class="mini to-inbox">Mover a sin fecha</button>' : ''}
              <button class="mini danger del-task">Borrar</button>
            </div>
          </div>
        </div>`;
      $('.task-main > .check', li).onclick = (e) => { e.stopPropagation(); toggleTask(t); };
      $('.more', li).onclick = (e) => { e.stopPropagation(); toggleOpen(t.id, li); };
      $('.task-body', li).onclick = () => { if (!li.dataset.gesture) toggleOpen(t.id, li); };
      $$('.sub', li).forEach((sl) => {
        const s = t.subs.find((x) => x.id === sl.dataset.sid);
        $('.check', sl).onclick = () => {
          s.done = !s.done; save();
          if (s.done && t.subs.every((x) => x.done) && !t.done) toast('Subtareas listas. ¿Marcas la tarea como hecha?');
          renderTasks();
        };
        $('.del', sl).onclick = () => { t.subs = t.subs.filter((x) => x !== s); save(); renderTasks(); };
      });
      $('.sub-form', li).onsubmit = (e) => {
        e.preventDefault();
        const v = $('input', e.target).value.trim(); if (!v) return;
        t.subs.push({ id: uid(), title: v, done: false }); save(); renderTasks();
        setTimeout(() => { const f = $(`[data-id="${t.id}"] .sub-form input`); if (f) f.focus(); }, 0);
      };
      const te = $('.title-edit', li);
      te.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); te.blur(); } };
      te.onchange = () => {
        const v = te.value.trim();
        if (!v) { te.value = t.title; return; }
        if (v === t.title) return;
        t.title = v;
        const tp = state.recurring.find((r) => r.id === t.recurId); if (tp) tp.title = v;
        save(); renderTasks(); toast('Nombre actualizado');
      };
      const pb = $('.pomo-btn', li); if (pb) pb.onclick = () => startPomodoroFor(t);
      $('.proj-edit', li).onchange = (e) => { t.project = e.target.value || null; save(); renderTasks(); };
      $('.est-edit', li).onchange = (e) => { t.est = Number(e.target.value); save(); renderTasks(); };
      $('.date-edit', li).onchange = (e) => {
        t.date = e.target.value || null; save(); renderTasks(); renderCal();
        toast(t.date ? 'Tarea movida al ' + parseKey(t.date).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' }) : 'Tarea movida a sin fecha');
      };
      const rep = $('.rep-edit', li);
      if (rep) rep.onchange = (e) => { setRepeat(t, e.target.value); renderTasks(); renderCal(); toast(e.target.value === 'none' ? 'Ya no se repite' : `Se repetirá: ${REPEAT_LABEL[e.target.value].toLowerCase()}`); };
      const ti = $('.to-inbox', li); if (ti) ti.onclick = () => { const snap = snapshot(); t.date = null; save(); renderTasks(); renderCal(); toast('Movida a sin fecha', snap); };
      $('.del-task', li).onclick = () => deleteTask(t);
      enableGestures(li, t);
      ul.appendChild(li);
    });
  }
  function editTask(t) {
    openTasks.add(t.id);
    setTimeout(() => {
      renderTasks();
      const inp = $(`[data-id="${t.id}"] .title-edit`);
      if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); inp.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    }, 0);
  }
  $('#carry').addEventListener('click', () => {
    const today = dayKey(), tomorrow = dayKey(addDays(new Date(), 1));
    const snap = snapshot();
    const moving = dayTasks().filter((t) => !t.done).sort((a, b) => a.order - b.order);
    let base = state.tasks.filter((t) => t.date === tomorrow).reduce((m, t) => Math.max(m, t.order), -1);
    moving.forEach((t) => { t.date = tomorrow; t.order = ++base; });
    void today;
    save(); renderTasks(); renderCal();
    toast(`${moving.length} tarea${moving.length > 1 ? 's' : ''} para mañana. ¡Buen descanso!`, snap);
  });
  function toggleOpen(id, li) { if (openTasks.has(id)) openTasks.delete(id); else openTasks.add(id); li.classList.toggle('open'); }
  function toggleTask(t) {
    const snap = snapshot();
    t.done = !t.done; t.doneOn = t.done ? dayKey() : null;
    syncGoalStep(t);
    save();
    if (t.done) {
      const left = dayTasks().filter((x) => !x.done).length;
      toast(left === 0 ? '¡Terminaste todo! 🎉 Excelente día' : praise(), snap);
    }
    renderTasks(); renderCal(); renderGoals();
  }
  function deleteTask(t) {
    const snap = snapshot();
    state.tasks = state.tasks.filter((x) => x !== t);
    if (state.focusTask === t.id) state.focusTask = null;
    save(); renderTasks(); renderCal();
    toast('Tarea borrada', snap);
  }

  // ---------- Gestos: mantener presionado para ordenar, deslizar a la izquierda para borrar ----------
  function enableGestures(li, t) {
    const inner = $('.task-inner', li);
    const ul = $('#task-list');
    let timer = null, mode = null, startY = 0, startX = 0, startTop = 0, dx = 0, moved = false;
    const canDrag = !t.done;
    const onHold = (y) => { if (canDrag) beginDrag(y); else { mode = 'press'; li.dataset.gesture = '1'; li.classList.add('pressing'); if (navigator.vibrate) navigator.vibrate(15); } };
    const beginDrag = (y) => {
      mode = 'drag'; li.dataset.gesture = '1'; moved = false;
      startY = y; startTop = li.offsetTop;
      li.classList.add('dragging');
      if (navigator.vibrate) navigator.vibrate(15);
    };
    const moveDrag = (y) => {
      if (Math.abs(y - startY) > 6) moved = true;
      const off = () => `translateY(${(y - startY) - (li.offsetTop - startTop)}px) scale(1.02)`;
      li.style.transform = off();
      const r = li.getBoundingClientRect(); const mid = r.top + r.height / 2;
      for (const s of $$('.task:not(.done):not(.dragging)', ul)) {
        const sr = s.getBoundingClientRect(); const smid = sr.top + sr.height / 2;
        const sBefore = s.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING;
        if (sBefore && mid < smid) { ul.insertBefore(li, s); break; }
        if (!sBefore && mid > smid) ul.insertBefore(li, s.nextSibling);
      }
      li.style.transform = off();
    };
    const endDrag = () => {
      li.classList.remove('dragging'); li.style.transform = '';
      if (!moved) { editTask(t); return; }   // presión larga sin mover: editar
      $$('.task:not(.done)', ul).forEach((el, i) => { const x = state.tasks.find((y) => y.id === el.dataset.id); if (x) x.order = i; });
      state.hintSeen = true; save(); setTimeout(renderTasks, 0);
    };
    const moveSwipe = (x) => {
      dx = Math.min(0, x - startX);
      inner.style.transform = `translateX(${dx}px)`;
      li.classList.toggle('arm', dx < -90);
    };
    const endSwipe = () => {
      inner.style.transition = 'transform .2s ease';
      if (dx < -90) {
        inner.style.transform = 'translateX(-110%)';
        state.hintSeen = true; setTimeout(() => deleteTask(t), 180);
      } else {
        inner.style.transform = '';
        setTimeout(() => { inner.style.transition = ''; li.classList.remove('swiping', 'arm'); }, 200);
      }
    };
    const finish = () => {
      clearTimeout(timer);
      if (mode === 'drag') endDrag();
      else if (mode === 'swipe') endSwipe();
      else if (mode === 'press') { li.classList.remove('pressing'); editTask(t); }
      mode = null;
      setTimeout(() => { delete li.dataset.gesture; }, 50);
    };
    const isControl = (el) => el.closest('button, input, select, form, .task-panel');
    li.addEventListener('touchstart', (e) => {
      if (isControl(e.target)) return;
      const p = e.touches[0]; startX = p.clientX; startY = p.clientY; dx = 0; mode = null;
      timer = setTimeout(() => onHold(startY), 420);
    }, { passive: true });
    li.addEventListener('touchmove', (e) => {
      const p = e.touches[0];
      const mx = p.clientX - startX, my = p.clientY - startY;
      if (!mode) {
        if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.3 && mx < 0) { clearTimeout(timer); mode = 'swipe'; li.dataset.gesture = '1'; li.classList.add('swiping'); }
        else if (Math.abs(my) > 8 || Math.abs(mx) > 8) { clearTimeout(timer); return; }
        else return;
      }
      e.preventDefault();
      if (mode === 'drag') { moveDrag(p.clientY); autoScroll(p.clientY); } else moveSwipe(p.clientX);
    }, { passive: false });
    li.addEventListener('touchend', finish);
    li.addEventListener('touchcancel', finish);
    // Computador: mantener presionado con el mouse para ordenar
    li.addEventListener('mousedown', (e) => {
      if (isControl(e.target) || e.button !== 0) return;
      startX = e.clientX; startY = e.clientY;
      timer = setTimeout(() => onHold(startY), 350);
      const mm = (ev) => { if (mode === 'press') return; if (mode !== 'drag') { if (Math.abs(ev.clientY - startY) > 6) clearTimeout(timer); return; } ev.preventDefault(); moveDrag(ev.clientY); };
      const mu = () => { document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); finish(); };
      document.addEventListener('mousemove', mm); document.addEventListener('mouseup', mu);
    });
  }
  function autoScroll(y) {
    if (y < 80) window.scrollBy(0, -8);
    else if (y > window.innerHeight - 170) window.scrollBy(0, 8);
  }

  // ---------- Hábitos ----------
  const GROUPS = { morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' };
  const GROUP_IC = { morning: '☀︎', afternoon: '◐', evening: '☾' };
  const DAY_SHORT = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  // Frecuencia: {type:'daily'} | {type:'days', days:[1..5]} | {type:'weekly', times:3}; meta: target (y unidad)
  const freqOf = (h) => h.freq || { type: 'daily' };
  const habitTarget = (h) => h.target || 1;
  const habitVal = (h, k) => (typeof h.done[k] === 'number' ? h.done[k] : h.done[k] ? habitTarget(h) : 0);
  const habitDone = (h, k) => habitVal(h, k) >= habitTarget(h);
  const scheduledOn = (h, k) => { const f = freqOf(h); return f.type !== 'days' || f.days.includes(parseKey(k).getDay()); };
  const weekKeys = (k) => { const m = mondayOf(parseKey(k)); return Array.from({ length: 7 }, (_, i) => dayKey(addDays(m, i))); };
  const weekCount = (h, k) => weekKeys(k).filter((x) => habitDone(h, x)).length;
  function freqLabel(h) {
    const f = freqOf(h);
    if (f.type === 'days') return [1, 2, 3, 4, 5, 6, 0].filter((d) => f.days.includes(d)).map((d) => DAY_SHORT[d]).join(' ');
    if (f.type === 'weekly') return `${f.times} veces por semana`;
    return 'Cada día';
  }
  // Racha: días programados seguidos (o semanas seguidas si es "N veces por semana")
  function streak(h) {
    const f = freqOf(h); let n = 0;
    if (f.type === 'weekly') {
      let d = new Date();
      if (weekCount(h, dayKey(d)) < f.times) d = addDays(mondayOf(d), -1);
      while (weekCount(h, dayKey(d)) >= f.times && n < 200) { n++; d = addDays(mondayOf(d), -1); }
      return n;
    }
    let d = new Date();
    if (!habitDone(h, dayKey(d))) d = addDays(d, -1);
    for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
      const k = dayKey(d);
      if (!scheduledOn(h, k)) continue;
      if (!habitDone(h, k)) break;
      n++;
    }
    return n;
  }
  const streakLabel = (h) => { const s = streak(h); return freqOf(h).type === 'weekly' ? `${s} sem` : `${s}`; };

  const hf = $('#habit-form');
  const showHOpts = () => hf.classList.toggle('typing', document.activeElement === $('#habit-input') || $('#habit-input').value.trim() !== '');
  $('#habit-input').addEventListener('focus', showHOpts);
  $('#habit-input').addEventListener('input', showHOpts);
  $('#habit-input').addEventListener('blur', () => setTimeout(showHOpts, 200));
  $('#habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#habit-input').value.trim();
    if (!v) return;
    state.habits.push({ id: uid(), name: v, group: $('#habit-group').value, done: {}, freq: { type: 'daily' }, target: 1, unit: '' });
    $('#habit-input').value = '';
    save(); renderHabits();
  });
  let habitDay = dayKey();
  $('#hday-prev').addEventListener('click', () => { habitDay = dayKey(addDays(parseKey(habitDay), -1)); renderHabits(); });
  $('#hday-next').addEventListener('click', () => { if (habitDay < dayKey()) { habitDay = dayKey(addDays(parseKey(habitDay), 1)); renderHabits(); } });
  function renderHabits() {
    const wrap = $('#habit-groups');
    const today = dayKey();
    if (habitDay > today) habitDay = today;
    const sel = habitDay;
    const rel = sel === today ? 'Hoy' : sel === dayKey(addDays(new Date(), -1)) ? 'Ayer' : '';
    $('#habit-day').textContent = (rel ? rel + ', ' : '') + parseKey(sel).toLocaleDateString('es-CL', { weekday: rel ? undefined : 'long', day: 'numeric', month: 'long' });
    $('#hday-next').disabled = sel >= today;
    const due = state.habits.filter((h) => scheduledOn(h, sel));
    const doneCount = due.filter((h) => habitDone(h, sel)).length;
    $('#habit-count').textContent = state.habits.length ? `${doneCount} de ${due.length} cumplidos` : 'Se reinician cada día y llevan tu racha';
    $('#habit-hint').style.display = state.habits.length && !state.habitHintSeen ? 'block' : 'none';
    if (!state.habits.length) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = '';
    Object.keys(GROUPS).forEach((g) => {
      const hs = state.habits.filter((h) => h.group === g);
      if (!hs.length) return;
      const box = document.createElement('div');
      box.className = 'hgroup';
      const gDue = hs.filter((h) => scheduledOn(h, sel));
      box.innerHTML = `<div class="hgroup-head">${GROUP_IC[g]} ${GROUPS[g]}<span>${gDue.filter((h) => habitDone(h, sel)).length}/${gDue.length}</span></div>`;
      hs.forEach((h) => {
        const target = habitTarget(h), val = habitVal(h, sel), on = val >= target;
        const f = freqOf(h), off = !scheduledOn(h, sel);
        const days = Array.from({ length: 14 }, (_, i) => dayKey(addDays(parseKey(sel), i - 13)));
        const meta = off ? 'No toca hoy'
          : f.type === 'weekly' ? `${weekCount(h, sel)}/${f.times} esta semana · racha ${streakLabel(h)}`
          : `${freqLabel(h)} · racha ${streakLabel(h)}`;
        const row = document.createElement('div');
        row.className = 'habit' + (off ? ' off' : '');
        row.innerHTML = `
          <div class="habit-ic">${esc(h.name.trim()[0] || '•').toUpperCase()}</div>
          <div class="habit-body">
            <div class="habit-name">${esc(h.name)}${target > 1 ? ` <span class="habit-goal">${target}${h.unit ? ' ' + esc(h.unit) : ''}</span>` : ''}${h.remind ? ` <span class="habit-goal">⏰ ${h.remind}</span>` : ''}</div>
            <div class="habit-meta">${meta}</div>
            <div class="dots">${days.map((k) => `<i class="${habitDone(h, k) ? 'on' : habitVal(h, k) ? 'part' : ''} ${scheduledOn(h, k) ? '' : 'off'} ${k === sel ? 'today' : ''}"></i>`).join('')}</div>
          </div>
          ${target > 1
            ? `<button class="check hcheck count ${on ? 'on' : val ? 'part' : ''}" aria-label="Sumar 1" style="--p:${Math.min(1, val / target)}"><span>${on ? CHECK_SVG : `${val}/${target}`}</span></button>`
            : `<button class="check hcheck ${on ? 'on' : ''}" aria-label="Marcar hábito">${CHECK_SVG}</button>`}`;
        $('.hcheck', row).onclick = () => {
          if (target > 1) {
            if (on) { delete h.done[sel]; }
            else {
              h.done[sel] = val + 1;
              if (val + 1 >= target) { const st = streak(h); toast(st > 1 && sel === today ? `🔥 Racha de ${streakLabel(h)}` : praise()); }
            }
          } else if (on) delete h.done[sel];
          else { h.done[sel] = true; const st = streak(h); toast(st > 1 && sel === today ? `🔥 Racha de ${streakLabel(h)}${f.type === 'weekly' ? '' : ' días'}` : praise()); }
          save(); renderHabits();
        };
        onLongPress(row, () => openHabitEdit(h), '.hcheck');
        box.appendChild(row);
      });
      wrap.appendChild(box);
    });
  }
  // Mantener presionado (táctil o mouse) para abrir la edición
  function onLongPress(el, fn, ignoreSel) {
    let t = null, x = 0, y = 0;
    const cancel = () => { clearTimeout(t); el.classList.remove('pressing'); };
    const start = (cx, cy, target) => {
      if (ignoreSel && target.closest(ignoreSel)) return;
      x = cx; y = cy; el.classList.add('pressing');
      t = setTimeout(() => { el.classList.remove('pressing'); if (navigator.vibrate) navigator.vibrate(15); fn(); }, 450);
    };
    el.addEventListener('touchstart', (e) => start(e.touches[0].clientX, e.touches[0].clientY, e.target), { passive: true });
    el.addEventListener('touchmove', (e) => { const p = e.touches[0]; if (Math.abs(p.clientX - x) > 8 || Math.abs(p.clientY - y) > 8) cancel(); }, { passive: true });
    el.addEventListener('touchend', cancel); el.addEventListener('touchcancel', cancel);
    el.addEventListener('mousedown', (e) => { if (e.button === 0) start(e.clientX, e.clientY, e.target); });
    el.addEventListener('mousemove', (e) => { if (Math.abs(e.clientX - x) > 6 || Math.abs(e.clientY - y) > 6) cancel(); });
    el.addEventListener('mouseup', cancel); el.addEventListener('mouseleave', cancel);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // Edición del hábito
  const heDlg = $('#habit-edit');
  let editingHabit = null, he = null;
  function renderHabitEdit() {
    $$('#he-groups button[data-g]').forEach((b) => b.classList.toggle('on', b.dataset.g === he.group));
    $$('#he-freq button').forEach((b) => b.classList.toggle('on', b.dataset.f === he.freq.type));
    $('#he-days').style.display = he.freq.type === 'days' ? 'grid' : 'none';
    $('#he-times').style.display = he.freq.type === 'weekly' ? 'flex' : 'none';
    $('#he-days').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) => `<button type="button" class="ob-day ${he.freq.days.includes(d) ? 'on' : ''}" data-d="${d}">${DAY_SHORT[d]}</button>`).join('');
    $$('#he-days button').forEach((b) => b.onclick = () => { const d = Number(b.dataset.d); he.freq.days = he.freq.days.includes(d) ? he.freq.days.filter((x) => x !== d) : [...he.freq.days, d]; renderHabitEdit(); });
    $('#he-times-n').textContent = he.freq.times;
    $('#he-target-n').textContent = he.target;
  }
  function openHabitEdit(h) {
    editingHabit = h;
    const f = freqOf(h);
    he = { group: h.group, freq: { type: f.type, days: f.days ? [...f.days] : [1, 2, 3, 4, 5], times: f.times || 3 }, target: habitTarget(h) };
    $('#he-name').value = h.name;
    $('#he-unit').value = h.unit || '';
    $('#he-time').value = h.remind || '';
    renderHabitEdit();
    state.habitHintSeen = true; save();
    heDlg.showModal();
  }
  $$('#he-groups button[data-g]').forEach((b) => b.onclick = () => { he.group = b.dataset.g; renderHabitEdit(); });
  $$('#he-freq button').forEach((b) => b.onclick = () => { he.freq.type = b.dataset.f; renderHabitEdit(); });
  $$('#he-times button').forEach((b) => b.onclick = () => { he.freq.times = Math.min(7, Math.max(1, he.freq.times + Number(b.dataset.t))); renderHabitEdit(); });
  $$('.he-target button').forEach((b) => b.onclick = () => { he.target = Math.min(100, Math.max(1, he.target + Number(b.dataset.q))); renderHabitEdit(); });
  $('#he-delete').onclick = () => {
    const h = editingHabit; if (!h) return;
    const snap = snapshot();
    state.habits = state.habits.filter((x) => x !== h);
    save(); heDlg.close('deleted'); renderHabits();
    toast('Hábito borrado', snap);
  };
  $('#he-ics').onclick = () => {
    const time = $('#he-time').value;
    if (!/^\d\d:\d\d$/.test(time)) { toast('Elige primero la hora del recordatorio'); return; }
    downloadHabitICS({ name: $('#he-name').value.trim() || editingHabit.name, freq: he.freq }, time);
  };
  heDlg.addEventListener('close', () => {
    if (heDlg.returnValue === 'save' && editingHabit) {
      const h = editingHabit;
      const v = $('#he-name').value.trim(); if (v) h.name = v;
      h.group = he.group;
      if (he.freq.type === 'days' && !he.freq.days.length) he.freq.type = 'daily';
      h.freq = he.freq.type === 'days' ? { type: 'days', days: he.freq.days.sort() } : he.freq.type === 'weekly' ? { type: 'weekly', times: he.freq.times } : { type: 'daily' };
      h.target = he.target; h.unit = $('#he-unit').value.trim();
      h.remind = /^\d\d:\d\d$/.test($('#he-time').value) ? $('#he-time').value : '';
      if (h.remind && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
      save(); renderHabits(); toast('Hábito actualizado');
    }
    editingHabit = null;
  });

  // ---------- Recordatorios ----------
  // Evento repetitivo para el calendario del iPhone (.ics con alarma), confiable aunque la app esté cerrada
  function downloadHabitICS(h, time) {
    const [hh, mm] = time.split(':');
    const start = new Date(); start.setHours(Number(hh), Number(mm), 0, 0);
    const f = h.freq;
    const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    const rrule = f.type === 'days' && f.days.length ? `RRULE:FREQ=WEEKLY;BYDAY=${f.days.map((d) => BY[d]).join(',')}` : 'RRULE:FREQ=DAILY';
    const stamp = (d) => `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}T${z(d.getHours())}${z(d.getMinutes())}00`;
    const end = new Date(start.getTime() + 10 * 60000);
    const icsText = (s) => s.replace(/[\\;,]/g, (c) => '\\' + c);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Phi Tasks//ES', 'BEGIN:VEVENT',
      `UID:${uid()}@delta-tasks`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, rrule,
      `SUMMARY:${icsText('Hábito: ' + h.name)}`, 'DESCRIPTION:Recordatorio de Phi Tasks',
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(h.name)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = `recordatorio-${h.name.toLowerCase().replace(/[^a-z0-9áéíóúñ]+/gi, '-').slice(0, 30)}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('Abre el archivo y toca "Añadir" para guardarlo en tu calendario');
  }
  // Aviso dentro de la app cuando está abierta a la hora del recordatorio
  function checkReminders() {
    const now = new Date(), k = dayKey(now), hm = `${z(now.getHours())}:${z(now.getMinutes())}`;
    state.reminded ||= {};
    state.habits.forEach((h) => {
      if (!h.remind || h.remind > hm || !scheduledOn(h, k) || habitDone(h, k)) return;
      const key = `${h.id}:${k}`; if (state.reminded[key]) return;
      const late = (now - atTime(k, h.remind)) / 60000; if (late > 90) return;
      state.reminded[key] = true; save();
      toast(`⏰ ${h.name}`);
      try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then((r) => r.showNotification('Phi Tasks', { body: `Recordatorio: ${h.name}`, icon: 'icons/icon-192.png', tag: key })); } catch (e) {}
    });
    Object.keys(state.reminded).forEach((key) => { if (!key.endsWith(k)) delete state.reminded[key]; });
  }
  setInterval(checkReminders, 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkReminders(); });

  // ---------- Pomodoro ----------
  const RING = 2 * Math.PI * 52;
  $('#ring').style.strokeDasharray = RING;
  let tick = null;
  const durationOf = (mode) => (mode === 'focus' ? state.settings.focusMin : state.settings.breakMin) * 60000;
  const timer = () => (state.timer ||= { mode: 'focus', running: false, remaining: durationOf('focus'), endsAt: 0 });
  const remainingMs = () => { const t = timer(); return t.running ? Math.max(0, t.endsAt - Date.now()) : t.remaining; };
  function setMode(mode) { state.timer = { mode, running: false, remaining: durationOf(mode), endsAt: 0 }; save(); renderTimer(); }
  $$('#mode-seg button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('#timer-start').addEventListener('click', () => {
    const t = timer(); unlockAudio();
    if (!t.running && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    if (t.running) { t.remaining = remainingMs(); t.running = false; } else { t.endsAt = Date.now() + t.remaining; t.running = true; }
    save(); renderTimer(); syncSound();
  });
  $('#timer-reset').addEventListener('click', () => { setMode(timer().mode); syncSound(); });
  $('#focus-pick').addEventListener('change', (e) => { state.focusTask = e.target.value || null; save(); renderFocus(); });

  // aviso del sistema al terminar cada fase, con un consejo distinto cada vez
  const BREAK_TIPS = ['Aprovecha de levantarte y estirar 🧘', 'Hidrátate: toma un vaso de agua 💧', 'Mira algo lejano 20 segundos para descansar la vista 👀', 'Camina un poco y suelta los hombros 🚶', 'Respira hondo tres veces 🌬️', 'Abre una ventana y toma aire fresco 🌿', 'Endereza la espalda y mueve el cuello despacio 🙆'];
  function phaseNotify(wasFocus) {
    const body = wasFocus ? `Pomodoro completo. ${BREAK_TIPS[Math.floor(Math.random() * BREAK_TIPS.length)]}` : 'Descanso terminado. ¡A seguir con foco! 🎯';
    try { if ('Notification' in window && Notification.permission === 'granted') navigator.serviceWorker?.ready.then((r) => r.showNotification(wasFocus ? '¡Pomodoro completo!' : 'Volvamos al foco', { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'pomodoro', renotify: true, vibrate: [200, 100, 200] })); } catch (e) {}
    return body;
  }
  function startPomodoroFor(t) {
    state.focusTask = t.id;
    if (!timer().running) setMode('focus');
    save(); showTab('focus');
    toast('Pomodoro listo para: ' + t.title);
  }
  function finish() {
    const t = timer();
    beep();
    if (t.mode === 'focus') {
      const k = dayKey();
      state.focus[k] = (state.focus[k] || 0) + state.settings.focusMin;
      const task = state.tasks.find((x) => x.id === state.focusTask);
      if (task) task.focusMin = (task.focusMin || 0) + state.settings.focusMin;
      state.timer = { mode: 'break', running: false, remaining: durationOf('break'), endsAt: 0 };
      toast(phaseNotify(true));
    } else {
      state.timer = { mode: 'focus', running: false, remaining: durationOf('focus'), endsAt: 0 };
      toast(phaseNotify(false));
    }
    save(); renderFocus(); renderTasks(); syncSound();
  }
  function renderTimer() {
    const t = timer();
    let ms = remainingMs();
    if (t.running && ms <= 0) { finish(); ms = remainingMs(); }
    const sec = Math.ceil(ms / 1000);
    $('#timer').textContent = `${z(Math.floor(sec / 60))}:${z(sec % 60)}`;
    $('#ring').style.strokeDashoffset = RING * (1 - ms / durationOf(timer().mode));
    $('#timer-start').textContent = timer().running ? 'Pausar' : (ms < durationOf(timer().mode) ? 'Seguir' : 'Iniciar');
    $$('#mode-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === timer().mode));
    document.title = timer().running ? `${$('#timer').textContent} · Phi` : 'Phi Tasks';
    clearInterval(tick);
    if (timer().running) tick = setInterval(renderTimer, 500);
  }
  // ---------- Sonidos: mezclador (generados en el teléfono) + música de YouTube ----------
  // Grabaciones reales (carpeta sounds/, ver CREDITS.md) + ruido marrón generado
  const AMBIENT = [
    { id: 'rain', name: 'Lluvia', ic: '🌧', file: 'light-rain' },
    { id: 'window', name: 'Lluvia en la ventana', ic: '🪟', file: 'rain-on-window' },
    { id: 'storm', name: 'Tormenta', ic: '⛈', file: 'thunder' },
    { id: 'sea', name: 'Mar', ic: '🌊', file: 'waves' },
    { id: 'river', name: 'Río', ic: '🏞', file: 'river' },
    { id: 'wind', name: 'Viento', ic: '💨', file: 'wind' },
    { id: 'forest', name: 'Viento en los árboles', ic: '🌲', file: 'wind-in-trees' },
    { id: 'fire', name: 'Fogata', ic: '🔥', file: 'campfire' },
  ];
  const OTHER = [
    { id: 'cafe', name: 'Cafetería', ic: '☕', note: 'Conversaciones y tazas', file: 'cafe' },
    { id: 'library', name: 'Biblioteca', ic: '📚', note: 'Silencio con vida', file: 'library' },
    { id: 'keyboard', name: 'Teclado', ic: '⌨️', note: 'Alguien escribiendo', file: 'keyboard' },
    { id: 'brown', name: 'Ruido de concentración', ic: '〰', note: 'Ruido marrón, parecido al del video de estudio' },
  ];
  const MUSIC = [
    { id: 'jfKfPfyJRdk', name: 'Lofi para estudiar', note: 'Lofi Girl · en vivo' },
    { id: 'nWjC1RnLYbM', name: 'Piano tranquilo', note: 'Lofi Girl · en vivo' },
    { id: '74cOUSKXMz0', name: 'Estudio 50-10', note: 'iCanStudy · 3 horas' },
  ];
  const ALL_SOUNDS = [...AMBIENT, ...OTHER];
  const mix = () => {
    const m = (state.mix ||= {});
    Object.keys(m).forEach((k) => { if (!ALL_SOUNDS.some((x) => x.id === k)) delete m[k]; });
    return m;
  };
  const channels = {};
  const buffers = {};      // archivos ya decodificados
  const loading = new Set();
  let previewing = false;

  function brownBuffer() {
    const len = audioCtx.sampleRate * 6, buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    return buf;
  }
  async function getBuffer(x) {
    if (buffers[x.id]) return buffers[x.id];
    if (!x.file) return (buffers[x.id] = brownBuffer());
    loading.add(x.id); if ($('#sounds').open) renderMixer();
    try {
      const res = await fetch(`sounds/${x.file}.mp3`);
      const arr = await res.arrayBuffer();
      buffers[x.id] = await new Promise((ok, ko) => audioCtx.decodeAudioData(arr, ok, ko));
    } catch (e) { toast('No se pudo cargar ' + x.name + '. Revisa tu conexión'); }
    loading.delete(x.id); if ($('#sounds').open) renderMixer();
    return buffers[x.id];
  }
  function buildSound(id) {
    const x = ALL_SOUNDS.find((s) => s.id === id);
    const out = audioCtx.createGain(); out.gain.value = 0;
    out.connect(audioCtx.destination);
    const ch = { out, src: null, stopped: false };
    getBuffer(x).then((buf) => {
      if (!buf || ch.stopped) return;
      const src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
      if (x.file === undefined) { const f = audioCtx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; src.connect(f); f.connect(out); }
      else src.connect(out);
      src.start(0, Math.random() * Math.max(0, buf.duration - 1));
      ch.src = src;
    });
    ch.stop = () => { ch.stopped = true; try { ch.src && ch.src.stop(); } catch (e) {} try { out.disconnect(); } catch (e) {} };
    return ch;
  }
  const audioActive = () => previewing || (timer().running && timer().mode === 'focus');
  function syncSound() {
    const active = audioActive();
    const want = active ? mix() : {};
    if (active && Object.keys(want).length) unlockAudio();
    Object.keys(channels).forEach((id) => {
      if (!want[id]) {
        const ch = channels[id]; delete channels[id];
        try { ch.out.gain.cancelScheduledValues(audioCtx.currentTime); ch.out.gain.setTargetAtTime(0, audioCtx.currentTime, 0.3); } catch (e) {}
        setTimeout(ch.stop, 1200);
      }
    });
    Object.entries(want).forEach(([id, vol]) => {
      if (!audioCtx) return;
      if (!channels[id]) channels[id] = buildSound(id);
      channels[id].out.gain.setTargetAtTime(vol, audioCtx.currentTime, 0.4);
    });
    syncMusic(active);
    updateSoundBtn();
  }
  function updateSoundBtn() {
    const names = ALL_SOUNDS.filter((x) => mix()[x.id]).map((x) => x.name);
    if (state.music) names.push((MUSIC.find((x) => x.id === state.music.id) || state.music).name);
    $('#sound-btn').textContent = names.length ? '♫ ' + names.join(' + ') : '♫ Silencio';
    $('#sound-btn').classList.toggle('on', names.length > 0);
  }

  // Hoja de sonidos
  const soundsDlg = $('#sounds');
  $('#sound-btn').addEventListener('click', () => { unlockAudio(); previewing = true; renderMixer(); soundsDlg.showModal(); syncSound(); });
  soundsDlg.addEventListener('close', () => { previewing = false; syncSound(); });
  $('#mix-stop').addEventListener('click', () => { state.mix = {}; state.music = null; save(); renderMixer(); syncSound(); });
  function mixRow(x) {
    const vol = mix()[x.id];
    return `<div class="mix-row ${vol ? 'on' : ''}" data-id="${x.id}">
      <button type="button" class="mix-toggle"><span class="mix-ic">${x.ic}</span><span><b>${x.name}</b>${loading.has(x.id) ? '<small>Cargando…</small>' : x.note ? `<small>${x.note}</small>` : ''}</span><i class="mix-dot"></i></button>
      ${vol ? `<input type="range" min="0.05" max="1" step="0.05" value="${vol}" aria-label="Volumen de ${x.name}">` : ''}
    </div>`;
  }
  function renderMixer() {
    $('#mix-ambient').innerHTML = AMBIENT.map(mixRow).join('');
    $('#mix-other').innerHTML = OTHER.map(mixRow).join('');
    const n = AMBIENT.filter((x) => mix()[x.id]).length, n2 = OTHER.filter((x) => mix()[x.id]).length;
    $('#amb-count').textContent = n ? `· ${n} activo${n > 1 ? 's' : ''}` : '';
    $('#other-count').textContent = n2 ? `· ${n2} activo${n2 > 1 ? 's' : ''}` : '';
    const cur = state.music;
    const list = [...MUSIC]; if (cur && !MUSIC.some((m) => m.id === cur.id)) list.push({ id: cur.id, name: cur.name, note: 'Tu enlace' });
    $('#mix-music').innerHTML = list.map((m) => `<button type="button" class="music-opt ${cur && cur.id === m.id ? 'on' : ''}" data-m="${m.id}"><b>${esc(m.name)}</b><small>${esc(m.note || '')}</small></button>`).join('');
    $('#music-now').textContent = cur ? '· ' + (MUSIC.find((m) => m.id === cur.id) || cur).name : '';
    if (cur) $('#music-group').open = true;
    $$('#sounds .mix-row').forEach((row) => {
      const id = row.dataset.id;
      $('.mix-toggle', row).onclick = () => { if (mix()[id]) delete mix()[id]; else mix()[id] = 0.6; save(); renderMixer(); syncSound(); };
      const r = $('input', row); if (r) r.oninput = (e) => { mix()[id] = Number(e.target.value); save(); syncSound(); };
    });
    $$('#mix-music .music-opt').forEach((b) => b.onclick = () => {
      const m = MUSIC.find((x) => x.id === b.dataset.m) || state.music;
      state.music = state.music && state.music.id === b.dataset.m ? null : { id: b.dataset.m, name: m.name };
      save(); renderMixer(); syncSound();
    });
  }
  $('#yt-add').addEventListener('click', () => {
    const v = $('#yt-link').value.trim();
    const m = v.match(/(?:v=|youtu\.be\/|embed\/|live\/|shorts\/)([\w-]{11})/) || v.match(/^([\w-]{11})$/);
    if (!m) { toast('No reconozco ese link de YouTube'); return; }
    state.music = { id: m[1], name: 'Mi enlace' }; $('#yt-link').value = '';
    save(); renderMixer(); syncSound();
  });

  // Reproductor de YouTube (pequeño y visible, como exige YouTube)
  let ytPlayer = null, ytReady = false, ytLoading = false, ytCurrent = null;
  const ytQueue = [];
  function loadYT(cb) {
    if (ytReady) return cb();
    ytQueue.push(cb);
    if (!ytLoading) {
      ytLoading = true;
      window.onYouTubeIframeAPIReady = () => { ytReady = true; ytQueue.splice(0).forEach((f) => f()); };
      const tag = document.createElement('script'); tag.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(tag);
    }
  }
  function syncMusic(active) {
    const want = state.music && active;
    $('#yt-wrap').classList.toggle('on', !!state.music);
    if (!state.music) { if (ytPlayer && ytPlayer.pauseVideo) try { ytPlayer.pauseVideo(); } catch (e) {} return; }
    loadYT(() => {
      if (!ytPlayer) {
        ytCurrent = state.music.id;
        ytPlayer = new YT.Player('yt-player', { videoId: state.music.id, host: 'https://www.youtube-nocookie.com', playerVars: { playsinline: 1, rel: 0 },
          events: { onReady: () => syncMusic(audioActive()) } });
        return;
      }
      if (!ytPlayer.loadVideoById || !state.music) return;
      try {
        if (state.music.id !== ytCurrent) { ytCurrent = state.music.id; if (want) ytPlayer.loadVideoById(state.music.id); else ytPlayer.cueVideoById(state.music.id); }
        else if (want) ytPlayer.playVideo(); else ytPlayer.pauseVideo();
      } catch (e) {}
    });
  }
  let audioCtx = null;
  function unlockAudio() { try { if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)(); audioCtx.resume(); } catch (e) {} }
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
    const today = dayKey();
    const pending = state.tasks.filter((t) => !t.done && (!t.date || t.date <= today)).sort((a, b) => ((a.date || '') === (b.date || '') ? a.order - b.order : (a.date || '') < (b.date || '') ? 1 : -1));
    const cur = state.tasks.find((t) => t.id === state.focusTask);
    $('#focus-pick').innerHTML = '<option value="">Sin tarea</option>' + pending.map((t) => `<option value="${t.id}" ${t.id === state.focusTask ? 'selected' : ''}>${esc(t.title)}</option>`).join('');
    $('#focus-task').innerHTML = cur ? `Trabajando en <b>${esc(cur.title)}</b>${cur.focusMin ? ` · ${fmtMin(cur.focusMin)} de foco` : ''}` : '';
    const m = state.focus[today] || 0;
    $('#focus-today').textContent = `Hoy ${fmtMin(m)}`;
    const days = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(new Date()), i));
    const vals = days.map((d) => state.focus[dayKey(d)] || 0);
    const max = Math.max(1, ...vals);
    $('#focus-bars').innerHTML = days.map((d, i) => `<div class="fw-bar ${dayKey(d) === today ? 'today' : ''}" title="${fmtMin(vals[i])}"><i style="height:${Math.max(6, Math.round((vals[i] / max) * 100))}%" class="${vals[i] ? 'on' : ''}"></i><span>${DOW[d.getDay()]}</span></div>`).join('');
    updateSoundBtn();
    renderTimer();
  }

  // ---------- Salud ----------
  const H = () => (state.health[dayKey()] ||= { water: 0, sleep: null, mood: null });
  $('#water-plus').addEventListener('click', () => { H().water++; save(); renderHealth(); if (H().water === state.settings.waterGoal) toast('💧 ¡Meta de agua cumplida!'); });
  $('#water-minus').addEventListener('click', () => { H().water = Math.max(0, H().water - 1); save(); renderHealth(); });
  $('#sleep-range').addEventListener('input', (e) => { H().sleep = Number(e.target.value); save(); renderHealth(); });
  $$('#moods button').forEach((b) => b.addEventListener('click', () => { const m = Number(b.dataset.m); H().mood = H().mood === m ? null : m; save(); renderHealth(); }));
  const moodNames = { 1: 'Mal', 2: 'Bajo', 3: 'Normal', 4: 'Bien', 5: 'Muy bien' };
  const moodEmoji = ['', '😞', '😕', '😐', '🙂', '😄'];
  function renderHealth() {
    const h = state.health[dayKey()] || { water: 0, sleep: null, mood: null };
    const goal = state.settings.waterGoal;
    $('#water-label').textContent = `${h.water} / ${goal}`;
    $('#water-glasses').innerHTML = Array.from({ length: Math.max(goal, h.water) }, (_, i) => `<span class="${i < h.water ? 'on' : ''}">💧</span>`).join('');
    $('#sleep-range').value = h.sleep ?? 0;
    $('#sleep-label').textContent = h.sleep == null ? 'Sin registrar' : `${h.sleep} h`;
    $$('#moods button').forEach((b) => b.classList.toggle('on', Number(b.dataset.m) === h.mood));
    $('#mood-label').textContent = h.mood ? moodNames[h.mood] : 'Sin registrar';
    bars('#water-bars', (k) => state.health[k]?.water || 0, (v) => v || '');
    bars('#sleep-bars', (k) => state.health[k]?.sleep || 0, (v) => v || '');
    bars('#mood-bars', (k) => state.health[k]?.mood || 0, (v) => moodEmoji[v] || '', 5);
  }
  function bars(sel, get, label, fixedMax) {
    const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6));
    const vals = days.map((d) => get(dayKey(d)));
    const max = fixedMax || Math.max(1, ...vals);
    const today = dayKey();
    $(sel).innerHTML = days.map((d, i) => `<div class="bar ${dayKey(d) === today ? 'today' : ''}"><b>${label(vals[i])}</b><i style="height:${Math.round((vals[i] / max) * 100)}%"></i>${DOW[d.getDay()]}</div>`).join('');
  }


  // ---------- Summary ----------
  function dayScore(k) {
    const ts = tasksOn(k), hs = state.habits, parts = [];
    if (ts.length) parts.push(ts.filter((t) => t.done).length / ts.length);
    const dueH = hs.filter((h) => scheduledOn(h, k)); if (dueH.length) parts.push(dueH.filter((h) => habitDone(h, k)).length / dueH.length);
    const f = state.focus[k] || 0;
    if (f) parts.push(Math.min(1, f / 100));
    if (!parts.length) return { level: 0, any: false };
    const avg = parts.reduce((a, b) => a + b, 0) / parts.length;
    return { level: avg === 0 ? 0 : avg < 0.34 ? 1 : avg < 0.67 ? 2 : avg < 1 ? 3 : 4, any: true, avg };
  }
  $('#sum-prev').addEventListener('click', () => { sumCursor = new Date(sumCursor.getFullYear(), sumCursor.getMonth() - 1, 1); renderSummary(); });
  $('#sum-next').addEventListener('click', () => { sumCursor = new Date(sumCursor.getFullYear(), sumCursor.getMonth() + 1, 1); renderSummary(); });
  function renderSummary() {
    const today = dayKey();
    const first = new Date(sumCursor.getFullYear(), sumCursor.getMonth(), 1);
    const nDays = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    $('#sum-title').textContent = monthName(first);
    let tasksDone = 0, focusMin = 0, workMin = 0;
    const monthKeys = [];
    for (let i = 1; i <= nDays; i++) {
      const k = dayKey(new Date(first.getFullYear(), first.getMonth(), i));
      monthKeys.push(k);
      tasksDone += tasksOn(k).filter((t) => t.done).length;
      focusMin += state.focus[k] || 0;
      const w = state.workdays[k]; if (w) workMin += ((w.end || (k === today ? Date.now() : w.start)) - w.start) / 60000;
    }
    renderHabitCalendars(first, monthKeys);
    renderWeekCard(); renderTrends();
    $('#month-stats').innerHTML = `
      <div class="stat"><b>${tasksDone}</b><span>tareas hechas</span></div>
      <div class="stat"><b>${fmtMin(focusMin)}</b><span>de foco</span></div>
      <div class="stat"><b>${fmtMin(workMin)}</b><span>de jornada</span></div>`;
    // Por proyecto y precisión de estimación (tareas hechas del mes)
    const doneMonth = state.tasks.filter((t) => t.done && t.date && monthKeys.includes(t.date));
    const byProj = state.projects.map((p) => {
      const ts = doneMonth.filter((t) => t.project === p.id);
      return { p, n: ts.length, min: ts.reduce((s, t) => s + (t.focusMin || t.est), 0) };
    }).filter((x) => x.n);
    const maxMin = Math.max(1, ...byProj.map((x) => x.min));
    const withReal = doneMonth.filter((t) => t.focusMin);
    const factor = withReal.length ? withReal.reduce((s, t) => s + t.focusMin, 0) / withReal.reduce((s, t) => s + t.est, 0) : null;
    $('#proj-summary').innerHTML = `
      <div class="card-head"><h3>Por etiqueta</h3></div>
      ${byProj.length ? byProj.map((x) => `<div class="pbar"><span><i style="background:${x.p.color}"></i>${esc(x.p.name)}</span><div><i style="width:${(x.min / maxMin) * 100}%;background:${x.p.color}"></i></div><b>${fmtMin(x.min)}</b></div>`).join('')
        : '<p class="small muted">Aún no hay tareas completadas con etiqueta este mes.</p>'}
      <div class="card-head" style="margin-top:16px"><h3>Estimado vs real</h3></div>
      <p class="small muted" style="margin:0">${factor == null ? 'Usa pomodoros en tus tareas para comparar el tiempo real con lo estimado.'
        : factor > 1.05 ? `Tus tareas te toman en promedio <b>${factor.toFixed(1).replace('.', ',')}×</b> lo que estimas. Conviene estimar un poco más.`
        : factor < 0.95 ? `Terminas en promedio en <b>${Math.round(factor * 100)}%</b> del tiempo estimado. Estimas con holgura.`
        : 'Tus estimaciones son muy precisas. ¡Bien!'}</p>`;
    renderDayDetail(sumSelected);
  }
  // ---------- Resumen semanal y tendencias ----------
  function weekStats(monday) {
    const today = dayKey();
    const keys = Array.from({ length: 7 }, (_, i) => dayKey(addDays(monday, i))).filter((k) => k <= today);
    let focus = 0, work = 0, tasks = 0, due = 0, hdone = 0;
    keys.forEach((k) => {
      focus += state.focus[k] || 0;
      const w = state.workdays[k]; if (w) work += ((w.end || (k === today ? Date.now() : w.start)) - w.start) / 60000;
      tasks += tasksOn(k).filter((t) => t.done).length;
      state.habits.forEach((h) => { if (freqOf(h).type !== 'weekly' && scheduledOn(h, k)) { due++; if (habitDone(h, k)) hdone++; } });
    });
    state.habits.forEach((h) => { const f = freqOf(h); if (f.type === 'weekly' && keys.length) { due += f.times; hdone += Math.min(f.times, keys.filter((k) => habitDone(h, k)).length); } });
    return { keys, focus, work, tasks, habitPct: due ? Math.round((hdone / due) * 100) : null };
  }
  function renderWeekCard() {
    const mon = mondayOf(new Date());
    const cur = weekStats(mon), prev = weekStats(addDays(mon, -7));
    const delta = (a, b, fmt) => {
      if (!b && !a) return '';
      if (!b) return '<span class="up">nuevo</span>';
      const d = Math.round(((a - b) / b) * 100);
      return d === 0 ? '<span class="eq">=</span>' : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '↑' : '↓'} ${Math.abs(d)}%</span>`;
    };
    // mejor día y hábito más constante
    let best = null;
    cur.keys.forEach((k) => { const sc = dayScore(k); if (sc.any && (!best || sc.avg > best.avg)) best = { k, avg: sc.avg }; });
    const habitRank = state.habits.map((h) => ({ h, n: cur.keys.filter((k) => habitDone(h, k)).length })).sort((a, b) => b.n - a.n)[0];
    $('#week-card').innerHTML = `
      <div class="card-head"><h3>Esta semana</h3><span class="muted small">vs. semana pasada</span></div>
      <div class="wk-grid">
        <div><b>${fmtMin(cur.focus)}</b><span>foco ${delta(cur.focus, prev.focus)}</span></div>
        <div><b>${fmtMin(cur.work)}</b><span>jornada ${delta(cur.work, prev.work)}</span></div>
        <div><b>${cur.tasks}</b><span>tareas ${delta(cur.tasks, prev.tasks)}</span></div>
        <div><b>${cur.habitPct == null ? '—' : cur.habitPct + '%'}</b><span>hábitos ${cur.habitPct != null && prev.habitPct != null ? delta(cur.habitPct, prev.habitPct) : ''}</span></div>
      </div>
      <ul class="wk-notes">
        ${best ? `<li>⭐ Mejor día: <b>${parseKey(best.k).toLocaleDateString('es-CL', { weekday: 'long' })}</b> (${Math.round(best.avg * 100)}%)</li>` : ''}
        ${habitRank && habitRank.n ? `<li>🔥 Más constante: <b>${esc(habitRank.h.name)}</b> (${habitRank.n} de ${cur.keys.length} días)</li>` : ''}
      </ul>`;
  }
  function renderTrends() {
    const mon = mondayOf(new Date());
    const weeks = Array.from({ length: 8 }, (_, i) => addDays(mon, (i - 7) * 7));
    const data = weeks.map((m) => { const s = weekStats(m); return { m, f: s.focus / 60, w: s.work / 60 }; });
    const max = Math.max(1, ...data.map((d) => Math.max(d.f, d.w)));
    $('#trend-card').innerHTML = `
      <div class="card-head"><h3>Últimas 8 semanas</h3><span class="tr-legend"><i class="f"></i>foco <i class="w"></i>jornada</span></div>
      <div class="tr-chart">${data.map((d, i) => `
        <div class="tr-col ${i === 7 ? 'now' : ''}" title="Foco ${d.f.toFixed(1)} h · Jornada ${d.w.toFixed(1)} h">
          <div class="tr-bars"><i class="w" style="height:${(d.w / max) * 100}%"></i><i class="f" style="height:${(d.f / max) * 100}%"></i></div>
          <span>${d.m.getDate()}/${d.m.getMonth() + 1}</span>
        </div>`).join('')}</div>
      <p class="small muted" style="margin:8px 0 0">Horas por semana. Máximo: ${max.toFixed(1)} h.</p>`;
  }

  // Un calendario por hábito (y agua), deslizable hacia el lado
  let hcalIndex = 0;
  function habitCalendars() {
    const list = state.habits.map((h, i) => ({ key: 'h:' + h.id, name: h.name, ic: GROUP_IC[h.group] || '•', color: i % 3, done: (k) => habitDone(h, k), due: (k) => scheduledOn(h, k) }));
    list.push({ key: 'focus', name: 'Días con foco', ic: '◷', color: 1, done: (k) => (state.focus[k] || 0) > 0 });
    return list;
  }
  function renderHabitCalendars(first, monthKeys) {
    const today = dayKey();
    const cals = habitCalendars();
    const offset = (first.getDay() + 6) % 7;
    const track = $('#hcal-track');
    const prevScroll = track.scrollLeft;
    track.innerHTML = cals.map((c) => {
      const past = monthKeys.filter((k) => k <= today && (!c.due || c.due(k)));
      const count = past.filter((k) => c.done(k)).length;
      let run = 0, d = new Date(); if (!c.done(dayKey(d))) d = addDays(d, -1); while (c.done(dayKey(d)) && run < 1000) { run++; d = addDays(d, -1); }
      const days = monthKeys.map((k, i) => `<button class="hd ${k > today ? 'future' : c.done(k) ? 'on c' + c.color : c.due && !c.due(k) ? 'skip' : ''} ${k === today ? 'today' : ''} ${k === sumSelected ? 'sel' : ''}" data-k="${k}">${i + 1}</button>`).join('');
      return `<div class="hcal">
        <div class="hcal-head"><span class="hcal-ic">${c.ic}</span><b>${esc(c.name)}</b><span class="hcal-count">${count}/${past.length || 0} días${run > 1 ? ` · 🔥 ${run}` : ''}</span></div>
        <div class="heat-dow"><span>L</span><span>M</span><span>X</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
        <div class="heat">${'<span class="blank"></span>'.repeat(offset)}${days}</div>
      </div>`;
    }).join('');
    $('#hcal-dots').innerHTML = cals.length > 1 ? cals.map((_, i) => `<i class="${i === hcalIndex ? 'on' : ''}"></i>`).join('') : '';
    track.scrollLeft = prevScroll || hcalIndex * track.clientWidth;
    $$('#hcal-track .hd').forEach((b) => b.addEventListener('click', () => { sumSelected = b.dataset.k; renderSummary(); }));
  }
  $('#hcal-track').addEventListener('scroll', () => {
    const t = $('#hcal-track');
    const i = Math.round(t.scrollLeft / Math.max(1, t.clientWidth));
    if (i !== hcalIndex) { hcalIndex = i; $$('#hcal-dots i').forEach((d, j) => d.classList.toggle('on', j === i)); }
  }, { passive: true });
  function renderDayDetail(k) {
    const ts = tasksOn(k).sort((a, b) => a.order - b.order);
    const hs = state.habits, h = state.health[k] || {}, sc = dayScore(k);
    $('#day-detail').innerHTML = `
      <div class="card-head"><h3>${longDate(k)}</h3><span class="chip ${sc.level >= 3 ? 'sea' : ''}">${sc.any ? Math.round(sc.avg * 100) + '%' : 'Sin datos'}</span></div>
      <div class="detail-grid">
        <div><b>${ts.filter((t) => t.done).length}/${ts.length}</b><span>tareas</span></div>
        <div><b>${hs.filter((x) => scheduledOn(x, k) && habitDone(x, k)).length}/${hs.filter((x) => scheduledOn(x, k)).length}</b><span>hábitos</span></div>
        <div><b>${fmtMin(state.focus[k] || 0)}</b><span>de foco</span></div>
        ${h.water || h.sleep != null || h.mood ? `<div><b>${h.water || 0} 💧 · ${h.sleep != null ? h.sleep + ' h' : '—'} · ${h.mood ? moodEmoji[h.mood] : '—'}</b><span>agua · sueño · ánimo</span></div>` : ''}
      </div>
      ${ts.length ? `<ul class="detail-list">${ts.map((t) => `<li class="${t.done ? 'done' : ''}">${t.done ? '✓' : '○'} ${esc(t.title)}</li>`).join('')}</ul>` : ''}
      <button class="mini" id="detail-report" style="margin-top:12px">Ver reporte de este día</button>`;
    $('#detail-report').onclick = () => { reportDay = k; showTab('report'); };
  }

  // ---------- Reporte del día ----------
  $('#rep-prev').addEventListener('click', () => { reportDay = dayKey(addDays(parseKey(reportDay), -1)); renderReport(); });
  $('#rep-next').addEventListener('click', () => { reportDay = dayKey(addDays(parseKey(reportDay), 1)); renderReport(); });
  function reportData(k) {
    const today = dayKey();
    const ts = tasksOn(k).sort((a, b) => a.order - b.order);
    const done = ts.filter((t) => t.done), pend = ts.filter((t) => !t.done);
    const w = state.workdays[k];
    const workMin = w ? ((w.end || (k === today ? Date.now() : w.start)) - w.start) / 60000 : 0;
    const h = state.health[k] || {};
    const habitsDue = state.habits.filter((x) => scheduledOn(x, k));
    const habitsDone = habitsDue.filter((x) => habitDone(x, k));
    return { ts, done, pend, w, workMin, h, habitsDone, habitsDue, focus: state.focus[k] || 0,
      estDone: done.reduce((s, t) => s + t.est, 0), realDone: done.reduce((s, t) => s + (t.focusMin || 0), 0) };
  }
  function reportText(k) {
    const r = reportData(k);
    const proj = (t) => { const p = projectOf(t.project); return p ? ` [${p.name}]` : ''; };
    const lines = [
      `Reporte del día — ${longDate(k)}`, '',
      `Jornada: ${r.w ? `${fmtClock(new Date(r.w.start))} – ${r.w.end ? fmtClock(new Date(r.w.end)) : 'en curso'} (${fmtMin(r.workMin)})` : 'no registrada'}`,
      `Foco (pomodoro): ${fmtMin(r.focus)}`,
      `Tareas: ${r.done.length} de ${r.ts.length} completadas`, '',
      'Completadas:', ...(r.done.length ? r.done.map((t) => `  ✓ ${t.title}${proj(t)} — estimado ${fmtMin(t.est)}${t.focusMin ? `, real ${fmtMin(t.focusMin)}` : ''}`) : ['  —']), '',
      'Pendientes:', ...(r.pend.length ? r.pend.map((t) => `  ○ ${t.title}${proj(t)} — ${fmtMin(t.est)}`) : ['  —']), '',
      `Hábitos: ${r.habitsDone.length} de ${r.habitsDue.length}${r.habitsDone.length ? ' (' + r.habitsDone.map((x) => x.name).join(', ') + ')' : ''}`,
      ...(r.h.water || r.h.sleep != null || r.h.mood ? [`Salud: agua ${r.h.water || 0} vasos · sueño ${r.h.sleep != null ? r.h.sleep + ' h' : '—'} · ánimo ${r.h.mood ? moodNames[r.h.mood] : '—'}`] : []),
    ];
    return lines.join('\n');
  }
  function renderReport() {
    const k = reportDay, r = reportData(k);
    $('#rep-title').textContent = longDate(k);
    $('#rep-next').disabled = k >= dayKey();
    const proj = (t) => { const p = projectOf(t.project); return p ? `<i class="pdot" style="background:${p.color}"></i>` : ''; };
    $('#report-body').innerHTML = `
      <div class="stats">
        <div class="stat"><b>${r.w ? fmtMin(r.workMin) : '—'}</b><span>${r.w ? `${fmtClock(new Date(r.w.start))} – ${r.w.end ? fmtClock(new Date(r.w.end)) : 'ahora'}` : 'jornada'}</span></div>
        <div class="stat"><b>${fmtMin(r.focus)}</b><span>de foco</span></div>
        <div class="stat"><b>${r.done.length}/${r.ts.length}</b><span>tareas</span></div>
      </div>
      <div class="card">
        <div class="card-head"><h3>Completadas</h3>${r.realDone ? `<span class="chip">real ${fmtMin(r.realDone)} / est. ${fmtMin(r.estDone)}</span>` : ''}</div>
        ${r.done.length ? `<ul class="detail-list">${r.done.map((t) => `<li>✓ ${proj(t)}${esc(t.title)}<span class="muted small" style="margin-left:auto">${t.focusMin ? fmtMin(t.focusMin) + ' / ' : ''}${fmtMin(t.est)}</span></li>`).join('')}</ul>` : '<p class="small muted">Ninguna todavía.</p>'}
        <div class="card-head" style="margin-top:14px"><h3>Pendientes</h3></div>
        ${r.pend.length ? `<ul class="detail-list">${r.pend.map((t) => `<li>○ ${proj(t)}${esc(t.title)}<span class="muted small" style="margin-left:auto">${fmtMin(t.est)}</span></li>`).join('')}</ul>` : '<p class="small muted">Nada pendiente. 🎉</p>'}
      </div>
      <div class="card">
        <div class="detail-grid" style="margin:0">
          <div><b>${r.habitsDone.length}/${r.habitsDue.length}</b><span>hábitos</span></div>
          ${r.h.water || r.h.sleep != null || r.h.mood ? `<div><b>${r.h.water || 0} 💧 · ${r.h.sleep != null ? r.h.sleep + ' h' : '—'} · ${r.h.mood ? moodEmoji[r.h.mood] : '—'}</b><span>agua · sueño · ánimo</span></div>` : ''}
        </div>
      </div>
      <div class="row-center">
        <button class="btn" id="rep-share">Compartir o enviar</button>
        <button class="btn ghost" id="rep-copy">Copiar texto</button>
      </div>
      <p class="small muted" style="text-align:center;margin-top:14px">Más adelante: envío automático a tu correo cada noche (requiere crear una cuenta).</p>`;
    $('#rep-copy').onclick = async () => { try { await navigator.clipboard.writeText(reportText(k)); toast('Reporte copiado'); } catch (e) { toast('No se pudo copiar'); } };
    $('#rep-share').onclick = async () => {
      const text = reportText(k);
      if (navigator.share) { try { await navigator.share({ title: 'Reporte del día', text }); } catch (e) {} }
      else location.href = `mailto:?subject=${encodeURIComponent('Reporte del día — ' + longDate(k))}&body=${encodeURIComponent(text)}`;
    };
  }

  // ---------- Ajustes y respaldo ----------
  const dlg = $('#settings');
  function renderProjectSettings() {
    $('#set-projects').innerHTML = state.projects.map((p) => `<li><i style="background:${p.color}"></i><span>${esc(p.name)}</span><button type="button" class="del" data-pid="${p.id}" aria-label="Borrar etiqueta">×</button></li>`).join('');
    $$('#set-projects .del').forEach((b) => b.onclick = () => {
      const p = projectOf(b.dataset.pid);
      if (!confirm(`¿Borrar la etiqueta "${p.name}"? Sus tareas quedan sin etiqueta.`)) return;
      state.projects = state.projects.filter((x) => x !== p);
      state.tasks.forEach((t) => { if (t.project === p.id) t.project = null; });
      if (state.lastProject === p.id) state.lastProject = null;
      if (state.filter === p.id) state.filter = 'all';
      save(); renderProjectSettings();
    });
  }
  $('#add-project').addEventListener('click', () => {
    const inp = $('#new-project'); const v = inp.value.trim(); if (!v) return;
    const used = state.projects.map((p) => p.color);
    const color = PROJECT_COLORS.find((c) => !used.includes(c)) || PROJECT_COLORS[state.projects.length % PROJECT_COLORS.length];
    state.projects.push({ id: 'p-' + uid(), name: v, color });
    inp.value = ''; save(); renderProjectSettings();
  });
  function openSettings() {
    const s = state.settings;
    $('#set-focus').value = s.focusMin; $('#set-break').value = s.breakMin; $('#set-water').value = s.waterGoal;
    $('#set-wstart').value = s.workStart; $('#set-wend').value = s.workEnd;
    $('#set-theme').value = s.theme || 'auto';
    renderProjectSettings();
    dlg.showModal();
  }
  dlg.addEventListener('close', () => {
    const clamp = (v, lo, hi, d) => { v = parseInt(v, 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    const s = state.settings, old = { ...s };
    s.focusMin = clamp($('#set-focus').value, 1, 120, s.focusMin);
    s.breakMin = clamp($('#set-break').value, 1, 60, s.breakMin);
    s.waterGoal = clamp($('#set-water').value, 1, 20, s.waterGoal);
    s.theme = $('#set-theme').value; applyTheme();
    if (/^\d\d:\d\d$/.test($('#set-wstart').value)) s.workStart = $('#set-wstart').value;
    if (/^\d\d:\d\d$/.test($('#set-wend').value)) s.workEnd = $('#set-wend').value;
    if ((old.focusMin !== s.focusMin || old.breakMin !== s.breakMin) && !timer().running) setMode(timer().mode);
    save(); renderAll();
  });
  $('#export-health').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ app: 'phi-tasks', kind: 'salud', exported: new Date().toISOString(), health: state.health }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `phi-salud-para-sigma-${dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `delta-respaldo-${dayKey()}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('#import').addEventListener('change', async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      if (!data || !Array.isArray(data.habits) || !Array.isArray(data.tasks)) throw new Error('formato');
      if (!confirm('Esto reemplaza todos los datos actuales. ¿Continuar?')) return;
      state = migrate(Object.assign(defaults(), data, { v: data.v || 1 })); save(); renderAll(); dlg.close();
    } catch (err) { alert('El archivo no es un respaldo válido.'); }
    e.target.value = '';
  });



  // Apoya el proyecto: opinión pública y aporte voluntario (el link de aporte vive en matinavea-lab.github.io/apoyo.json)
  let supportCfg = null;
  function applySupport(root = document) {
    const put = (j) => $$('[data-donate]', root).forEach((a) => { if (j && j.donateUrl) { a.href = j.donateUrl; a.classList.remove('hidden'); if (j.label) a.textContent = j.label; } });
    if (supportCfg) { put(supportCfg); return; }
    fetch('https://matinavea-lab.github.io/apoyo.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => { supportCfg = j; put(j); }).catch(() => {});
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-go="settings"]')) setTimeout(() => applySupport(), 50); }, true);
  applySupport();

  // ---------- Bienvenida y perfil ----------
  const OCCUPATIONS = {
    estudiante: { label: 'Estudiante', ic: '🎓', tags: ['Ramos', 'Estudio', 'Trabajos', 'Personal'] },
    oficina: { label: 'Trabajo de oficina', ic: '💼', tags: ['Reuniones', 'Proyectos', 'Correos', 'Personal'] },
    docencia: { label: 'Docencia', ic: '🍎', tags: ['Clases', 'Preparación', 'Corrección', 'Personal'] },
    investigacion: { label: 'Investigación', ic: '🔬', tags: ['Investigación', 'Escritura', 'Lectura', 'Personal'] },
    independiente: { label: 'Independiente', ic: '🧰', tags: ['Clientes', 'Proyectos', 'Administración', 'Personal'] },
    salud: { label: 'Salud', ic: '🩺', tags: ['Turnos', 'Pacientes', 'Formación', 'Personal'] },
    otro: { label: 'Otro', ic: '✳︎', tags: ['Trabajo', 'Hogar', 'Personal'] },
  };
  const SUGGESTED_HABITS = [
    { name: 'Tomar agua al despertar', group: 'morning' },
    { name: 'Leer 20 minutos', group: 'evening' },
    { name: 'Hacer ejercicio', group: 'afternoon' },
    { name: 'Meditar 5 minutos', group: 'morning' },
    { name: 'Desconectarse antes de dormir', group: 'evening' },
  ];
  const DAY_LETTERS = [[1, 'L'], [2, 'M'], [3, 'X'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
  let ob = null; // borrador del asistente

  function openOnboarding(editing = false) {
    const st = state.settings;
    ob = {
      editing, step: 0,
      name: state.profile.name, occupation: state.profile.occupation,
      tags: state.projects.map((p) => p.name),
      workStart: st.workStart, workEnd: st.workEnd, workDays: [...st.workDays],
      waterGoal: st.waterGoal, focusMin: st.focusMin, breakMin: st.breakMin,
      habits: new Set(),
    };
    $('#onboard').classList.add('on');
    document.body.classList.add('noscroll');
    renderOnboarding();
  }
  function closeOnboarding() { $('#onboard').classList.remove('on'); document.body.classList.remove('noscroll'); }

  const STEPS = ['welcome', 'occupation', 'tags', 'schedule', 'goals', 'done'];
  function renderOnboarding() {
    const el = $('#onboard .ob-card');
    const step = STEPS[ob.step];
    let body = '';
    if (step === 'welcome') body = `
      <div class="ob-hero"><svg class="ob-fol" viewBox="0 0 400 130" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1"><path d="M0 22 C80 14 140 44 200 36 S320 8 400 20"/><path d="M0 46 C70 38 150 68 210 60 S330 30 400 44"/><path d="M0 70 C90 62 140 94 200 86 S310 56 400 68"/><path d="M0 94 C60 88 160 114 220 104 S340 80 400 92"/><path d="M0 118 C80 112 150 130 210 126 S320 104 400 114"/></g></svg><img src="icons/icon-192.png" alt=""></div>
      <h2>${ob.editing ? 'Tu perfil' : 'Bienvenido a Phi Tasks'}</h2>
      <p class="ob-sub">${ob.editing ? 'Ajusta la app a cómo trabajas.' : 'Organiza tus tareas, tu foco y tu salud en un solo lugar. Te haré unas preguntas rápidas para adaptarla a ti.'}</p>
      <label class="ob-label">¿Cómo te llamas?</label>
      <input id="ob-name" class="ob-input" placeholder="Tu nombre" maxlength="30" value="${esc(ob.name)}" autocomplete="given-name">`;
    if (step === 'occupation') body = `
      <h2>¿A qué te dedicas?</h2>
      <p class="ob-sub">Así te sugiero etiquetas para clasificar tus tareas.</p>
      <div class="ob-grid">${Object.entries(OCCUPATIONS).map(([k, o]) => `<button type="button" class="ob-opt ${ob.occupation === k ? 'on' : ''}" data-o="${k}"><span>${o.ic}</span>${o.label}</button>`).join('')}</div>`;
    if (step === 'tags') body = `
      <h2>Tus etiquetas</h2>
      <p class="ob-sub">Sirven para agrupar tareas y ver en el resumen cuánto tiempo le dedicas a cada área. Edítalas a tu gusto.</p>
      <div class="ob-tags">${ob.tags.map((t, i) => `<span class="ob-tag"><i style="background:${PROJECT_COLORS[i % PROJECT_COLORS.length]}"></i>${esc(t)}<button type="button" data-i="${i}" aria-label="Quitar">×</button></span>`).join('') || '<p class="ob-sub">Sin etiquetas. Puedes usar la app sin ellas.</p>'}</div>
      <div class="ob-add"><input id="ob-tag" class="ob-input" placeholder="Nueva etiqueta…" maxlength="24"><button type="button" id="ob-tag-add">+</button></div>`;
    if (step === 'schedule') body = `
      <h2>Tu horario de trabajo</h2>
      <p class="ob-sub">Lo uso para calcular a qué hora terminarías tus tareas y para registrar tus horas de jornada.</p>
      <label class="ob-label">Días de trabajo</label>
      <div class="ob-days">${DAY_LETTERS.map(([d, l]) => `<button type="button" class="ob-day ${ob.workDays.includes(d) ? 'on' : ''}" data-d="${d}">${l}</button>`).join('')}</div>
      <div class="ob-row"><label class="ob-label">Inicio<input type="time" id="ob-start" class="ob-input" value="${ob.workStart}"></label>
      <label class="ob-label">Término<input type="time" id="ob-end" class="ob-input" value="${ob.workEnd}"></label></div>`;
    if (step === 'goals') body = `
      <h2>Metas diarias</h2>
      <div class="ob-goal"><span>Vasos de agua</span><div class="stepper"><button type="button" data-s="water" data-v="-1">−</button><b>${ob.waterGoal}</b><button type="button" data-s="water" data-v="1">+</button></div></div>
      <div class="ob-goal"><span>Pomodoro</span><div class="ob-seg">${[[25, 5], [45, 10], [50, 10]].map(([f, b]) => `<button type="button" class="${ob.focusMin === f ? 'on' : ''}" data-f="${f}" data-b="${b}">${f}/${b}</button>`).join('')}</div></div>
      ${ob.editing ? '' : `<label class="ob-label" style="margin-top:18px">Hábitos para empezar <span class="muted">(opcional)</span></label>
      <div class="ob-habits">${SUGGESTED_HABITS.map((h, i) => `<button type="button" class="ob-habit ${ob.habits.has(i) ? 'on' : ''}" data-h="${i}"><span class="box">${ob.habits.has(i) ? '✓' : ''}</span>${h.name}</button>`).join('')}</div>`}`;
    if (step === 'done') body = `
      <div class="ob-big">✓</div>
      <h2>${ob.editing ? 'Cambios listos' : `¡Todo listo${ob.name ? ', ' + esc(ob.name) : ''}!`}</h2>
      <p class="ob-sub">${ob.tags.length} etiquetas · ${ob.workDays.length} días de trabajo, ${ob.workStart}–${ob.workEnd} · ${ob.waterGoal} vasos de agua.</p>
      ${ob.editing ? '' : '<p class="ob-sub small">Consejo: mantén presionada una tarea para cambiar su prioridad y deslízala a la izquierda para borrarla.</p>'}
      <p class="ob-sub small">Próximamente: crea tu cuenta y recibe un informe semanal en tu correo.</p>`;
    const last = ob.step === STEPS.length - 1;
    el.innerHTML = `
      <div class="ob-bars">${STEPS.map((_, i) => `<i class="${i <= ob.step ? 'on' : ''}"></i>`).join('')}</div>
      <div class="ob-top">${ob.step > 0 ? '<button type="button" class="ob-back" id="ob-back">‹ Atrás</button>' : '<span></span>'}<span></span>
        ${ob.editing && !last ? '<button type="button" class="ob-back" id="ob-close">Cerrar</button>' : '<span></span>'}</div>
      <div class="ob-body">${body}</div>
      <button type="button" class="btn ob-next" id="ob-next">${last ? (ob.editing ? 'Guardar' : 'Empezar') : step === 'welcome' && !ob.editing ? 'Comenzar' : 'Siguiente'}</button>`;
    // eventos
    const back = $('#ob-back', el); if (back) back.onclick = () => { readStep(); ob.step--; renderOnboarding(); };
    const cl = $('#ob-close', el); if (cl) cl.onclick = closeOnboarding;
    $('#ob-next', el).onclick = () => { if (!readStep(true)) return; if (last) finishOnboarding(); else { ob.step++; renderOnboarding(); } };
    $$('.ob-opt', el).forEach((b) => b.onclick = () => {
      const changed = ob.occupation !== b.dataset.o;
      ob.occupation = b.dataset.o;
      // al elegir ocupación por primera vez (o cambiarla sin etiquetas propias), sugerir etiquetas
      if (changed && (!ob.editing || !ob.tags.length)) {
        const used = state.projects.filter((p) => state.tasks.some((t) => t.project === p.id)).map((p) => p.name);
        ob.tags = [...new Set([...OCCUPATIONS[ob.occupation].tags, ...used])];
      }
      renderOnboarding();
    });
    $$('.ob-tag button', el).forEach((b) => b.onclick = () => { ob.tags.splice(Number(b.dataset.i), 1); renderOnboarding(); });
    const addTag = () => { const v = $('#ob-tag').value.trim(); if (v && !ob.tags.includes(v)) ob.tags.push(v); renderOnboarding(); setTimeout(() => $('#ob-tag') && $('#ob-tag').focus(), 0); };
    const ta = $('#ob-tag-add', el); if (ta) { ta.onclick = addTag; $('#ob-tag').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addTag(); } }; }
    $$('.ob-day', el).forEach((b) => b.onclick = () => { readStep(); const d = Number(b.dataset.d); ob.workDays = ob.workDays.includes(d) ? ob.workDays.filter((x) => x !== d) : [...ob.workDays, d]; renderOnboarding(); });
    $$('[data-s=water]', el).forEach((b) => b.onclick = () => { ob.waterGoal = Math.min(20, Math.max(1, ob.waterGoal + Number(b.dataset.v))); renderOnboarding(); });
    $$('.ob-seg button', el).forEach((b) => b.onclick = () => { ob.focusMin = Number(b.dataset.f); ob.breakMin = Number(b.dataset.b); renderOnboarding(); });
    $$('.ob-habit', el).forEach((b) => b.onclick = () => { const i = Number(b.dataset.h); if (ob.habits.has(i)) ob.habits.delete(i); else ob.habits.add(i); renderOnboarding(); });
    const nameInput = $('#ob-name', el);
    if (nameInput) nameInput.onkeydown = (e) => { if (e.key === 'Enter') $('#ob-next', el).click(); };
  }
  // Lee los campos del paso actual; con validate=true avisa si falta algo
  function readStep(validate = false) {
    const step = STEPS[ob.step];
    if (step === 'welcome') ob.name = ($('#ob-name').value || '').trim();
    if (step === 'occupation' && validate && !ob.occupation) { toast('Elige una opción para continuar'); return false; }
    if (step === 'schedule') {
      const a = $('#ob-start').value, b = $('#ob-end').value;
      if (/^\d\d:\d\d$/.test(a)) ob.workStart = a;
      if (/^\d\d:\d\d$/.test(b)) ob.workEnd = b;
      if (validate && !ob.workDays.length) { toast('Elige al menos un día'); return false; }
    }
    return true;
  }
  function finishOnboarding() {
    // etiquetas: conservar las existentes por nombre (y sus tareas), crear las nuevas, quitar las eliminadas
    const kept = [];
    ob.tags.forEach((name, i) => {
      const prev = state.projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
      kept.push(prev || { id: 'p-' + uid(), name, color: PROJECT_COLORS[i % PROJECT_COLORS.length] });
    });
    const keptIds = new Set(kept.map((p) => p.id));
    state.tasks.forEach((t) => { if (t.project && !keptIds.has(t.project)) t.project = null; });
    state.recurring.forEach((r) => { if (r.project && !keptIds.has(r.project)) r.project = null; });
    if (state.lastProject && !keptIds.has(state.lastProject)) state.lastProject = null;
    state.filter = 'all';
    state.projects = kept;
    state.profile = { name: ob.name, occupation: ob.occupation, onboarded: true };
    Object.assign(state.settings, { workStart: ob.workStart, workEnd: ob.workEnd, workDays: ob.workDays.sort(), waterGoal: ob.waterGoal, focusMin: ob.focusMin, breakMin: ob.breakMin });
    ob.habits.forEach((i) => { const h = SUGGESTED_HABITS[i]; if (!state.habits.some((x) => x.name === h.name)) state.habits.push({ id: uid(), name: h.name, group: h.group, done: {} }); });
    if (!timer().running) state.timer = null;
    save(); closeOnboarding(); renderAll();
    toast(ob.editing ? 'Perfil actualizado' : `¡Bienvenido${ob.name ? ', ' + ob.name : ''}! Agrega tu primera tarea`);
  }

  // =====================================================================
  // ---------- Goals: metas y desafíos, como un juego ----------
  // =====================================================================
  // Niveles con la secuencia del metamorfismo progrado: cada nivel, más presión y temperatura.
  const LEVELS = ['Arcilla', 'Lutita', 'Pizarra', 'Filita', 'Esquisto', 'Anfibolita', 'Gneis', 'Migmatita', 'Granulita'];
  const XP_PER_LEVEL = 150;
  const TITLE_SUG = ['Terminar el paper', 'Leer un libro', 'Correr 10 km', 'Ordenar la pieza', 'Aprender a cocinar 5 platos', 'Ahorrar para un viaje'];
  const PACT_SUG = {
    no: ['tomar Coca-Cola', 'ver series en la semana', 'usar redes sociales antes de las 12', 'comer dulces', 'pedir delivery'],
    si: ['levantarme a las 7', 'trabajar 30 minutos diarios en esto', 'caminar 20 minutos al día', 'acostarme antes de las 12'],
  };
  const DAY_OPTS = [7, 14, 21, 30, 60, 90];
  const daysBetween = (a, b) => Math.round((parseKey(b) - parseKey(a)) / 864e5);
  const addDaysKey = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dayKey(d); };
  const fmtDate = (k) => parseKey(k).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });

  function goalXp(g) {
    const steps = g.steps.filter((s) => s.done).length * 10;
    const pact = Object.values(g.checkins || {}).filter((v) => v === true).length * 5;
    const done = g.status === 'done' ? 50 + (g.doneOn && g.doneOn <= g.end ? 30 : 0) : 0;
    return steps + pact + done;
  }
  const totalXp = () => state.goals.reduce((s, g) => s + goalXp(g), 0);
  function levelInfo(xp) {
    const n = Math.min(LEVELS.length - 1, Math.floor(xp / XP_PER_LEVEL));
    const into = xp - n * XP_PER_LEVEL;
    return { n, name: LEVELS[n], next: LEVELS[n + 1] || null, into, need: XP_PER_LEVEL };
  }
  function pactStreak(g) {
    let s = 0, k = dayKey();
    if (g.checkins[k] === undefined) k = addDaysKey(k, -1); // hoy aún sin marcar no corta la racha
    while (g.checkins[k] === true) { s++; k = addDaysKey(k, -1); }
    return s;
  }
  const openGoalMenus = new Set();

  // ---------- Logros: se acumulan y se ven en tu perfil ----------
  function maxStreak(g) {
    const keys = Object.keys(g.checkins || {}).sort();
    let best = 0, cur = 0, prev = null;
    keys.forEach((k) => {
      if (g.checkins[k] === true) { cur = prev && addDaysKey(prev, 1) === k && cur ? cur + 1 : 1; best = Math.max(best, cur); }
      else cur = 0;
      prev = k;
    });
    return best;
  }
  const ACHIEVEMENTS = [
    { id: 'paso', name: 'Primer paso', desc: 'Completa un paso de una meta.', test: (G) => G.some((g) => g.steps.some((s) => s.done)) },
    { id: 'palabra', name: 'Palabra cumplida', desc: 'Cumple tu pacto un día.', test: (G) => G.some((g) => Object.values(g.checkins || {}).some((v) => v === true)) },
    { id: 'semana', name: 'Una semana firme', desc: 'Cumple tu pacto 7 días seguidos.', test: (G) => G.some((g) => maxStreak(g) >= 7) },
    { id: 'piedra', name: 'Constancia de piedra', desc: 'Cumple tu pacto 21 días seguidos.', test: (G) => G.some((g) => maxStreak(g) >= 21) },
    { id: 'meta1', name: 'Primera cumbre', desc: 'Logra tu primera meta.', test: (G) => G.some((g) => g.status === 'done') },
    { id: 'tiempo', name: 'Justo a tiempo', desc: 'Logra una meta dentro del plazo.', test: (G) => G.some((g) => g.status === 'done' && g.doneOn <= g.end) },
    { id: 'impecable', name: 'Impecable', desc: 'Logra una meta sin fallar el pacto (al menos 3 días registrados).', test: (G) => G.some((g) => { const v = Object.values(g.checkins || {}); return g.status === 'done' && v.length >= 3 && v.every((x) => x === true); }) },
    { id: 'fondista', name: 'Fondista', desc: 'Logra una meta de 30 días o más.', test: (G) => G.some((g) => g.status === 'done' && daysBetween(g.start, g.end) + 1 >= 30) },
    { id: 'cinco', name: 'Cordillera', desc: 'Logra 5 metas.', test: (G) => G.filter((g) => g.status === 'done').length >= 5 },
    { id: 'esquisto', name: 'Grado esquisto', desc: 'Llega al nivel Esquisto.', test: () => levelInfo(totalXp()).n >= 4 },
    { id: 'gneis', name: 'Grado gneis', desc: 'Llega al nivel Gneis.', test: () => levelInfo(totalXp()).n >= 6 },
    { id: 'granulita', name: 'Grado granulita', desc: 'Llega al nivel más alto.', test: () => levelInfo(totalXp()).n >= 8 },
  ];
  // revisa logros nuevos; los ya ganados no se pierden aunque borres una meta
  function checkAchievements() {
    state.achievements ||= {};
    const fresh = ACHIEVEMENTS.filter((a) => !state.achievements[a.id] && a.test(state.goals));
    fresh.forEach((a) => { state.achievements[a.id] = dayKey(); });
    if (fresh.length) { save(); setTimeout(() => toast(`¡Nuevo logro: ${fresh.map((a) => a.name).join(', ')}!`), 2400); }
    return fresh;
  }
  function openProfile() {
    const xp = totalXp(), L = levelInfo(xp), got = state.achievements || {};
    const done = state.goals.filter((g) => g.status === 'done').length;
    const best = Math.max(0, ...state.goals.map(maxStreak));
    const n = ACHIEVEMENTS.filter((a) => got[a.id]).length;
    $('#pf-body').innerHTML = `<div class="pf-head"><div class="pf-av">${esc((state.profile.name || '?').charAt(0).toUpperCase())}</div><div><h2>${esc(state.profile.name || 'Tu perfil')}</h2><span class="small muted">Nivel ${L.n + 1} · ${L.name} · ${xp} puntos</span></div></div>
      <div class="pf-stats"><div><b>${done}</b><span>metas logradas</span></div><div><b>${best}</b><span>mejor racha de pacto</span></div><div><b>${n}/${ACHIEVEMENTS.length}</b><span>logros</span></div></div>
      <h3 class="pf-sec">Logros</h3>
      <div class="ach-grid">${ACHIEVEMENTS.map((a) => `<div class="ach ${got[a.id] ? 'on' : ''}"><span class="ach-ic" aria-hidden="true">${got[a.id] ? '◆' : '◇'}</span><b>${esc(a.name)}</b><span>${got[a.id] ? `Ganado el ${fmtDate(got[a.id])}` : esc(a.desc)}</span></div>`).join('')}</div>
      <h3 class="pf-sec">Escala de niveles</h3>
      <ol class="lv-scale">${LEVELS.map((name, i) => `<li class="${i < L.n ? 'past' : i === L.n ? 'now' : ''}"><span>${name}</span><small>${i * XP_PER_LEVEL} pts</small></li>`).join('')}</ol>
      <p class="small muted" style="margin:14px 0 0">Más adelante podrás guardar tu perfil en una cuenta y compartir tus logros.</p>`;
    $('#profile-sheet').showModal();
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-act="profile"]')) openProfile(); });

  // ---------- pantalla ----------
  function renderGoals() {
    if (!$('#tab-goals')) return;
    checkAchievements();
    const xp = totalXp(), L = levelInfo(xp);
    const done = state.goals.filter((g) => g.status === 'done');
    const best = Math.max(0, ...state.goals.filter((g) => g.status === 'active').map(pactStreak));
    $('#level-card').innerHTML = `<div class="lv-top"><div><span class="small muted">Nivel ${L.n + 1}</span><h2>${L.name}</h2></div><div class="lv-xp"><b>${xp}</b><span class="small muted">puntos</span></div></div>
      <div class="lv-bar"><i style="width:${L.next ? L.into / L.need * 100 : 100}%"></i></div>
      <p class="small muted" style="margin:8px 0 0">${L.next ? `Te faltan ${L.need - L.into} puntos para subir a ${L.next}.` : 'Llegaste a granulita, el grado más alto. Ya fundiste la corteza inferior.'}</p>
      <div class="lv-stats"><span><b>${done.length}</b> ${done.length === 1 ? 'meta lograda' : 'metas logradas'}</span><span><b>${best}</b> ${best === 1 ? 'día' : 'días'} de pacto seguidos</span></div>
      <button class="btn ghost lv-profile" data-act="profile">Mi perfil y logros · ${ACHIEVEMENTS.filter((a) => (state.achievements || {})[a.id]).length}/${ACHIEVEMENTS.length}</button>`;
    const active = state.goals.filter((g) => g.status === 'active').sort((a, b) => a.end.localeCompare(b.end));
    $('#goals-active').innerHTML = active.length ? active.map(goalCard).join('') : `<div class="card goal-empty"><h3>Ponte un desafío</h3><p class="small muted">Elige una meta, un plazo y, si te atreves, un pacto: algo que harás o dejarás de hacer hasta lograrla. Cada paso suma puntos.</p></div>`;
    const finished = state.goals.filter((g) => g.status !== 'active').sort((a, b) => (b.doneOn || b.end).localeCompare(a.doneOn || a.end));
    $('#goals-done').innerHTML = finished.length ? `<div class="sec-title">Historial</div><div class="card goal-hist">${finished.map((g) => {
      const kept = Object.values(g.checkins || {}), pct = kept.length ? Math.round(kept.filter(Boolean).length / kept.length * 100) : null;
      const label = g.status === 'done' ? (g.doneOn <= g.end ? 'Lograda a tiempo' : `Lograda con ${daysBetween(g.end, g.doneOn)} días extra`) : 'Cerrada sin lograr';
      return `<div class="gh-row ${g.status}"><span class="gh-ic">${g.status === 'done' ? '★' : '·'}</span><div><b>${esc(g.title)}</b><span class="small muted">${label}${pct != null ? ` · pacto cumplido ${pct} %` : ''} · ${goalXp(g)} puntos</span></div></div>`;
    }).join('')}</div>` : '';
  }
  function goalCard(g) {
    const today = dayKey();
    const total = daysBetween(g.start, g.end) + 1, dayN = Math.min(total, daysBetween(g.start, today) + 1), left = daysBetween(today, g.end);
    const expired = left < 0;
    const stepsDone = g.steps.filter((s) => s.done).length;
    const prog = g.steps.length ? stepsDone / g.steps.length : Math.min(1, dayN / total);
    const ck = g.checkins[today];
    const streak = pactStreak(g);
    return `<div class="card goal ${expired ? 'expired' : ''}" data-goal="${g.id}">
      <div class="goal-head">
        <div class="goal-ring" style="--p:${prog}"><span>${Math.round(prog * 100)}%</span></div>
        <div class="goal-t"><h3>${esc(g.title)}</h3>
          <span class="small muted">${expired ? `Se acabó el plazo el ${fmtDate(g.end)}` : `Día ${dayN} de ${total} · ${left === 0 ? 'último día' : `quedan ${left} ${left === 1 ? 'día' : 'días'}`}`}</span></div>
        <button class="ghost-ic goal-menu" data-act="menu" aria-label="Opciones">⋯</button>
      </div>
      ${g.pact && g.pact.text ? `<div class="pact ${ck === true ? 'kept' : ck === false ? 'broken' : ''}">
        <div><span class="small muted">Tu pacto</span><b>${g.pact.type === 'no' ? 'No ' : ''}${esc(g.pact.text)}</b>${streak ? `<span class="small muted">${streak} ${streak === 1 ? 'día' : 'días'} seguidos</span>` : ''}</div>
        ${expired ? '' : ck === undefined ? `<div class="pact-q"><span class="small">¿Lo cumpliste hoy?</span><button class="btn small-btn" data-act="pact-yes">Sí</button><button class="btn ghost small-btn" data-act="pact-no">No</button></div>` : `<button class="pact-undo small" data-act="pact-undo">${ck ? 'Cumplido hoy ✓' : 'Hoy no se pudo'} · cambiar</button>`}
      </div>` : ''}
      ${g.steps.length ? `<ul class="goal-steps">${g.steps.map((s) => `<li class="${s.done ? 'done' : ''}"><button class="gs-check" data-act="step" data-s="${s.id}" aria-label="${s.done ? 'Marcar pendiente' : 'Marcar hecho'}">${s.done ? '✓' : ''}</button><span>${esc(s.title)}</span>${!s.done ? (s.taskId && state.tasks.some((t) => t.id === s.taskId && t.date === today) ? '<span class="small muted gs-today">en hoy</span>' : `<button class="gs-today-btn" data-act="today" data-s="${s.id}">Hacer hoy</button>`) : ''}</li>`).join('')}</ul>` : ''}
      ${g.reward ? `<p class="small muted goal-reward">Tu premio: ${esc(g.reward)}</p>` : ''}
      ${openGoalMenus.has(g.id) ? `<div class="goal-more"><button class="btn ghost" data-act="edit">Editar</button><button class="btn ghost" data-act="close">Cerrar sin lograr</button><button class="btn ghost danger-txt" data-act="delete">Borrar</button></div>` : ''}
      <div class="goal-actions">
        ${expired ? `<button class="btn ghost" data-act="extend">Darme 7 días más</button><button class="btn ghost" data-act="close">Cerrar meta</button>` : ''}
        <button class="btn" data-act="win">¡Lo logré!</button>
      </div>
    </div>`;
  }

  // ---------- acciones en las tarjetas ----------
  $('#goals-active').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const g = state.goals.find((x) => x.id === b.closest('[data-goal]').dataset.goal); if (!g) return;
    const act = b.dataset.act, today = dayKey(), snap = snapshot();
    if (act === 'pact-yes') { g.checkins[today] = true; save(); renderGoals(); toast(`+5 puntos. ¡Pacto cumplido, vas ${pactStreak(g)} ${pactStreak(g) === 1 ? 'día' : 'días'}!`, snap); }
    else if (act === 'pact-no') { g.checkins[today] = false; save(); renderGoals(); toast('Mañana es otro día. La racha vuelve a empezar.', snap); }
    else if (act === 'pact-undo') { delete g.checkins[today]; save(); renderGoals(); }
    else if (act === 'step') {
      const s = g.steps.find((x) => x.id === b.dataset.s); s.done = !s.done; s.doneOn = s.done ? today : null;
      const t = s.taskId && state.tasks.find((x) => x.id === s.taskId);
      if (t && t.done !== s.done) { t.done = s.done; t.doneOn = s.doneOn; }
      save(); renderGoals(); renderTasks();
      if (s.done) toast(g.steps.every((x) => x.done) ? '¡Todos los pasos listos! Toca "¡Lo logré!" para cerrarla' : `+10 puntos. ${praise()}`, snap);
    }
    else if (act === 'today') {
      const s = g.steps.find((x) => x.id === b.dataset.s);
      const t = { id: uid(), title: s.title, date: today, est: 30, done: false, doneOn: null, order: Math.max(0, ...state.tasks.filter((x) => x.date === today).map((x) => x.order || 0)) + 1, subs: [], focusMin: 0, project: null, recurId: null, goalRef: { g: g.id, s: s.id } };
      state.tasks.push(t); s.taskId = t.id;
      save(); renderGoals(); renderTasks(); renderCal();
      toast(`"${s.title}" quedó en tus tareas de hoy`, snap);
    }
    else if (act === 'win') winGoal(g, snap);
    else if (act === 'extend') { g.end = addDaysKey(today, 7); g.extended = (g.extended || 0) + 1; save(); renderGoals(); toast('Tienes 7 días más. ¡A darlo todo!', snap); }
    else if (act === 'close') { g.status = 'closed'; g.doneOn = today; save(); renderGoals(); toast('Meta cerrada. Lo que avanzaste igual suma.', snap); }
    else if (act === 'menu') { if (openGoalMenus.has(g.id)) openGoalMenus.delete(g.id); else openGoalMenus.add(g.id); renderGoals(); }
    else if (act === 'edit') { openGoalMenus.delete(g.id); openGoalWizard(g); }
    else if (act === 'delete') { openGoalMenus.delete(g.id); state.goals = state.goals.filter((x) => x !== g); save(); renderGoals(); toast('Meta borrada', snap); }
  });
  function winGoal(g, snap) {
    const before = levelInfo(totalXp());
    g.status = 'done'; g.doneOn = dayKey();
    g.steps.forEach((s) => { if (!s.done) { s.done = true; s.doneOn = g.doneOn; } });
    save();
    const fresh = checkAchievements();
    renderGoals();
    const after = levelInfo(totalXp());
    $('#gp-title').textContent = '¡Meta lograda!';
    $('#gp-text').textContent = `${g.title}${g.reward ? `. Ahora sí: ${g.reward}.` : '.'}`;
    $('#gp-xp').textContent = `${goalXp(g)} puntos con esta meta${after.n > before.n ? ` · ¡Subiste a ${after.name}!` : ''}${fresh.length ? ` · Nuevo logro: ${fresh.map((a) => a.name).join(', ')}` : ''}`;
    $('#goal-party').hidden = false;
    $('#gp-ok').focus();
    void snap;
  }
  $('#gp-ok').addEventListener('click', () => { $('#goal-party').hidden = true; });

  // completar la tarea en Tasks también completa el paso de la meta
  function syncGoalStep(t) {
    if (!t.goalRef) return;
    const g = state.goals.find((x) => x.id === t.goalRef.g); if (!g) return;
    const s = g.steps.find((x) => x.id === t.goalRef.s); if (!s) return;
    s.done = t.done; s.doneOn = t.done ? dayKey() : null;
  }

  // ---------- asistente de nueva meta ----------
  let gw = null;
  function openGoalWizard(edit) {
    gw = edit
      ? { step: 0, edit, title: edit.title, days: daysBetween(edit.start, edit.end) + 1, steps: edit.steps.map((s) => ({ ...s })), pactType: (edit.pact && edit.pact.type) || 'no', pact: (edit.pact && edit.pact.text) || '', reward: edit.reward || '' }
      : { step: 0, edit: null, title: '', days: 30, steps: [], pactType: 'no', pact: '', reward: '' };
    $('#gw-title').value = gw.title; $('#gw-pact').value = gw.pact; $('#gw-reward').value = gw.reward; $('#gw-days-n').value = '';
    renderGw();
    $('#goal-wiz').showModal();
    setTimeout(() => $('#gw-title').focus(), 60);
  }
  function renderGw() {
    $$('.gw-step').forEach((el) => el.classList.toggle('on', +el.dataset.s === gw.step));
    $('#gw-dots').innerHTML = [0, 1, 2, 3, 4].map((i) => `<i class="${i <= gw.step ? 'on' : ''}"></i>`).join('');
    $('#gw-back').style.visibility = gw.step ? 'visible' : 'hidden';
    $('#gw-next').textContent = gw.step === 4 ? (gw.edit ? 'Guardar' : '¡Acepto el desafío!') : (gw.step >= 2 && gw.step <= 4 ? 'Siguiente' : 'Siguiente');
    $('#gw-title-sug').innerHTML = TITLE_SUG.map((t) => `<button type="button" data-v="${esc(t)}">${esc(t)}</button>`).join('');
    $('#gw-days').innerHTML = DAY_OPTS.map((d) => `<button type="button" data-d="${d}" class="${d === gw.days ? 'on' : ''}">${d} días</button>`).join('');
    const start = gw.edit ? gw.edit.start : dayKey();
    $('#gw-end').textContent = `Termina el ${fmtDate(addDaysKey(start, gw.days - 1))}.`;
    $('#gw-steps').innerHTML = gw.steps.map((s, i) => `<div class="gw-step-row"><span>${i + 1}.</span><span>${esc(s.title)}</span><button type="button" data-rm="${i}" aria-label="Quitar">×</button></div>`).join('');
    $$('#gw-pact-type button').forEach((b) => b.classList.toggle('on', b.dataset.t === gw.pactType));
    $('#gw-pact').placeholder = gw.pactType === 'no' ? 'Ej. tomar Coca-Cola' : 'Ej. levantarme a las 7';
    $('#gw-pact-sug').innerHTML = PACT_SUG[gw.pactType].map((t) => `<button type="button" data-v="${esc(t)}">${esc(t)}</button>`).join('');
    if (gw.step === 4) {
      const p = $('#gw-pact').value.trim();
      $('#gw-summary').innerHTML = `<b>${esc($('#gw-title').value.trim())}</b><span>En ${gw.days} días${gw.steps.length ? `, en ${gw.steps.length} pasos` : ''}.</span>${p ? `<span>Pacto: ${gw.pactType === 'no' ? 'no ' : ''}${esc(p)}.</span>` : ''}`;
    }
  }
  $('#goal-new').addEventListener('click', () => openGoalWizard(null));
  $('#gw-title-sug').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) { $('#gw-title').value = b.dataset.v; } });
  $('#gw-days').addEventListener('click', (e) => { const b = e.target.closest('[data-d]'); if (b) { gw.days = +b.dataset.d; $('#gw-days-n').value = ''; renderGw(); } });
  $('#gw-days-n').addEventListener('input', (e) => { const n = Math.max(1, Math.min(365, +e.target.value || 0)); if (n) { gw.days = n; renderGw(); } });
  function addGwStep() { const v = $('#gw-step-new').value.trim(); if (!v) return; gw.steps.push({ id: uid(), title: v, done: false, doneOn: null }); $('#gw-step-new').value = ''; renderGw(); $('#gw-step-new').focus(); }
  $('#gw-step-add').addEventListener('click', addGwStep);
  $('#gw-step-new').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addGwStep(); } });
  $('#gw-steps').addEventListener('click', (e) => { const b = e.target.closest('[data-rm]'); if (b) { gw.steps.splice(+b.dataset.rm, 1); renderGw(); } });
  $('#gw-pact-type').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) { gw.pactType = b.dataset.t; renderGw(); } });
  $('#gw-pact-sug').addEventListener('click', (e) => { const b = e.target.closest('[data-v]'); if (b) $('#gw-pact').value = b.dataset.v; });
  $('#goal-wiz').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id !== 'gw-step-new' && e.target.tagName === 'INPUT') { e.preventDefault(); $('#gw-next').click(); } });
  $('#gw-back').addEventListener('click', () => { if (gw.step > 0) { gw.step--; renderGw(); } });
  $('#gw-next').addEventListener('click', () => {
    if (gw.step === 0 && !$('#gw-title').value.trim()) { $('#gw-title').focus(); return; }
    if (gw.step < 4) { gw.step++; renderGw(); return; }
    const snap = snapshot();
    const pact = $('#gw-pact').value.trim();
    const data = { title: $('#gw-title').value.trim(), steps: gw.steps, pact: pact ? { type: gw.pactType, text: gw.pactType === 'no' ? pact.replace(/^no\s+/i, '') : pact } : null, reward: $('#gw-reward').value.trim() };
    if (gw.edit) {
      Object.assign(gw.edit, data, { end: addDaysKey(gw.edit.start, gw.days - 1) });
    } else {
      state.goals.push({ id: uid(), ...data, start: dayKey(), end: addDaysKey(dayKey(), gw.days - 1), checkins: {}, status: 'active', created: Date.now() });
    }
    save(); $('#goal-wiz').close(); showTab('goals'); renderGoals();
    toast(gw.edit ? 'Meta actualizada' : `¡Desafío aceptado! Tienes ${gw.days} días.`, snap);
  });

  // ---------- Inicio ----------
  function renderAll() {
    renderCal(); renderTasks(); renderHabits(); renderFocus(); renderHealth(); renderGoals();
    if ($('#tab-summary').classList.contains('active')) renderSummary();
    if ($('#tab-report').classList.contains('active')) renderReport();
  }
  applyTheme();
  ensureRecurring([dayKey()]);
  renderAll();
  showTab('tasks');
  if (!state.profile.onboarded) openOnboarding(false);

  let lastDay = dayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    renderTimer();
    if (dayKey() !== lastDay) { if (selected === lastDay) selected = dayKey(); lastDay = dayKey(); ensureRecurring([dayKey()]); renderAll(); }
    else renderWorkday();
  });

  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
