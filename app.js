'use strict';
/* LUDO · MVP de hábitos
   - Usa la hora real del dispositivo. Un hábito con hora límite se incumple en cuanto pasa esa hora.
   - A las 00:00 se cierra el día: lo que no esté hecho se pierde y la racha se evalúa.
   - Congelar racha: si lo único que fallaste fueron hábitos con hora límite, la racha se congela.
     Al día siguiente, al completar esos mismos hábitos (dentro de su hora), se salva sin sumar el día fallado.
     Si no los completas, la racha se pierde.
   - Todo se guarda en el navegador (localStorage). El ranking es simulado, sin servidor.
   - "Herramientas de demo" adelanta el reloj de la app (desfase guardado en state.offset). */

const STORE = 'ludo-mvp-v1';
const DAYS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const MONTHS = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const ICON = {
  tick:  '<svg viewBox="0 0 24 24" class="tick"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cross: '<svg viewBox="0 0 24 24"><path d="M7.5 7.5l9 9M16.5 7.5l-9 9"/></svg>',
  del:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  okc:   '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/></svg>',
  flame: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c1 3.5-1.5 5-1.5 7.5A2.5 2.5 0 0 0 13 12c1.6 0 2.5-1.3 2.3-3 2.4 1.7 3.7 4.3 3.7 7a7 7 0 0 1-14 0c0-4.6 4-7 7-14z"/></svg>',
  bolt:  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  up:    '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 6l7 9H5z"/></svg>',
  down:  '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 18 5 9h14z"/></svg>'
};

/* ---------- Tiempo ---------- */
let state;
const now = () => new Date(Date.now() + (state ? state.offset : 0));
const keyOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dateOfKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const nextKey = k => { const d = dateOfKey(k); d.setDate(d.getDate() + 1); return keyOf(d); };
const deadlineOf = (k, hhmm) => { const d = dateOfKey(k); const [h, m] = hhmm.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };
const fmtTime = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
function fmtLeft(ms){
  if (ms < 60000) return 'menos de 1 min';
  const m = Math.floor(ms / 60000);
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60), r = m % 60;
  return h + ' h' + (r ? ' ' + r + ' min' : '');
}

/* ---------- Datos ---------- */
const RIVALS = [
  ['Pablo', 15, 2210, .93], ['Isaac', 12, 1840, .9], ['Iker', 9, 1320, .85], ['John', 6, 760, .78],
  ['Hugo', 3, 520, .7], ['Nico', 1, 300, .6], ['Anto', 0, 150, .5]
];
const freshRivals = () => RIVALS.map((r, i) => ({ id: 'r' + i, name: r[0], streak: r[1], xp: r[2], p: r[3] }));

// Datos de ejemplo. Las horas límite se calculan desde la hora a la que se abre la app,
// para que siempre haya una cuenta atrás que enseñar.
function seed(){
  const n = new Date(), k = keyOf(n);
  const slot = mins => {
    const d = new Date(n.getTime() + mins * 60000);
    d.setSeconds(0, 0); d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5);
    return keyOf(d) === k ? fmtTime(d) : null;
  };
  const H = (id, name, deadline, hist, done) => ({
    id, name, deadline, hist, done: !!done, doneAt: done ? n.getTime() : null,
    late: false, missedYesterday: false, activeFrom: k
  });
  return {
    v: 1, dayKey: k, offset: 0, streak: 4, xp: 480, bonus: false, nextId: 5, sort: 'streak', prevOrder: null,
    habits: [
      H(1, 'Beber 2 L de agua', null, [1,1,1,1,1,1], true),
      H(2, 'Meditar 5 minutos', slot(45), [0,1,1,1,1,1]),
      H(3, 'Leer 20 minutos', slot(180), [1,0,1,1,1,1]),
      H(4, 'Caminar 8.000 pasos', null, [0,0,1,1,1,1])
    ],
    rivals: freshRivals()
  };
}
function load(){
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && s.v === 1) {
      // Si la lista de perfiles del ranking ha cambiado, se renueva sin tocar tus datos
      if (!s.rivals || s.rivals.map(r => r.name).join() !== RIVALS.map(r => r[0]).join()) { s.rivals = freshRivals(); s.prevOrder = null; }
      return s;
    }
  } catch (e) {}
  return seed();
}
function save(){ try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }

