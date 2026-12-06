// Quartermaster: the app's data rules, with no page code, so the tests can load
// this file in Node and call the same functions the page does.
//
// Saved data (see normalize) is one object:
//   firearms:    [{ id, name, make, model, type, caliber, serial, acquired, baseRounds, price, location, notes, added, suppressor }]
//                suppressor is null, or a rifle's suppressor setup (see
//                suppressor-model.js, which index.html loads before this file)
//   sessions:    [{ id, date, location, notes, guns: [{ firearmId, rounds, malfunctions, ammo: [{ ammoId, rounds }] }] }]
//                range trips, each with every firearm shot on it and the ammo it
//                went through (ammoId null: not from the ammo list); a firearm's
//                rounds are its ammo lines added up
//   tasks:       [{ id, firearmId, name, kind, everyRounds, everyMonths, lastDate, lastRounds, notes }]
//                kind is 'regular' (cleaning, batteries) or 'longterm' (springs,
//                cam pins, parts replaced every few thousand rounds)
//   maintenance: [{ id, firearmId, taskId, name, date, rounds, notes, partsUsed: [{ partId, qty }] }]
//   parts:       [{ id, name, firearmId, quantity, min, number, location, notes }]
//   ammo:        [{ id, caliber, name, quantity, min, use, location, notes }]
//   defaults:    { everyRounds, everyMonths }   the cleaning task new firearms start with
//   startedOn:   'YYYY-MM-DD'
//   (price is no longer asked for or shown; a price saved earlier is kept)

// The suppressor gas model: a global in the page, a module in the tests.
const SUPPRESSOR = typeof ARModel !== 'undefined' ? ARModel : require('./suppressor-model.js');

const FIREARM_TYPES = [
  { id: 'handgun', name: 'Handgun', icon: 'handgun' },
  { id: 'rifle', name: 'Rifle', icon: 'rifle' },
  { id: 'shotgun', name: 'Shotgun', icon: 'shotgun' },
  { id: 'rimfire', name: 'Rimfire', icon: 'rimfire' },
  { id: 'other', name: 'Other', icon: 'crosshair' },
];

const DEFAULT_SCHEDULE = { everyRounds: 500, everyMonths: 6 };
const CLEANING_TASK = 'Clean and lubricate';

// The two kinds of service task. Regular upkeep comes around often; long-term
// work replaces wearing parts every couple thousand rounds or so.
const TASK_KINDS = [
  { id: 'regular', name: 'Regular maintenance', short: 'Regular', icon: 'droplet', hint: 'Cleaning, lubrication, batteries, zero checks' },
  { id: 'longterm', name: 'Long-term maintenance', short: 'Long-term', icon: 'gear', hint: 'Springs, cam pins, extractors, gas rings: parts replaced every few thousand rounds' },
];

// A sensible kind for a task from its name, for tasks saved before kinds
// existed and as the starting choice while a new task's name is typed.
// Upkeep words win, so "Replace optic battery" stays regular.
const REGULAR_WORDS = /clean|\blub|\boil|grease|wipe|\bbore\b|batter|\bzero|torque|\bdry\b|\brust\b|\bwax\b/i;
const LONGTERM_WORDS = /spring|\bcam\b|extractor|ejector|firing pin|striker|gas ring|o-ring|buffer|barrel|bolt|\blugs?\b|trigger|\bsear\b|hammer|\bpins?\b|rebuild|overhaul|replace/i;
function guessTaskKind(name) {
  const n = String(name || '');
  if (REGULAR_WORDS.test(n)) return 'regular';
  return LONGTERM_WORDS.test(n) ? 'longterm' : 'regular';
}

// A task counts as coming up once 80% of its rounds are used, or within
// 30 days of its date.
const SOON_FRACTION = 0.8;
const SOON_DAYS = 30;

// ---------- Dates ----------

function toIsoDate(d) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function parseIsoDate(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return new Date(y, m - 1, d);
}

const isIsoDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

// Adds whole months, keeping the day where it can (Jan 31 + 1 month = Feb 28).
function addMonths(iso, months) {
  const d = parseIsoDate(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, last));
  return toIsoDate(d);
}

// Days from `today` until an ISO date. Negative means it's in the past.
function daysUntil(iso, today = new Date()) {
  if (!iso) return null;
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((parseIsoDate(iso) - t) / 86400000);
}

// ---------- Numbers ----------

