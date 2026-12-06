// Quartermaster — firearms, round counts, maintenance, spare parts, and ammo.
// All data is stored in this browser's localStorage; nothing leaves the device.
// The data rules (round counts, maintenance status, checking backups) live in
// logic.js, which the tests also load.
//
// The app's own code is split across the files in app/, one per page or
// feature, starting with this one (pages, saved data, and helpers). They're
// plain scripts that share one global scope, so index.html loads them in
// order: code that runs as a file loads can only use what earlier files
// define, while functions that run later (on a tap, or from render()) can use
// anything. main.js comes last and draws the first screen. Keep the list in
// index.html and the FILES list in sw.js in step when adding or removing one.

const STORAGE_KEY = 'quartermaster:v1';
const APP_NAME = 'Quartermaster';

// ---------- Pages ----------

const PAGES = [
  { slug: '', name: 'Home', icon: 'home', blurb: 'Your firearms, what’s due, and what’s running low.' },
  { slug: 'firearms', group: 'armory', name: 'Firearms', icon: 'handgun', blurb: 'Everything you own, with round counts and details.' },
  { slug: 'range', group: 'armory', name: 'Range Log', icon: 'target', blurb: 'Every trip to the range, with rounds fired and how it ran.' },
  { slug: 'maintenance', group: 'armory', name: 'Service', icon: 'wrench', blurb: 'Cleaning and upkeep, scheduled by rounds fired or by time.' },
  { slug: 'parts', group: 'supplies', name: 'Spare Parts', icon: 'nut', blurb: 'Springs, pins, magazines, and other parts on hand.' },
  { slug: 'ammo', group: 'supplies', name: 'Ammunition', icon: 'bullet', blurb: '' },
  { slug: 'settings', name: 'Settings', icon: 'sliders', blurb: 'Maintenance defaults, the app’s look, and backups.' },
  { slug: 'print', name: 'Print Summary', icon: 'printer', blurb: 'A record of your firearms on paper or as a PDF.' },
];

const WELCOME_PAGE = { slug: 'welcome', name: 'Welcome', icon: 'info', blurb: 'A quick look at how Quartermaster works.' };

// Settings is a short list of titles, each opening its own page with a back
// button to the list. `section` matches a data-settings section in index.html.
const SETTINGS_PAGES = [
  { section: 'defaults', group: 1, name: 'Maintenance Defaults', icon: 'wrench' },
  { section: 'theme', group: 2, name: 'Theme', icon: 'palette' },
  { section: 'backup', group: 3, name: 'Backup', icon: 'save' },
  { section: 'about', group: 4, name: 'About the App', icon: 'info' },
  { section: 'contact', group: 5, name: 'Contact the Developer', icon: 'mail' },
  { section: 'support', group: 5, name: 'Support the App', icon: 'heart' },
].map((p) => ({ ...p, slug: `settings/${p.section}`, parent: 'settings', blurb: '' }));

// One firearm's page: #/firearm/<id>.
function firearmPage(fa) {
  return { slug: `firearm/${fa.id}`, firearmId: fa.id, parent: '', name: fa.name, icon: typeOf(fa).icon, blurb: describeFirearm(fa) };
}

// One service task's page: #/task/<id>. The Service tab stays lit.
function taskPage(task) {
  return { slug: `task/${task.id}`, taskId: task.id, tab: 'maintenance', parent: '', name: task.name, blurb: '' };
}

// A rifle's suppressor page: #/suppressor/<firearm id>. Home stays lit.
function suppressorPage(fa) {
  return { slug: `suppressor/${fa.id}`, suppressorFor: fa.id, tab: 'overview', parent: '', name: `Suppressor · ${fa.name}`, blurb: '' };
}

function currentPage() {
  const slug = location.hash.replace(/^#\/?/, '');
  const fa = slug.startsWith('firearm/') && state.firearms.find((f) => f.id === slug.slice(8));
  if (fa) return firearmPage(fa);
  // A rifle opens its suppressor page to set one up; a firearm that's no
  // longer a rifle and has no suppressor falls back to its own page.
  const sup = slug.startsWith('suppressor/') && state.firearms.find((f) => f.id === slug.slice(11));
  if (sup) return sup.suppressor || sup.type === 'rifle' ? suppressorPage(sup) : firearmPage(sup);
  const task = slug.startsWith('task/') && state.tasks.find((t) => t.id === slug.slice(5));
  if (task) return taskPage(task);
  if (slug.startsWith('task/')) return PAGES.find((p) => p.slug === 'maintenance');
  return PAGES.find((p) => p.slug === slug)
    || [WELCOME_PAGE, ...SETTINGS_PAGES].find((p) => p.slug === slug) || PAGES[0];
}

// ---------- State ----------

// False when this browser had nothing saved, which is when the welcome
// popup appears.
let hadSavedData = false;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    hadSavedData = Boolean(raw);
    if (raw) return normalize(JSON.parse(raw));
  } catch (err) {
    console.warn('Could not read saved data:', err);
  }
  return normalize({ defaults: DEFAULT_SCHEDULE });
}