const isActive = h => h.activeFrom <= state.dayKey;
const activeHabits = () => state.habits.filter(isActive);

/* ---------- Reglas del día ---------- */
function board(mode){
  const me = { id: 'me', name: 'Tú', streak: state.streak, xp: state.xp, me: true };
  return [me, ...state.rivals].sort((a, b) =>
    mode === 'xp' ? (b.xp - a.xp || b.streak - a.streak) : (b.streak - a.streak || b.xp - a.xp));
}

// Cierra el día en curso (se llama al pasar las 00:00)
function closeDay(){
  const k = state.dayKey;
  state.prevOrder = { streak: board('streak').map(u => u.id), xp: board('xp').map(u => u.id) };
  const act = state.habits.filter(h => h.activeFrom <= k);
  const timeMissed = act.filter(h => !h.done && h.deadline);
  const otherMissed = act.filter(h => !h.done && !h.deadline);
  const missed = timeMissed.length + otherMissed.length;
  act.forEach(h => h.hist.push(h.done ? 1 : 0));

  // Una congelación de ayer que sigue pendiente a medianoche no se recuperó: la racha se pierde
  let lostFreeze = false;
  if (state.freeze) { state.streak = 0; state.freeze = null; lostFreeze = true; }

  state.habits.forEach(h => {
    h.missedYesterday = h.activeFrom <= k && !h.done;
    h.recover = false;
    h.done = false; h.doneAt = null; h.late = false;
  });
  const perfect = act.length > 0 && missed === 0;
  let froze = false;
  if (perfect) state.streak++;
  else if (act.length && !otherMissed.length && state.streak > 0) {
    // Solo fallaron hábitos con hora: se congela la racha
    state.freeze = { ids: timeMissed.map(h => h.id), streak: state.streak };
    timeMissed.forEach(h => { h.recover = true; });
    froze = true;
  } else state.streak = 0;
  // El resto de usuarios simulados también "juegan" su día
  state.rivals.forEach(r => {
    if (Math.random() < r.p) { r.streak++; r.xp += 30 + Math.round(Math.random() * 50); }
    else { r.streak = 0; r.xp += Math.round(Math.random() * 15); }
  });
  state.dayKey = nextKey(k);
  state.bonus = false; state.bonusShown = false;
  return { perfect, missed, active: act.length, froze, lostFreeze, frozenNames: timeMissed.map(h => h.name) };
}

// Se ejecuta cada segundo: cambio de día y horas límite
function tick(){
  const n = now(), k = keyOf(n);
  let days = 0, summary = null;
  while (state.dayKey < k && days < 400) { summary = closeDay(); days++; }

  const expired = [];
  state.habits.forEach(h => {
    if (isActive(h) && h.deadline && !h.done && !h.late && n >= deadlineOf(state.dayKey, h.deadline)) {
      h.late = true; expired.push(h);
    }
  });

  let lostRecovery = null;
  if (!days && state.freeze) {
    lostRecovery = expired.find(h => h.recover);
    if (lostRecovery) loseFreeze();
  }

  let toasted = false;
  if (days || expired.length) { save(); render(); }
  if (days) { announceDay(summary, days); toasted = true; }
  else if (lostRecovery) {
    shake(lostRecovery.id);
    toast('bad', 'Se pasó la hora de «' + esc(lostRecovery.name) + '». La racha congelada se ha perdido.');
    toasted = true;
  }
  else if (expired.length) {
    expired.forEach(h => shake(h.id));
    toast('bad', expired.length === 1
      ? 'Se acabó el tiempo para «' + esc(expired[0].name) + '». Cuenta como incumplido.'
      : expired.length + ' hábitos se quedaron fuera de hora.');
    toasted = true;
  }
  updateTimes();
  return toasted;
}

