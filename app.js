'use strict';
/* LUDO · Prototipo B «Social» (basado en el MVP de hábitos)
   NUEVO en este prototipo:
   - Ligas semanales (Bronce → Diamante): los 3 primeros suben y los 2 últimos bajan cada lunes.
   - Misiones diarias con recompensa en gemas y cofre diario.
   - Gemas y Tienda: protector de racha, Doble XP 15 min y marco dorado para el ranking.
   - Amigos: actividad en directo (con botón «Animar») y reto 1 contra 1 de 7 días.
   ---- Reglas originales del MVP: ----
   - Usa la hora real del dispositivo. Un hábito con hora límite se incumple en cuanto pasa esa hora.
   - A las 00:00 se cierra el día: lo que no esté hecho se pierde y la racha se evalúa.
   - Congelar racha: si lo único que fallaste fueron hábitos con hora límite, la racha se congela.
     Al día siguiente, al completar esos mismos hábitos (dentro de su hora), se salva sin sumar el día fallado.
     Si no los completas, la racha se pierde.
   - Todo se guarda en el navegador (localStorage). El ranking es simulado, sin servidor.
   - "Herramientas de demo" adelanta el reloj de la app (desfase guardado en state.offset). */

const STORE = 'ludo-proto-b-v1';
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
  trophy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7"/></svg>',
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
  ['Pablo', 15, 2210, .93, 260], ['Isaac', 12, 1840, .9, 190], ['Iker', 9, 1320, .85, 165], ['John', 6, 760, .78, 120],
  ['Hugo', 3, 520, .7, 95], ['Nico', 1, 300, .6, 60], ['Anto', 0, 150, .5, 30]
];
const freshRivals = () => RIVALS.map((r, i) => ({ id: 'r' + i, name: r[0], streak: r[1], xp: r[2], p: r[3], weekXp: r[4] }));
// Campos nuevos del prototipo B (también rellenan datos guardados de versiones anteriores)
function extrasDefaults(){
  const t = Date.now();
  return {
    gems: 120, protectors: 1, boostUntil: 0, frame: false,
    league: 1, weekXp: 140, xpToday: 0, addedToday: false, cheersToday: 0,
    quests: null,
    duel: { rival: 'r1', me: [1, 1, 0], them: [1, 0, 1] },
    feed: [
      { id: 'f1', who: 'r0', text: 'ha completado «Correr 5 km»', t: t - 4 * 60000 },
      { id: 'f2', who: 'r2', text: 'lleva 9 días de racha 🔥', t: t - 22 * 60000 },
      { id: 'f3', who: 'r1', text: 'ha cerrado un día perfecto ✨', t: t - 65 * 60000 },
      { id: 'f4', who: 'r4', text: 'ha completado «Estudiar inglés»', t: t - 130 * 60000 }
    ],
    nextFeed: 5
  };
}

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
    v: 1, dayKey: k, offset: 0, streak: 4, xp: 480, bonus: false, nextId: 5, sort: 'liga', prevOrder: null, ...extrasDefaults(),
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
      const def = extrasDefaults();
      Object.keys(def).forEach(key => { if (s[key] === undefined) s[key] = def[key]; });
      s.rivals.forEach((r, i) => { if (r.weekXp === undefined) r.weekXp = RIVALS[i][4]; });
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
  const me = { id: 'me', name: 'Tú', streak: state.streak, xp: state.xp, weekXp: state.weekXp, me: true };
  return [me, ...state.rivals].sort((a, b) =>
    mode === 'liga' ? (b.weekXp - a.weekXp || b.xp - a.xp) :
    mode === 'xp' ? (b.xp - a.xp || b.streak - a.streak) : (b.streak - a.streak || b.xp - a.xp));
}

