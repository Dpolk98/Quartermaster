// ---------- Rendering: Range Log ----------

function sessionRow(s, { showFirearm = true } = {}) {
  const ammo = state.ammo.find((a) => a.id === s.ammoId);
  return row({
    kind: 'session', id: s.id,
    title: showFirearm ? `${formatDate(s.date)} · ${firearmName(s.firearmId)}` : `Range trip · ${formatDate(s.date)}`,
    badges: s.malfunctions ? badge('soon', plural(s.malfunctions, 'malfunction')) : '',
    actions: [EDIT, DELETE],
    facts: [
      ['Rounds', num.format(s.rounds)],
      ['Ammo', ammo ? escapeHtml(ammoLabel(ammo)) : ''],
      ['Where', escapeHtml(s.location)],
      ['Notes', escapeHtml(s.notes)],
    ],
  });
}

function renderRange() {
  const year = new Date().getFullYear();
  $('range-year').textContent = num.format(roundsInYear(state, year));
  $('range-year-label').textContent = `Rounds in ${year}`;
  $('range-trips').textContent = num.format(state.sessions.length);
  $('range-malf').textContent = num.format(state.sessions.reduce((n, s) => n + s.malfunctions, 0));

  const filter = $('range-filter');
  const chosen = state.firearms.some((f) => f.id === filter.value) ? filter.value : '';
  filter.innerHTML = `<option value="">All firearms</option>${state.firearms.map((f) => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('')}`;
  filter.value = chosen;

  const shown = state.sessions.filter((s) => !chosen || s.firearmId === chosen)
    .sort((a, b) => b.date.localeCompare(a.date));
  $('range-list').innerHTML = shown.map((s) => sessionRow(s)).join('');
  $('range-empty').hidden = shown.length > 0;
  $('range-empty').textContent = state.firearms.length
    ? 'No range trips logged yet. Tap Log a range trip after your next visit.'
    : 'Add a firearm first, then log your range trips here.';
}

$('range-filter').addEventListener('change', renderRange);

// Deleting a trip puts its rounds back on the ammo it used.
ROW_ACTIONS.session = (act, id) => {
  const s = state.sessions.find((x) => x.id === id);
  if (act === 'edit') openForm('session', id);
  if (act !== 'del') return false;
  if (!confirm(`Delete the range trip on ${formatDate(s.date)}? ${plural(s.rounds, 'round')} will come off ${firearmName(s.firearmId)}’s count.`)) return false;
  const ammo = state.ammo.find((a) => a.id === s.ammoId);
  if (ammo) ammo.quantity += s.rounds;
  state.sessions = state.sessions.filter((x) => x.id !== id);
  return true;
};