const toCount = (v) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const toMoney = (v) => {
  const n = Number(v);
  return v === '' || v === null || v === undefined || !Number.isFinite(n) || n < 0 ? null : n;
};
const toOptionalCount = (v) => (v === '' || v === null || v === undefined || !(Number(v) > 0) ? null : toCount(v));

// ---------- Range trips ----------

// Every firearm's part of every trip, as { tripId, date, firearmId, rounds,
// malfunctions, ammo }, or only one firearm's when given.
function gunEntries(data, firearmId = null) {
  const out = [];
  for (const s of data.sessions) {
    for (const g of s.guns) if (!firearmId || g.firearmId === firearmId) out.push({ tripId: s.id, date: s.date, ...g });
  }
  return out;
}

const tripRounds = (s) => s.guns.reduce((n, g) => n + g.rounds, 0);
const tripMalfunctions = (s) => s.guns.reduce((n, g) => n + g.malfunctions, 0);
const tripHas = (s, firearmId) => s.guns.some((g) => g.firearmId === firearmId);

// Ammo bookkeeping: a trip takes each firearm's rounds off the ammo it used.
// putBackAmmo undoes that (for an edit or a delete), for the whole trip or
// only some of its firearms.
function takeAmmo(data, guns) {
  for (const line of guns.flatMap((g) => g.ammo)) {
    const a = data.ammo.find((x) => x.id === line.ammoId);
    if (a) a.quantity = Math.max(0, a.quantity - line.rounds);
  }
}
function putBackAmmo(data, guns) {
  for (const line of guns.flatMap((g) => g.ammo)) {
    const a = data.ammo.find((x) => x.id === line.ammoId);
    if (a) a.quantity += line.rounds;
  }
}

// Ammo lines with the same ammo (or two "not from my list" lines) become one.
function mergeAmmoLines(lines) {
  const out = [];
  for (const l of lines) {
    const same = out.find((x) => x.ammoId === l.ammoId);
    if (same) same.rounds += l.rounds;
    else out.push({ ammoId: l.ammoId, rounds: l.rounds });
  }
  return out;
}

// Takes a firearm off every trip; trips left with no firearm go too.
function removeFirearmFromTrips(data, firearmId) {
  for (const s of data.sessions) s.guns = s.guns.filter((g) => g.firearmId !== firearmId);
  data.sessions = data.sessions.filter((s) => s.guns.length);
}

// ---------- Round counts ----------

// Rounds through a firearm: the count from before tracking plus every range
// trip, or only the trips on or before `asOf` (YYYY-MM-DD) when given.
function roundCount(data, firearmId, asOf = null) {
  const fa = data.firearms.find((f) => f.id === firearmId);
  if (!fa) return 0;
  return (fa.baseRounds || 0) + gunEntries(data, firearmId)
    .filter((s) => !asOf || s.date <= asOf)
    .reduce((sum, s) => sum + s.rounds, 0);
}

function totalRoundsFired(data) {
  return data.firearms.reduce((sum, f) => sum + roundCount(data, f.id), 0);
}

// Rounds logged at the range in a given year.
function roundsInYear(data, year) {
  return data.sessions.filter((s) => s.date.startsWith(`${year}-`)).reduce((sum, s) => sum + tripRounds(s), 0);
}

// ---------- Maintenance ----------

// Where a task stands:
//   { status: 'due' | 'soon' | 'ok', roundsLeft, dueDate, daysLeft, progress }
// roundsLeft is null for a task with no round interval, and dueDate for one
// with no time interval. progress (0 to 1+) is the larger share used of the two.
function taskStatus(task, data, today = new Date()) {
  const current = roundCount(data, task.firearmId);
  let status = 'ok';
  let progress = 0;
  let roundsLeft = null;
  let dueDate = null;
  let daysLeft = null;
  if (task.everyRounds) {
    const used = Math.max(0, current - (task.lastRounds || 0));
    roundsLeft = task.everyRounds - used;
    progress = Math.max(progress, used / task.everyRounds);
    if (roundsLeft <= 0) status = 'due';
    else if (used >= task.everyRounds * SOON_FRACTION) status = 'soon';
  }
  if (task.everyMonths && task.lastDate) {
    dueDate = addMonths(task.lastDate, task.everyMonths);
    daysLeft = daysUntil(dueDate, today);
    const span = Math.max(1, daysUntil(dueDate, parseIsoDate(task.lastDate)));
    progress = Math.max(progress, (span - daysLeft) / span);
    if (daysLeft <= 0) status = 'due';
    else if (daysLeft <= SOON_DAYS && status !== 'due') status = 'soon';
  }
  return { status, roundsLeft, dueDate, daysLeft, progress: Math.max(0, progress) };
}