// Cierra el día en curso (se llama al pasar las 00:00)
function closeDay(){
  const k = state.dayKey;
  state.prevOrder = { streak: board('streak').map(u => u.id), xp: board('xp').map(u => u.id), liga: board('liga').map(u => u.id) };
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
  let froze = false, usedProtector = false;
  if (perfect) state.streak++;
  else if (act.length && !otherMissed.length && state.streak > 0) {
    // Solo fallaron hábitos con hora: se congela la racha
    state.freeze = { ids: timeMissed.map(h => h.id), streak: state.streak };
    timeMissed.forEach(h => { h.recover = true; });
    froze = true;
  } else if (state.protectors > 0 && state.streak > 0) {
    // NUEVO: el protector de racha (comprado en la tienda) evita perder la racha
    state.protectors--; usedProtector = true;
  } else state.streak = 0;
  // El resto de usuarios simulados también "juegan" su día
  state.rivals.forEach(r => {
    const g = Math.random() < r.p ? 30 + Math.round(Math.random() * 50) : Math.round(Math.random() * 15);
    if (g >= 30) r.streak++; else r.streak = 0;
    r.xp += g; r.weekXp += g;
  });
  const duel = advanceDuel(perfect);
  state.dayKey = nextKey(k);
  state.bonus = false; state.bonusShown = false;
  state.xpToday = 0; state.addedToday = false; state.cheersToday = 0;
  const week = dateOfKey(state.dayKey).getDay() === 1 ? closeWeek() : null;
  return { perfect, missed, active: act.length, froze, lostFreeze, frozenNames: timeMissed.map(h => h.name), usedProtector, duel, week };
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
  if (s.week) toast(s.week.kind, s.week.text);
  if (s.duel) toast(s.duel.kind, s.duel.text);
  if (s.usedProtector) { bump('streakChip'); toast('info', '🛡️ Protector usado: tu racha de ' + state.streak + ' días sigue viva.'); return; }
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
  renderExtras();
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

// renderRanking() ahora está en el bloque del prototipo B (abajo), con ligas y zonas de ascenso/descenso.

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
    h.xpGot = gain(10); addXP(h.xpGot);
    const r = btn.getBoundingClientRect();
    floatXP(r, h.xpGot); burst(r.left + r.width / 2, r.top + r.height / 2, 18);
  } else addXP(-(h.xpGot || 10));

  const rescued = h.done && h.recover && checkRecovery();
  const act = activeHabits();
  const perfect = act.length && act.every(x => x.done);
  if (perfect && !state.bonus) { state.bonus = true; addXP(20); }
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
  state.addedToday = true;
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
    state = seed(); save(); render(); renderQuests(); renderShop();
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
  $('viewMisiones').hidden = tab !== 'misiones';
  $('viewTienda').hidden = tab !== 'tienda';
  if (tab === 'ranking') renderRanking();
  if (tab === 'misiones') renderQuests();
  if (tab === 'tienda') renderShop();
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
function floatXP(r, n){
  const s = document.createElement('span');
  s.className = 'xpfloat' + (n > 10 ? ' boost' : ''); s.textContent = '+' + (n || 10) + ' XP';
  s.style.left = (r.right + 6) + 'px'; s.style.top = r.top + 'px';
  document.body.appendChild(s); setTimeout(() => s.remove(), 950);
}
// Cola de avisos: si llegan varios a la vez se enseñan uno detrás de otro (máx. 3 en espera)
let toastQ = [], toastBusy = false;
function toast(kind, html){
  toastQ.push([kind, html]);
  if (toastQ.length > 3) toastQ.shift();
  if (!toastBusy) nextToast();
}
function nextToast(){
  const it = toastQ.shift();
  if (!it) { toastBusy = false; return; }
  toastBusy = true;
  const [kind, html] = it, t = $('toast');
  t.className = 'toast ' + kind;
  t.innerHTML = (kind === 'bad' ? ICON.alert : ICON.okc) + '<span>' + html + '</span>';
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => { t.classList.remove('show'); setTimeout(nextToast, 300); }, toastQ.length ? 2600 : 3400);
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


/* =====================================================================
   PROTOTIPO B · Funciones nuevas
   ===================================================================== */
const GEM = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 3h10l4 6-9 12L3 9z" opacity=".35"/><path d="M7 3h10l4 6H3zM3 9h18l-9 12z"/><path d="M12 21 8 9l4-6 4 6z" fill="#fff" opacity=".35"/></svg>';
const LEAGUES = [
  { name: 'Bronce',   color: '#C98A4B' },
  { name: 'Plata',    color: '#9FB3C8' },
  { name: 'Oro',      color: '#F5B524' },
  { name: 'Zafiro',   color: '#1A7CF5' },
  { name: 'Diamante', color: '#14C8B4' }
];
const UP = 3, DOWN = 2;  // cuántos suben y cuántos bajan cada semana
const rivalById = id => state.rivals.find(r => r.id === id);

