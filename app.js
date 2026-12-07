// Día — app de salud y productividad (PWA). Datos guardados en localStorage.
(() => {
  'use strict';
  const KEY = 'dia-app-v1';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const CHECK_SVG = '<svg viewBox="0 0 24 24"><path d="M6 12.5l4 4 8-9"/></svg>';
  const CHEVRON = '<svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>';
  const TOMATO = '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M9.5 3h5"/></svg>';
  const EST_OPTIONS = [5, 10, 15, 20, 25, 30, 45, 60, 90, 120, 180];

  // ---------- Estado ----------
  const defaults = () => ({
    v: 2,
    tasks: [],     // {id, title, date, est, done, doneOn, order, subs:[{id,title,done}], focusMin}
    habits: [],    // {id, name, group, done: {'YYYY-MM-DD': true}}
    focus: {},     // {'YYYY-MM-DD': minutos}
    health: {},    // {'YYYY-MM-DD': {water, sleep, mood}}
    settings: { focusMin: 25, breakMin: 5, waterGoal: 8 },
    timer: null,
    focusTask: null,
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
    if (s.v !== 2) {
      // versión 1: tareas con "text" y "created"
      s.tasks = (s.tasks || []).map((t, i) => ({
        id: t.id || uid(), title: t.title || t.text || '', date: t.date || t.created || dayKey(),
        est: t.est || 25, done: !!t.done, doneOn: t.doneOn || null, order: t.order ?? i,
        subs: t.subs || [], focusMin: t.focusMin || 0,
      }));
      s.habits = (s.habits || []).map((h) => ({ ...h, group: h.group || 'morning' }));
      s.v = 2;
    }
    return s;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }

  // ---------- Utilidades ----------
  const z = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = (d) => { const x = new Date(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtMin = (m) => { m = Math.round(m); if (m < 60) return `${m} min`; const h = Math.floor(m / 60), r = m % 60; return r ? `${h} h ${r} min` : `${h} h`; };
  const DOW = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  const DOW_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
  const monthName = (d, opts) => opts ? d.toLocaleDateString('es-CL', opts) : `${d.toLocaleDateString('es-CL', { month: 'long' })} ${d.getFullYear()}`;

  let selected = dayKey();          // día seleccionado en Tasks
  let calMode = 'week';
  let calCursor = new Date();       // referencia para mover semana/mes
  let sumCursor = new Date();       // mes del resumen
  let sumSelected = dayKey();
  const openTasks = new Set();

  // ---------- Toast ----------
  const PRAISE = ['¡Bien hecho! ✨', '¡Una menos! Sigue así', 'Excelente trabajo 💪', '¡Vas muy bien!', 'Paso a paso se llega lejos', '¡Tarea cumplida!', 'Eso es constancia 👏', '¡Genial! Date un respiro si lo necesitas', 'Cada tarea cuenta 🌱', '¡Bien! Lo estás logrando'];
  let toastTimer = null;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('on'), 2200);
  }
  const praise = () => PRAISE[Math.floor(Math.random() * PRAISE.length)];

  // ---------- Navegación ----------
  const titles = { tasks: 'Tasks', focus: 'Focus', health: 'Health', summary: 'Summary' };
  function showTab(name) {
    $$('.tabbar button').forEach((x) => x.classList.toggle('on', x.dataset.tab === name));
    $$('.tab').forEach((t) => t.classList.toggle('active', t.id === 'tab-' + name));
    $('#title').textContent = titles[name];
    $('#btn-month').style.visibility = name === 'tasks' ? 'visible' : 'hidden';
    if (name === 'summary') renderSummary();
    if (name === 'focus') renderFocus();
    window.scrollTo(0, 0);
  }
  $$('.tabbar button').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));

  // Menú lateral
  const drawer = $('#drawer'), scrim = $('#scrim');
  const openDrawer = (on) => { drawer.classList.toggle('on', on); scrim.classList.toggle('on', on); drawer.setAttribute('aria-hidden', !on); };
  $('#btn-menu').addEventListener('click', () => openDrawer(true));
  scrim.addEventListener('click', () => openDrawer(false));
  $$('.drawer-nav button').forEach((b) => b.addEventListener('click', () => {
    openDrawer(false);
    const go = b.dataset.go;
    if (go === 'calendar') { showTab('tasks'); setCalMode('month'); }
    else if (go === 'habits') { showTab('tasks'); setTimeout(() => $('#habits-anchor').scrollIntoView({ behavior: 'smooth' }), 50); }
    else if (go === 'settings') openSettings();
    else showTab(go);
  }));
  // Deslizar desde el borde izquierdo abre el menú
  let edgeX = null;
  document.addEventListener('touchstart', (e) => { const t = e.touches[0]; edgeX = t.clientX < 22 ? t.clientX : null; }, { passive: true });
  document.addEventListener('touchmove', (e) => { if (edgeX !== null && e.touches[0].clientX - edgeX > 60) { openDrawer(true); edgeX = null; } }, { passive: true });

  // ---------- Calendario ----------
  const tasksOn = (k) => state.tasks.filter((t) => t.date === k);
  function setCalMode(m) {
    calMode = m; calCursor = parseKey(selected);
    $$('#cal-mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    renderCal();
  }
  $$('#cal-mode button').forEach((b) => b.addEventListener('click', () => setCalMode(b.dataset.mode)));
  $('#btn-month').addEventListener('click', () => setCalMode(calMode === 'week' ? 'month' : 'week'));
  $('#cal-prev').addEventListener('click', () => { calCursor = calMode === 'week' ? addDays(calCursor, -7) : new Date(calCursor.getFullYear(), calCursor.getMonth() - 1, 1); renderCal(); });
  $('#cal-next').addEventListener('click', () => { calCursor = calMode === 'week' ? addDays(calCursor, 7) : new Date(calCursor.getFullYear(), calCursor.getMonth() + 1, 1); renderCal(); });

  function selectDay(k) {
    selected = k; openTasks.clear();
    renderCal(); renderTasks(); renderHabits();
  }
  function renderCal() {
    const today = dayKey();
    const body = $('#cal-body');
    $('#month-label').textContent = monthName(parseKey(selected), { month: 'short', year: 'numeric' }).replace('.', '');
    if (calMode === 'week') {
      const mon = mondayOf(calCursor);
      const end = addDays(mon, 6);
      $('#cal-title').textContent = mon.getMonth() === end.getMonth()
        ? monthName(mon)
        : `${monthName(mon, { month: 'short' })} – ${monthName(end, { month: 'short', year: 'numeric' })}`.replace(/\./g, '');
      body.className = 'week';
      body.innerHTML = Array.from({ length: 7 }, (_, i) => {
        const d = addDays(mon, i), k = dayKey(d);
        const list = tasksOn(k), pend = list.filter((t) => !t.done).length;
        const label = list.length ? (pend ? `${pend} pend.` : '✓ listo') : '';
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

  // ---------- Tareas ----------
  $('#task-est').innerHTML = EST_OPTIONS.map((m) => `<option value="${m}" ${m === 25 ? 'selected' : ''}>${m < 60 ? m + ' min' : m / 60 + ' h'}</option>`).join('');
  $('#task-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#task-input').value.trim();
    if (!v) return;
    const day = dayTasks();
    const maxOrder = day.reduce((m, t) => Math.max(m, t.order), -1);
    state.tasks.push({ id: uid(), title: v, date: selected, est: Number($('#task-est').value), done: false, doneOn: null, order: maxOrder + 1, subs: [], focusMin: 0 });
    $('#task-input').value = '';
    save(); renderTasks(); renderCal();
  });

  // En el día de hoy también se muestran las tareas pendientes de días anteriores
  function dayTasks() {
    const today = dayKey();
    return state.tasks.filter((t) => t.date === selected || (selected === today && !t.done && t.date < today));
  }
  function dayTasksSorted() {
    const list = dayTasks();
    const pend = list.filter((t) => !t.done).sort((a, b) => a.order - b.order);
    const done = list.filter((t) => t.done).sort((a, b) => a.order - b.order);
    return [...pend, ...done];
  }

  function renderTasks() {
    const d = parseKey(selected), today = dayKey();
    const rel = selected === today ? 'Hoy' : selected === dayKey(addDays(new Date(), 1)) ? 'Mañana' : selected === dayKey(addDays(new Date(), -1)) ? 'Ayer' : '';
    $('#day-title').textContent = (rel ? rel + ', ' : '') + d.toLocaleDateString('es-CL', { weekday: rel ? undefined : 'long', day: 'numeric', month: 'long' });
    const list = dayTasksSorted();
    const pend = list.filter((t) => !t.done);
    const totalEst = list.reduce((s, t) => s + t.est, 0);
    const pendEst = pend.reduce((s, t) => s + t.est, 0);
    $('#day-sub').textContent = list.length ? `${list.length - pend.length} de ${list.length} completadas · total estimado ${fmtMin(totalEst)}` : 'Sin tareas para este día';
    $('#day-est').textContent = pend.length ? `≈ ${fmtMin(pendEst)} restantes` : (list.length ? '¡Día completo!' : '—');
    $('#day-est').className = 'chip ' + (pend.length ? 'dark' : 'sea');
    $('#drag-hint').style.display = pend.length > 1 ? 'block' : 'none';

    const ul = $('#task-list');
    if (!list.length) { ul.innerHTML = '<li class="empty">Agrega tu primera tarea. La primera de la lista es la de mayor prioridad.</li>'; return; }
    ul.innerHTML = '';
    list.forEach((t) => {
      const li = document.createElement('li');
      li.className = 'task' + (t.done ? ' done' : '') + (openTasks.has(t.id) ? ' open' : '');
      li.dataset.id = t.id;
      const subsDone = t.subs.filter((s) => s.done).length;
      const prio = t.done ? '' : pend.indexOf(t) + 1;
      li.innerHTML = `
        <div class="task-main">
          <span class="prio">${prio}</span>
          <button class="check ${t.done ? 'on' : ''}" aria-label="Completar">${CHECK_SVG}</button>
          <div class="task-body">
            <div class="task-title">${esc(t.title)}</div>
            <div class="task-meta">
              <span class="tag">${fmtMin(t.est)}</span>
              ${t.subs.length ? `<span class="tag harbor">${subsDone}/${t.subs.length} subtareas</span>` : ''}
              ${t.focusMin ? `<span class="tag sea">🍅 ${fmtMin(t.focusMin)}</span>` : ''}
              ${!t.done && t.date < today ? '<span class="tag" style="color:#E0A39B">atrasada</span>' : ''}
            </div>
          </div>
          <button class="more" aria-label="Opciones">${CHEVRON}</button>
        </div>
        <div class="task-panel">
          <ul class="subs">${t.subs.map((s) => `
            <li class="sub ${s.done ? 'done' : ''}" data-sid="${s.id}">
              <button class="check ${s.done ? 'on' : ''}" aria-label="Completar subtarea">${CHECK_SVG}</button>
              <span>${esc(s.title)}</span><button class="del" aria-label="Borrar subtarea">×</button>
            </li>`).join('')}</ul>
          <form class="sub-form"><input placeholder="Agregar subtarea…" maxlength="100"><button type="submit" aria-label="Agregar subtarea">+</button></form>
          <div class="panel-actions">
            ${t.done ? '' : `<button class="pomo-btn">${TOMATO} Hacer pomodoro para esta tarea</button>`}
            <select class="est-edit" aria-label="Tiempo estimado">${EST_OPTIONS.map((m) => `<option value="${m}" ${m === t.est ? 'selected' : ''}>${m < 60 ? m + ' min' : m / 60 + ' h'}</option>`).join('')}</select>
            <input type="date" class="date-edit" value="${t.date}" aria-label="Mover a otro día">
            <button class="mini danger del-task">Borrar</button>
          </div>
        </div>`;
      // completar
      $('.task-main > .check', li).onclick = (e) => { e.stopPropagation(); toggleTask(t, li); };
      $('.more', li).onclick = (e) => { e.stopPropagation(); toggleOpen(t.id, li); };
      $('.task-body', li).onclick = () => { if (!li.classList.contains('dragging')) toggleOpen(t.id, li); };
      // subtareas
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
        const inp = $('input', e.target); const v = inp.value.trim();
        if (!v) return;
        t.subs.push({ id: uid(), title: v, done: false }); save(); renderTasks();
        setTimeout(() => { const f = $(`[data-id="${t.id}"] .sub-form input`); if (f) f.focus(); }, 0);
      };
      const pb = $('.pomo-btn', li);
      if (pb) pb.onclick = () => startPomodoroFor(t);
      $('.est-edit', li).onchange = (e) => { t.est = Number(e.target.value); save(); renderTasks(); };
      $('.date-edit', li).onchange = (e) => {
        if (!e.target.value) return;
        t.date = e.target.value; save(); renderTasks(); renderCal();
        toast('Tarea movida al ' + parseKey(t.date).toLocaleDateString('es-CL', { day: 'numeric', month: 'long' }));
      };
      $('.del-task', li).onclick = () => {
        if (confirm(`¿Borrar "${t.title}"?`)) { state.tasks = state.tasks.filter((x) => x !== t); if (state.focusTask === t.id) state.focusTask = null; save(); renderTasks(); renderCal(); }
      };
      if (!t.done) enableDrag(li);
      ul.appendChild(li);
    });
  }
  function toggleOpen(id, li) {
    if (openTasks.has(id)) openTasks.delete(id); else openTasks.add(id);
    li.classList.toggle('open');
  }
  function toggleTask(t) {
    t.done = !t.done;
    t.doneOn = t.done ? dayKey() : null;
    save();
    if (t.done) {
      const left = tasksOn(t.date).filter((x) => !x.done).length;
      toast(left === 0 ? '¡Terminaste todo! 🎉 Excelente día' : praise());
    }
    renderTasks(); renderCal();
  }

  // ---------- Arrastrar para ordenar (mantener presionado) ----------
  function enableDrag(li) {
    let timer = null, active = false, startY = 0, startX = 0, startTop = 0;
    const ul = $('#task-list');
    const begin = (y) => {
      active = true;
      startY = y; startTop = li.offsetTop;
      li.classList.add('dragging', 'lifting');
      if (navigator.vibrate) navigator.vibrate(15);
    };
    const move = (y) => {
      li.style.transform = `translateY(${(y - startY) - (li.offsetTop - startTop)}px) scale(1.02)`;
      const siblings = $$('.task:not(.done):not(.dragging)', ul);
      const r = li.getBoundingClientRect(); const mid = r.top + r.height / 2;
      for (const s of siblings) {
        const sr = s.getBoundingClientRect(); const smid = sr.top + sr.height / 2;
        const before = s.compareDocumentPosition(li) & Node.DOCUMENT_POSITION_FOLLOWING; // s está antes de li
        if (before && mid < smid) { ul.insertBefore(li, s); break; }
        if (!before && mid > smid) { ul.insertBefore(li, s.nextSibling); }
      }
      li.style.transform = `translateY(${(y - startY) - (li.offsetTop - startTop)}px) scale(1.02)`;
    };
    const end = () => {
      clearTimeout(timer);
      if (!active) return;
      active = false;
      li.classList.remove('dragging', 'lifting');
      li.style.transform = '';
      // guardar nuevo orden
      $$('.task:not(.done)', ul).forEach((el, i) => { const t = state.tasks.find((x) => x.id === el.dataset.id); if (t) t.order = i; });
      save();
      setTimeout(renderTasks, 0);
    };
    const isControl = (el) => el.closest('button, input, select, form, .task-panel');
    // táctil
    li.addEventListener('touchstart', (e) => {
      if (isControl(e.target)) return;
      const t = e.touches[0]; startX = t.clientX; startY = t.clientY;
      timer = setTimeout(() => begin(startY), 380);
    }, { passive: true });
    li.addEventListener('touchmove', (e) => {
      const t = e.touches[0];
      if (!active) { if (Math.abs(t.clientY - startY) > 8 || Math.abs(t.clientX - startX) > 8) clearTimeout(timer); return; }
      e.preventDefault();
      move(t.clientY);
      autoScroll(t.clientY);
    }, { passive: false });
    li.addEventListener('touchend', end);
    li.addEventListener('touchcancel', end);
    li.addEventListener('contextmenu', (e) => { if (active) e.preventDefault(); });
    // mouse (computador)
    li.addEventListener('mousedown', (e) => {
      if (isControl(e.target) || e.button !== 0) return;
      startX = e.clientX; startY = e.clientY;
      timer = setTimeout(() => begin(startY), 300);
      const mm = (ev) => { if (!active) { if (Math.abs(ev.clientY - startY) > 6) clearTimeout(timer); return; } ev.preventDefault(); move(ev.clientY); };
      const mu = () => { document.removeEventListener('mousemove', mm); document.removeEventListener('mouseup', mu); end(); };
      document.addEventListener('mousemove', mm);
      document.addEventListener('mouseup', mu);
    });
  }
  function autoScroll(y) {
    const edge = 80;
    if (y < edge) window.scrollBy(0, -8);
    else if (y > window.innerHeight - edge - 90) window.scrollBy(0, 8);
  }

  // ---------- Hábitos ----------
  const GROUPS = { morning: 'Mañana', afternoon: 'Tarde', evening: 'Noche' };
  const GROUP_IC = { morning: '☀︎', afternoon: '◐', evening: '☾' };
  $('#habit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const v = $('#habit-input').value.trim();
    if (!v) return;
    state.habits.push({ id: uid(), name: v, group: $('#habit-group').value, done: {} });
    $('#habit-input').value = '';
    save(); renderHabits();
  });
  function streak(h) {
    let n = 0; let d = new Date();
    if (!h.done[dayKey(d)]) d = addDays(d, -1);
    while (h.done[dayKey(d)]) { n++; d = addDays(d, -1); }
    return n;
  }
  function renderHabits() {
    const wrap = $('#habit-groups');
    const today = dayKey();
    const future = selected > today;
    const doneCount = state.habits.filter((h) => h.done[selected]).length;
    $('#habit-count').textContent = state.habits.length ? `${doneCount}/${state.habits.length}` : '';
    if (!state.habits.length) { wrap.innerHTML = '<div class="empty">Agrega hábitos que quieras repetir. Se reinician cada día y llevan tu racha.</div>'; return; }
    wrap.innerHTML = '';
    Object.keys(GROUPS).forEach((g) => {
      const hs = state.habits.filter((h) => h.group === g);
      if (!hs.length) return;
      const box = document.createElement('div');
      box.className = 'hgroup';
      box.innerHTML = `<div class="hgroup-head">${GROUP_IC[g]} ${GROUPS[g]}<span>${hs.filter((h) => h.done[selected]).length}/${hs.length}</span></div>`;
      hs.forEach((h) => {
        const on = !!h.done[selected];
        const days = Array.from({ length: 14 }, (_, i) => dayKey(addDays(parseKey(selected), i - 13)));
        const row = document.createElement('div');
        row.className = 'habit';
        row.innerHTML = `
          <div class="habit-ic">${esc(h.name.trim()[0] || '•').toUpperCase()}</div>
          <div class="habit-body">
            <div class="habit-name">${esc(h.name)}</div>
            <div class="habit-meta">Cada día · racha ${streak(h)}</div>
            <div class="dots">${days.map((k) => `<i class="${h.done[k] ? 'on' : ''} ${k === selected ? 'today' : ''}"></i>`).join('')}</div>
          </div>
          <button class="del" aria-label="Borrar hábito">×</button>
          <button class="check hcheck ${on ? 'on' : ''}" ${future ? 'disabled style="opacity:.35"' : ''} aria-label="Marcar hábito">${CHECK_SVG}</button>`;
        $('.hcheck', row).onclick = () => {
          if (future) return;
          if (on) delete h.done[selected]; else { h.done[selected] = true; const s = streak(h); toast(s > 1 && selected === today ? `🔥 Racha de ${s} días` : praise()); }
          save(); renderHabits();
        };
        $('.del', row).onclick = () => { if (confirm(`¿Borrar el hábito "${h.name}" y su historial?`)) { state.habits = state.habits.filter((x) => x !== h); save(); renderHabits(); } };
        box.appendChild(row);
      });
      wrap.appendChild(box);
    });
  }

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
    if (t.running) { t.remaining = remainingMs(); t.running = false; } else { t.endsAt = Date.now() + t.remaining; t.running = true; }
    save(); renderTimer();
  });
  $('#timer-reset').addEventListener('click', () => setMode(timer().mode));
  $('#focus-pick').addEventListener('change', (e) => { state.focusTask = e.target.value || null; save(); renderFocus(); });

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
      toast('¡Pomodoro completo! Toma un descanso ☕');
    } else {
      state.timer = { mode: 'focus', running: false, remaining: durationOf('focus'), endsAt: 0 };
      toast('Descanso terminado. ¡A seguir!');
    }
    save(); renderFocus(); renderTasks();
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
    document.title = timer().running ? `${$('#timer').textContent} · Día` : 'Día — Salud y productividad';
    clearInterval(tick);
    if (timer().running) tick = setInterval(renderTimer, 500);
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
    const pending = state.tasks.filter((t) => !t.done && t.date <= today).sort((a, b) => (a.date === b.date ? a.order - b.order : a.date < b.date ? 1 : -1));
    const cur = state.tasks.find((t) => t.id === state.focusTask);
    $('#focus-pick').innerHTML = '<option value="">Sin tarea</option>' + pending.map((t) => `<option value="${t.id}" ${t.id === state.focusTask ? 'selected' : ''}>${esc(t.title)}</option>`).join('');
    $('#focus-task').innerHTML = cur ? `Trabajando en <b>${esc(cur.title)}</b>${cur.focusMin ? ` · ${fmtMin(cur.focusMin)} de foco` : ''}` : 'Elige una tarea abajo o desde la pestaña Tasks';
    const m = state.focus[today] || 0;
    $('#focus-today').textContent = 'Hoy ' + fmtMin(m);
    bars('#focus-bars', (k) => state.focus[k] || 0, (v) => (v ? v : ''));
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
  // Puntaje del día: tareas completadas, hábitos cumplidos y minutos de foco
  function dayScore(k) {
    const ts = tasksOn(k);
    const hs = state.habits;
    const parts = [];
    if (ts.length) parts.push(ts.filter((t) => t.done).length / ts.length);
    if (hs.length) parts.push(hs.filter((h) => h.done[k]).length / hs.length);
    const f = state.focus[k] || 0;
    if (f) parts.push(Math.min(1, f / 100));
    if (!parts.length) return { level: 0, any: false };
    const avg = parts.reduce((a, b) => a + b, 0) / parts.length;
    const level = avg === 0 ? 0 : avg < 0.34 ? 1 : avg < 0.67 ? 2 : avg < 1 ? 3 : 4;
    return { level, any: true, avg };
  }
  $('#sum-prev').addEventListener('click', () => { sumCursor = new Date(sumCursor.getFullYear(), sumCursor.getMonth() - 1, 1); renderSummary(); });
  $('#sum-next').addEventListener('click', () => { sumCursor = new Date(sumCursor.getFullYear(), sumCursor.getMonth() + 1, 1); renderSummary(); });
  function renderSummary() {
    const today = dayKey();
    const first = new Date(sumCursor.getFullYear(), sumCursor.getMonth(), 1);
    const nDays = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    $('#sum-title').textContent = monthName(first);
    const offset = (first.getDay() + 6) % 7;
    let html = '<span class="blank"></span>'.repeat(offset);
    let tasksDone = 0, focusMin = 0, activeDays = 0;
    for (let i = 1; i <= nDays; i++) {
      const k = dayKey(new Date(first.getFullYear(), first.getMonth(), i));
      const future = k > today;
      const sc = dayScore(k);
      if (!future && sc.any && sc.level > 0) activeDays++;
      tasksDone += tasksOn(k).filter((t) => t.done).length;
      focusMin += state.focus[k] || 0;
      html += `<button class="${future ? 'future' : 'l' + sc.level} ${k === today ? 'today' : ''} ${k === sumSelected ? 'sel' : ''}" data-k="${k}">${i}</button>`;
    }
    $('#heat').innerHTML = html;
    $$('#heat button').forEach((b) => b.addEventListener('click', () => { sumSelected = b.dataset.k; renderSummary(); }));
    $('#month-stats').innerHTML = `
      <div class="stat"><b>${tasksDone}</b><span>tareas hechas</span></div>
      <div class="stat"><b>${fmtMin(focusMin)}</b><span>de foco</span></div>
      <div class="stat"><b>${activeDays}</b><span>días activos</span></div>`;
    renderDayDetail(sumSelected);
  }
  function renderDayDetail(k) {
    const d = parseKey(k);
    const ts = tasksOn(k).sort((a, b) => a.order - b.order);
    const hs = state.habits;
    const h = state.health[k] || {};
    const sc = dayScore(k);
    $('#day-detail').innerHTML = `
      <div class="card-head"><h3>${d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
        <span class="chip ${sc.level >= 3 ? 'sea' : ''}">${sc.any ? Math.round(sc.avg * 100) + '%' : 'Sin datos'}</span></div>
      <div class="detail-grid">
        <div><b>${ts.filter((t) => t.done).length}/${ts.length}</b><span>tareas</span></div>
        <div><b>${hs.filter((x) => x.done[k]).length}/${hs.length}</b><span>hábitos</span></div>
        <div><b>${fmtMin(state.focus[k] || 0)}</b><span>de foco</span></div>
        <div><b>${h.water || 0} 💧 · ${h.sleep != null ? h.sleep + ' h' : '—'} · ${h.mood ? moodEmoji[h.mood] : '—'}</b><span>agua · sueño · ánimo</span></div>
      </div>
      ${ts.length ? `<ul class="detail-list">${ts.map((t) => `<li class="${t.done ? 'done' : ''}">${t.done ? '✓' : '○'} ${esc(t.title)}</li>`).join('')}</ul>` : ''}`;
  }

  // ---------- Ajustes y respaldo ----------
  const dlg = $('#settings');
  function openSettings() {
    $('#set-focus').value = state.settings.focusMin;
    $('#set-break').value = state.settings.breakMin;
    $('#set-water').value = state.settings.waterGoal;
    dlg.showModal();
  }
  dlg.addEventListener('close', () => {
    const clamp = (v, lo, hi, d) => { v = parseInt(v, 10); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
    const s = state.settings, old = { ...s };
    s.focusMin = clamp($('#set-focus').value, 1, 120, s.focusMin);
    s.breakMin = clamp($('#set-break').value, 1, 60, s.breakMin);
    s.waterGoal = clamp($('#set-water').value, 1, 20, s.waterGoal);
    if ((old.focusMin !== s.focusMin || old.breakMin !== s.breakMin) && !timer().running) setMode(timer().mode);
    save(); renderAll();
  });
  $('#export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `dia-respaldo-${dayKey()}.json`; a.click();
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

  // ---------- Inicio ----------
  function renderAll() { renderCal(); renderTasks(); renderHabits(); renderFocus(); renderHealth(); }
  renderAll();
  showTab('tasks');

  // Al volver a la app o al cambiar de día, refrescar
  let lastDay = dayKey();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    renderTimer();
    if (dayKey() !== lastDay) { if (selected === lastDay) selected = dayKey(); lastDay = dayKey(); renderAll(); }
  });

  if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
})();
