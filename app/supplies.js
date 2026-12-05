// ---------- Rendering: Spare Parts and Ammunition ----------

function partRow(p) {
  return row({
    kind: 'part', id: p.id, title: p.name,
    badges: isLow(p) ? badge('soon', 'Low stock') : '',
    actions: [EDIT, DELETE],
    cls: 'with-step',
    extra: qtyStepper(p.quantity, p.name),
    facts: [
      ['Alert at', p.min !== null ? num.format(p.min) : ''],
      ['Part no.', escapeHtml(p.number)],
      ['Kept', escapeHtml(p.location)],
      ['Notes', escapeHtml(p.notes)],
    ],
  });
}

// − count + on a part's row: Use one and Add one.
function qtyStepper(n, name) {
  return `<div class="qty-step" role="group" aria-label="Quantity of ${escapeHtml(name)}">
    <button type="button" data-act="dec" aria-label="Use one">−</button>
    <span class="qty-num" aria-live="polite">${num.format(n)}</span>
    <button type="button" data-act="inc" aria-label="Add one">+</button>
  </div>`;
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

// ---------- Ammunition ----------
// A card per caliber: the total on hand, a bar against the low-stock
// alert, and a line per load. The + on a line opens an adder right there
// (amount, quick amounts, and the new total) to log a new box or case.

const ADD_STEPS = [50, 100, 500, 1000];
let adding = null; // { id, n } while an ammo line's adder is open

function ammoLine(a) {
  const open = adding?.id === a.id;
  const facts = [a.name ? escapeHtml(a.name) : '', AMMO_USES[a.use] ? AMMO_USES[a.use].toLowerCase() : '', a.location ? escapeHtml(a.location) : '']
    .filter(Boolean).join(' · ');
  return `
    <li class="item ammo-line${open ? ' adding' : ''}" data-kind="ammo" data-id="${escapeHtml(a.id)}">
      <div class="item-head">
        <div class="ammo-info">
          <span class="ammo-name">${facts || escapeHtml(a.caliber)}</span>
          <span class="ammo-qty"><strong>${num.format(a.quantity)}</strong> rds${a.min !== null ? ` · <span class="${isLow(a) ? 'low' : ''}">alert at ${num.format(a.min)}</span>` : ''}${a.notes ? ` · ${escapeHtml(a.notes)}` : ''}</span>
        </div>
        <button type="button" class="plus-btn" data-act="restock" aria-expanded="${open}" aria-label="Add rounds to ${escapeHtml(ammoLabel(a))}">${icon('plus')}</button>
        ${itemMenu('ammo', a.id, ammoLabel(a), [EDIT, DELETE])}
      </div>
      ${open ? adderHtml(a) : ''}
    </li>`;
}

function adderHtml(a) {
  const n = adding.n;
  return `
    <div class="adder">
      <label class="adder-label" for="add-qty-${escapeHtml(a.id)}">Add to ${escapeHtml(a.name || a.caliber)}</label>
      <div class="adder-step">
        <button type="button" data-act="add-less" aria-label="10 fewer">−</button>
        <input class="add-qty" id="add-qty-${escapeHtml(a.id)}" type="number" min="0" step="1" inputmode="numeric" pattern="[0-9]*" value="${n || ''}" placeholder="0">
        <button type="button" data-act="add-more" aria-label="10 more">+</button>
      </div>
      <div class="adder-chips" role="group" aria-label="Quick amounts">
        ${ADD_STEPS.map((k) => `<button type="button" class="step-chip" data-act="add-step" data-n="${k}">+${num.format(k)}</button>`).join('')}
      </div>
      <p class="adder-total" aria-live="polite">${adderTotal(a, n)}</p>
      <div class="adder-actions">
        <button type="button" data-act="restock">Cancel</button>
        <button type="button" class="primary" data-act="add-save" ${n ? '' : 'disabled'}>${n ? `Add ${plural(n, 'round')}` : 'Add rounds'}</button>
      </div>
    </div>`;
}

function adderTotal(a, n) {
  if (!n) return `${plural(a.quantity, 'round')} on hand now.`;
  const after = a.quantity + n;
  const note = a.min !== null && isLow(a) && after > a.min ? '<span class="ok-note">back above alert</span>' : '';
  return `<span>${num.format(a.quantity)} → <strong>${plural(after, 'round')}</strong></span>${note}`;
}

// Opens a line's adder, from anywhere (the + sheet, a firearm's page).
function openAdder(id) {
  adding = { id, n: 0 };
}

function renderAmmo() {
  const calibers = new Map();
  for (const a of state.ammo) {
    const key = caliberKey(a.caliber);
    if (!calibers.has(key)) calibers.set(key, { title: a.caliber, items: [] });
    calibers.get(key).items.push(a);
  }
  const groups = [...calibers.entries()].sort((a, b) => a[1].title.localeCompare(b[1].title));
  $('ammo-list').innerHTML = groups.map(([key, g]) => {
    const total = g.items.reduce((n, a) => n + a.quantity, 0);
    const withMin = g.items.filter((a) => a.min !== null);
    const minTotal = withMin.reduce((n, a) => n + a.min, 0);
    const low = g.items.some(isLow);
    const guns = state.firearms.filter((f) => caliberKey(f.caliber) === key).map((f) => f.name);
    // The bar runs to twice the alert level (or the count, if more), with a
    // tick at the alert. Shown only when an alert is set.
    const scale = Math.max(total, minTotal * 2, 1);
    const bar = withMin.length ? `
      <span class="stock-bar ${low ? 'low' : ''}" aria-hidden="true">
        <span class="stock-fill" style="width:${Math.round((total / scale) * 100)}%"></span>
        <span class="stock-min" style="left:${Math.round((minTotal / scale) * 100)}%"></span>
      </span>` : '';
    return `
      <section class="card cal-card${g.items.some((a) => adding?.id === a.id) ? ' open' : ''}">
        <div class="cal-head">
          <h2 class="cal-name">${escapeHtml(g.title)}</h2>
          <span class="cal-total"><span class="cal-num ${low ? 'bad' : ''}">${num.format(total)}</span> rds</span>
        </div>
        ${guns.length ? `<p class="cal-for">For ${escapeHtml(guns.join(', '))}</p>` : ''}
        ${bar}
        <ul class="items">${g.items.sort((a, b) => b.quantity - a.quantity).map(ammoLine).join('')}</ul>
      </section>`;
  }).join('');
  $('ammo-empty').hidden = state.ammo.length > 0;
  $('ammo-empty').textContent = 'No ammo listed yet. Tap New ammo to start.';
}

ROW_ACTIONS.ammo = (act, id, btn) => {
  const a = state.ammo.find((x) => x.id === id);
  if (act === 'edit') openForm('ammo', id);
  if (act === 'restock') {
    if (adding?.id === id) adding = null;
    else openAdder(id);
    return 'redraw';
  }
  if (act === 'add-step') { adding.n += Number(btn.dataset.n); return 'redraw'; }
  if (act === 'add-more') { adding.n += 10; return 'redraw'; }
  if (act === 'add-less') { adding.n = Math.max(0, adding.n - 10); return 'redraw'; }
  if (act === 'add-save') {
    if (!addRounds(a, adding.n)) return false;
    adding = null;
    return true;
  }
  if (act !== 'del') return false;
  if (!confirm(`Delete “${ammoLabel(a)}”? Range trips that used it keep their round counts.`)) return false;
  state.ammo = state.ammo.filter((x) => x.id !== id);
  for (const s of state.sessions) for (const g of s.guns) g.ammo = mergeAmmoLines(g.ammo.map((l) => (l.ammoId === id ? { ...l, ammoId: null } : l)));
  if (adding?.id === id) adding = null;
  return true;
};

// Typing an amount updates the new total and the button as you go, without
// redrawing (which would move the cursor).
document.querySelector('main').addEventListener('input', (e) => {
  const input = e.target.closest('.add-qty');
  if (!input || !adding) return;
  const a = state.ammo.find((x) => x.id === adding.id);
  const n = Math.floor(Number(input.value));
  adding.n = Number.isFinite(n) && n > 0 ? n : 0;
  const box = input.closest('.adder');
  box.querySelector('.adder-total').innerHTML = adderTotal(a, adding.n);
  const save = box.querySelector('[data-act="add-save"]');
  save.disabled = !adding.n;
  save.textContent = adding.n ? `Add ${plural(adding.n, 'round')}` : 'Add rounds';
});
// Enter in the amount saves.
document.querySelector('main').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !e.target.closest('.add-qty')) return;
  e.preventDefault();
  e.target.closest('.adder').querySelector('[data-act="add-save"]:not(:disabled)')?.click();
});
// Moving to another page closes an open adder, unless the move was to open
// one (the + sheet's Add ammo).
let adderPage = null;
function closeAdderOnPageChange(page) {
  if (adding && adderPage !== null && adderPage !== page.slug) adding = null;
  adderPage = page.slug;
}

// Opens the Ammunition page with a line's adder open.
function goAddRounds(id) {
  openAdder(id);
  adderPage = 'ammo';
  if (location.hash === '#/ammo') render();
  else location.hash = '#/ammo';
}