/* ---------- XP con Doble XP ---------- */
const boostOn = () => state.boostUntil > now().getTime();
const gain = n => boostOn() ? n * 2 : n;
function addXP(n){
  state.xp = Math.max(0, state.xp + n);
  state.weekXp = Math.max(0, state.weekXp + n);
  state.xpToday = Math.max(0, state.xpToday + n);
}

/* ---------- Liga semanal ---------- */
function weekEnd(){ // domingo a las 24:00 de la semana en curso
  const d = dateOfKey(state.dayKey); d.setDate(d.getDate() + (7 - d.getDay()) % 7 + 1); return d;
}
function closeWeek(){
  const list = board('liga'), pos = list.findIndex(u => u.me), n = list.length, L = state.league;
  let res;
  if (pos < UP && L < LEAGUES.length - 1) { state.league++; res = { kind: 'good', text: '🏆 ¡Has ascendido a la liga ' + LEAGUES[state.league].name + '! +40 gemas' }; state.gems += 40; }
  else if (pos >= n - DOWN && L > 0) { state.league--; res = { kind: 'bad', text: 'Has bajado a la liga ' + LEAGUES[state.league].name + '. ¡Esta semana la recuperas!' }; }
  else res = { kind: 'info', text: 'Semana cerrada: terminaste #' + (pos + 1) + ' y sigues en ' + LEAGUES[state.league].name + '.' };
  state.weekXp = 0; state.rivals.forEach(r => { r.weekXp = 0; });
  state.prevOrder = null;
  return res;
}

/* ---------- Reto 1 contra 1 ---------- */
function advanceDuel(perfect){
  const d = state.duel; if (!d) return null;
  const r = rivalById(d.rival);
  d.me.push(perfect ? 1 : 0);
  d.them.push(Math.random() < r.p ? 1 : 0);
  if (d.me.length < 7) return null;
  const a = d.me.reduce((x, y) => x + y, 0), b = d.them.reduce((x, y) => x + y, 0);
  const next = state.rivals[(state.rivals.indexOf(r) + 1) % state.rivals.length];
  state.duel = { rival: next.id, me: [], them: [] };
  if (a > b) { state.gems += 50; return { kind: 'good', text: '⚔️ ¡Ganaste el reto contra ' + esc(r.name) + ' (' + a + '-' + b + ')! +50 gemas' }; }
  if (a < b) return { kind: 'bad', text: esc(r.name) + ' ganó el reto (' + b + '-' + a + '). Nuevo reto contra ' + esc(next.name) + '.' };
  state.gems += 15; return { kind: 'info', text: 'Empate en el reto con ' + esc(r.name) + '. +15 gemas para cada uno.' };
}