const STATUS_RANK = { due: 0, soon: 1, ok: 2 };

// Every task with its status, what's due first.
function tasksByUrgency(data, today = new Date()) {
  return data.tasks
    .map((task) => ({ task, ...taskStatus(task, data, today) }))
    .sort((a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status] || b.progress - a.progress);
}

// How many rounds a firearm goes through a day, from its range trips over
// the last year (counted from its first trip, if that's more recent, and
// never over fewer than 30 days). 0 with no trips in that time.
function roundsPerDay(data, firearmId, today = new Date()) {
  const from = toIsoDate(new Date(today.getFullYear() - 1, today.getMonth(), today.getDate()));
  const trips = gunEntries(data, firearmId).filter((s) => s.date >= from && s.date <= toIsoDate(today));
  if (!trips.length) return 0;
  const first = trips.reduce((d, s) => (s.date < d ? s.date : d), trips[0].date);
  const days = Math.max(30, -daysUntil(first, today));
  return trips.reduce((n, s) => n + s.rounds, 0) / days;
}

// Roughly how many days until a task is due: its date, or its rounds left
// at the firearm's usual pace, whichever comes first. Negative when past
// due; Infinity when there's no way to tell (rounds only, and no recent
// trips to judge the pace by).
function daysUntilDue(st, rate) {
  const byDate = st.dueDate ? st.daysLeft : Infinity;
  let byRounds = Infinity;
  if (st.roundsLeft !== null) byRounds = st.roundsLeft <= 0 || rate > 0 ? st.roundsLeft / (rate || 1) : Infinity;
  return Math.min(byDate, byRounds);
}

// A firearm's tasks, the one due soonest in time first (most overdue first
// among those already due). Tasks whose timing can't be told come last,
// fewest rounds left first.
function tasksBySoonest(data, firearmId, today = new Date()) {
  const rate = roundsPerDay(data, firearmId, today);
  return data.tasks.filter((t) => t.firearmId === firearmId)
    .map((task) => {
      const st = { task, ...taskStatus(task, data, today) };
      return { ...st, eta: daysUntilDue(st, rate) };
    })
    .sort((a, b) => a.eta - b.eta
      || (a.roundsLeft ?? Infinity) - (b.roundsLeft ?? Infinity)
      || b.progress - a.progress);
}

// Marks a task done: its count starts again from `date` and `rounds`.
// Only moves it forward, so logging an older job doesn't undo a newer one.
function markTaskDone(task, date, rounds) {
  if (!task.lastDate || date >= task.lastDate) {
    task.lastDate = date;
    task.lastRounds = rounds;
  }
}

// ---------- Supplies ----------

const isLow = (entry) => entry.min !== null && entry.min !== undefined && entry.quantity <= entry.min;

// "9mm Luger", "9 mm luger" and "9MM LUGER" are the same caliber.
const caliberKey = (s) => String(s || '').toLowerCase().replace(/[\s.]+/g, '');

// Adds rounds to an ammo entry (a new box or case). Ignores anything that
// isn't a whole number above zero. Returns how many rounds were added.
function addRounds(entry, rounds) {
  const n = toCount(rounds);
  entry.quantity = toCount(entry.quantity) + n;
  return n;
}

// Ammo on hand for a caliber, in rounds.
function ammoFor(data, caliber) {
  const key = caliberKey(caliber);
  return key ? data.ammo.filter((a) => caliberKey(a.caliber) === key).reduce((n, a) => n + a.quantity, 0) : 0;
}

// ---------- Saved data ----------

const str = (v, max = 300) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const newId = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : String(Date.now() + Math.random()));
const idOf = (v) => (typeof v === 'string' && v ? v : newId());
const list = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);

