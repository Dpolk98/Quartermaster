// ---------- Rendering: Maintenance ----------

// A task in a list: its name, when it's next due, and how far along it is.
// Tapping it opens the task's own page with everything else.
function taskTile(task, st) {
  return `
    <li class="task-tile ${st.status}">
      <a href="#/task/${task.id}">
        <span class="task-name">${escapeHtml(task.name)}</span>
        <span class="task-next">${escapeHtml(taskWhen(task, st))}</span>
        <span class="mini-bar ${st.status}" aria-hidden="true"><span style="width:${Math.min(100, Math.round(st.progress * 100))}%"></span></span>
      </a>
    </li>`;
}

// Regular and long-term tasks, each in its own colored block with its own
// icon, keeping the order given. Both show once there's any task, so it's
// clear where each kind goes.
function kindGroups(tasks) {
  if (!tasks.length) return '';
  return TASK_KINDS.map((k) => {
    const mine = tasks.filter((t) => t.task.kind === k.id);
    return `
      <div class="kind-group kind-${k.id}">
        <div class="kind-head">${icon(k.icon)}<span>${k.name}</span><span class="kind-count">${mine.length || ''}</span></div>
        ${mine.length
          ? `<ul class="task-tiles">${mine.map(({ task, ...st }) => taskTile(task, st)).join('')}</ul>`
          : `<p class="kind-empty">${escapeHtml(k.hint)}. None scheduled.</p>`}
      </div>`;
  }).join('');
}

// Which firearms' sections are open on the Service page. Every section
// starts closed each time the Service tab is entered (Daniel's rule: any
// collapsible starts closed on entering a tab). Going into a task's page and
// back stays within the tab, so what was open stays open.
const serviceOpen = new Map();
let serviceTabWas = null;
function resetCollapsiblesOnTabChange(page) {
  const tab = page.tab || page.slug;
  if (tab !== serviceTabWas) serviceOpen.clear();
  serviceTabWas = tab;
}

function serviceSummary(tasks) {
  const due = tasks.filter((t) => t.status === 'due').length;
  const soon = tasks.filter((t) => t.status === 'soon').length;
  if (!tasks.length) return { cls: 'none', text: 'No tasks' };
  if (due) return { cls: 'due', text: `${due} due` };
  if (soon) return { cls: 'soon', text: `${soon} coming up` };
  return { cls: 'ok', text: 'Good to go' };
}

function gunServiceSection(fa) {
  const tasks = tasksBySoonest(state, fa.id);
  const sum = serviceSummary(tasks);
  const open = serviceOpen.get(fa.id) === true;
  return `
    <details class="card gun-service" data-firearm="${fa.id}"${open ? ' open' : ''}>
      <summary>
        <span class="gs-icon" aria-hidden="true">${icon(typeOf(fa).icon)}</span>
        <span class="gs-name">${escapeHtml(fa.name)}</span>
        <span class="gs-status ${sum.cls}">${sum.text}</span>
        <span class="gs-chev" aria-hidden="true">${icon('chevronDown')}</span>
      </summary>
      <div class="gs-body">
        ${kindGroups(tasks) || '<p class="kind-empty">No service scheduled yet.</p>'}
        <button type="button" class="link-btn gs-add" data-add-task="${fa.id}">+ Add a task for ${escapeHtml(fa.name)}</button>
      </div>
    </details>`;
}

function maintRow(m, { showFirearm = true } = {}) {
  const used = m.partsUsed.map((u) => {
    const p = state.parts.find((x) => x.id === u.partId);
    return p ? `${u.qty} × ${escapeHtml(p.name)}` : '';
  }).filter(Boolean).join(', ');
  return row({
    kind: 'maint', id: m.id,
    title: showFirearm ? `${formatDate(m.date)} · ${firearmName(m.firearmId)}` : `${m.name} · ${formatDate(m.date)}`,
    actions: [EDIT, DELETE],
    facts: [
      showFirearm && ['Done', escapeHtml(m.name)],
      ['At', plural(m.rounds, 'round')],
      ['Parts', used],
      ['Notes', escapeHtml(m.notes)],
    ],
  });
}

function renderMaintenance() {
  $('service-guns').innerHTML = state.firearms.map(gunServiceSection).join('');
  $('task-empty').hidden = state.tasks.length > 0 || state.firearms.length > 0;
  $('task-empty').textContent = 'Add a firearm first. It can start with a cleaning task from your Maintenance Defaults in Settings.';
  const log = [...state.maintenance].sort((a, b) => b.date.localeCompare(a.date));
  $('maint-list').innerHTML = log.map((m) => maintRow(m)).join('');
  $('maint-empty').hidden = log.length > 0;
}