/* ---------- Misiones diarias ---------- */
// Cada misión calcula su progreso a partir del estado, así nunca se desincroniza
const doneToday = () => activeHabits().filter(h => h.done);
const QUESTS = {
  done2:  { text: 'Completa 2 hábitos',                    goal: 2,  gems: 10, prog: () => doneToday().length },
  done3:  { text: 'Completa 3 hábitos',                    goal: 3,  gems: 15, prog: () => doneToday().length },
  all:    { text: 'Cierra el día perfecto',                goal: 1,  gems: 20, prog: () => +(activeHabits().length > 0 && activeHabits().every(h => h.done)) },
  early:  { text: 'Completa un hábito antes de las 12:00', goal: 1,  gems: 15, prog: () => +doneToday().some(h => new Date(h.doneAt).getHours() < 12) },
  timed:  { text: 'Completa a tiempo un hábito con hora',  goal: 1,  gems: 15, prog: () => +doneToday().some(h => h.deadline) },
  xp40:   { text: 'Gana 40 XP hoy',                        goal: 40, gems: 15, prog: () => state.xpToday },
  add:    { text: 'Crea un hábito nuevo',                  goal: 1,  gems: 5,  prog: () => +state.addedToday },
  cheer2: { text: 'Anima a 2 amigos',                      goal: 2,  gems: 10, prog: () => state.cheersToday }
};
function ensureQuests(){
  if (state.quests && state.quests.k === state.dayKey) return;
  // Se eligen 3 misiones según la fecha (siempre las mismas para el mismo día)
  let seedN = Number(state.dayKey.replace(/-/g, ''));
  const rnd = () => (seedN = (seedN * 9301 + 49297) % 233280) / 233280;
  const ids = Object.keys(QUESTS).sort(() => rnd() - .5);
  const pick = [ids.find(i => i.startsWith('done') || i === 'all'), ...ids.filter(i => !i.startsWith('done') && i !== 'all')].slice(0, 3);
  state.quests = { k: state.dayKey, ids: pick, claimed: [], chest: false };
}
const questState = id => { const q = QUESTS[id], p = Math.min(q.goal, q.prog()); return { ...q, id, p, done: p >= q.goal, claimed: state.quests.claimed.includes(id) }; };

function renderQuests(){
  ensureQuests();
  const qs = state.quests.ids.map(questState);
  const left = dateOfKey(nextKey(state.dayKey)) - now();
  $('questTimer').textContent = 'Se renuevan en ' + fmtLeft(left);
  $('questList').innerHTML = qs.map(q =>
    '<li class="quest' + (q.claimed ? ' claimed' : q.done ? ' ready' : '') + '">' +
      '<div class="qinfo"><b>' + q.text + '</b>' +
        '<div class="qbar"><i style="width:' + (q.p / q.goal * 100) + '%"></i><span>' + q.p + '/' + q.goal + '</span></div></div>' +
      (q.claimed ? '<span class="qdone">' + ICON.okc + '</span>'
        : '<button class="qclaim" type="button" data-claim="' + q.id + '"' + (q.done ? '' : ' disabled') + '>' + GEM + q.gems + '</button>') +
    '</li>').join('');
  const all = qs.every(q => q.claimed);
  const c = $('chest');
  c.className = 'chest' + (state.quests.chest ? ' open' : all ? ' ready' : '');
  $('chestText').textContent = state.quests.chest ? 'Cofre abierto. Vuelve mañana a por más.'
    : all ? '¡Listo! Ábrelo para ganar 25 gemas.' : 'Reclama las 3 misiones para abrirlo (' + qs.filter(q => q.claimed).length + '/3).';
  $('chestBtn').disabled = !all || state.quests.chest;
}
$('questList').addEventListener('click', e => {
  const b = e.target.closest('[data-claim]'); if (!b || b.disabled) return;
  const q = questState(b.dataset.claim); if (!q.done || q.claimed) return;
  state.quests.claimed.push(q.id); state.gems += q.gems;
  const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 16);
  save(); render(); renderQuests(); bump('gemChip');
  toast('good', 'Misión completada: +' + q.gems + ' gemas');
});
$('chestBtn').addEventListener('click', () => {
  if (state.quests.chest) return;
  state.quests.chest = true; state.gems += 25;
  save(); render(); renderQuests(); bump('gemChip'); confettiRain();
  toast('good', '🎁 ¡Cofre diario abierto! +25 gemas');
});