// Fills in anything missing, so data from any version (or a backup) loads.
// Entries pointing at a firearm that no longer exists are dropped, except
// parts, which become general parts.
function normalize(data = {}) {
  const firearms = list(data.firearms).filter((f) => str(f.name)).map((f) => ({
    id: idOf(f.id),
    name: str(f.name, 60),
    make: str(f.make, 60),
    model: str(f.model, 60),
    type: FIREARM_TYPES.some((t) => t.id === f.type) ? f.type : 'other',
    caliber: str(f.caliber, 40),
    serial: str(f.serial, 40),
    acquired: isIsoDate(f.acquired) ? f.acquired : '',
    baseRounds: toCount(f.baseRounds),
    price: toMoney(f.price),
    location: str(f.location, 60),
    notes: str(f.notes),
    added: isIsoDate(f.added) ? f.added : '',
    suppressor: SUPPRESSOR.normalizeSuppressor(f.suppressor),
  }));
  const ids = new Set(firearms.map((f) => f.id));
  const ammo = list(data.ammo).filter((a) => str(a.caliber)).map((a) => ({
    id: idOf(a.id),
    caliber: str(a.caliber, 40),
    name: str(a.name, 60),
    quantity: toCount(a.quantity),
    min: toOptionalCount(a.min),
    use: ['practice', 'defense', 'hunting', 'match'].includes(a.use) ? a.use : '',
    location: str(a.location, 60),
    notes: str(a.notes),
  }));
  const ammoIds = new Set(ammo.map((a) => a.id));
  const parts = list(data.parts).filter((p) => str(p.name)).map((p) => ({
    id: idOf(p.id),
    name: str(p.name, 60),
    firearmId: ids.has(p.firearmId) ? p.firearmId : null,
    quantity: toCount(p.quantity),
    min: toOptionalCount(p.min),
    number: str(p.number, 40),
    location: str(p.location, 60),
    notes: str(p.notes),
  }));
  const partIds = new Set(parts.map((p) => p.id));
  const tasks = list(data.tasks).filter((t) => ids.has(t.firearmId) && str(t.name)).map((t) => ({
    id: idOf(t.id),
    firearmId: t.firearmId,
    name: str(t.name, 60),
    kind: TASK_KINDS.some((k) => k.id === t.kind) ? t.kind : guessTaskKind(t.name),
    everyRounds: toOptionalCount(t.everyRounds),
    everyMonths: toOptionalCount(t.everyMonths),
    lastDate: isIsoDate(t.lastDate) ? t.lastDate : '',
    lastRounds: toCount(t.lastRounds),
    notes: str(t.notes),
  }));
  const taskIds = new Set(tasks.map((t) => t.id));
  // Trips saved before a trip could hold several firearms kept one firearm's
  // details on the trip itself, and firearms saved before they could use
  // several kinds of ammo kept one ammoId; both load as one-item lists.
  // A firearm listed twice on a trip is counted once, its ammo put together.
  const sessions = list(data.sessions).filter((s) => isIsoDate(s.date)).map((s) => {
    const guns = [];
    for (const g of list(Array.isArray(s.guns) ? s.guns : [s])) {
      if (!ids.has(g.firearmId)) continue;
      const lines = list(Array.isArray(g.ammo) ? g.ammo : [{ ammoId: g.ammoId, rounds: g.rounds }])
        .filter((l) => toCount(l.rounds))
        .map((l) => ({ ammoId: ammoIds.has(l.ammoId) ? l.ammoId : null, rounds: toCount(l.rounds) }));
      if (!lines.length) continue;
      const same = guns.find((x) => x.firearmId === g.firearmId);
      if (same) {
        same.ammo.push(...lines);
        same.malfunctions += toCount(g.malfunctions);
      } else guns.push({ firearmId: g.firearmId, malfunctions: toCount(g.malfunctions), ammo: lines });
    }
    for (const g of guns) {
      g.ammo = mergeAmmoLines(g.ammo);
      g.rounds = g.ammo.reduce((n, l) => n + l.rounds, 0);
    }
    return { id: idOf(s.id), date: s.date, location: str(s.location, 60), notes: str(s.notes), guns: guns.map(({ firearmId, rounds, malfunctions, ammo: lines }) => ({ firearmId, rounds, malfunctions, ammo: lines })) };
  }).filter((s) => s.guns.length);
  const maintenance = list(data.maintenance).filter((m) => ids.has(m.firearmId) && isIsoDate(m.date)).map((m) => ({
    id: idOf(m.id),
    firearmId: m.firearmId,
    taskId: taskIds.has(m.taskId) ? m.taskId : null,
    name: str(m.name, 60) || 'Maintenance',
    date: m.date,
    rounds: toCount(m.rounds),
    notes: str(m.notes),
    partsUsed: list(m.partsUsed).filter((u) => partIds.has(u.partId) && toCount(u.qty)).map((u) => ({ partId: u.partId, qty: toCount(u.qty) })),
  }));
  const d = data.defaults && typeof data.defaults === 'object' ? data.defaults : DEFAULT_SCHEDULE;
  return {
    firearms,
    sessions,
    tasks,
    maintenance,
    parts,
    ammo,
    defaults: { everyRounds: toOptionalCount(d.everyRounds), everyMonths: toOptionalCount(d.everyMonths) },
    startedOn: isIsoDate(data.startedOn) ? data.startedOn : '',
  };
}

