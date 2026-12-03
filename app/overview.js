// ---------- Rendering: Overview ----------

function renderOverview() {
  const tasks = tasksByUrgency(state);
  const due = tasks.filter((t) => t.status === 'due');
  const soon = tasks.filter((t) => t.status === 'soon');
  const low = lowStock();

  $('stat-firearms').textContent = num.format(state.firearms.length);
  $('stat-rounds').textContent = num.format(totalRoundsFired(state));
  $('stat-due').textContent = num.format(due.length);
  $('stat-low').textContent = num.format(low.length);
  // Low stock goes to whichever page has something low (parts first).
  $('stat-low-link').href = low.length && low.every((l) => l.kind === 'ammo') ? '#/ammo' : '#/parts';

  renderBackupReminder();

  // What's due or coming up, then anything running low.
  const attention = [
    ...[...due, ...soon].map(({ task, ...st }) => row({
      kind: 'task', id: task.id, title: `${task.name}: ${firearmName(task.firearmId)}`,
      href: `#/firearm/${task.firearmId}`, badges: badge(st.status),
      facts: [['When', escapeHtml(taskWhen(task, st))]],
      extra: doneButton(task),
    })),
    ...low.map(({ kind, entry }) => row({
      kind, id: entry.id, title: kind === 'ammo' ? ammoLabel(entry) : entry.name,
      href: kind === 'ammo' ? '#/ammo' : '#/parts', badges: badge('soon', 'Low stock'),
      facts: [['On hand', `${num.format(entry.quantity)}${kind === 'ammo' ? ' rounds' : ''} (alert at ${num.format(entry.min)})`]],
    })),
  ];
  $('attention-card').hidden = !attention.length;
  $('attention-list').innerHTML = attention.join('');

  // One card per firearm, with its round count and how close its next task is.
  $('overview-firearms-title').hidden = !state.firearms.length;
  $('firearm-grid').innerHTML = state.firearms.length
    ? state.firearms.map((fa) => {
      const mine = tasks.filter((t) => t.task.firearmId === fa.id);
      const next = mine[0];
      const badges = [
        mine.some((t) => t.status === 'due') && '<span class="badge expired">Maintenance due</span>',
        !mine.some((t) => t.status === 'due') && mine.some((t) => t.status === 'soon') && '<span class="badge soon">Maintenance soon</span>',
      ].filter(Boolean).join('');
      return `
        <a class="cat-card" href="#/firearm/${fa.id}">
          <span class="cat-icon">${icon(typeOf(fa).icon)}</span>
          <span class="cat-name">${escapeHtml(fa.name)}</span>
          <span class="cat-meta">${escapeHtml([plural(rounds(fa.id), 'round'), fa.caliber].filter(Boolean).join(' · '))}</span>
          ${badges ? `<span class="cat-badges">${badges}</span>` : ''}
          ${next ? `<span class="mini-bar ${next.status}" title="${escapeHtml(next.task.name)}: ${escapeHtml(taskWhen(next.task, next))}"><span style="width:${Math.min(100, Math.round(next.progress * 100))}%"></span></span>` : ''}
        </a>`;
    }).join('')
    : `<div class="card empty-card">
        <p class="settings-text">No firearms yet. Add your first one to start tracking its round count and maintenance.</p>
        <button type="button" class="primary" data-open="firearm">Add a firearm</button>
      </div>`;
}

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