/* ---------- Tienda ---------- */
const SHOP = [
  { id: 'protector', icon: '🛡️', name: 'Protector de racha', desc: 'Si un día fallas, tu racha no se pierde. Se gasta solo. Máximo 2.', price: 50,
    owned: () => state.protectors + '/2', can: () => state.protectors < 2, buy: () => { state.protectors++; } },
  { id: 'boost', icon: '⚡', name: 'Doble XP · 15 min', desc: 'Cada hábito que completes vale el doble de XP durante 15 minutos.', price: 30,
    owned: () => boostOn() ? 'Activo' : '', can: () => !boostOn(), buy: () => { state.boostUntil = now().getTime() + 15 * 60000; } },
  { id: 'frame', icon: '👑', name: 'Marco dorado', desc: 'Tu avatar luce un marco dorado en el ranking. Para siempre.', price: 80,
    owned: () => state.frame ? 'Comprado' : '', can: () => !state.frame, buy: () => { state.frame = true; } }
];
function renderShop(){
  $('shopGems').innerHTML = GEM + '<b>' + state.gems + '</b> gemas';
  $('shopList').innerHTML = SHOP.map(it => {
    const can = it.can(), afford = state.gems >= it.price, own = it.owned();
    return '<li class="item">' +
      '<span class="iicon">' + it.icon + '</span>' +
      '<div class="iinfo"><b>' + it.name + (own ? ' <em>' + own + '</em>' : '') + '</b><small>' + it.desc + '</small></div>' +
      '<button class="buy" type="button" data-buy="' + it.id + '"' + (can && afford ? '' : ' disabled') + '>' +
        (can ? GEM + it.price : '✓') + '</button></li>';
  }).join('') +
  '<li class="item soon"><span class="iicon">💎</span><div class="iinfo"><b>Pack de 500 gemas <em>Próximamente</em></b>' +
  '<small>Idea de monetización: compra de gemas con dinero real (modelo freemium, como Duolingo).</small></div><button class="buy" disabled>2,99 €</button></li>';
}
$('shopList').addEventListener('click', e => {
  const b = e.target.closest('[data-buy]'); if (!b || b.disabled) return;
  const it = SHOP.find(x => x.id === b.dataset.buy);
  if (!it.can() || state.gems < it.price) return;
  state.gems -= it.price; it.buy();
  save(); render(); renderShop(); bump('gemChip');
  const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 20);
  toast('good', 'Has comprado ' + it.icon + ' ' + it.name + '.');
});

