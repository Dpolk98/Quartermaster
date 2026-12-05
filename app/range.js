// ---------- Rendering: Range Log ----------

// "A", "A and B", "A, B and C".
function nameList(names) {
  return names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

function ammoName(ammoId) {
  const ammo = state.ammo.find((a) => a.id === ammoId);
  return ammo ? escapeHtml(ammoLabel(ammo)) : '';
}

// The ammo a firearm went through: its name when there's one kind,
// "150 Federal 115gr, 50 Hornady" when there are several.
function ammoSummary(g) {
  if (g.ammo.length === 1) return ammoName(g.ammo[0].ammoId);
  return g.ammo.map((l) => `${num.format(l.rounds)} ${ammoName(l.ammoId) || 'other'}`).join(', ');
}

// One firearm's part of a trip on a line: "200 rounds · Federal 9mm · 1 malfunction".
function gunLine(g) {
  return [plural(g.rounds, 'round'), ammoSummary(g), g.malfunctions ? plural(g.malfunctions, 'malfunction') : '']
    .filter(Boolean).map((x) => (x.startsWith('<') ? x : escapeHtml(x))).join(' · ');
}

// A trip on the Range Log. One firearm reads as before; several get a line
// each, then the trip's total.
function sessionRow(s) {
  const malf = tripMalfunctions(s);
  const one = s.guns.length === 1 ? s.guns[0] : null;
  return row({
    kind: 'session', id: s.id,
    title: `${formatDate(s.date)} · ${nameList(s.guns.map((g) => firearmName(g.firearmId)))}`,
    badges: malf ? badge('soon', plural(malf, 'malfunction')) : '',
    actions: [EDIT, DELETE],
    facts: [
      ...(one
        ? [['Rounds', num.format(one.rounds)], ['Ammo', ammoSummary(one)]]
        : [...s.guns.map((g) => [escapeHtml(firearmName(g.firearmId)), gunLine(g)]), ['Total', plural(tripRounds(s), 'round')]]),
      ['Notes', escapeHtml(s.notes)],
    ],
  });
}

// A trip on one firearm's page: that firearm's rounds and ammo, and what
// else was shot that day.
function tripGunRow(s, firearmId) {
  const g = s.guns.find((x) => x.firearmId === firearmId);
  const others = s.guns.filter((x) => x !== g).map((x) => firearmName(x.firearmId));
  return row({
    kind: 'tripgun', id: `${s.id}~${firearmId}`,
    title: `Range trip · ${formatDate(s.date)}`,
    badges: g.malfunctions ? badge('soon', plural(g.malfunctions, 'malfunction')) : '',
    actions: [EDIT, DELETE],
    facts: [
      ['Rounds', num.format(g.rounds)],
      ['Ammo', ammoSummary(g)],
      ['Also shot', escapeHtml(nameList(others))],
      ['Notes', escapeHtml(s.notes)],
    ],
  });
}

function renderRange() {
  const year = new Date().getFullYear();
  $('range-year').textContent = num.format(roundsInYear(state, year));
  $('range-year-label').textContent = `Rounds in ${year}`;
  $('range-trips').textContent = num.format(state.sessions.length);
  $('range-malf').textContent = num.format(state.sessions.reduce((n, s) => n + tripMalfunctions(s), 0));

  const filter = $('range-filter');
  const chosen = state.firearms.some((f) => f.id === filter.value) ? filter.value : '';
  filter.innerHTML = `<option value="">All firearms</option>${state.firearms.map((f) => `<option value="${f.id}">${escapeHtml(f.name)}</option>`).join('')}`;
  filter.value = chosen;

  const shown = state.sessions.filter((s) => !chosen || tripHas(s, chosen))
    .sort((a, b) => b.date.localeCompare(a.date));
  $('range-list').innerHTML = shown.map((s) => sessionRow(s)).join('');
  $('range-empty').hidden = shown.length > 0;
  $('range-empty').textContent = state.firearms.length
    ? 'No range trips logged yet. Tap Log a range trip after your next visit.'
    : 'Add a firearm first, then log your range trips here.';
}

$('range-filter').addEventListener('change', renderRange);

// Deleting a trip puts its rounds back on the ammo it used.
function deleteTrip(s) {
  const names = nameList(s.guns.map((g) => `${firearmName(g.firearmId)}’s`));
  if (!confirm(`Delete the range trip on ${formatDate(s.date)}? ${plural(tripRounds(s), 'round')} will come off ${names} ${s.guns.length > 1 ? 'counts' : 'count'}.`)) return false;
  putBackAmmo(state, s.guns);
  state.sessions = state.sessions.filter((x) => x !== s);
  return true;
}

ROW_ACTIONS.session = (act, id) => {
  const s = state.sessions.find((x) => x.id === id);
  if (act === 'edit') openForm('session', id);
  if (act !== 'del') return false;
  return deleteTrip(s);
};

// On a firearm's page, deleting a trip that other firearms were shot on
// only takes this firearm off it.
ROW_ACTIONS.tripgun = (act, key) => {
  const [id, firearmId] = key.split('~');
  const s = state.sessions.find((x) => x.id === id);
  if (act === 'edit') openForm('session', id);
  if (act !== 'del') return false;
  if (s.guns.length < 2) return deleteTrip(s);
  const g = s.guns.find((x) => x.firearmId === firearmId);
  const others = nameList(s.guns.filter((x) => x !== g).map((x) => firearmName(x.firearmId)));
  if (!confirm(`Take ${firearmName(firearmId)} off the range trip on ${formatDate(s.date)}? Its ${plural(g.rounds, 'round')} will come off its count. The trip stays logged for ${others}.`)) return false;
  putBackAmmo(state, [g]);
  s.guns = s.guns.filter((x) => x !== g);
  return true;
};