const frozenHabits = () => state.freeze ? state.habits.filter(h => state.freeze.ids.includes(h.id)) : [];
const quoteList = names => names.map(n => '«' + esc(n) + '»').join(' y ');
function loseFreeze(){
  state.freeze = null; state.streak = 0;
  state.habits.forEach(h => { h.recover = false; });
}
function checkRecovery(){
  if (!state.freeze) return false;
  const hs = frozenHabits();
  if (hs.length && !hs.every(h => h.done)) return false;
  state.freeze = null;
  state.saved = state.dayKey;
  state.habits.forEach(h => { h.recover = false; });
  return true;
}

function announceDay(s, days){
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (days > 1) { toast('bad', 'Han pasado ' + days + ' días. Lo que quedó sin hacer se perdió y la racha vuelve a 0.'); return; }
  if (!s.active) { toast('info', 'Nuevo día. Añade hábitos para empezar una racha.'); return; }
  if (s.froze) {
    bump('streakChip');
    toast('info', 'Racha congelada en ' + state.streak + (state.streak === 1 ? ' día' : ' días') + '. Haz ' + quoteList(s.frozenNames) + ' hoy para salvarla.');
    return;
  }
  if (s.lostFreeze && !s.perfect) {
    toast('bad', 'No recuperaste la racha congelada. Vuelve a empezar hoy.');
    return;
  }
  if (s.perfect) {
    bump('streakChip');
    toast('good', '¡Racha de ' + state.streak + (state.streak === 1 ? ' día' : ' días') + '! Empieza un día nuevo.');
  } else {
    document.querySelectorAll('.habit.missed').forEach(el => restart(el, 'shake'));
    toast('bad', (s.missed === 1 ? '1 hábito se perdió' : s.missed + ' hábitos se perdieron') + ' a las 00:00. Racha reiniciada.');
  }
}

/* ---------- Pintado ---------- */
function chipFor(h, n){
  if (!isActive(h)) return { cls: 'muted', text: 'Empieza mañana' + (h.deadline ? ' · antes de ' + h.deadline : '') };
  if (h.done) return { cls: 'ok', text: 'Hecho a las ' + fmtTime(new Date(h.doneAt)) };
  if (h.recover && !h.deadline) return { cls: 'due', text: 'Hasta 00:00 · ' + fmtLeft(dateOfKey(nextKey(state.dayKey)) - n) };
  if (h.late) return { cls: 'bad', text: 'Fuera de hora · límite ' + h.deadline };
  if (h.deadline) {
    const left = deadlineOf(state.dayKey, h.deadline) - n;
    return { cls: left <= 15 * 60000 ? 'urgent' : 'due', text: 'Antes de ' + h.deadline + ' · ' + fmtLeft(left) };
  }
  return { cls: 'muted', text: 'Hasta 00:00 · ' + fmtLeft(dateOfKey(nextKey(state.dayKey)) - n) };
}

