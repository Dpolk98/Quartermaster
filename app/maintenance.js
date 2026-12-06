// ---------- Rendering: Maintenance ----------

function taskRow(task, st, { showFirearm = true } = {}) {
  return row({
    kind: 'task', id: task.id,
    title: showFirearm ? `${task.name}: ${firearmName(task.firearmId)}` : task.name,
    href: showFirearm ? `#/firearm/${task.firearmId}` : '',
    badges: badge(st.status),
    actions: [{ act: 'done', label: 'Mark done' }, EDIT, DELETE],
    facts: [
      ['Next', escapeHtml(taskWhen(task, st))],
      ['Schedule', escapeHtml(taskEvery(task))],
      ['Last done', task.lastDate ? `${formatDate(task.lastDate)} at ${plural(task.lastRounds, 'round')}` : ''],
      ['Notes', escapeHtml(task.notes)],
    ],
    extra: `<span class="mini-bar ${st.status}" aria-hidden="true"><span style="width:${Math.min(100, Math.round(st.progress * 100))}%"></span></span>${st.status === 'ok' ? '' : doneButton(task)}`,
  });
}

// Tasks split under Regular and Long-term headings, keeping the order given.
// Both headings show once there's any task, so it's clear where each kind goes.
function taskGroups(tasks, opts) {
  if (!tasks.length) return '';
  return TASK_KINDS.map((k) => {
    const mine = tasks.filter((t) => t.task.kind === k.id);
    const head = `<li class="group-head"><span>${k.name}</span><span class="group-count">${mine.length || ''}</span></li>`;
    return head + (mine.length
      ? mine.map(({ task, ...st }) => taskRow(task, st, opts)).join('')
      : `<li class="group-empty">${escapeHtml(k.hint)}. None scheduled.</li>`);
  }).join('');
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
  const tasks = tasksByUrgency(state);
  $('task-list').innerHTML = taskGroups(tasks);
  $('task-empty').hidden = tasks.length > 0;
  $('task-empty').textContent = state.firearms.length
    ? 'No tasks yet. Add regular upkeep like cleaning and batteries, and long-term work like replacing springs every few thousand rounds.'
    : 'Add a firearm first. It can start with a cleaning task from your Maintenance Defaults in Settings.';
  const log = [...state.maintenance].sort((a, b) => b.date.localeCompare(a.date));
  $('maint-list').innerHTML = log.map((m) => maintRow(m)).join('');
  $('maint-empty').hidden = log.length > 0;
}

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