// toggle doesn't bubble, so it's caught on the way down.
$('service-guns').addEventListener('toggle', (e) => {
  const d = e.target.closest?.('details[data-firearm]');
  if (d) serviceOpen.set(d.dataset.firearm, d.open);
}, true);
$('service-guns').addEventListener('click', (e) => {
  const b = e.target.closest('[data-add-task]');
  if (b) openForm('task', null, { firearmId: b.dataset.addTask });
});

// ---------- One task's page ----------

// Where the task page's back link goes: the page it was opened from.
let placeBeforeTask = { href: '#/maintenance', label: 'Service' };
function rememberPlace(page) {
  if (page.taskId) return;
  placeBeforeTask = page.firearmId ? { href: `#/${page.slug}`, label: page.name } : { href: `#/${page.slug}`, label: page.slug === '' ? 'Home' : page.name };
}

function renderTask(page) {
  const task = state.tasks.find((t) => t.id === page.taskId);
  const st = taskStatus(task, state);
  const kind = TASK_KINDS.find((k) => k.id === task.kind);
  const fa = firearmById(task.firearmId);
  $('task-back-label').textContent = placeBeforeTask.label;
  $('task-back').href = placeBeforeTask.href;
  $('task-icon').innerHTML = icon(kind.icon);
  $('task-icon').className = `fa-type-icon task-icon kind-${kind.id}`;
  $('task-heading').textContent = task.name;
  $('task-sub').innerHTML = `<a href="#/firearm/${fa.id}">${escapeHtml(fa.name)}</a> · <span class="kind-label kind-${kind.id}">${kind.name}</span>`;
  const when = nextWhen({ task, ...st });
  $('task-next').innerHTML = `
    <div class="next-row"><span class="next-name">${escapeHtml(STATUS_TEXT[st.status])}</span><span class="next-when ${st.status}">${escapeHtml(when || 'no schedule set')}</span></div>
    <span class="mini-bar ${st.status}" aria-hidden="true"><span style="width:${Math.min(100, Math.round(st.progress * 100))}%"></span></span>
    <p class="hint next-detail">${escapeHtml(taskWhen(task, st))}</p>`;
  $('task-facts').innerHTML = [
    ['Schedule', escapeHtml(taskEvery(task))],
    ['Last done', task.lastDate ? `${formatDate(task.lastDate)} at ${plural(task.lastRounds, 'round')}` : 'Not yet'],
    ['Rounds now', num.format(rounds(task.firearmId))],
    ['Notes', escapeHtml(task.notes)],
  ].filter(([, v]) => v).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  const log = state.maintenance.filter((m) => m.taskId === task.id).sort((a, b) => b.date.localeCompare(a.date));
  $('task-history').innerHTML = log.map((m) => maintRow(m, { showFirearm: false })).join('');
  $('task-history-empty').hidden = log.length > 0;
}

$('task-done').innerHTML = `${icon('check')}Mark done`;
$('task-edit').innerHTML = `${icon('wrench')}Edit task`;
$('task-done').addEventListener('click', () => {
  const task = state.tasks.find((t) => t.id === currentPage().taskId);
  openForm('maint', null, { firearmId: task.firearmId, taskId: task.id });
});
$('task-edit').addEventListener('click', () => openForm('task', currentPage().taskId));

ROW_ACTIONS.task = (act, id) => {
  const task = state.tasks.find((t) => t.id === id);
  if (act === 'done') openForm('maint', null, { firearmId: task.firearmId, taskId: id });
  if (act === 'edit') openForm('task', id);
  if (act !== 'del') return false;
  if (!confirm(`Delete the task “${task.name}”? Its past entries stay in the maintenance log.`)) return false;
  state.tasks = state.tasks.filter((t) => t.id !== id);
  for (const m of state.maintenance) if (m.taskId === id) m.taskId = null;
  return true;
};

// Deleting a log entry puts the parts it used back on the shelf.
ROW_ACTIONS.maint = (act, id) => {
  const m = state.maintenance.find((x) => x.id === id);
  if (act === 'edit') openForm('maint', id);
  if (act !== 'del') return false;
  if (!confirm(`Delete “${m.name}” from ${formatDate(m.date)}? Any parts it used go back on your count.`)) return false;
  restoreParts(m.partsUsed);
  state.maintenance = state.maintenance.filter((x) => x.id !== id);
  recomputeTask(m.taskId);
  return true;
};

function restoreParts(used) {
  for (const u of used) {
    const p = state.parts.find((x) => x.id === u.partId);
    if (p) p.quantity += u.qty;
  }
}

// A task's "last done" follows its newest log entry. With none left, it
// keeps what it had.
function recomputeTask(taskId) {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return;
  const latest = state.maintenance.filter((m) => m.taskId === taskId).sort((a, b) => b.date.localeCompare(a.date))[0];
  if (latest) { task.lastDate = latest.date; task.lastRounds = latest.rounds; }
}