function render(){
  const act = activeHabits();
  const done = act.filter(h => h.done).length;
  const late = act.filter(h => h.late).length;

  $('streak').textContent = state.streak;
  $('xp').textContent = state.xp;
  const sc = $('streakChip');
  sc.classList.toggle('zero', state.streak === 0);
  sc.classList.toggle('frozen', !!state.freeze);
  sc.classList.toggle('risk', !state.freeze && late > 0);
  sc.title = state.freeze ? 'Racha congelada: completa los hábitos pendientes de ayer para salvarla'
    : late > 0 ? 'Racha en riesgo' : 'Racha de días perfectos';

  // Banner de racha congelada / salvada
  const fb = $('freezeBanner');
  if (state.freeze) {
    const hs = frozenHabits().filter(h => !h.done);
    fb.hidden = false; fb.classList.remove('saved');
    $('freezeTitle').textContent = 'Racha congelada en ' + state.streak + (state.streak === 1 ? ' día' : ' días');
    $('freezeText').innerHTML = 'Ayer se te pasó la hora. Completa ' + quoteList(hs.map(h => h.name)) +
      ' hoy y la salvas, aunque el día de ayer no suma.';
  } else if (state.saved === state.dayKey) {
    fb.hidden = false; fb.classList.add('saved');
    $('freezeTitle').textContent = 'Racha salvada';
    $('freezeText').textContent = 'Mantienes tus ' + state.streak + (state.streak === 1 ? ' día' : ' días') + '. Completa el día para seguir sumando.';
  } else fb.hidden = true;

  // Lista
  const n = now(), list = $('list');
  list.innerHTML = '';
  if (!state.habits.length) list.innerHTML = '<li class="empty">Aún no hay hábitos. Añade el primero abajo.</li>';
  state.habits.forEach(h => {
    const active = isActive(h);
    const li = document.createElement('li');
    li.className = 'habit' + (h.done ? ' done' : '') + (h.late ? ' late' : '') + (!active ? ' pending' : '') +
      (active && !h.done && !h.late && h.recover ? ' recover' : '') +
      (active && !h.done && !h.late && !h.recover && h.missedYesterday ? ' missed' : '');
    li.dataset.id = h.id;
    const today = h.done ? 'ok' : h.late ? 'ko' : '';
    const dots = h.hist.slice(-6).map(v => '<b class="' + (v ? 'ok' : 'ko') + '"></b>').join('') +
      (active ? '<b class="today ' + today + '"></b>' : '');
    const c = chipFor(h, n);
    li.innerHTML =
      '<button class="check" type="button" aria-pressed="' + h.done + '"' + (h.late || !active ? ' aria-disabled="true"' : '') +
        ' aria-label="Marcar ' + esc(h.name) + '">' + (h.late ? ICON.cross : ICON.tick) + '</button>' +
      '<div class="hinfo"><span class="name">' + esc(h.name) + '</span>' +
        '<span class="meta"><span class="chip ' + c.cls + '" data-chip>' + (c.cls === 'ok' ? ICON.okc : ICON.clock) + '<span>' + c.text + '</span></span>' +
        (active && !h.done && !h.late && h.recover ? '<span class="tag ice">Salva tu racha</span>' :
         active && !h.done && !h.late && h.missedYesterday ? '<span class="tag">No completado ayer</span>' : '') + '</span>' +
        (dots ? '<span class="week" aria-label="Últimos 7 días">' + dots + '</span>' : '') + '</div>' +
      '<button class="del" type="button" aria-label="Eliminar ' + esc(h.name) + '">' + ICON.del + '</button>';
    list.appendChild(li);
  });

  // Progreso
  const total = act.length;
  $('pct').textContent = done + '/' + total;
  $('fillOk').style.width = total ? (done / total * 100) + '%' : '0%';
  $('fillBad').style.width = total ? (late / total * 100) + '%' : '0%';
  $('fillBad').style.marginLeft = done && late ? '3px' : '0';
  const m = $('msg');
  m.className = 'msg' + (total && done === total ? ' win' : late ? ' bad' : '');
  m.textContent =
    !total ? 'Añade un hábito para empezar el día.' :
    done === total ? '¡Día perfecto! Tu racha está a salvo.' :
    late ? (late === 1 ? 'Se te pasó la hora de un hábito.' : 'Se te pasó la hora de ' + late + ' hábitos.') +
      (state.freeze ? ' Hoy no sumas día, pero aún ganas XP.' : state.streak > 0 ? ' Completa el resto y mañana podrás congelar la racha.' : ' Aún sumas XP con el resto.') :
    done === 0 ? 'Marca tu primer hábito y arranca con fuerza.' :
    total - done === 1 ? '¡Solo te queda uno!' :
    'Llevas ' + done + '. Te faltan ' + (total - done) + ' antes de las 00:00.';

  if (!$('viewRanking').hidden) renderRanking();
  updateTimes();
}