/* ---------- Ranking con ligas ---------- */
function renderRanking(){
  const mode = state.sort, list = board(mode), pos = list.findIndex(u => u.me);
  const prev = state.prevOrder ? state.prevOrder[mode] : null;
  const me = list[pos], n = list.length, L = LEAGUES[state.league];
  const nm = u => esc(u.name).replace(/\.$/, '');

  let tip;
  if (mode === 'liga') {
    if (pos < UP) tip = state.league < LEAGUES.length - 1 ? 'Estás en zona de ascenso. ¡Aguanta hasta el domingo para subir a ' + LEAGUES[state.league + 1].name + '!' : 'Estás en lo más alto. ¡Defiende tu puesto!';
    else { const tgt = list[UP - 1]; tip = 'Te faltan ' + (tgt.weekXp - me.weekXp + 1) + ' XP esta semana para entrar en zona de ascenso (adelantar a ' + nm(tgt) + ').'; }
    if (pos >= n - DOWN && state.league > 0) tip = '⚠️ Estás en zona de descenso. Completa hábitos para salir de ella.';
  } else if (pos === 0) tip = 'Vas primero. Mantén la racha para que nadie te alcance.';
  else {
    const above = list[pos - 1];
    if (mode === 'xp') tip = 'Te faltan ' + (above.xp - me.xp + 1) + ' XP para adelantar a ' + nm(above) + '.';
    else {
      const gap = above.streak - me.streak;
      tip = gap === 0 ? 'Empatas en racha con ' + nm(above) + '. Suma XP para adelantarle.'
        : (gap === 1 ? 'Te falta 1 día' : 'Te faltan ' + gap + ' días') + ' de racha para alcanzar a ' + nm(above) + '.';
    }
  }
  const lg = $('league');
  lg.style.setProperty('--lg', L.color);
  lg.innerHTML = mode === 'liga'
    ? '<div class="lghead"><span class="lgicon">' + ICON.trophy + '</span><div><small>Liga ' + L.name + '</small><b>Termina en ' + fmtLeft(weekEnd() - now()) + '</b></div></div>' +
      '<div class="lgsteps">' + LEAGUES.map((x, i) => '<i class="' + (i < state.league ? 'past' : i === state.league ? 'cur' : '') + '" style="--c:' + x.color + '" title="' + x.name + '"></i>').join('') + '</div>' +
      '<div class="league-pos"><strong>#' + (pos + 1) + '</strong><span>de ' + n + ' · ' + state.weekXp + ' XP esta semana</span></div><p>' + tip + '</p>'
    : '<small>Tu posición · por ' + (mode === 'xp' ? 'XP' : 'racha') + '</small>' +
      '<div class="league-pos"><strong>#' + (pos + 1) + '</strong><span>de ' + n + '</span></div><p>' + tip + '</p>';
  lg.classList.toggle('isliga', mode === 'liga');

  document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.sort === mode));

  $('rank').innerHTML = list.map((u, i) => {
    let move = '';
    if (prev) {
      const old = prev.indexOf(u.id);
      if (old >= 0 && old !== i) move = '<span class="move ' + (old > i ? 'up' : 'down') + '">' + (old > i ? ICON.up : ICON.down) + Math.abs(old - i) + '</span>';
    }
    const initials = u.me ? 'TÚ' : u.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    const color = u.me ? '' : ' c' + (parseInt(u.id.slice(1), 10) % 5);
    const score = mode === 'liga' ? '<span class="score xp">' + ICON.bolt + u.weekXp + '</span>'
      : mode === 'xp' ? '<span class="score xp">' + ICON.bolt + u.xp + '</span>'
      : '<span class="score' + (u.streak ? '' : ' cold') + '">' + ICON.flame + u.streak + '</span>';
    const sub = mode === 'streak' ? u.xp + ' XP' : 'Racha de ' + u.streak + (u.streak === 1 ? ' día' : ' días');
    let zone = '';
    if (mode === 'liga') {
      if (i < UP && state.league < LEAGUES.length - 1) zone = ' zup';
      if (i >= n - DOWN && state.league > 0) zone = ' zdown';
    }
    const divider = mode === 'liga' && i === UP && state.league < LEAGUES.length - 1 ? '<li class="zline up">▲ Suben los ' + UP + ' primeros</li>'
      : mode === 'liga' && i === n - DOWN && state.league > 0 ? '<li class="zline down">▼ Bajan los ' + DOWN + ' últimos</li>' : '';
    return divider + '<li class="row' + (u.me ? ' me' : '') + (u.me && state.frame ? ' framed' : '') + (i < 3 ? ' p' + (i + 1) : '') + zone + '"' + (u.me ? ' aria-current="true"' : '') + '>' +
      '<span class="pos">' + (i + 1) + '</span>' +
      '<span class="avatar' + color + '" aria-hidden="true">' + initials + '</span>' +
      '<span class="who"><b>' + esc(u.name) + '</b><small>' + sub + move + '</small></span>' +
      score + '</li>';
  }).join('');

  renderSocial();
}

/* ---------- Amigos: reto y actividad ---------- */
function fmtAgo(t){
  const m = Math.max(0, Math.round((now().getTime() - t) / 60000));
  return m < 1 ? 'ahora' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.floor(m / 60) + ' h' : 'hace ' + Math.floor(m / 1440) + ' d';
}
function renderSocial(){
  const d = state.duel, r = rivalById(d.rival);
  const a = d.me.reduce((x, y) => x + y, 0), b = d.them.reduce((x, y) => x + y, 0);
  const dots = arr => Array.from({ length: 7 }, (_, i) => '<i class="' + (i < arr.length ? (arr[i] ? 'ok' : 'ko') : i === arr.length ? 'now' : '') + '"></i>').join('');
  $('duel').innerHTML =
    '<div class="dhead"><b>⚔️ Reto semanal</b><small>Día ' + Math.min(7, d.me.length + 1) + ' de 7 · gana quien cierre más días perfectos</small></div>' +
    '<div class="dside"><span class="avatar me">TÚ</span><div class="ddots">' + dots(d.me) + '</div><strong>' + a + '</strong></div>' +
    '<div class="dside"><span class="avatar c' + (parseInt(r.id.slice(1), 10) % 5) + '">' + r.name.slice(0, 2).toUpperCase() + '</span><div class="ddots">' + dots(d.them) + '</div><strong>' + b + '</strong></div>' +
    '<p>' + (a > b ? 'Vas ganando a ' + esc(r.name) + '. Premio: 50 gemas.' : a < b ? esc(r.name) + ' va por delante. ¡Cierra hoy el día perfecto!' : 'Vais empatados con ' + esc(r.name) + '.') + '</p>';

  $('feed').innerHTML = state.feed.slice().reverse().map(f => {
    const u = rivalById(f.who); if (!u) return '';
    return '<li><span class="avatar c' + (parseInt(u.id.slice(1), 10) % 5) + '">' + u.name.slice(0, 2).toUpperCase() + '</span>' +
      '<div><b>' + esc(u.name) + '</b> ' + f.text + '<small>' + fmtAgo(f.t) + '</small></div>' +
      '<button type="button" class="cheer' + (f.cheered ? ' on' : '') + '" data-cheer="' + f.id + '"' + (f.cheered ? ' disabled' : '') + '>' + (f.cheered ? '¡Animado!' : '👏 Animar') + '</button></li>';
  }).join('');
}
$('feed').addEventListener('click', e => {
  const b = e.target.closest('[data-cheer]'); if (!b) return;
  const f = state.feed.find(x => x.id === b.dataset.cheer); if (!f || f.cheered) return;
  f.cheered = true; state.cheersToday++;
  const r = b.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 10);
  save(); render();
  toast('info', 'Has animado a ' + esc(rivalById(f.who).name) + ' 👏');
});

