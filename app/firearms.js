// ---------- Rendering: Firearms, and one firearm's page ----------

function firearmRow(fa) {
  const st = tasksByUrgency(state).filter((t) => t.task.firearmId === fa.id);
  const worst = st[0]?.status || 'ok';
  return row({
    kind: 'firearm', id: fa.id, title: fa.name, href: `#/firearm/${fa.id}`, rowLink: true,
    badges: worst === 'ok' ? '' : badge(worst, worst === 'due' ? 'Maintenance due' : 'Maintenance soon'),
    actions: [{ act: 'log', label: 'Log a range trip' }, EDIT, DELETE],
    facts: [
      ['Rounds', num.format(rounds(fa.id))],
      ['Model', escapeHtml([fa.make, fa.model].filter(Boolean).join(' '))],
      ['Caliber', escapeHtml(fa.caliber)],
      ['Type', escapeHtml(typeOf(fa).name)],
      ['Kept', escapeHtml(fa.location)],
    ],
  });
}

function renderFirearms() {
  const q = $('firearm-search').value.trim().toLowerCase();
  const shown = state.firearms.filter((fa) => !q || [fa.name, fa.make, fa.model, fa.caliber, fa.serial, fa.location, fa.notes]
    .some((v) => v.toLowerCase().includes(q)));
  $('firearm-list').innerHTML = shown.map(firearmRow).join('');
  $('firearm-empty').hidden = shown.length > 0;
  $('firearm-empty').textContent = state.firearms.length ? 'Nothing matches your search.' : 'No firearms yet. Tap Add a firearm to start.';
}

$('firearm-search').addEventListener('input', renderFirearms);

// Deleting a firearm also removes its range trips, tasks, and maintenance
// log; its spare parts stay, as general parts.
function deleteFirearm(id) {
  const fa = firearmById(id);
  const trips = state.sessions.filter((s) => s.firearmId === id).length;
  const extra = trips ? ` Its ${plural(trips, 'range trip')} and maintenance history will be removed too.` : '';
  if (!confirm(`Delete “${fa.name}”?${extra} This can’t be undone, unless you have a backup.`)) return false;
  state.firearms = state.firearms.filter((f) => f.id !== id);
  state.sessions = state.sessions.filter((s) => s.firearmId !== id);
  state.tasks = state.tasks.filter((t) => t.firearmId !== id);
  state.maintenance = state.maintenance.filter((m) => m.firearmId !== id);
  for (const p of state.parts) if (p.firearmId === id) p.firearmId = null;
  return true;
}

ROW_ACTIONS.firearm = (act, id) => {
  if (act === 'log') openForm('session', null, { firearmId: id });
  if (act === 'edit') openForm('firearm', id);
  if (act === 'del') return deleteFirearm(id);
  return false;
};

// ---------- One firearm ----------

function renderFirearm(page) {
  const fa = firearmById(page.firearmId);
  $('fa-rounds').textContent = num.format(rounds(fa.id));
  const tracked = rounds(fa.id) - fa.baseRounds;
  $('fa-rounds-label').textContent = fa.baseRounds
    ? `fired: ${num.format(fa.baseRounds)} before tracking, ${num.format(tracked)} logged since`
    : 'fired, from your range log';
  $('fa-facts').innerHTML = [
    ['Type', escapeHtml(typeOf(fa).name)],
    ['Make', escapeHtml(fa.make)],
    ['Model', escapeHtml(fa.model)],
    ['Caliber', escapeHtml(fa.caliber)],
    ['Serial', escapeHtml(fa.serial)],
    ['Acquired', fa.acquired ? formatDate(fa.acquired) : ''],
    ['Price', fa.price !== null ? money.format(fa.price) : ''],
    ['Kept', escapeHtml(fa.location)],
    ['Notes', escapeHtml(fa.notes)],
  ].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');

  // Its maintenance schedule, what's due first.
  const tasks = tasksByUrgency(state).filter((t) => t.task.firearmId === fa.id);
  $('fa-tasks').innerHTML = tasks.map(({ task, ...st }) => taskRow(task, st, { showFirearm: false })).join('');
  $('fa-tasks-empty').hidden = tasks.length > 0;

  // Parts set aside for it, and ammo on hand in its caliber.
  const parts = state.parts.filter((p) => p.firearmId === fa.id);
  $('fa-parts').innerHTML = parts.map(partRow).join('');
  $('fa-parts-empty').hidden = parts.length > 0;
  const onHand = ammoFor(state, fa.caliber);
  $('fa-ammo').innerHTML = fa.caliber
    ? `${escapeHtml(fa.caliber)} on hand: <strong>${plural(onHand, 'round')}</strong>. <a href="#/ammo">See ammo</a>`
    : '';

  // Range trips and maintenance together, newest first.
  const history = [
    ...state.sessions.filter((s) => s.firearmId === fa.id).map((s) => ({ date: s.date, html: sessionRow(s, { showFirearm: false }) })),
    ...state.maintenance.filter((m) => m.firearmId === fa.id).map((m) => ({ date: m.date, html: maintRow(m, { showFirearm: false }) })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  $('fa-history').innerHTML = history.map((h) => h.html).join('');
  $('fa-history-empty').hidden = history.length > 0;
}

$('fa-log').addEventListener('click', () => openForm('session', null, { firearmId: currentPage().firearmId }));
$('fa-edit').addEventListener('click', () => openForm('firearm', currentPage().firearmId));
$('fa-add-task').addEventListener('click', () => openForm('task', null, { firearmId: currentPage().firearmId }));
$('fa-log-maint').addEventListener('click', () => openForm('maint', null, { firearmId: currentPage().firearmId }));
$('fa-add-part').addEventListener('click', () => openForm('part', null, { firearmId: currentPage().firearmId }));