// Actualiza solo los textos que dependen del reloj
function updateTimes(){
  const n = now(), d = dateOfKey(state.dayKey);
  $('dateLabel').textContent = DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  $('clock').textContent = fmtTime(n);
  $('dayLeft').textContent = 'Quedan ' + fmtLeft(dateOfKey(nextKey(state.dayKey)) - n) + ' para cerrar el día';
  $('simBadge').hidden = !state.offset;
  document.querySelectorAll('#list .habit').forEach(li => {
    const h = state.habits.find(x => x.id == li.dataset.id); if (!h) return;
    const el = li.querySelector('[data-chip]'), c = chipFor(h, n);
    const span = el.lastElementChild;
    if (span.textContent !== c.text) span.textContent = c.text;
    const cls = 'chip ' + c.cls;
    if (el.className !== cls) el.className = cls;
  });
}

function renderRanking(){
  const mode = state.sort, list = board(mode), pos = list.findIndex(u => u.me);
  const prev = state.prevOrder ? state.prevOrder[mode] : null;
  const me = list[pos];

  let tip;
  if (pos === 0) tip = 'Vas primero. Mantén la racha para que nadie te alcance.';
  else {
    const above = list[pos - 1];
    const nm = esc(above.name).replace(/\.$/, '');
    if (mode === 'xp') tip = 'Te faltan ' + (above.xp - me.xp + 1) + ' XP para adelantar a ' + nm + '.';
    else {
      const gap = above.streak - me.streak;
      tip = gap === 0 ? 'Empatas en racha con ' + nm + '. Suma XP para adelantarle.'
        : (gap === 1 ? 'Te falta 1 día' : 'Te faltan ' + gap + ' días') + ' de racha para alcanzar a ' + nm + '.';
    }
  }
  $('league').innerHTML =
    '<small>Tu posición · por ' + (mode === 'xp' ? 'XP' : 'racha') + '</small>' +
    '<div class="league-pos"><strong>#' + (pos + 1) + '</strong><span>de ' + list.length + '</span></div>' +
    '<p>' + tip + '</p>';

  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === mode));

  $('rank').innerHTML = list.map((u, i) => {
    let move = '';
    if (prev) {
      const old = prev.indexOf(u.id);
      if (old >= 0 && old !== i) move = '<span class="move ' + (old > i ? 'up' : 'down') + '">' + (old > i ? ICON.up : ICON.down) + Math.abs(old - i) + '</span>';
    }
    const initials = u.me ? 'TÚ' : u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const color = u.me ? '' : ' c' + (parseInt(u.id.slice(1), 10) % 5);
    const score = mode === 'xp'
      ? '<span class="score xp">' + ICON.bolt + u.xp + '</span>'
      : '<span class="score' + (u.streak ? '' : ' cold') + '">' + ICON.flame + u.streak + '</span>';
    const sub = mode === 'xp'
      ? 'Racha de ' + u.streak + (u.streak === 1 ? ' día' : ' días')
      : u.xp + ' XP';
    return '<li class="row' + (u.me ? ' me' : '') + (i < 3 ? ' p' + (i + 1) : '') + '"' + (u.me ? ' aria-current="true"' : '') + '>' +
      '<span class="pos">' + (i + 1) + '</span>' +
      '<span class="avatar' + color + '" aria-hidden="true">' + initials + '</span>' +
      '<span class="who"><b>' + esc(u.name) + '</b><small>' + sub + move + '</small></span>' +
      score + '</li>';
  }).join('');
}

