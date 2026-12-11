/* GCSE Mock Revision Planner
   Plain HTML/CSS/JavaScript. Saves to this browser's local storage.
   To change the STARTING plan, edit section 1 below, upload the file, then use "Reset"
   in the app (Reset replaces saved progress – export a backup first). */
(function () {
  'use strict';

  /* =========================================================
     1. STARTING DATA – safe to edit
     ========================================================= */
  var STORAGE_KEY = 'gcseMockPlanner.v1';
  var SCHEMA_VERSION = 1;

  // Relative weights used by "Set targets from priorities"
  var PRIORITIES = {
    high:     { label: 'Higher',   weight: 17 },
    standard: { label: 'Standard', weight: 12 },
    lower:    { label: 'Lower',    weight: 8 },
    limited:  { label: 'Limited',  weight: 4 }
  };

  var DEFAULT_SETTINGS = {
    startDate: '2026-12-18',
    endDate: '2027-01-10',
    examStart: '2027-01-11',
    examEnd: '2027-01-22',
    newDayHours: 2
  };

  var DEFAULT_DAY_HOURS = {
    '2026-12-18': 3, '2026-12-19': 5, '2026-12-20': 5, '2026-12-21': 0,
    '2026-12-22': 6, '2026-12-23': 5, '2026-12-24': 3, '2026-12-25': 0,
    '2026-12-26': 0, '2026-12-27': 5, '2026-12-28': 5, '2026-12-29': 5,
    '2026-12-30': 5, '2026-12-31': 3, '2027-01-01': 2, '2027-01-02': 5,
    '2027-01-03': 5, '2027-01-04': 6, '2027-01-05': 6, '2027-01-06': 7,
    '2027-01-07': 7, '2027-01-08': 3, '2027-01-09': 3, '2027-01-10': 4
  };
  var PROTECTED_FREE_DAYS = ['2026-12-21', '2026-12-25', '2026-12-26'];
  var DEFAULT_DAY_NOTES = { '2027-01-01': 'Optional revision day' };

  // target = starting planned hours for the subject (total 98)
  var DEFAULT_SUBJECTS = [
    { id: 'chemistry',     name: 'Chemistry',                 board: 'AQA',             color: '#c25a12', priority: 'high',     target: 17 },
    { id: 'physics',       name: 'Physics',                   board: 'AQA',             color: '#c93a32', priority: 'high',     target: 17 },
    { id: 'maths',         name: 'Mathematics',               board: 'Edexcel',         color: '#2a62c9', priority: 'standard', target: 12 },
    { id: 'geography',     name: 'Geography',                 board: 'Edexcel',         color: '#178591', priority: 'standard', target: 12, sections: ['Physical', 'Human'] },
    { id: 'eng-lit',       name: 'English Literature',        board: 'Cambridge iGCSE', color: '#b8357f', priority: 'standard', target: 12 },
    { id: 'biology',       name: 'Biology',                   board: 'AQA',             color: '#24864c', priority: 'lower',    target: 8 },
    { id: 'eng-lang',      name: 'English Language Paper 1',  board: 'Cambridge iGCSE', color: '#7b4fc9', priority: 'lower',    target: 8 },
    { id: 'dance',         name: 'Dance Theory',              board: 'AQA',             color: '#d9a514', priority: 'lower',    target: 8 },
    { id: 'further-maths', name: 'Further Mathematics',       board: 'AQA',             color: '#55708c', priority: 'limited',  target: 4 }
  ];

  // [subjectId, task text, optional section]
  var DEFAULT_TASKS = [
    ['eng-lit', 'Antony and Cleopatra: essay-plan flashcards covering three characters'],
    ['eng-lit', 'Pride and Prejudice: essay-plan flashcards covering three characters'],
    ['eng-lit', 'Pride and Prejudice: essay-plan flashcards covering one theme'],
    ['eng-lit', 'Learn and review flashcards'],
    ['biology', "Convert Olivia's notes into flashcards using Quizlet AI"],
    ['biology', 'Complete Quizlet tests'],
    ['biology', 'Rewrite mind maps'],
    ['biology', 'Complete practice questions'],
    ['chemistry', "Convert Olivia's notes into flashcards using Quizlet AI"],
    ['chemistry', 'Complete Quizlet tests'],
    ['chemistry', 'Rewrite mind maps'],
    ['chemistry', 'Complete practice questions'],
    ['physics', "Review existing flashcards using Quizlet's test feature"],
    ['physics', 'Rewrite mind maps'],
    ['physics', 'Complete practice papers'],
    ['physics', 'Develop concrete examples for six-mark questions'],
    ['dance', 'Review Year 10 work'],
    ['dance', 'Print new Year 11 material'],
    ['dance', 'Create Section A flashcards covering physical aspects']
  ];

  var DURATIONS = [30, 45, 60, 75, 90, 105, 120];
  var VIEWS = ['calendar', 'tasks', 'progress', 'exams'];

  /* =========================================================
     2. HELPERS
     ========================================================= */
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function toKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseKey(k) { var p = String(k).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function isValidKey(k) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(k))) return false;
    var d = parseKey(k); return !isNaN(d.getTime()) && toKey(d) === k;
  }
  function addDays(k, n) { var d = parseKey(k); d.setDate(d.getDate() + n); return toKey(d); }
  function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }
  function todayKey() { return toKey(new Date()); }
  function rangeKeys(start, end) {
    var out = []; if (!isValidKey(start) || !isValidKey(end) || end < start) return out;
    var k = start, guard = 0;
    while (k <= end && guard < 400) { out.push(k); k = addDays(k, 1); guard++; }
    return out;
  }
  function fmtDay(k, opts) { return parseKey(k).toLocaleDateString('en-GB', opts || { weekday: 'short', day: 'numeric', month: 'short' }); }
  function fmtH(min) { var h = Math.round((min / 60) * 100) / 100; return h + 'h'; }
  function fmtDur(min) {
    var h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + ' min';
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  }
  function num(v, min, max, fb) {
    var n = parseFloat(v); if (!isFinite(n)) return fb;
    return Math.min(max, Math.max(min, n));
  }
  function sum(arr, fn) { var t = 0; for (var i = 0; i < arr.length; i++) t += fn(arr[i]); return t; }
  function textOn(hex) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    if (!m) return '#ffffff';
    var c = [m[1], m[2], m[3]].map(function (x) {
      var v = parseInt(x, 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    return L > 0.35 ? '#1a1a1a' : '#ffffff';
  }
  function randomColor() {
    var palette = ['#6d4c41', '#00897b', '#5e35b1', '#ad1457', '#3949ab', '#7cb342', '#f4511e', '#546e7a'];
    return palette[Math.floor(Math.random() * palette.length)];
  }
  function weekStart(k) { var d = parseKey(k); return addDays(k, -((d.getDay() + 6) % 7)); }

  /* =========================================================
     3. STATE, SAVE, LOAD
     ========================================================= */
  var state;

  function buildDefaultState() {
    var s = {
      version: SCHEMA_VERSION,
      settings: Object.assign({}, DEFAULT_SETTINGS),
      subjects: DEFAULT_SUBJECTS.map(function (x) {
        var c = Object.assign({}, x); if (x.sections) c.sections = x.sections.slice(); return c;
      }),
      tasks: DEFAULT_TASKS.map(function (t) {
        return { id: uid(), subjectId: t[0], text: t[1], section: t[2] || '', done: false };
      }),
      days: {}, blocks: [], exams: [],
      ui: { view: 'calendar', hidePast: false, hideDoneTasks: false }
    };
    rangeKeys(s.settings.startDate, s.settings.endDate).forEach(function (k) {
      var locked = PROTECTED_FREE_DAYS.indexOf(k) !== -1;
      s.days[k] = { target: locked ? 0 : (DEFAULT_DAY_HOURS[k] || 0), locked: locked, note: DEFAULT_DAY_NOTES[k] || '' };
    });
    generatePlan(s);
    return s;
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.subjects) || !Array.isArray(raw.tasks) ||
        !Array.isArray(raw.blocks) || !raw.days || typeof raw.days !== 'object') {
      throw new Error('This file does not look like a planner backup.');
    }
    var s = { version: SCHEMA_VERSION };
    s.settings = Object.assign({}, DEFAULT_SETTINGS, raw.settings || {});
    ['startDate', 'endDate', 'examStart', 'examEnd'].forEach(function (f) {
      if (!isValidKey(s.settings[f])) s.settings[f] = DEFAULT_SETTINGS[f];
    });
    if (s.settings.endDate < s.settings.startDate) s.settings.endDate = s.settings.startDate;
    s.settings.newDayHours = num(s.settings.newDayHours, 0, 16, 2);
    s.subjects = raw.subjects.filter(function (x) { return x && x.id; }).map(function (x) {
      var o = {
        id: String(x.id), name: String(x.name || 'Subject'), board: String(x.board || ''),
        color: /^#[0-9a-f]{6}$/i.test(x.color) ? x.color : '#888888',
        priority: PRIORITIES[x.priority] ? x.priority : 'standard',
        target: num(x.target, 0, 1000, 0)
      };
      if (Array.isArray(x.sections) && x.sections.length) o.sections = x.sections.map(String);
      return o;
    });
    if (!s.subjects.length) throw new Error('The backup has no subjects.');
    var ids = {}; s.subjects.forEach(function (x) { ids[x.id] = true; });
    s.tasks = raw.tasks.filter(function (t) { return t && ids[t.subjectId]; }).map(function (t) {
      return { id: String(t.id || uid()), subjectId: t.subjectId, text: String(t.text || ''), section: String(t.section || ''), done: !!t.done };
    });
    var tids = {}; s.tasks.forEach(function (t) { tids[t.id] = true; });
    s.days = {};
    Object.keys(raw.days).forEach(function (k) {
      var d = raw.days[k];
      if (isValidKey(k) && d && typeof d === 'object') {
        s.days[k] = { target: d.locked ? 0 : num(d.target, 0, 16, 0), locked: !!d.locked, note: String(d.note || '') };
      }
    });
    s.blocks = raw.blocks.filter(function (b) { return b && ids[b.subjectId] && isValidKey(b.date); }).map(function (b) {
      return { id: String(b.id || uid()), date: b.date, subjectId: b.subjectId, taskId: tids[b.taskId] ? b.taskId : '',
        minutes: Math.round(num(b.minutes, 5, 480, 60)), done: !!b.done, note: String(b.note || '') };
    });
    s.exams = (Array.isArray(raw.exams) ? raw.exams : []).filter(function (e) { return e && isValidKey(e.date); }).map(function (e) {
      return { id: String(e.id || uid()), date: e.date, time: String(e.time || ''), subjectId: ids[e.subjectId] ? e.subjectId : '',
        paper: String(e.paper || ''), duration: Math.round(num(e.duration, 0, 600, 0)), notes: String(e.notes || '') };
    });
    var u = raw.ui || {};
    s.ui = { view: VIEWS.indexOf(u.view) !== -1 ? u.view : 'calendar', hidePast: !!u.hidePast, hideDoneTasks: !!u.hideDoneTasks };
    ensureDays(s);
    return s;
  }

  function ensureDays(s) {
    rangeKeys(s.settings.startDate, s.settings.endDate).forEach(function (k) {
      if (!s.days[k]) s.days[k] = { target: 0, locked: false, note: '' };
    });
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (raw) {
      try { state = normalize(JSON.parse(raw)); return; }
      catch (e) { toast('Saved data could not be read, so the starting plan was loaded.'); }
    }
    state = buildDefaultState();
    save(true);
  }

  function save(quiet) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      var t = new Date();
      document.getElementById('save-status').textContent = 'Saved ✓ ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
    } catch (e) {
      document.getElementById('save-status').textContent = 'Not saved';
      if (!quiet) toast('Could not save in this browser. Please use Export backup.');
    }
  }

  function commit(rerender) { save(); if (rerender !== false) render(); }

  /* =========================================================
     4. LOOKUPS & CALCULATIONS
     ========================================================= */
  function subj(id) { for (var i = 0; i < state.subjects.length; i++) if (state.subjects[i].id === id) return state.subjects[i]; return null; }
  function task(id) { for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i]; return null; }
  function block(id) { for (var i = 0; i < state.blocks.length; i++) if (state.blocks[i].id === id) return state.blocks[i]; return null; }
  function exam(id) { for (var i = 0; i < state.exams.length; i++) if (state.exams[i].id === id) return state.exams[i]; return null; }
  function tasksFor(sid) { return state.tasks.filter(function (t) { return t.subjectId === sid; }); }
  function blocksOn(k) { return state.blocks.filter(function (b) { return b.date === k; }); }
  function examsOn(k) { return state.exams.filter(function (e) { return e.date === k; }).sort(function (a, b) { return a.time < b.time ? -1 : 1; }); }
  function plannerKeys() { return rangeKeys(state.settings.startDate, state.settings.endDate); }
  function dayTargetMin(k) { var d = state.days[k]; return !d || d.locked ? 0 : Math.round(d.target * 60); }

  function stats() {
    var keys = plannerKeys();
    var bySub = {};
    state.subjects.forEach(function (s) { bySub[s.id] = { planned: 0, done: 0 }; });
    state.blocks.forEach(function (b) {
      if (!bySub[b.subjectId]) return;
      bySub[b.subjectId].planned += b.minutes;
      if (b.done) bySub[b.subjectId].done += b.minutes;
    });
    return {
      targetMin: sum(keys, dayTargetMin),
      plannedMin: sum(state.blocks, function (b) { return b.minutes; }),
      doneMin: sum(state.blocks, function (b) { return b.done ? b.minutes : 0; }),
      subjectTargetMin: sum(state.subjects, function (s) { return s.target * 60; }),
      bySub: bySub
    };
  }

  // Split a number of minutes into 60/90-minute sessions
  function splitMinutes(total) {
    var out = [], rem = Math.round(total);
    while (rem > 0) {
      if (rem < 60) { if (rem >= 15) out.push(rem); break; }
      if (rem === 60 || rem === 90) { out.push(rem); break; }
      if (rem === 120) { out.push(60, 60); break; }
      if (rem === 150) { out.push(90, 60); break; }
      out.push(90); rem -= 90;
    }
    return out;
  }

  // Choose the subject that is furthest behind its share, avoiding repeats on the same day
  function pickSubject(s, assigned, frac, scale, usedToday) {
    var subs = s.subjects.filter(function (x) { return x.target > 0; });
    if (!subs.length) subs = s.subjects.slice();
    var best = null, bestScore = -Infinity;
    for (var pass = 0; pass < 2 && !best; pass++) {
      subs.forEach(function (x) {
        if (pass === 0 && usedToday[x.id]) return;
        var score = x.target * 60 * scale * frac - (assigned[x.id] || 0) + x.target * 0.001;
        if (score > bestScore) { bestScore = score; best = x; }
      });
    }
    return best.id;
  }

  function nextTaskId(s, sid, ptr) {
    var open = s.tasks.filter(function (t) { return t.subjectId === sid && !t.done; });
    if (!open.length) return '';
    ptr[sid] = (ptr[sid] || 0);
    var t = open[ptr[sid] % open.length]; ptr[sid]++;
    return t.id;
  }

  // Rebuild all sessions that are not complete, using day targets and subject targets
  function generatePlan(s) {
    var kept = s.blocks.filter(function (b) { return b.done; });
    var assigned = {}, doneByDay = {}, used = {};
    kept.forEach(function (b) {
      assigned[b.subjectId] = (assigned[b.subjectId] || 0) + b.minutes;
      doneByDay[b.date] = (doneByDay[b.date] || 0) + b.minutes;
      (used[b.date] = used[b.date] || {})[b.subjectId] = true;
    });
    var slots = [];
    rangeKeys(s.settings.startDate, s.settings.endDate).forEach(function (k) {
      var d = s.days[k]; if (!d || d.locked) return;
      splitMinutes(Math.round(d.target * 60) - (doneByDay[k] || 0)).forEach(function (m) { slots.push({ date: k, minutes: m }); });
    });
    var keptTotal = sum(kept, function (b) { return b.minutes; });
    var total = keptTotal + sum(slots, function (x) { return x.minutes; });
    var targetTotal = sum(s.subjects, function (x) { return x.target * 60; });
    var scale = targetTotal > 0 ? total / targetTotal : 1;
    var cum = keptTotal, ptr = {};
    var fresh = slots.map(function (slot) {
      cum += slot.minutes;
      var frac = total ? cum / total : 1;
      var u = used[slot.date] || (used[slot.date] = {});
      var sid = pickSubject(s, assigned, frac, scale, u);
      assigned[sid] = (assigned[sid] || 0) + slot.minutes; u[sid] = true;
      return { id: uid(), date: slot.date, subjectId: sid, taskId: nextTaskId(s, sid, ptr), minutes: slot.minutes, done: false, note: '' };
    });
    s.blocks = kept.concat(fresh);
  }

  // Pick a subject for one extra session using overall shortfall
  function suggestSubject(k) {
    var st = stats();
    var targetTotal = st.subjectTargetMin, cap = Math.max(st.targetMin, st.plannedMin);
    var scale = targetTotal > 0 ? cap / targetTotal : 1;
    var assigned = {}; state.subjects.forEach(function (x) { assigned[x.id] = st.bySub[x.id].planned; });
    var u = {}; blocksOn(k).forEach(function (b) { u[b.subjectId] = true; });
    return pickSubject(state, assigned, 1, scale, u);
  }

  function makeBlock(k, minutes) {
    var sid = suggestSubject(k);
    var open = tasksFor(sid).filter(function (t) { return !t.done; });
    var b = { id: uid(), date: k, subjectId: sid, taskId: open.length ? open[0].id : '', minutes: minutes, done: false, note: '' };
    state.blocks.push(b);
    return b;
  }

  function adjacentDay(k, dir) {
    var keys = plannerKeys(), i = keys.indexOf(k) + dir;
    while (i >= 0 && i < keys.length) { if (!state.days[keys[i]].locked) return keys[i]; i += dir; }
    return null;
  }

  function lastBlockDate() {
    var m = ''; state.blocks.forEach(function (b) { if (b.date > m) m = b.date; }); return m;
  }
  function firstBlockDate() {
    var m = ''; state.blocks.forEach(function (b) { if (!m || b.date < m) m = b.date; }); return m;
  }

  /* =========================================================
     5. RENDERING
     ========================================================= */
  var viewEl, toastTimer;

  function toast(msg) {
    var el = document.getElementById('toast'); if (!el) return;
    el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
  }

  function render() {
    var active = document.activeElement, fk = active && active.getAttribute && active.getAttribute('data-fk');
    var scrollY = window.scrollY;
    renderHeader();
    var v = state.ui.view;
    document.querySelectorAll('.tabs [data-view]').forEach(function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-view') === v ? 'true' : 'false');
    });
    if (v === 'tasks') viewEl.innerHTML = renderTasks();
    else if (v === 'progress') viewEl.innerHTML = renderProgress();
    else if (v === 'exams') viewEl.innerHTML = renderExams();
    else viewEl.innerHTML = renderCalendar();
    window.scrollTo(0, scrollY);
    if (fk) {
      var el = viewEl.querySelector('[data-fk="' + fk.replace(/"/g, '') + '"]');
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }
  }

  function renderHeader() {
    var t = todayKey(), start = state.settings.examStart, n = daysBetween(t, start);
    var label = fmtDay(start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    var txt;
    if (n > 1) txt = n + ' days until mocks begin (' + label + ')';
    else if (n === 1) txt = 'Mocks begin tomorrow (' + label + ') – good luck!';
    else if (n === 0) txt = 'Mocks begin today – good luck!';
    else txt = t <= state.settings.examEnd ? 'Mock exams in progress' : 'Mock exams finished – well done!';
    document.getElementById('countdown').textContent = txt;
  }

  function subjectOptions(selected, includeBlank) {
    var h = includeBlank ? '<option value="">— Subject —</option>' : '';
    state.subjects.forEach(function (s) {
      h += '<option value="' + esc(s.id) + '"' + (s.id === selected ? ' selected' : '') + '>' + esc(s.name) + '</option>';
    });
    return h;
  }

  function bar(planned, done, target) {
    var max = Math.max(target, planned, 1);
    return '<div class="bar" aria-hidden="true"><span class="planned" style="width:' + Math.min(100, planned / max * 100) +
      '%"></span><span class="done" style="width:' + Math.min(100, done / max * 100) + '%"></span></div>';
  }

  /* ---------- Calendar ---------- */
  function renderCalendar() {
    var keys = plannerKeys(), t = todayKey(), st = stats();
    var shown = state.ui.hidePast ? keys.filter(function (k) { return k >= t; }) : keys;
    var h = '<section class="toolbar"><div class="pills">' +
      '<span class="pill">Daily targets: <b>' + fmtH(st.targetMin) + '</b></span>' +
      '<span class="pill">Planned: <b>' + fmtH(st.plannedMin) + '</b></span>' +
      '<span class="pill">Completed: <b>' + fmtH(st.doneMin) + '</b></span></div>' +
      '<label class="check-label"><input type="checkbox" data-action="toggle-hidepast"' + (state.ui.hidePast ? ' checked' : '') + '> Hide past days</label></section>';
    h += '<div class="legend">' + state.subjects.map(function (s) {
      return '<span class="chip"><span class="dot" style="background:' + esc(s.color) + '"></span>' + esc(s.name) + '</span>';
    }).join('') + '</div>';
    h += '<p class="hint">Drag a session by its ⠿ handle onto another day, or use ◀ ▶. Tick the box when a session is done. Everything saves automatically on this device.</p>';
    if (!shown.length) return h + '<p class="empty">No days to show. Change the planner dates on the Exams tab.</p>';
    var currentWeek = null;
    shown.forEach(function (k) {
      var w = weekStart(k);
      if (w !== currentWeek) {
        if (currentWeek) h += '</div>';
        h += '<h2 class="week-title">Week beginning ' + esc(fmtDay(w, { weekday: 'long', day: 'numeric', month: 'long' })) + '</h2><div class="day-grid">';
        currentWeek = w;
      }
      h += dayCard(k, t);
    });
    return h + '</div>';
  }

  function dayCard(k, t) {
    var d = state.days[k], blocks = blocksOn(k), exams = examsOn(k);
    var planned = sum(blocks, function (b) { return b.minutes; });
    var done = sum(blocks, function (b) { return b.done ? b.minutes : 0; });
    var target = dayTargetMin(k);
    var longLabel = fmtDay(k, { weekday: 'long', day: 'numeric', month: 'long' });
    var cls = ['day-card'];
    if (d.locked) cls.push('is-free');
    if (k === t) cls.push('is-today');
    if (k < t) cls.push('is-past');
    if (exams.length) cls.push('has-exam');
    var badges = '';
    if (k === t) badges += '<span class="badge today">Today</span> ';
    if (exams.length) badges += '<span class="badge">📝 Exam</span> ';
    var h = '<article class="' + cls.join(' ') + '" data-date="' + k + '" aria-label="' + esc(longLabel) + '">' +
      '<header class="day-head"><div><div class="day-wd">' + esc(fmtDay(k, { weekday: 'long' })) + '</div>' +
      '<div class="day-dm">' + esc(fmtDay(k, { day: 'numeric', month: 'short' })) + '</div></div><div>' + badges + '</div></header>';
    if (d.locked) {
      h += '<div class="free-banner">🎉 Protected free day – no revision</div>' +
        '<div class="day-actions"><button type="button" class="btn btn-small btn-ghost" data-action="unlock-day">Unlock day</button></div>';
    } else {
      var status, scls;
      if (planned === target) { status = target ? '✓ On target' : 'Rest day'; scls = 'status-ok'; }
      else if (planned < target) { status = fmtH(target - planned) + ' still to plan'; scls = 'status-under'; }
      else { status = fmtH(planned - target) + ' over target'; scls = 'status-over'; }
      h += '<div class="day-target-row"><label>Target <input type="number" class="num" min="0" max="16" step="0.5" value="' + d.target +
        '" data-action="day-target" data-fk="dt-' + k + '" aria-label="Target hours for ' + esc(longLabel) + '"> h</label>' +
        '<span class="' + scls + '">' + status + '</span></div>' +
        '<div class="day-target-row"><span>Planned ' + fmtH(planned) + '</span><span>Done ' + fmtH(done) + '</span></div>' +
        bar(planned, done, target);
    }
    exams.forEach(function (e) {
      var s = subj(e.subjectId);
      h += '<div class="exam-chip">📝 <b>' + esc(s ? s.name : 'Exam') + '</b>' + (e.paper ? ' – ' + esc(e.paper) : '') +
        (e.time ? ' · ' + esc(e.time) : '') + '</div>';
    });
    if (!d.locked) {
      h += '<div class="blocks">' + (blocks.length ? blocks.map(blockHtml).join('') : '<p class="empty">No sessions planned.</p>') + '</div>' +
        '<div class="day-actions">' +
        '<button type="button" class="btn btn-small" data-action="add-block">+ Add session</button>' +
        '<button type="button" class="btn btn-small" data-action="fill-day">Fill to target</button>' +
        '<button type="button" class="btn btn-small btn-ghost" data-action="lock-day">Make free day</button></div>';
    }
    h += '<input type="text" class="day-note" value="' + esc(d.note) + '" placeholder="Plans or notes (e.g. seeing friends)" data-action="day-note" data-fk="dn-' + k + '" aria-label="Notes for ' + esc(longLabel) + '">';
    return h + '</article>';
  }

  function blockHtml(b) {
    var s = subj(b.subjectId); if (!s) return '';
    var tasks = tasksFor(s.id), tk = task(b.taskId);
    var durs = DURATIONS.slice(); if (durs.indexOf(b.minutes) === -1) { durs.push(b.minutes); durs.sort(function (a, c) { return a - c; }); }
    var h = '<div class="block' + (b.done ? ' is-done' : '') + '" data-block="' + esc(b.id) + '" style="--subj:' + esc(s.color) + ';--subj-fg:' + textOn(s.color) + '">' +
      '<div class="block-row">' +
      '<span class="drag-handle" draggable="true" title="Drag to another day" aria-hidden="true">⠿</span>' +
      '<input type="checkbox" class="block-check" data-action="block-done" data-fk="bc-' + esc(b.id) + '"' + (b.done ? ' checked' : '') + ' aria-label="Session complete">' +
      '<select class="subj-select" data-action="block-subject" data-fk="bs-' + esc(b.id) + '" aria-label="Subject">' + subjectOptions(s.id) + '</select>' +
      '<select class="dur-select" data-action="block-minutes" data-fk="bm-' + esc(b.id) + '" aria-label="Duration">' +
      durs.map(function (m) { return '<option value="' + m + '"' + (m === b.minutes ? ' selected' : '') + '>' + fmtDur(m) + '</option>'; }).join('') +
      '</select></div>' +
      '<select class="task-select" data-action="block-task" data-fk="bt-' + esc(b.id) + '" aria-label="Task">' +
      '<option value="">' + (tasks.length ? '— Choose a task —' : '— No tasks yet: add one —') + '</option>' +
      tasks.map(function (t) {
        return '<option value="' + esc(t.id) + '"' + (t.id === b.taskId ? ' selected' : '') + '>' + (t.done ? '✓ ' : '') +
          esc((t.section ? t.section + ': ' : '') + t.text) + '</option>';
      }).join('') +
      '<option value="__new">+ New task…</option></select>' +
      '<input type="text" class="block-note" value="' + esc(b.note) + '" placeholder="Session notes (optional)" data-action="block-note" data-fk="bn-' + esc(b.id) + '" aria-label="Session notes">' +
      '<div class="block-actions">' +
      '<button type="button" class="icon-btn" data-action="move-prev" title="Move to previous day" aria-label="Move to previous day">◀</button>' +
      '<button type="button" class="icon-btn" data-action="move-next" title="Move to next day" aria-label="Move to next day">▶</button>' +
      (tk ? '<button type="button" class="chip-btn' + (tk.done ? ' on' : '') + '" data-action="block-task-done">' + (tk.done ? 'Task done ✓' : 'Mark task done') + '</button>' : '') +
      '<span class="spacer"></span>' +
      '<button type="button" class="icon-btn danger" data-action="delete-block" title="Remove session" aria-label="Remove session">✕</button>' +
      '</div></div>';
    return h;
  }

  /* ---------- Tasks ---------- */
  function renderTasks() {
    var total = state.tasks.length, done = state.tasks.filter(function (t) { return t.done; }).length;
    var h = '<section class="toolbar"><div class="pills"><span class="pill">Tasks completed: <b>' + done + ' / ' + total + '</b></span></div>' +
      '<label class="check-label"><input type="checkbox" data-action="toggle-hidedone"' + (state.ui.hideDoneTasks ? ' checked' : '') + '> Hide completed tasks</label></section>' +
      '<p class="hint">Click any task to edit its wording. Tasks added here appear in the task menu on each calendar session.</p><div class="subject-grid">';
    state.subjects.forEach(function (s) {
      var ts = tasksFor(s.id), d = ts.filter(function (t) { return t.done; }).length;
      h += '<section class="subject-card" style="--subj:' + esc(s.color) + '" data-subject="' + esc(s.id) + '">' +
        '<h3>' + esc(s.name) + '</h3><p class="subject-meta">' + esc(s.board) + ' · ' + PRIORITIES[s.priority].label + ' priority · ' + d + '/' + ts.length + ' done</p>';
      var groups = [];
      if (s.sections) {
        s.sections.forEach(function (sec) { groups.push({ title: sec, items: ts.filter(function (t) { return t.section === sec; }) }); });
        var other = ts.filter(function (t) { return s.sections.indexOf(t.section) === -1; });
        if (other.length) groups.push({ title: 'Other', items: other });
      } else groups.push({ title: '', items: ts });
      groups.forEach(function (g) {
        if (g.title) h += '<div class="section-title">' + esc(g.title) + '</div>';
        var items = state.ui.hideDoneTasks ? g.items.filter(function (t) { return !t.done; }) : g.items;
        if (!items.length) h += '<p class="no-tasks">' + (g.items.length ? 'All done here 🎉' : (g.title ? 'Add ' + esc(g.title.toLowerCase()) + ' topics below.' : 'No tasks yet – add topics or tasks below.')) + '</p>';
        items.forEach(function (t) {
          var n = state.blocks.filter(function (b) { return b.taskId === t.id; }).length;
          h += '<div class="task-row' + (t.done ? ' is-done' : '') + '" data-task="' + esc(t.id) + '">' +
            '<input type="checkbox" data-action="task-done" data-fk="td-' + esc(t.id) + '"' + (t.done ? ' checked' : '') + ' aria-label="Task complete">' +
            '<input type="text" class="text-input" value="' + esc(t.text) + '" data-action="task-text" data-fk="tt-' + esc(t.id) + '" aria-label="Task wording">' +
            '<span class="task-count">' + n + ' session' + (n === 1 ? '' : 's') + '</span>' +
            '<button type="button" class="icon-btn danger" data-action="delete-task" aria-label="Delete task" title="Delete task">✕</button></div>';
        });
      });
      h += '<form class="add-form" data-form="add-task" data-subject="' + esc(s.id) + '">' +
        (s.sections ? '<select class="sel" name="section" aria-label="Area">' + s.sections.map(function (x) { return '<option>' + esc(x) + '</option>'; }).join('') + '</select>' : '') +
        '<input type="text" class="text-input" name="text" placeholder="Add a task or topic" aria-label="New task for ' + esc(s.name) + '">' +
        '<button type="submit" class="btn btn-small btn-primary">Add</button></form></section>';
    });
    return h + '</div>';
  }

  /* ---------- Progress ---------- */
  function renderProgress() {
    var st = stats(), keys = plannerKeys();
    var pct = st.plannedMin ? Math.round(st.doneMin / st.plannedMin * 100) : 0;
    var h = '<div class="cards-row">' +
      statCard('Daily targets total', fmtH(st.targetMin)) +
      statCard('Subject targets total', fmtH(st.subjectTargetMin)) +
      statCard('Planned sessions', fmtH(st.plannedMin)) +
      statCard('Completed', fmtH(st.doneMin) + ' (' + pct + '%)') + '</div>';
    var warn = [];
    if (Math.abs(st.subjectTargetMin - st.targetMin) > 1) warn.push('Subject targets (' + fmtH(st.subjectTargetMin) + ') differ from the daily targets (' + fmtH(st.targetMin) + '). “Set targets from priorities” will match them up.');
    if (Math.abs(st.plannedMin - st.targetMin) > 1) warn.push('Planned sessions (' + fmtH(st.plannedMin) + ') differ from the daily targets (' + fmtH(st.targetMin) + '). Use “Fill to target” on a day, or “Rebuild schedule”.');
    h += '<section class="panel"><h2>Hours by subject</h2>' + warn.map(function (w) { return '<div class="warn-box">' + esc(w) + '</div>'; }).join('') +
      '<div class="table-wrap"><table><thead><tr><th>Colour</th><th>Subject</th><th>Board</th><th>Priority</th><th>Target (h)</th><th>Planned</th><th>Done</th><th>Progress</th><th>First exam</th><th></th></tr></thead><tbody>';
    state.subjects.forEach(function (s) {
      var b = st.bySub[s.id], tgt = s.target * 60;
      var firstExam = state.exams.filter(function (e) { return e.subjectId === s.id; }).map(function (e) { return e.date; }).sort()[0];
      h += '<tr data-subject="' + esc(s.id) + '">' +
        '<td><input type="color" value="' + esc(s.color) + '" data-action="subj-color" aria-label="Colour for ' + esc(s.name) + '"></td>' +
        '<td><input type="text" class="text-input" value="' + esc(s.name) + '" data-action="subj-name" data-fk="sn-' + esc(s.id) + '" aria-label="Subject name"></td>' +
        '<td><input type="text" class="text-input" value="' + esc(s.board) + '" data-action="subj-board" data-fk="sb-' + esc(s.id) + '" aria-label="Exam board"></td>' +
        '<td><select class="sel" data-action="subj-priority" data-fk="sp-' + esc(s.id) + '" aria-label="Priority">' +
        Object.keys(PRIORITIES).map(function (p) { return '<option value="' + p + '"' + (p === s.priority ? ' selected' : '') + '>' + PRIORITIES[p].label + '</option>'; }).join('') + '</select></td>' +
        '<td><input type="number" class="num" min="0" max="500" step="0.5" value="' + s.target + '" data-action="subj-target" data-fk="st-' + esc(s.id) + '" aria-label="Target hours"></td>' +
        '<td>' + fmtH(b.planned) + '</td><td>' + fmtH(b.done) + '</td>' +
        '<td class="prog">' + (tgt ? Math.round(b.done / tgt * 100) + '% of target' : '–') + bar(b.planned, b.done, tgt) + '</td>' +
        '<td>' + (firstExam ? esc(fmtDay(firstExam)) : '–') + '</td>' +
        '<td><button type="button" class="icon-btn danger" data-action="delete-subject" title="Delete subject" aria-label="Delete ' + esc(s.name) + '">✕</button></td></tr>';
    });
    h += '</tbody></table></div><div class="actions-row">' +
      '<button type="button" class="btn" data-action="apply-priorities">Set targets from priorities</button>' +
      '<button type="button" class="btn btn-primary" data-action="rebuild">Rebuild schedule</button>' +
      '<button type="button" class="btn" data-action="add-subject">+ Add subject</button></div>' +
      '<p class="hint">“Set targets from priorities” shares the daily-target hours out by priority (Higher 17 : Standard 12 : Lower 8 : Limited 4). “Rebuild schedule” replaces every session that is not ticked as complete.</p></section>';
    h += '<section class="panel"><h2>Hours by day</h2><div class="day-list">';
    keys.forEach(function (k) {
      var bl = blocksOn(k), p = sum(bl, function (b) { return b.minutes; }), d = sum(bl, function (b) { return b.done ? b.minutes : 0; });
      var tg = dayTargetMin(k);
      h += '<div class="day-line"><div class="top"><span>' + esc(fmtDay(k)) + (state.days[k].locked ? ' 🎉' : '') + '</span><span>' +
        fmtH(d) + ' / ' + fmtH(p) + ' (target ' + fmtH(tg) + ')</span></div>' + bar(p, d, tg) + '</div>';
    });
    return h + '</div><p class="hint">Shows completed / planned hours for each day.</p></section>';
  }
  function statCard(l, v) { return '<div class="stat-card"><div class="label">' + esc(l) + '</div><div class="value">' + esc(v) + '</div></div>'; }

  /* ---------- Exams ---------- */
  function renderExams() {
    var set = state.settings;
    var h = '<section class="panel"><h2>Add a mock exam</h2>' +
      '<p class="hint">Mocks start ' + esc(fmtDay(set.examStart, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })) +
      '. Add each paper when the timetable arrives – exams then show on the calendar.</p>' +
      '<form class="form-grid" data-form="add-exam">' +
      '<label>Date<input type="date" name="date" value="' + esc(set.examStart) + '" required></label>' +
      '<label>Time / session<input type="text" name="time" placeholder="e.g. 09:00 or AM"></label>' +
      '<label>Subject<select name="subject" required>' + subjectOptions('', true) + '</select></label>' +
      '<label>Paper<input type="text" name="paper" placeholder="e.g. Paper 1"></label>' +
      '<label>Length (min)<input type="number" name="duration" min="0" max="600" step="5" placeholder="e.g. 105"></label>' +
      '<label>Notes<input type="text" name="notes" placeholder="Room, equipment…"></label>' +
      '<div><button type="submit" class="btn btn-primary">Add exam</button></div></form></section>';
    var list = state.exams.slice().sort(function (a, b) { return (a.date + a.time) < (b.date + b.time) ? -1 : 1; });
    h += '<section class="panel"><h2>Mock timetable</h2>';
    if (!list.length) h += '<p class="empty">No exams added yet.</p>';
    else {
      var t = todayKey();
      h += '<div class="table-wrap"><table class="exam-table"><thead><tr><th>Date</th><th>Time</th><th>Subject</th><th>Paper</th><th>Min</th><th>Notes</th><th>When</th><th></th></tr></thead><tbody>';
      list.forEach(function (e) {
        var n = daysBetween(t, e.date);
        var when = n > 1 ? 'in ' + n + ' days' : n === 1 ? 'tomorrow' : n === 0 ? 'today' : 'done';
        h += '<tr data-exam="' + esc(e.id) + '">' +
          '<td><input type="date" value="' + esc(e.date) + '" data-action="exam-date" aria-label="Exam date"></td>' +
          '<td><input type="text" class="w-s" value="' + esc(e.time) + '" data-action="exam-time" aria-label="Exam time"></td>' +
          '<td><select data-action="exam-subject" aria-label="Exam subject">' + subjectOptions(e.subjectId, true) + '</select></td>' +
          '<td><input type="text" value="' + esc(e.paper) + '" data-action="exam-paper" aria-label="Paper"></td>' +
          '<td><input type="number" class="w-s" min="0" max="600" step="5" value="' + (e.duration || '') + '" data-action="exam-duration" aria-label="Length in minutes"></td>' +
          '<td><input type="text" value="' + esc(e.notes) + '" data-action="exam-notes" aria-label="Notes"></td>' +
          '<td>' + when + '</td>' +
          '<td><button type="button" class="icon-btn danger" data-action="delete-exam" aria-label="Delete exam" title="Delete exam">✕</button></td></tr>';
      });
      h += '</tbody></table></div>';
    }
    h += '</section>';
    h += '<section class="panel"><h2>Planner dates</h2><div class="form-grid">' +
      '<label>Revision starts<input type="date" value="' + esc(set.startDate) + '" data-action="set-start"></label>' +
      '<label>Planner ends<input type="date" value="' + esc(set.endDate) + '" data-action="set-end"></label>' +
      '<label>Exam period starts<input type="date" value="' + esc(set.examStart) + '" data-action="set-exam-start"></label>' +
      '<label>Exam period ends<input type="date" value="' + esc(set.examEnd) + '" data-action="set-exam-end"></label>' +
      '<label>Default hours for new days<input type="number" min="0" max="16" step="0.5" value="' + set.newDayHours + '" data-action="set-newday"></label>' +
      '<div><button type="button" class="btn btn-primary" data-action="extend">Extend planner through exams</button></div></div>' +
      '<p class="hint">Extending adds calendar days up to the end of the exam period (or the last exam, if later). Once exam dates are known, adjust priorities and targets on the Progress tab, then use “Rebuild schedule”.</p></section>';
    return h;
  }

  /* =========================================================
     6. ACTIONS
     ========================================================= */
  function moveBlock(b, to) {
    if (!to || !state.days[to]) { toast('No available day in that direction.'); return; }
    if (state.days[to].locked) { toast('That is a protected free day.'); return; }
    b.date = to; commit(); toast('Moved to ' + fmtDay(to));
  }

  function setRange(start, end) {
    if (!isValidKey(start) || !isValidKey(end)) { toast('Please choose a valid date.'); return false; }
    if (end < start) { toast('The end date must be after the start date.'); return false; }
    if (daysBetween(start, end) > 365) { toast('Please keep the planner under a year.'); return false; }
    var fb = firstBlockDate(), lb = lastBlockDate();
    if (fb && fb < start) { toast('There are sessions before ' + fmtDay(start) + '. Move or delete them first.'); return false; }
    if (lb && lb > end) { toast('There are sessions after ' + fmtDay(end) + '. Move or delete them first.'); return false; }
    var added = 0;
    rangeKeys(start, end).forEach(function (k) {
      if (!state.days[k]) { state.days[k] = { target: state.settings.newDayHours, locked: false, note: '' }; added++; }
    });
    state.settings.startDate = start; state.settings.endDate = end;
    return added;
  }

  function fillDay(k) {
    var gap = dayTargetMin(k) - sum(blocksOn(k), function (b) { return b.minutes; });
    if (gap < 15) { toast('This day is already at its target.'); return 0; }
    var parts = splitMinutes(gap);
    parts.forEach(function (m) { makeBlock(k, m); });
    return parts.length;
  }

  function addTaskTo(sid, text, section) {
    var t = { id: uid(), subjectId: sid, text: text, section: section || '', done: false };
    state.tasks.push(t); return t;
  }

  function onClick(e) {
    var tab = e.target.closest('[data-view]');
    if (tab) { state.ui.view = tab.getAttribute('data-view'); commit(); viewEl.focus({ preventScroll: true }); window.scrollTo(0, 0); return; }
    var el = e.target.closest('[data-action]');
    if (!el || el.tagName === 'INPUT' || el.tagName === 'SELECT') return;
    var a = el.getAttribute('data-action');
    var dayEl = el.closest('[data-date]'), k = dayEl && dayEl.getAttribute('data-date');
    var bEl = el.closest('[data-block]'), b = bEl && block(bEl.getAttribute('data-block'));
    var sEl = el.closest('[data-subject]'), s = sEl && subj(sEl.getAttribute('data-subject'));
    var tEl = el.closest('[data-task]'), tk = tEl && task(tEl.getAttribute('data-task'));
    var xEl = el.closest('[data-exam]');

    switch (a) {
      case 'export': exportData(); break;
      case 'import': document.getElementById('import-file').click(); break;
      case 'reset':
        if (confirm('Reset to the starting plan? This deletes all changes and progress saved in this browser. (Export a backup first if unsure.)')) {
          var view = state.ui.view; state = buildDefaultState(); state.ui.view = view; commit(); toast('Starting plan restored.');
        }
        break;
      case 'add-block': if (k) { makeBlock(k, 60); commit(); toast('Session added.'); } break;
      case 'fill-day': if (k) { var n = fillDay(k); if (n) { commit(); toast(n + ' session' + (n > 1 ? 's' : '') + ' added.'); } } break;
      case 'lock-day':
        if (k) {
          var bl = blocksOn(k);
          if (bl.length && !confirm('Make ' + fmtDay(k) + ' a free day? Its ' + bl.length + ' session(s) will be removed.')) break;
          state.blocks = state.blocks.filter(function (x) { return x.date !== k; });
          state.days[k].locked = true; state.days[k].target = 0; commit(); toast('Enjoy the day off!');
        }
        break;
      case 'unlock-day':
        if (k && confirm('Unlock ' + fmtDay(k) + ' so revision can be planned on it?')) { state.days[k].locked = false; commit(); }
        break;
      case 'move-prev': if (b) moveBlock(b, adjacentDay(b.date, -1)); break;
      case 'move-next': if (b) moveBlock(b, adjacentDay(b.date, 1)); break;
      case 'delete-block':
        if (b) { state.blocks = state.blocks.filter(function (x) { return x !== b; }); commit(); toast('Session removed.'); }
        break;
      case 'block-task-done':
        if (b) { var bt = task(b.taskId); if (bt) { bt.done = !bt.done; commit(); toast(bt.done ? 'Task marked complete.' : 'Task reopened.'); } }
        break;
      case 'delete-task':
        if (tk) {
          var uses = state.blocks.filter(function (x) { return x.taskId === tk.id; });
          if (!confirm('Delete the task “' + tk.text + '”?' + (uses.length ? ' It is linked to ' + uses.length + ' session(s); those sessions will be kept without a task.' : ''))) break;
          uses.forEach(function (x) { x.taskId = ''; });
          state.tasks = state.tasks.filter(function (x) { return x !== tk; }); commit(); toast('Task deleted.');
        }
        break;
      case 'apply-priorities': applyPriorities(); break;
      case 'rebuild':
        if (confirm('Rebuild the schedule? Every session not ticked as complete will be replaced using the current daily targets and subject targets. Completed sessions are kept.')) {
          generatePlan(state); commit(); toast('Schedule rebuilt.');
        }
        break;
      case 'add-subject':
        var name = prompt('Name of the new subject:');
        if (name && name.trim()) {
          state.subjects.push({ id: 'sub-' + uid(), name: name.trim(), board: '', color: randomColor(), priority: 'standard', target: 0 });
          commit(); toast('Subject added. Set its target hours, then rebuild or add sessions.');
        }
        break;
      case 'delete-subject':
        if (s) {
          if (state.subjects.length < 2) { toast('Keep at least one subject.'); break; }
          var nb = state.blocks.filter(function (x) { return x.subjectId === s.id; }).length;
          var nt = tasksFor(s.id).length;
          if (!confirm('Delete ' + s.name + '? This also removes ' + nb + ' session(s) and ' + nt + ' task(s).')) break;
          state.blocks = state.blocks.filter(function (x) { return x.subjectId !== s.id; });
          state.tasks = state.tasks.filter(function (x) { return x.subjectId !== s.id; });
          state.exams.forEach(function (x) { if (x.subjectId === s.id) x.subjectId = ''; });
          state.subjects = state.subjects.filter(function (x) { return x !== s; });
          commit(); toast('Subject deleted.');
        }
        break;
      case 'delete-exam':
        if (xEl) {
          var ex = exam(xEl.getAttribute('data-exam'));
          if (ex && confirm('Delete this exam entry?')) { state.exams = state.exams.filter(function (x) { return x !== ex; }); commit(); }
        }
        break;
      case 'extend': extendThroughExams(); break;
    }
  }

  function applyPriorities() {
    var total = stats().targetMin / 60;
    var wsum = sum(state.subjects, function (x) { return PRIORITIES[x.priority].weight; });
    if (!wsum || !total) { toast('Set some daily target hours first.'); return; }
    if (!confirm('Share ' + Math.round(total * 100) / 100 + ' hours across subjects by priority? This replaces the current subject targets.')) return;
    state.subjects.forEach(function (x) { x.target = Math.round(total * PRIORITIES[x.priority].weight / wsum * 2) / 2; });
    var drift = Math.round((total - sum(state.subjects, function (x) { return x.target; })) * 2) / 2;
    if (drift) {
      var top = state.subjects.slice().sort(function (p, q) { return q.target - p.target; })[0];
      top.target = Math.max(0, top.target + drift);
    }
    commit(); toast('Targets updated. Use “Rebuild schedule” to apply them to the calendar.');
  }

  function extendThroughExams() {
    var end = state.settings.examEnd;
    state.exams.forEach(function (e) { if (e.date > end) end = e.date; });
    if (end <= state.settings.endDate) { toast('The planner already covers the exam period.'); return; }
    var oldEnd = state.settings.endDate;
    var added = setRange(state.settings.startDate, end);
    if (added === false) return;
    var newKeys = rangeKeys(addDays(oldEnd, 1), end);
    if (added && state.settings.newDayHours > 0 &&
        confirm('Added ' + added + ' days (' + state.settings.newDayHours + ' h target each). Fill them with suggested sessions now?')) {
      newKeys.forEach(function (k) { if (!state.days[k].locked) fillDay(k); });
    }
    commit(); toast('Planner now runs to ' + fmtDay(end) + '.');
  }

  function onChange(e) {
    var el = e.target, a = el.getAttribute && el.getAttribute('data-action');
    if (el.id === 'import-file') { importFile(el); return; }
    if (!a) return;
    var dayEl = el.closest('[data-date]'), k = dayEl && dayEl.getAttribute('data-date');
    var bEl = el.closest('[data-block]'), b = bEl && block(bEl.getAttribute('data-block'));
    var sEl = el.closest('[data-subject]'), s = sEl && subj(sEl.getAttribute('data-subject'));
    var tEl = el.closest('[data-task]'), tk = tEl && task(tEl.getAttribute('data-task'));
    var xEl = el.closest('[data-exam]'), ex = xEl && exam(xEl.getAttribute('data-exam'));
    var v = el.value;

    switch (a) {
      case 'toggle-hidepast': state.ui.hidePast = el.checked; commit(); break;
      case 'toggle-hidedone': state.ui.hideDoneTasks = el.checked; commit(); break;
      case 'day-target': if (k) { state.days[k].target = num(v, 0, 16, state.days[k].target); commit(); } break;
      case 'day-note': if (k) { state.days[k].note = v; commit(false); } break;
      case 'block-done': if (b) { b.done = el.checked; commit(); if (b.done) toast('Nice work! Session complete.'); } break;
      case 'block-subject':
        if (b && subj(v)) {
          b.subjectId = v;
          var open = tasksFor(v).filter(function (t) { return !t.done; });
          b.taskId = open.length ? open[0].id : ''; commit();
        }
        break;
      case 'block-minutes': if (b) { b.minutes = Math.round(num(v, 5, 480, b.minutes)); commit(); } break;
      case 'block-task':
        if (!b) break;
        if (v === '__new') {
          var bs = subj(b.subjectId);
          var text = prompt('New task or topic for ' + (bs ? bs.name : 'this subject') + ':');
          if (text && text.trim()) {
            var section = '';
            if (bs && bs.sections) {
              var pick = prompt('Which area? Type one of: ' + bs.sections.join(', '), bs.sections[0]) || '';
              bs.sections.forEach(function (x) { if (x.toLowerCase() === pick.trim().toLowerCase()) section = x; });
            }
            b.taskId = addTaskTo(b.subjectId, text.trim(), section).id; toast('Task added.');
          }
          commit();
        } else { b.taskId = v; commit(); }
        break;
      case 'block-note': if (b) { b.note = v; commit(false); } break;
      case 'task-done': if (tk) { tk.done = el.checked; commit(); } break;
      case 'task-text':
        if (tk) {
          if (v.trim()) { tk.text = v.trim(); commit(false); }
          else { el.value = tk.text; toast('Task text cannot be empty – use ✕ to delete.'); }
        }
        break;
      case 'subj-color': if (s && /^#[0-9a-f]{6}$/i.test(v)) { s.color = v; commit(); } break;
      case 'subj-name': if (s) { if (v.trim()) { s.name = v.trim(); commit(); } else el.value = s.name; } break;
      case 'subj-board': if (s) { s.board = v.trim(); commit(false); } break;
      case 'subj-priority': if (s && PRIORITIES[v]) { s.priority = v; commit(); toast('Priority changed. Use “Set targets from priorities” to update hours.'); } break;
      case 'subj-target': if (s) { s.target = num(v, 0, 500, s.target); commit(); } break;
      case 'exam-date': if (ex) { if (isValidKey(v)) { ex.date = v; commit(); } else el.value = ex.date; } break;
      case 'exam-time': if (ex) { ex.time = v.trim(); commit(false); } break;
      case 'exam-subject': if (ex) { ex.subjectId = v; commit(); } break;
      case 'exam-paper': if (ex) { ex.paper = v.trim(); commit(false); } break;
      case 'exam-duration': if (ex) { ex.duration = Math.round(num(v, 0, 600, 0)); commit(false); } break;
      case 'exam-notes': if (ex) { ex.notes = v.trim(); commit(false); } break;
      case 'set-start': if (setRange(v, state.settings.endDate) !== false) { commit(); toast('Planner dates updated.'); } else render(); break;
      case 'set-end': if (setRange(state.settings.startDate, v) !== false) { commit(); toast('Planner dates updated.'); } else render(); break;
      case 'set-exam-start': if (isValidKey(v)) { state.settings.examStart = v; commit(); } else render(); break;
      case 'set-exam-end': if (isValidKey(v)) { state.settings.examEnd = v; commit(); } else render(); break;
      case 'set-newday': state.settings.newDayHours = num(v, 0, 16, state.settings.newDayHours); commit(); break;
    }
  }

  function onSubmit(e) {
    var f = e.target, kind = f.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    if (kind === 'add-task') {
      var sid = f.getAttribute('data-subject'), text = (f.elements.text.value || '').trim();
      if (!text) { toast('Type a task first.'); return; }
      addTaskTo(sid, text, f.elements.section ? f.elements.section.value : '');
      commit(); toast('Task added.');
      var again = viewEl.querySelector('form[data-subject="' + sid + '"] input[name=text]'); if (again) again.focus();
    } else if (kind === 'add-exam') {
      var date = f.elements.date.value;
      if (!isValidKey(date)) { toast('Please choose a date.'); return; }
      if (!f.elements.subject.value) { toast('Please choose a subject.'); return; }
      state.exams.push({ id: uid(), date: date, time: f.elements.time.value.trim(), subjectId: f.elements.subject.value,
        paper: f.elements.paper.value.trim(), duration: Math.round(num(f.elements.duration.value, 0, 600, 0)), notes: f.elements.notes.value.trim() });
      commit();
      toast(date > state.settings.endDate ? 'Exam added. Use “Extend planner through exams” to show it on the calendar.' : 'Exam added to the calendar.');
    }
  }

  /* ---------- Drag and drop (Mac Safari / Chrome) ---------- */
  var dragId = null;
  function clearDrop() { document.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); }); }
  function onDragStart(e) {
    var h = e.target.closest && e.target.closest('.drag-handle'); if (!h) return;
    var bEl = h.closest('[data-block]'); if (!bEl) return;
    dragId = bEl.getAttribute('data-block');
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* ignore */ }
    try { e.dataTransfer.setDragImage(bEl, 20, 20); } catch (err) { /* ignore */ }
    bEl.classList.add('dragging');
  }
  function onDragOver(e) {
    if (!dragId) return;
    var card = e.target.closest && e.target.closest('.day-card');
    if (!card || card.classList.contains('is-free')) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    if (!card.classList.contains('drop-target')) { clearDrop(); card.classList.add('drop-target'); }
  }
  function onDrop(e) {
    if (!dragId) return;
    var card = e.target.closest && e.target.closest('.day-card');
    e.preventDefault();
    var b = block(dragId); dragId = null; clearDrop();
    if (card && b) {
      var to = card.getAttribute('data-date');
      if (to === b.date) { render(); return; }
      moveBlock(b, to);
    }
  }
  function onDragEnd() { dragId = null; clearDrop(); document.querySelectorAll('.dragging').forEach(function (x) { x.classList.remove('dragging'); }); }

  /* ---------- Backup ---------- */
  function exportData() {
    var data = JSON.stringify(Object.assign({ app: 'gcse-mock-revision-planner', exportedAt: new Date().toISOString() }, state), null, 2);
    var blob = new Blob([data], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = 'revision-planner-backup-' + todayKey() + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
    toast('Backup downloaded (check your Downloads folder).');
  }
  function importFile(input) {
    var file = input.files && input.files[0]; if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var next = normalize(JSON.parse(reader.result));
        if (confirm('Replace the current planner with this backup? (' + next.blocks.length + ' sessions, ' + next.tasks.length + ' tasks, ' + next.exams.length + ' exams)')) {
          state = next; commit(); toast('Backup restored.');
        }
      } catch (err) { toast('Could not import: ' + (err && err.message ? err.message : 'invalid file')); }
      input.value = '';
    };
    reader.onerror = function () { toast('Could not read that file.'); input.value = ''; };
    reader.readAsText(file);
  }

  /* =========================================================
     7. START
     ========================================================= */
  function init() {
    viewEl = document.getElementById('view');
    load();
    var app = document.getElementById('app');
    app.addEventListener('click', onClick);
    app.addEventListener('change', onChange);
    app.addEventListener('submit', onSubmit);
    app.addEventListener('dragstart', onDragStart);
    app.addEventListener('dragover', onDragOver);
    app.addEventListener('drop', onDrop);
    app.addEventListener('dragend', onDragEnd);
    // Keep tabs in sync if the planner is open in two browser tabs
    window.addEventListener('storage', function (e) {
      if (e.key === STORAGE_KEY && e.newValue) { try { state = normalize(JSON.parse(e.newValue)); render(); } catch (err) { /* ignore */ } }
    });
    render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