// Actividad simulada «en directo»: cada ~20 s un amigo hace algo
const FEED_HABITS = ['Correr 5 km', 'Leer 30 páginas', 'Estudiar inglés', 'Ir al gimnasio', 'Meditar 10 min', 'Dormir 8 h', 'Cocinar sano', 'Practicar guitarra'];
function liveActivity(){
  const r = state.rivals[Math.floor(Math.random() * state.rivals.length)];
  const g = 10 + Math.floor(Math.random() * 3) * 10;
  r.xp += g; r.weekXp += g;
  const text = Math.random() < .75 ? 'ha completado «' + FEED_HABITS[Math.floor(Math.random() * FEED_HABITS.length)] + '»'
    : 'lleva ' + Math.max(1, r.streak) + ' días de racha 🔥';
  state.feed.push({ id: 'f' + (state.nextFeed++), who: r.id, text, t: now().getTime() });
  if (state.feed.length > 8) state.feed.shift();
  save();
  if (!$('viewRanking').hidden) renderRanking();
}
setInterval(liveActivity, 20000);

/* ---------- Cabecera y resumen en Hoy ---------- */
function renderExtras(){
  $('gems').textContent = state.gems;
  ensureQuests();
  const qs = state.quests.ids.map(questState), ready = qs.filter(q => q.done && !q.claimed).length;
  $('qmini').innerHTML = '<div><b>🎯 Misiones de hoy</b><small>' + qs.filter(q => q.claimed).length + '/3 reclamadas' +
    (ready ? ' · <em>' + ready + ' lista' + (ready > 1 ? 's' : '') + ' para reclamar</em>' : '') + '</small></div>' +
    '<div class="qdots">' + qs.map(q => '<i class="' + (q.claimed ? 'ok' : q.done ? 'ready' : '') + '" style="--p:' + (q.p / q.goal * 100) + '%"></i>').join('') + '</div>';
  $('qmini').classList.toggle('ping', ready > 0);
  $('shieldChip').hidden = !state.protectors;
  $('shields').textContent = state.protectors;
  if (!$('viewMisiones').hidden) renderQuests();
  if (!$('viewTienda').hidden) renderShop();
}
$('qmini').addEventListener('click', () => document.querySelector('[data-tab="misiones"]').click());
function updateBoost(){
  const on = boostOn(), bb = $('boostBar');
  bb.hidden = !on;
  if (on) {
    const left = state.boostUntil - now().getTime();
    $('boostLeft').textContent = Math.floor(left / 60000) + ':' + pad(Math.floor(left / 1000) % 60);
  }
}
setInterval(() => {
  updateBoost();
  if (!$('viewMisiones').hidden) $('questTimer').textContent = 'Se renuevan en ' + fmtLeft(dateOfKey(nextKey(state.dayKey)) - now());
}, 1000);

/* ---------- Arranque ---------- */
state = load();
save();
render();
updateBoost();
tick();
setInterval(tick, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
