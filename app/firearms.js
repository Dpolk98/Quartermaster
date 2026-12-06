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
  const trips = state.sessions.filter((s) => tripHas(s, id));
  const shared = trips.filter((s) => s.guns.length > 1).length;
  const extra = trips.length
    ? ` Its ${plural(trips.length, 'range trip')} and maintenance history will be removed too${shared ? ` (${plural(shared, 'trip')} with other firearms stay logged for them)` : ''}.`
    : '';
  if (!confirm(`Delete “${fa.name}”?${extra} This can’t be undone, unless you have a backup.`)) return false;
  state.firearms = state.firearms.filter((f) => f.id !== id);
  removeFirearmFromTrips(state, id);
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
// Its name with an (i) button for the details, the round count, the two
// most-used actions, then four tabs: Overview, Service, Parts, and Log. A
// rifle's Parts tab also offers a suppressor, which has its own page.

const FA_TABS = ['overview', 'service', 'parts', 'log'];
let faTab = 'overview';
let faTabFor = null; // the firearm the chosen tab belongs to

function renderFirearm(page) {
  const fa = firearmById(page.firearmId);
  if (faTabFor !== fa.id) { faTab = 'overview'; faTabFor = fa.id; }

  $('fa-icon').innerHTML = icon(typeOf(fa).icon);
  $('fa-heading').textContent = fa.name;
  $('fa-sub').textContent = [typeOf(fa).name, fa.caliber, [fa.make, fa.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ');

  const total = rounds(fa.id);
  $('fa-rounds').textContent = num.format(total);
  $('fa-rounds-split').innerHTML = fa.baseRounds
    ? `<strong>${num.format(fa.baseRounds)}</strong> before tracking<br><strong>${num.format(total - fa.baseRounds)}</strong> logged since`
    : 'from your range log';

  // Soonest due first, the same order Home uses for its next service.
  const tasks = tasksBySoonest(state, fa.id);
  $('fa-service-dot').hidden = !tasks.some((t) => t.status !== 'ok');
  $('fa-service-dot').className = `tab-dot ${tasks.some((t) => t.status === 'due') ? 'due' : 'soon'}`;
  for (const t of FA_TABS) {
    const on = t === faTab;
    $(`fa-tab-${t}`).setAttribute('aria-selected', String(on));
    $(`fa-tab-${t}`).tabIndex = on ? 0 : -1;
    $(`fa-panel-${t}`).hidden = !on;
  }

  // Overview: what's due next, ammo in its caliber, and the last range trip.
  const next = tasks[0];
  $('fa-next').innerHTML = next
    ? `<div class="next-row"><span class="next-name">${escapeHtml(next.task.name)}</span><span class="next-when ${next.status}">${escapeHtml(nextWhen(next) || 'no schedule set')}</span></div>
       <span class="mini-bar ${next.status}" aria-hidden="true"><span style="width:${Math.min(100, Math.round(next.progress * 100))}%"></span></span>
       <p class="hint next-detail">${escapeHtml(taskWhen(next.task, next))}</p>`
    : '<p class="empty">No service scheduled. Add a task on the Service tab.</p>';

  const ammo = fa.caliber ? state.ammo.filter((a) => caliberKey(a.caliber) === caliberKey(fa.caliber)) : [];
  $('fa-ammo-title').textContent = fa.caliber ? `${fa.caliber} on hand` : 'Ammo on hand';
  $('fa-ammo').innerHTML = ammo.sort((a, b) => b.quantity - a.quantity).map(ammoLine).join('');
  $('fa-ammo-empty').hidden = ammo.length > 0;
  $('fa-ammo-empty').textContent = fa.caliber
    ? `No ${fa.caliber} on your ammo list yet.`
    : 'Add a caliber to this firearm to see the ammo that fits it.';

  const trips = state.sessions.filter((x) => tripHas(x, fa.id)).sort((a, b) => b.date.localeCompare(a.date));
  $('fa-last-card').hidden = !trips.length;
  $('fa-last').innerHTML = trips.length ? tripGunRow(trips[0], fa.id) : '';

  // Service: its tasks, regular then long-term, each soonest due first.
  $('fa-tasks').innerHTML = kindGroups(tasks);
  $('fa-tasks-empty').hidden = tasks.length > 0;

  // A rifle's suppressor: its card once added, the button to add one before.
  const rifle = fa.type === 'rifle';
  $('fa-add-sup').hidden = !rifle || Boolean(fa.suppressor);
  $('fa-sup-card').hidden = !rifle || !fa.suppressor;
  if (rifle && fa.suppressor) suppressorCard(fa);

  // Parts set aside for it.
  const parts = state.parts.filter((p) => p.firearmId === fa.id);
  $('fa-parts').innerHTML = parts.map(partRow).join('');
  $('fa-parts-empty').hidden = parts.length > 0;

  // Log: range trips and service together, newest first, grouped by year.
  const history = [
    ...trips.map((x) => ({ date: x.date, html: tripGunRow(x, fa.id) })),
    ...state.maintenance.filter((m) => m.firearmId === fa.id).map((m) => ({ date: m.date, html: maintRow(m, { showFirearm: false }) })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  let year = '';
  $('fa-history').innerHTML = history.map((h) => {
    const y = h.date.slice(0, 4);
    const head = y !== year ? `<li class="year-head" aria-hidden="true">${y}</li>` : '';
    year = y;
    return head + h.html;
  }).join('');
  $('fa-history-empty').hidden = history.length > 0;

  // The details pop-up, kept current in case it's open.
  $('fa-info-title').textContent = fa.name;
  $('fa-facts').innerHTML = [
    ['Type', escapeHtml(typeOf(fa).name)],
    ['Make', escapeHtml(fa.make)],
    ['Model', escapeHtml(fa.model)],
    ['Caliber', escapeHtml(fa.caliber)],
    ['Serial', escapeHtml(fa.serial)],
    ['Acquired', fa.acquired ? formatDate(fa.acquired) : ''],
    ['Kept', escapeHtml(fa.location)],
    ['Rounds before tracking', fa.baseRounds ? num.format(fa.baseRounds) : ''],
    ['Notes', escapeHtml(fa.notes)],
  ].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')
    || '<dt>Details</dt><dd>None added yet. Tap Edit to add a serial number, where it’s kept, and more.</dd>';
}

function showFirearmTab(tab, { focus = false } = {}) {
  faTab = tab;
  render();
  if (focus) $(`fa-tab-${tab}`).focus();
}

$('fa-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) showFirearmTab(b.dataset.tab);
});
// Arrow keys move between tabs, as with any tab list.
$('fa-tabs').addEventListener('keydown', (e) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
  if (!step) return;
  e.preventDefault();
  showFirearmTab(FA_TABS[(FA_TABS.indexOf(faTab) + step + FA_TABS.length) % FA_TABS.length], { focus: true });
});
$('view-firearm').addEventListener('click', (e) => {
  const b = e.target.closest('[data-goto-tab]');
  if (b) showFirearmTab(b.dataset.gotoTab);
});

$('fa-info').innerHTML = icon('info');
$('fa-log').innerHTML = `${icon('target')}Log range trip`;
$('fa-log-maint').innerHTML = `${icon('wrench')}Log service`;

$('fa-info').addEventListener('click', () => $('fa-info-dialog').showModal());
$('fa-info-close').addEventListener('click', () => $('fa-info-dialog').close());
$('fa-edit').addEventListener('click', () => {
  $('fa-info-dialog').close();
  openForm('firearm', currentPage().firearmId);
});
$('fa-log').addEventListener('click', () => openForm('session', null, { firearmId: currentPage().firearmId }));
$('fa-add-task').addEventListener('click', () => openForm('task', null, { firearmId: currentPage().firearmId }));
$('fa-log-maint').addEventListener('click', () => openForm('maint', null, { firearmId: currentPage().firearmId }));
$('fa-add-sup').addEventListener('click', () => openSuppressorConfigurator(currentPage().firearmId));
$('fa-add-part').addEventListener('click', () => openForm('part', null, { firearmId: currentPage().firearmId }));
