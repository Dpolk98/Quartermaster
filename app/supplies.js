// ---------- Rendering: Spare Parts and Ammunition ----------

function partRow(p) {
  return row({
    kind: 'part', id: p.id, title: p.name,
    badges: isLow(p) ? badge('soon', 'Low stock') : '',
    actions: [{ act: 'dec', label: 'Use one', sym: '−' }, { act: 'inc', label: 'Add one', sym: '+' }, EDIT, DELETE],
    facts: [
      ['Quantity', `${num.format(p.quantity)}${p.min !== null ? ` <span class="est">(alert at ${num.format(p.min)})</span>` : ''}`],
      ['Part no.', escapeHtml(p.number)],
      ['Kept', escapeHtml(p.location)],
      ['Notes', escapeHtml(p.notes)],
    ],
  });
}

// Groups rows under headings, like Prep Tracker's inventory groups.
function groupHtml(title, sub, rows) {
  return `
    <section class="supply-group">
      <h3 class="supply-group-title">${escapeHtml(title)}${sub ? ` <span class="count">${sub}</span>` : ''}</h3>
      <ul class="items">${rows.join('')}</ul>
    </section>`;
}

function renderParts() {
  const q = $('part-search').value.trim().toLowerCase();
  const shown = state.parts.filter((p) => !q || [p.name, p.number, p.location, p.notes, p.firearmId ? firearmName(p.firearmId) : '']
    .some((v) => v.toLowerCase().includes(q)));
  // One group per firearm, in the Firearms order, then general parts.
  const groups = [
    ...state.firearms.map((f) => ({ title: f.name, items: shown.filter((p) => p.firearmId === f.id) })),
    { title: 'General and Shared', items: shown.filter((p) => !p.firearmId) },
  ].filter((g) => g.items.length);
  $('part-list').innerHTML = groups.map((g) => groupHtml(g.title, plural(g.items.length, 'part'),
    [...g.items].sort((a, b) => isLow(b) - isLow(a) || a.name.localeCompare(b.name)).map(partRow))).join('');
  $('part-empty').hidden = shown.length > 0;
  $('part-empty').textContent = state.parts.length ? 'Nothing matches your search.' : 'No spare parts yet. Tap Add a part to start.';
}

$('part-search').addEventListener('input', renderParts);

ROW_ACTIONS.part = (act, id) => {
  const p = state.parts.find((x) => x.id === id);
  if (act === 'inc') { p.quantity += 1; return true; }
  if (act === 'dec') { p.quantity = Math.max(0, p.quantity - 1); return true; }
  if (act === 'edit') openForm('part', id);
  if (act !== 'del') return false;
  if (!confirm(`Delete “${p.name}”?`)) return false;
  state.parts = state.parts.filter((x) => x.id !== id);
  for (const m of state.maintenance) m.partsUsed = m.partsUsed.filter((u) => u.partId !== id);
  return true;
};

const AMMO_USES = { practice: 'Practice', defense: 'Defense', hunting: 'Hunting', match: 'Match' };

function ammoRow(a) {
  return row({
    kind: 'ammo', id: a.id, title: a.name || a.caliber,
    badges: isLow(a) ? badge('soon', 'Low stock') : '',
    actions: [EDIT, DELETE],
    facts: [
      ['Rounds', `${num.format(a.quantity)}${a.min !== null ? ` <span class="est">(alert at ${num.format(a.min)})</span>` : ''}`],
      ['Use', AMMO_USES[a.use] || ''],
      ['Kept', escapeHtml(a.location)],
      ['Notes', escapeHtml(a.notes)],
    ],
  });
}

function renderAmmo() {
  // One group per caliber, with the total on hand and the firearms that use it.
  const calibers = new Map();
  for (const a of state.ammo) {
    const key = caliberKey(a.caliber);
    if (!calibers.has(key)) calibers.set(key, { title: a.caliber, items: [] });
    calibers.get(key).items.push(a);
  }
  const groups = [...calibers.entries()].sort((a, b) => a[1].title.localeCompare(b[1].title));
  $('ammo-list').innerHTML = groups.map(([key, g]) => {
    const total = g.items.reduce((n, a) => n + a.quantity, 0);
    const guns = state.firearms.filter((f) => caliberKey(f.caliber) === key).map((f) => f.name);
    const sub = `${plural(total, 'round')}${guns.length ? ` · for ${guns.join(', ')}` : ''}`;
    return groupHtml(g.title, escapeHtml(sub), g.items.sort((a, b) => b.quantity - a.quantity).map(ammoRow));
  }).join('');
  $('ammo-totals').innerHTML = '';
  $('ammo-empty').hidden = state.ammo.length > 0;
  $('ammo-empty').textContent = 'No ammo listed yet. Tap Add ammo to start.';
}

ROW_ACTIONS.ammo = (act, id) => {
  const a = state.ammo.find((x) => x.id === id);
  if (act === 'edit') openForm('ammo', id);
  if (act !== 'del') return false;
  if (!confirm(`Delete “${ammoLabel(a)}”? Range trips that used it keep their round counts.`)) return false;
  state.ammo = state.ammo.filter((x) => x.id !== id);
  for (const s of state.sessions) if (s.ammoId === id) s.ammoId = null;
  return true;
};