// ---------- Checking a backup ----------
// Returns a list of problems, each a sentence for the user; an empty list
// means the file is fine. Nothing is replaced until it passes.

const LISTS = ['firearms', 'sessions', 'tasks', 'maintenance', 'parts', 'ammo'];
const LIST_NAMES = { firearms: 'firearms', sessions: 'range trips', tasks: 'maintenance tasks', maintenance: 'maintenance log', parts: 'spare parts', ammo: 'ammo' };
const MAX_LISTED_PROBLEMS = 3;
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNumberLike = (v) => v === undefined || v === '' || v === null || Number.isFinite(Number(v));

function validateBackup(data) {
  if (!isPlainObject(data) || !Array.isArray(data.firearms)) {
    return ['It isn’t a Quartermaster backup (there’s no list of firearms in it).'];
  }
  const problems = [];
  for (const key of LISTS) {
    if (data[key] !== undefined && !Array.isArray(data[key])) problems.push(`Its ${LIST_NAMES[key]} are damaged.`);
  }
  if (problems.length) return problems;

  const firearmIds = new Set();
  const itemProblems = [];
  data.firearms.forEach((f, n) => {
    const label = isPlainObject(f) && str(f.name) ? `Firearm ${n + 1} (“${str(f.name)}”)` : `Firearm ${n + 1}`;
    if (!isPlainObject(f)) { itemProblems.push(`${label} isn’t a firearm.`); return; }
    if (!str(f.name)) itemProblems.push(`${label} has no name.`);
    if (typeof f.id !== 'string' || !f.id) itemProblems.push(`${label} has a damaged id.`);
    else if (firearmIds.has(f.id)) itemProblems.push(`${label} has the same id as an earlier firearm.`);
    else firearmIds.add(f.id);
    if (!isNumberLike(f.baseRounds)) itemProblems.push(`${label} has a round count that isn’t a number.`);
  });
  (data.sessions || []).forEach((s, n) => {
    if (!isPlainObject(s)) { itemProblems.push(`Range trip ${n + 1} isn’t a range trip.`); return; }
    if (!isIsoDate(s.date)) itemProblems.push(`Range trip ${n + 1} has a date that isn’t a date.`);
    if (s.guns !== undefined && !Array.isArray(s.guns)) itemProblems.push(`Range trip ${n + 1} has a damaged list of firearms.`);
    else if ((s.guns || [s]).some((g) => !isPlainObject(g) || !isNumberLike(g.rounds)
      || (g.ammo !== undefined && (!Array.isArray(g.ammo) || g.ammo.some((l) => !isPlainObject(l) || !isNumberLike(l.rounds)))))) itemProblems.push(`Range trip ${n + 1} has a round count that isn’t a number.`);
  });
  for (const key of ['parts', 'ammo']) {
    (data[key] || []).forEach((p, n) => {
      if (isPlainObject(p) && !isNumberLike(p.quantity)) itemProblems.push(`${key === 'parts' ? 'Part' : 'Ammo'} ${n + 1} has a quantity that isn’t a number.`);
    });
  }
  problems.push(...itemProblems.slice(0, MAX_LISTED_PROBLEMS));
  if (itemProblems.length > MAX_LISTED_PROBLEMS) problems.push(`…and ${itemProblems.length - MAX_LISTED_PROBLEMS} more problems.`);
  return problems;
}

if (typeof module !== 'undefined') {
  module.exports = {
    FIREARM_TYPES, DEFAULT_SCHEDULE, CLEANING_TASK, TASK_KINDS, guessTaskKind, toIsoDate, parseIsoDate, addMonths, daysUntil,
    roundCount, totalRoundsFired, roundsInYear, taskStatus, tasksByUrgency, markTaskDone,
    roundsPerDay, tasksBySoonest,
    gunEntries, tripRounds, tripMalfunctions, tripHas, takeAmmo, putBackAmmo, mergeAmmoLines, removeFirearmFromTrips,
    isLow, caliberKey, addRounds, ammoFor, normalize, validateBackup,
  };
}