function saveState() {
  if (!state.startedOn) state.startedOn = toIsoDate(new Date());
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    noteChange();
    return true;
  } catch (err) {
    alert('Could not save. Your browser storage may be full or disabled.');
    return false;
  }
}

// ---------- Backup reminders ----------
// Kept apart from the data (and out of backups): the date of the last
// export, the date of the first change since then, how many changes have
// been made since then, and a "remind me later" date.
//
// Once something has changed since the last backup, the reminder appears
// after 30 days without one, or after 5 changes, whichever comes first.

const BACKUP_KEY = 'quartermaster:backup';
const BACKUP_REMIND_DAYS = 30;
const BACKUP_REMIND_CHANGES = 5;
const BACKUP_SNOOZE_DAYS = 7;

function backupInfo() {
  try {
    const info = JSON.parse(localStorage.getItem(BACKUP_KEY));
    if (info && typeof info === 'object') return info;
  } catch { /* fall through */ }
  return { last: null, changedSince: null, changes: 0, snoozeUntil: null };
}

function saveBackupInfo(info) {
  try { localStorage.setItem(BACKUP_KEY, JSON.stringify(info)); } catch { /* not essential */ }
}

// The data as last saved, to tell real changes from saves that changed nothing.
let savedJson = null;

function noteChange() {
  const json = JSON.stringify(state);
  const changed = savedJson !== null && json !== savedJson;
  savedJson = json;
  if (!changed) return;
  const info = backupInfo();
  saveBackupInfo({
    ...info,
    changedSince: info.changedSince || toIsoDate(new Date()),
    changes: (info.changes || 0) + 1,
  });
}

function shouldRemindBackup() {
  const info = backupInfo();
  if (!state.firearms.length || !info.changedSince) return false;
  if (info.snoozeUntil && daysUntil(info.snoozeUntil) > 0) return false;
  if ((info.changes || 0) >= BACKUP_REMIND_CHANGES) return true;
  // With no backup yet, the 30 days count from the first change.
  return -daysUntil(info.last || info.changedSince) >= BACKUP_REMIND_DAYS;
}

function changesSinceText(info) {
  const n = info.changes || 0;
  return n ? `${n} change${n === 1 ? '' : 's'}` : 'changes';
}

// "today", "yesterday", or "41 days ago".
function daysAgo(iso) {
  const n = -daysUntil(iso);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`;
}

const state = loadState();
savedJson = JSON.stringify(state);

// ---------- Helpers ----------

const $ = (id) => document.getElementById(id);

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const num = new Intl.NumberFormat('en-US');
const plural = (n, one, many = `${one}s`) => `${num.format(n)} ${n === 1 ? one : many}`;
const today = () => toIsoDate(new Date());

function formatDate(iso) {
  if (!iso) return '';
  const d = parseIsoDate(iso);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

const typeOf = (fa) => FIREARM_TYPES.find((t) => t.id === fa.type) || FIREARM_TYPES.at(-1);
const firearmById = (id) => state.firearms.find((f) => f.id === id);
const firearmName = (id) => firearmById(id)?.name || 'Removed firearm';
const rounds = (id) => roundCount(state, id);

// "Glock 19 Gen 5 · 9mm Luger"
function describeFirearm(fa) {
  return [[fa.make, fa.model].filter(Boolean).join(' '), fa.caliber].filter(Boolean).join(' · ');
}

// "Federal 124 gr FMJ (9mm Luger)"
const ammoLabel = (a) => (a.name ? `${a.name} (${a.caliber})` : a.caliber);

// Status words and badges for maintenance.
const STATUS_TEXT = { due: 'Due', soon: 'Coming up', ok: 'On schedule' };
const badge = (status, text = STATUS_TEXT[status]) => (status === 'ok' ? '' : `<span class="badge ${status === 'due' ? 'expired' : 'soon'}">${escapeHtml(text)}</span>`);

// "Due now: 120 rounds over", "In 80 rounds or by Jun 3, 2027".
function taskWhen(task, st) {
  const parts = [];
  if (st.roundsLeft !== null) {
    parts.push(st.roundsLeft < 0 ? `${plural(-st.roundsLeft, 'round')} past due`
      : st.roundsLeft === 0 ? 'round count reached' : `in ${plural(st.roundsLeft, 'round')}`);
  }
  if (st.dueDate) {
    parts.push(st.daysLeft < 0 ? `was due ${formatDate(st.dueDate)}` : st.daysLeft === 0 ? 'due today' : `by ${formatDate(st.dueDate)}`);
  }
  if (!parts.length) return 'No schedule set';
  const text = parts.join(st.status === 'due' ? ', ' : ' or ');
  return text[0].toUpperCase() + text.slice(1);
}

function taskEvery(task) {
  const parts = [task.everyRounds && `${num.format(task.everyRounds)} rounds`, task.everyMonths && plural(task.everyMonths, 'month')].filter(Boolean);
  return parts.length ? `Every ${parts.join(' or ')}` : 'No interval set';
}

function lowStock() {
  return [...state.parts.filter(isLow).map((p) => ({ kind: 'part', entry: p })), ...state.ammo.filter(isLow).map((a) => ({ kind: 'ammo', entry: a }))];
}
const makeId = newId;