/* ---------- Interacción ---------- */
$('list').addEventListener('click', e => {
  const li = e.target.closest('.habit'); if (!li) return;
  const h = state.habits.find(x => x.id == li.dataset.id); if (!h) return;

  if (e.target.closest('.del')) {
    state.habits = state.habits.filter(x => x !== h);
    if (state.freeze && state.freeze.ids.includes(h.id)) {
      state.freeze.ids = state.freeze.ids.filter(id => id !== h.id);
      if (!state.freeze.ids.length) { loseFreeze(); toast('bad', 'Has borrado el hábito que salvaba la racha. La racha se ha perdido.'); }
    }
    save(); render(); return;
  }
  const btn = e.target.closest('.check'); if (!btn) return;
  if (!isActive(h)) { toast('info', 'Este hábito empieza mañana.'); return; }
  if (h.late) { restart(li, 'shake'); toast('bad', 'Se pasó la hora de este hábito. Mañana tienes otra oportunidad.'); return; }

  h.done = !h.done;
  h.doneAt = h.done ? now().getTime() : null;
  if (h.done) {
    state.xp += 10;
    const r = btn.getBoundingClientRect();
    floatXP(r); burst(r.left + r.width / 2, r.top + r.height / 2, 18);
  } else state.xp = Math.max(0, state.xp - 10);

  const rescued = h.done && h.recover && checkRecovery();
  const act = activeHabits();
  const perfect = act.length && act.every(x => x.done);
  if (perfect && !state.bonus) { state.bonus = true; state.xp += 20; }
  if (rescued) {
    if (perfect) state.bonusShown = true;
    save(); render(); bump('streakChip'); confettiRain();
    toast('good', '¡Racha salvada! Mantienes tus ' + state.streak + (state.streak === 1 ? ' día' : ' días') + ', aunque ayer no suma.');
    return;
  }
  if (perfect && state.bonus && h.done && !state.bonusShown) {
    state.bonusShown = true;
    save(); render(); bump('xpChip');
    confettiRain(); toast('good', '¡Día completado! +20 XP de bonus.');
  } else { save(); render(); if (h.done) bump('xpChip'); }
});

$('addForm').addEventListener('submit', e => {
  e.preventDefault();
  const inp = $('newHabit'), time = $('newTime'), name = inp.value.trim();
  if (!name) { inp.classList.add('err'); showHint('Escribe un nombre para el hábito.'); inp.focus(); return; }
  hideHint();
  const deadline = time.value || null;
  const tomorrow = deadline && now() >= deadlineOf(state.dayKey, deadline);
  state.habits.push({
    id: state.nextId++, name, deadline, hist: [], done: false, doneAt: null, late: false, missedYesterday: false,
    activeFrom: tomorrow ? nextKey(state.dayKey) : state.dayKey
  });
  inp.value = ''; time.value = '';
  save(); render();
  if (tomorrow) toast('info', 'Las ' + deadline + ' ya pasaron hoy: «' + esc(name) + '» empieza mañana.');
});
$('newHabit').addEventListener('input', () => { $('newHabit').classList.remove('err'); hideHint(); });
function showHint(t){ const h = $('hint'); h.textContent = t; h.hidden = false; }
function hideHint(){ $('hint').hidden = true; }

