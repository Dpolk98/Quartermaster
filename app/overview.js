// ---------- Rendering: Home ----------
// Three numbers across the top (rounds fired, service due or coming up, low
// stock), the backup reminder when it's time, then every firearm with its
// round count and a ring that fills toward its next service: the one due
// soonest in time (see tasksBySoonest in logic.js).

function renderOverview() {
  const tasks = tasksByUrgency(state);
  const due = tasks.filter((t) => t.status === 'due').length;
  const soon = tasks.filter((t) => t.status === 'soon').length;
  const low = lowStock();

  $('stat-rounds').textContent = num.format(totalRoundsFired(state));
  $('stat-service').textContent = num.format(due + soon);
  $('stat-service').className = `kpi-num ${due ? 'bad' : soon ? 'warn' : ''}`;
  $('stat-service-label').textContent = due ? 'Service due' : 'Service soon';
  $('stat-low').textContent = num.format(low.length);
  $('stat-low').className = `kpi-num ${low.length ? 'bad' : ''}`;
  // Low stock goes to whichever page has something low (ammo first).
  $('stat-low-link').href = low.length && low.every((l) => l.kind === 'part') ? '#/parts' : '#/ammo';

  renderBackupReminder();

  $('armory-count').textContent = state.firearms.length ? num.format(state.firearms.length) : '';
  $('firearm-grid').innerHTML = state.firearms.length
    ? state.firearms.map((fa) => gunCard(fa, tasksBySoonest(state, fa.id)[0])).join('')
    : `<div class="card empty-card">
        <p class="settings-text">No firearms yet. Add your first one to start tracking its round count and service.</p>
        <button type="button" class="primary" data-open="firearm">Add a firearm</button>
      </div>`;
  fitServiceLines();
}

// A firearm on Home: the service ring (with its type icon inside), name,
// caliber and model, its next service, and the round count.
function gunCard(fa, next) {
  const sub = [fa.caliber, [fa.make, fa.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
  return `
    <a class="cat-card gun" href="#/firearm/${fa.id}">
      ${serviceRing(next, typeOf(fa).icon)}
      <span class="gun-meta">
        <span class="gun-name">${escapeHtml(fa.name)}</span>
        ${sub ? `<span class="gun-sub">${escapeHtml(sub)}</span>` : ''}
        <span class="gun-next ${next ? next.status : 'none'}"${next ? ` data-short="${escapeHtml(nextGeneric(next))}"` : ''}>${escapeHtml(next ? nextShort(next) : 'No service scheduled')}</span>
      </span>
      <span class="gun-count"><span class="gun-num">${num.format(rounds(fa.id))}</span><span class="kpi-label">rounds</span></span>
    </a>`;
}

// One unbroken ring: how much of the next task's interval has been used.
function serviceRing(next, iconName) {
  const C = 2 * Math.PI * 25;
  const used = next ? Math.min(1, Math.max(0, next.progress)) : 0;
  return `
    <span class="ring ${next ? next.status : 'none'}" aria-hidden="true">
      <svg viewBox="0 0 58 58"><circle class="ring-track" cx="29" cy="29" r="25"/>${used > 0 ? `<circle class="ring-fill" cx="29" cy="29" r="25" stroke-dasharray="${(used * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 29 29)"/>` : ''}</svg>
      <span class="ring-icon">${icon(iconName)}</span>
    </span>`;
}

// When a task's next service is, in a few words: "in 50 rds", "by Apr 2027",
// "due now", or "120 rds past due". Whichever runs out first (rounds or
// time) is the one shown.
function nextWhen({ task, status, roundsLeft, dueDate, daysLeft }) {
  const roundsShare = roundsLeft !== null ? roundsLeft / task.everyRounds : Infinity;
  const timeShare = dueDate ? daysLeft / (task.everyMonths * 30.4) : Infinity;
  if (roundsShare === Infinity && timeShare === Infinity) return '';
  if (status === 'due') return roundsShare <= timeShare && roundsLeft < 0 ? `${num.format(-roundsLeft)} rds past due` : 'due now';
  if (roundsShare <= timeShare) return `in ${num.format(roundsLeft)} rds`;
  return `by ${parseIsoDate(dueDate).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}`;
}

// "Clean in 50 rds", "Clean due", "Replace recoil spring: 120 rds past due".
function nextShort(st) {
  const name = st.task.name === CLEANING_TASK ? 'Clean' : st.task.name;
  const when = nextWhen(st);
  if (!when) return name;
  if (when === 'due now') return `${name} due`;
  return when.endsWith('past due') ? `${name}: ${when}` : `${name} ${when}`;
}

// The same, without the task's name, for when that won't fit on one line:
// "Service in 50 rounds", "Service by Apr 2027", "Service due".
function nextGeneric(st) {
  const when = nextWhen(st).replace(/ rds\b/, ' rounds');
  if (!when) return 'Service scheduled';
  return when === 'due now' ? 'Service due' : `Service ${when}`;
}

// Swaps a firearm's service line for the shorter wording where the full one
// would run past the card. Checked again when the screen size changes.
function fitServiceLines() {
  for (const el of document.querySelectorAll('.gun-next[data-short]')) {
    if (!el.dataset.full) el.dataset.full = el.textContent;
    el.textContent = el.dataset.full;
    if (el.scrollWidth > el.clientWidth) el.textContent = el.dataset.short;
  }
}
window.addEventListener('resize', fitServiceLines);

// The Done button under a task: logs it as done today, at today's count.
function doneButton(task) {
  return `<div class="row-tools"><button type="button" class="done-btn" data-act="done">${icon('check')}Mark done</button></div>`;
}

function renderBackupReminder() {
  const show = shouldRemindBackup();
  $('backup-reminder').hidden = !show;
  if (!show) return;
  const info = backupInfo();
  $('backup-reminder-text').textContent = info.last
    ? `Your last backup was ${daysAgo(info.last)}, and you’ve made ${changesSinceText(info)} since. Everything is stored only in this browser, so export a fresh copy to keep it safe.`
    : `You haven’t exported a backup yet. Everything is stored only in this browser, so export a copy to keep it safe.`;
}