// Herramientas de demo
let resetArmed = null;
document.querySelector('.tool-grid').addEventListener('click', e => {
  const b = e.target.closest('[data-tool]'); if (!b) return;
  const tool = b.dataset.tool;
  if (tool === 'reset') {
    if (!resetArmed) {
      b.textContent = '¿Seguro? Toca otra vez';
      resetArmed = setTimeout(() => { b.textContent = 'Reiniciar demo'; resetArmed = null; }, 3000);
      return;
    }
    clearTimeout(resetArmed); resetArmed = null; b.textContent = 'Reiniciar demo';
    state = seed(); save(); render();
    toast('info', 'Demo reiniciada con los datos de ejemplo y la hora real.');
    return;
  }
  if (tool === 'hour') state.offset += 3600000;
  if (tool === 'late') {
    const target = deadlineOf(state.dayKey, '23:59');
    if (now() >= target) { toast('info', 'Ya son más de las 23:59. Usa «Pasar al día siguiente».'); return; }
    state.offset += target - now();
  }
  if (tool === 'midnight') state.offset += dateOfKey(nextKey(state.dayKey)).getTime() + 1000 - now().getTime();
  save();
  if (!tick() && tool !== 'midnight') toast('info', 'Reloj adelantado: ahora son las ' + fmtTime(now()) + '.');
});

// Pestañas
document.querySelector('.tabbar').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  const tab = b.dataset.tab;
  document.querySelectorAll('.tabbar button').forEach(x => x.toggleAttribute('aria-current', x === b));
  if (b.hasAttribute('aria-current')) b.setAttribute('aria-current', 'page');
  $('viewHoy').hidden = tab !== 'hoy';
  $('viewRanking').hidden = tab !== 'ranking';
  if (tab === 'ranking') renderRanking();
  window.scrollTo({ top: 0 });
});
document.querySelector('.seg').addEventListener('click', e => {
  const b = e.target.closest('[data-sort]'); if (!b) return;
  state.sort = b.dataset.sort; save(); renderRanking();
});

/* ---------- Efectos ---------- */
function restart(el, cls){ el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
function bump(id){ restart($(id), 'bump'); }
function shake(id){ const el = document.querySelector('.habit[data-id="' + id + '"]'); if (el) restart(el, 'shake'); }
function floatXP(r){
  const s = document.createElement('span');
  s.className = 'xpfloat'; s.textContent = '+10 XP';
  s.style.left = (r.right + 6) + 'px'; s.style.top = r.top + 'px';
  document.body.appendChild(s); setTimeout(() => s.remove(), 950);
}
let toastTimer;
function toast(kind, html){
  const t = $('toast');
  t.className = 'toast ' + kind;
  t.innerHTML = (kind === 'bad' ? ICON.alert : ICON.okc) + '<span>' + html + '</span>';
  requestAnimationFrame(() => t.classList.add('show'));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3400);
}

// Confeti en canvas
const cv = $('fx'), cx = cv.getContext('2d');
let parts = [], raf = null;
const COLORS = ['#22E08A', '#14C8B4', '#1A7CF5', '#8EC5FF', '#FFFFFF'];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function size(){ cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio; cx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0); }
size(); addEventListener('resize', size);
function burst(x, y, n){
  if (reduceMotion) return;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 4;
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 2, r: 3 + Math.random() * 3, c: COLORS[i % COLORS.length], life: 40 + Math.random() * 20, rot: Math.random() * 6 });
  }
  loop();
}
function confettiRain(){
  if (reduceMotion) return;
  for (let i = 0; i < 120; i++)
    parts.push({ x: Math.random() * innerWidth, y: -20 - Math.random() * 200, vx: (Math.random() - .5) * 2, vy: 2 + Math.random() * 3, r: 4 + Math.random() * 4, c: COLORS[i % COLORS.length], life: 160, rot: Math.random() * 6 });
  loop();
}
function loop(){
  if (raf) return;
  const step = () => {
    cx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life-- > 0 && p.y < innerHeight + 30);
    parts.forEach(p => {
      p.vy += .12; p.x += p.vx; p.y += p.vy; p.rot += .1;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot);
      cx.globalAlpha = Math.min(1, p.life / 20); cx.fillStyle = p.c; cx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); cx.restore();
    });
    raf = parts.length ? requestAnimationFrame(step) : (cx.clearRect(0, 0, innerWidth, innerHeight), null);
  };
  raf = requestAnimationFrame(step);
}

/* ---------- Arranque ---------- */
state = load();
save();
render();
tick();
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
