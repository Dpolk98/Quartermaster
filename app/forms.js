// ---------- Forms ----------
// Each kind of entry is added and edited in its own pop-up. openForm(kind, id)
// edits an existing entry; with no id it adds one, starting from `preset`
// ({ firearmId, taskId }) where that helps.

const FORMS = {};
let editing = null; // { kind, id } while a pop-up is open

function openForm(kind, id = null, preset = {}) {
  const form = FORMS[kind];
  if (!form) return;
  if (form.needsFirearm && !state.firearms.length) {
    alert('Add a firearm first.');
    openForm('firearm');
    return;
  }
  editing = { kind, id };
  form.fill(id, preset);
  $(`${form.dialog}`).querySelector(`[id$="-delete"]`).hidden = !id;
  $(form.dialog).showModal();
  [...$(form.dialog).querySelectorAll('input:not([type=hidden]), select')].find((el) => el.getClientRects().length)?.focus();
}

function closeForm() {
  const form = editing && FORMS[editing.kind];
  editing = null;
  if (form) $(form.dialog).close();
}

function firearmOptions(selected, { blank = '' } = {}) {
  return (blank ? `<option value="">${escapeHtml(blank)}</option>` : '')
    + state.firearms.map((f) => `<option value="${f.id}" ${f.id === selected ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('');
}

// The firearm whose page a new entry was started from, if it was (its own
// buttons, a task's Mark done, or the + sheet there). Its forms then skip
// asking which firearm.
function fromFirearmPage(preset) {
  const pageId = currentPage().firearmId;
  return pageId && preset.firearmId === pageId ? firearmById(pageId) : null;
}

const val = (id) => $(id).value.trim();
const optNum = (id) => (val(id) === '' ? null : Number(val(id)));

// Saves, redraws, and closes the pop-up. Returns false if saving failed.
function commit() {
  if (!saveState()) return false;
  closeForm();
  render();
  return true;
}

for (const d of document.querySelectorAll('dialog form')) {
  d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeForm(); });
}
// Escape or the browser closing a pop-up ends the edit too.
for (const id of ['firearm-dialog', 'session-dialog', 'task-dialog', 'maint-dialog', 'part-dialog', 'ammo-dialog']) {
  $(id).addEventListener('close', () => { if (editing && FORMS[editing.kind].dialog === id) editing = null; });
}

// The Delete button inside a pop-up uses the same rules as the row menu.
function deleteFromForm(kind) {
  const { id } = editing;
  if (!ROW_ACTIONS[kind]('del', id)) return;
  const page = currentPage();
  commit();
  if (page.firearmId === id) location.hash = '#/';
  if (page.taskId === id) location.hash = placeBeforeTask.href;
}

// ---------- Firearm ----------

$('fa-type').innerHTML = FIREARM_TYPES.map((t) => `<option value="${t.id}">${t.name}</option>`).join('');

FORMS.firearm = {
  dialog: 'firearm-dialog',
  fill(id) {
    const fa = firearmById(id) || {};
    $('firearm-title').textContent = id ? 'Edit Firearm' : 'Add a Firearm';
    $('fa-save').textContent = id ? 'Save' : 'Add';
    $('fa-name').value = fa.name || '';
    $('fa-make').value = fa.make || '';
    $('fa-model').value = fa.model || '';
    $('fa-type').value = fa.type || 'handgun';
    $('fa-caliber').value = fa.caliber || '';
    $('fa-serial').value = fa.serial || '';
    $('fa-acquired').value = fa.acquired || '';
    $('fa-base').value = fa.baseRounds || '';
    $('fa-location').value = fa.location || '';
    $('fa-notes').value = fa.notes || '';
    // A new firearm can start with a cleaning task from the defaults.
    const d = state.defaults;
    const schedule = !id && (d.everyRounds || d.everyMonths);
    $('fa-schedule-row').hidden = !schedule;
    $('fa-schedule').checked = Boolean(schedule);
    if (schedule) $('fa-schedule-text').textContent = `Add a cleaning task, ${taskEvery(d).toLowerCase()}`;
  },
};

$('firearm-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const { id } = editing;
  const fields = {
    name: val('fa-name'), make: val('fa-make'), model: val('fa-model'), type: $('fa-type').value,
    caliber: val('fa-caliber'), serial: val('fa-serial'), acquired: $('fa-acquired').value,
    baseRounds: Math.max(0, Math.floor(Number(val('fa-base')) || 0)),
    location: val('fa-location'), notes: val('fa-notes'),
  };
  const first = !state.firearms.length;
  let newId = null;
  if (id) Object.assign(firearmById(id), fields);
  else {
    newId = makeId();
    state.firearms.push({ id: newId, ...fields, added: today() });
    if ($('fa-schedule').checked && !$('fa-schedule-row').hidden) {
      state.tasks.push({ id: makeId(), firearmId: newId, name: CLEANING_TASK, kind: 'regular', ...state.defaults, lastDate: today(), lastRounds: fields.baseRounds, notes: '' });
    }
  }
  if (!commit()) return;
  if (newId) location.hash = `#/firearm/${newId}`;
  // The Quick Tour offer comes first; the install pop-up follows it (app/tour.js).
  if (first) offerTourAfterSetup();
});
$('fa-delete').addEventListener('click', () => deleteFromForm('firearm'));

// ---------- Range trip ----------

function ammoOptions(selected, caliber) {
  const key = caliberKey(caliber);
  const sorted = [...state.ammo].sort((a, b) => (caliberKey(b.caliber) === key) - (caliberKey(a.caliber) === key));
  return `<option value="">Not from my list</option>${sorted.map((a) => `<option value="${a.id}" ${a.id === selected ? 'selected' : ''}>${escapeHtml(ammoLabel(a))} · ${num.format(a.quantity)} left</option>`).join('')}`;
}

// A trip lists every firearm shot on it, each with its malfunctions and one
// line per kind of ammo it went through (with that ammo's rounds). Started
// from a firearm's page (or its row), that firearm is filled in; the wide +
// under the firearms adds the rest, and the smaller + in a firearm's card
// adds another kind of ammo.
FORMS.session = {
  dialog: 'session-dialog',
  needsFirearm: true,
  fill(id, preset) {
    const s = state.sessions.find((x) => x.id === id);
    const first = preset.firearmId || (state.firearms.length === 1 ? state.firearms[0].id : '');
    $('session-title').textContent = id ? 'Edit Range Trip' : 'Log a Range Trip';
    $('s-save').textContent = id ? 'Save' : 'Log trip';
    $('s-date').value = s?.date || today();
    $('s-notes').value = s?.notes || '';
    $('s-guns').innerHTML = '';
    const start = { firearmId: first, ammo: [{ ammoId: first ? this.onlyAmmoFor(first) : '' }] };
    for (const g of s ? s.guns : [start]) this.addGun(g);
    this.sync();
  },
  // The only ammo on the list in a firearm's caliber, if there's just one.
  onlyAmmoFor(firearmId) {
    const fa = firearmById(firearmId);
    const matching = state.ammo.filter((a) => fa && caliberKey(a.caliber) === caliberKey(fa.caliber));
    return matching.length === 1 ? matching[0].id : '';
  },
  addGun(g = {}) {
    const li = document.createElement('li');
    li.className = 'trip-gun';
    li.innerHTML = `
      <div class="trip-gun-head">
        <select class="g-firearm" aria-label="Firearm" required></select>
        <button type="button" class="icon-btn g-remove" aria-label="Take this firearm off the trip">${icon('close')}</button>
      </div>
      <div class="ammo-cols" aria-hidden="true"><span class="ammo-col-name">Ammo used</span><span>Rounds</span></div>
      <ul class="trip-ammos"></ul>
      <button type="button" class="add-ammo">${icon('plus')}<span>Add more ammo</span></button>
      <label class="g-malf-label"><span>Malfunctions <span class="optional">(optional)</span></span>
        <input class="g-malf" type="number" min="0" step="1" inputmode="numeric" pattern="[0-9]*" placeholder="0" value="${g.malfunctions || ''}">
      </label>`;
    li.dataset.firearm = g.firearmId || '';
    for (const l of g.ammo?.length ? g.ammo : [{}]) this.addAmmoLine(li, l);
    $('s-guns').append(li);
    return li;
  },
  addAmmoLine(gunLi, l = {}) {
    const line = document.createElement('li');
    line.className = 'trip-ammo';
    line.innerHTML = `
      <select class="l-ammo" aria-label="Ammo used"></select>
      <input class="l-rounds" type="number" min="1" step="1" inputmode="numeric" pattern="[0-9]*" required aria-label="Rounds fired" placeholder="Rounds" value="${l.rounds || ''}">
      <button type="button" class="icon-btn l-remove" aria-label="Remove this ammo">${icon('close')}</button>`;
    line.dataset.ammo = l.ammoId || '';
    gunLi.querySelector('.trip-ammos').append(line);
    return line;
  },
  // Redraws each firearm's choices: a firearm already on the trip can't be
  // picked twice, and ammo in the firearm's caliber is listed first. With no
  // ammo list, each firearm just asks for its rounds.
  sync() {
    const rows = [...$('s-guns').children];
    const hasAmmo = state.ammo.length > 0;
    for (const li of rows) {
      const fid = li.querySelector('.g-firearm').value || li.dataset.firearm;
      const taken = new Set(rows.filter((r) => r !== li).map((r) => r.querySelector('.g-firearm').value || r.dataset.firearm));
      const options = state.firearms.filter((f) => !taken.has(f.id) || f.id === fid);
      li.querySelector('.g-firearm').innerHTML = (fid ? '' : '<option value="">Choose a firearm</option>')
        + options.map((f) => `<option value="${f.id}" ${f.id === fid ? 'selected' : ''}>${escapeHtml(f.name)}</option>`).join('');
      li.dataset.firearm = fid;
      const lines = [...li.querySelectorAll('.trip-ammo')];
      for (const line of lines) {
        const sel = line.querySelector('.l-ammo');
        const ammoId = sel.value || line.dataset.ammo;
        sel.innerHTML = ammoOptions(ammoId, firearmById(fid)?.caliber);
        sel.hidden = !hasAmmo;
        line.dataset.ammo = ammoId;
        line.querySelector('.l-remove').hidden = lines.length < 2;
      }
      li.classList.toggle('no-ammo-list', !hasAmmo);
      li.querySelector('.ammo-col-name + span').textContent = hasAmmo ? 'Rounds' : 'Rounds fired';
      li.querySelector('.add-ammo').hidden = !hasAmmo;
      li.querySelector('.g-remove').hidden = rows.length < 2;
    }
    $('s-add-gun').hidden = rows.length >= state.firearms.length;
  },
};

$('s-add-gun').addEventListener('click', () => {
  const li = FORMS.session.addGun();
  FORMS.session.sync();
  li.querySelector('.g-firearm').focus();
});

$('s-guns').addEventListener('click', (e) => {
  const addAmmo = e.target.closest('.add-ammo');
  if (addAmmo) {
    const line = FORMS.session.addAmmoLine(addAmmo.closest('.trip-gun'));
    FORMS.session.sync();
    line.querySelector('.l-ammo').focus();
    return;
  }
  const lineBtn = e.target.closest('.l-remove');
  if (lineBtn) {
    const line = lineBtn.closest('.trip-ammo');
    const gun = line.closest('.trip-gun');
    line.remove();
    FORMS.session.sync();
    gun.querySelector('.l-rounds').focus();
    return;
  }
  const btn = e.target.closest('.g-remove');
  if (!btn) return;
  const li = btn.closest('.trip-gun');
  const next = li.nextElementSibling || li.previousElementSibling;
  li.remove();
  FORMS.session.sync();
  (next?.querySelector('.g-firearm') || $('s-add-gun')).focus();
});

$('s-guns').addEventListener('change', (e) => {
  const li = e.target.closest('.trip-gun');
  if (!li) return;
  if (e.target.matches('.g-firearm')) {
    li.dataset.firearm = e.target.value;
    // Pick the only matching ammo, unless something else was already chosen.
    const firstLine = li.querySelector('.trip-ammo');
    firstLine.dataset.ammo = firstLine.querySelector('.l-ammo').value || FORMS.session.onlyAmmoFor(e.target.value);
  }
  if (e.target.matches('.l-ammo')) e.target.closest('.trip-ammo').dataset.ammo = e.target.value;
  FORMS.session.sync();
});

$('session-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const { id } = editing;
  const gunEls = [...$('s-guns').children];
  const missing = gunEls.find((li) => !li.querySelector('.g-firearm').value);
  if (missing) { missing.querySelector('.g-firearm').focus(); return; }
  const guns = gunEls.map((li) => {
    const ammo = mergeAmmoLines([...li.querySelectorAll('.trip-ammo')].map((line) => ({
      ammoId: line.querySelector('.l-ammo').value || null,
      rounds: Math.max(1, Math.floor(Number(line.querySelector('.l-rounds').value) || 0)),
    })));
    return {
      firearmId: li.querySelector('.g-firearm').value,
      rounds: ammo.reduce((n, l) => n + l.rounds, 0),
      malfunctions: Math.max(0, Math.floor(Number(li.querySelector('.g-malf').value) || 0)),
      ammo,
    };
  });
  const fields = { date: $('s-date').value, notes: val('s-notes'), guns };
  // Put back what an edited trip took, then take what it takes now.
  const old = state.sessions.find((x) => x.id === id);
  if (old) putBackAmmo(state, old.guns);
  takeAmmo(state, guns);
  if (old) Object.assign(old, fields);
  else state.sessions.push({ id: makeId(), ...fields });
  commit();
});
$('s-delete').addEventListener('click', () => deleteFromForm('session'));

// ---------- Maintenance task ----------

FORMS.task = {
  dialog: 'task-dialog',
  needsFirearm: true,
  fill(id, preset) {
    const t = state.tasks.find((x) => x.id === id) || {};
    const firearmId = t.firearmId || preset.firearmId || state.firearms[0].id;
    // Added from a firearm's page, the task is for that firearm: no need to ask.
    const fixed = !id && fromFirearmPage(preset);
    $('task-title').textContent = id ? 'Edit Service Task' : fixed ? `Add a Service Task: ${fixed.name}` : 'Add a Service Task';
    $('t-save').textContent = id ? 'Save' : 'Add';
    $('t-firearm').innerHTML = firearmOptions(firearmId);
    $('t-firearm').closest('label').hidden = Boolean(fixed);
    $('t-name').value = t.name || '';
    $('t-kind').value = t.kind || guessTaskKind(t.name);
    taskKindTouched = Boolean(id);
    $('t-rounds').value = t.everyRounds || '';
    $('t-months').value = t.everyMonths || '';
    $('t-last-date').value = t.lastDate || today();
    $('t-last-rounds').value = id ? t.lastRounds : rounds(firearmId);
    $('t-notes').value = t.notes || '';
    $('t-rounds').setCustomValidity('');
  },
};

// Until it's picked by hand, a new task's kind follows its name:
// "Replace recoil spring" is long-term, "Clean and lubricate" regular.
let taskKindTouched = false;
$('t-kind').innerHTML = TASK_KINDS.map((k) => `<option value="${k.id}">${k.name}</option>`).join('');
$('t-kind').addEventListener('change', () => { taskKindTouched = true; });
$('t-name').addEventListener('input', () => {
  if (!taskKindTouched) $('t-kind').value = guessTaskKind($('t-name').value);
});

// A new task's "last done" count follows the firearm chosen.
$('t-firearm').addEventListener('change', () => {
  if (!editing?.id) $('t-last-rounds').value = rounds($('t-firearm').value);
});
$('task-form').addEventListener('input', () => $('t-rounds').setCustomValidity(''));

$('task-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = {
    firearmId: $('t-firearm').value, name: val('t-name'), kind: $('t-kind').value,
    everyRounds: optNum('t-rounds') > 0 ? Math.floor(optNum('t-rounds')) : null,
    everyMonths: optNum('t-months') > 0 ? Math.floor(optNum('t-months')) : null,
    lastDate: $('t-last-date').value || today(),
    lastRounds: Math.max(0, Math.floor(Number(val('t-last-rounds')) || 0)), notes: val('t-notes'),
  };
  if (!fields.everyRounds && !fields.everyMonths) {
    $('t-rounds').setCustomValidity('Fill in rounds, months, or both.');
    $('t-rounds').reportValidity();
    return;
  }
  const t = state.tasks.find((x) => x.id === editing.id);
  if (t) Object.assign(t, fields);
  else state.tasks.push({ id: makeId(), ...fields });
  commit();
});
$('t-delete').addEventListener('click', () => deleteFromForm('task'));

// ---------- Log maintenance ----------

const OTHER_TASK = '__other__';
let maintRoundsTouched = false;

FORMS.maint = {
  dialog: 'maint-dialog',
  needsFirearm: true,
  fill(id, preset) {
    const m = state.maintenance.find((x) => x.id === id) || {};
    const firearmId = m.firearmId || preset.firearmId || state.firearms[0].id;
    // Logged from a firearm's own page, it's for that firearm: no need to ask.
    const fixed = !id && fromFirearmPage(preset);
    $('maint-title').textContent = id ? 'Edit Service' : fixed ? `Log Service: ${fixed.name}` : 'Log Service';
    $('m-save').textContent = id ? 'Save' : 'Log it';
    $('m-firearm').innerHTML = firearmOptions(firearmId);
    $('m-firearm').closest('label').hidden = Boolean(fixed);
    $('m-date').value = m.date || today();
    $('m-notes').value = m.notes || '';
    $('m-name').value = m.name || '';
    maintRoundsTouched = Boolean(id);
    $('m-rounds').value = id ? m.rounds : roundCount(state, firearmId, $('m-date').value);
    this.fillTasks(m.taskId || preset.taskId || (id ? OTHER_TASK : ''));
    this.fillParts(m.partsUsed || []);
  },
  fillTasks(selected) {
    const tasks = state.tasks.filter((t) => t.firearmId === $('m-firearm').value);
    const pick = tasks.some((t) => t.id === selected) ? selected : tasks.length && selected !== OTHER_TASK ? tasks[0].id : OTHER_TASK;
    $('m-task').innerHTML = tasks.map((t) => `<option value="${t.id}">${escapeHtml(t.name)}</option>`).join('')
      + `<option value="${OTHER_TASK}">Something else…</option>`;
    $('m-task').value = pick;
    $('m-task').hidden = !tasks.length;
    $('m-name').hidden = pick !== OTHER_TASK;
    $('m-name').required = pick === OTHER_TASK;
  },
  // Parts for this firearm and general parts, each with how many were used.
  fillParts(used) {
    const firearmId = $('m-firearm').value;
    const parts = state.parts.filter((p) => !p.firearmId || p.firearmId === firearmId || used.some((u) => u.partId === p.id));
    $('m-parts-wrap').hidden = !parts.length;
    $('m-parts').innerHTML = parts.map((p) => {
      const qty = used.find((u) => u.partId === p.id)?.qty || 0;
      return `<label class="part-use"><span>${escapeHtml(p.name)} <span class="est">(${num.format(p.quantity + qty)} on hand)</span></span>
        <input type="number" min="0" max="${p.quantity + qty}" step="1" inputmode="numeric" pattern="[0-9]*" data-part="${p.id}" value="${qty || ''}" placeholder="0" aria-label="${escapeHtml(p.name)} used"></label>`;
    }).join('');
  },
};

$('m-firearm').addEventListener('change', () => {
  FORMS.maint.fillTasks('');
  FORMS.maint.fillParts([]);
  if (!maintRoundsTouched) $('m-rounds').value = roundCount(state, $('m-firearm').value, $('m-date').value);
});
$('m-date').addEventListener('change', () => {
  if (!maintRoundsTouched) $('m-rounds').value = roundCount(state, $('m-firearm').value, $('m-date').value);
});
$('m-rounds').addEventListener('input', () => { maintRoundsTouched = true; });
$('m-task').addEventListener('change', () => {
  const other = $('m-task').value === OTHER_TASK;
  $('m-name').hidden = !other;
  $('m-name').required = other;
  if (other) $('m-name').focus();
});

$('maint-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const taskId = $('m-task').value === OTHER_TASK ? null : $('m-task').value;
  const task = state.tasks.find((t) => t.id === taskId);
  const fields = {
    firearmId: $('m-firearm').value, taskId,
    name: task ? task.name : val('m-name') || 'Maintenance',
    date: $('m-date').value || today(),
    rounds: Math.max(0, Math.floor(Number(val('m-rounds')) || 0)), notes: val('m-notes'),
    partsUsed: [...$('m-parts').querySelectorAll('[data-part]')]
      .map((el) => ({ partId: el.dataset.part, qty: Math.max(0, Math.floor(Number(el.value) || 0)) }))
      .filter((u) => u.qty),
  };
  // Put back the parts an edited entry used, then take what it uses now.
  const old = state.maintenance.find((x) => x.id === editing.id);
  if (old) restoreParts(old.partsUsed);
  for (const u of fields.partsUsed) {
    const p = state.parts.find((x) => x.id === u.partId);
    if (p) p.quantity = Math.max(0, p.quantity - u.qty);
  }
  const oldTask = old?.taskId;
  if (old) Object.assign(old, fields);
  else state.maintenance.push({ id: makeId(), ...fields });
  if (task) markTaskDone(task, fields.date, fields.rounds);
  if (oldTask && oldTask !== taskId) recomputeTask(oldTask);
  if (old && task) recomputeTask(taskId);
  commit();
});
$('m-delete').addEventListener('click', () => deleteFromForm('maint'));

// ---------- Spare part ----------

FORMS.part = {
  dialog: 'part-dialog',
  fill(id, preset) {
    const p = state.parts.find((x) => x.id === id) || {};
    $('part-title').textContent = id ? 'Edit Spare Part' : 'Add a Spare Part';
    $('p-save').textContent = id ? 'Save' : 'Add';
    $('p-name').value = p.name || '';
    $('p-firearm').innerHTML = `<option value="">General, or more than one firearm</option>${firearmOptions(p.firearmId ?? preset.firearmId)}`;
    $('p-qty').value = id ? p.quantity : 1;
    $('p-min').value = p.min ?? '';
    $('p-number').value = p.number || '';
    $('p-location').value = p.location || '';
    $('p-notes').value = p.notes || '';
  },
};

$('part-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = {
    name: val('p-name'), firearmId: $('p-firearm').value || null,
    quantity: Math.max(0, Math.floor(Number(val('p-qty')) || 0)),
    min: optNum('p-min') === null ? null : Math.max(0, Math.floor(optNum('p-min'))),
    number: val('p-number'), location: val('p-location'), notes: val('p-notes'),
  };
  const p = state.parts.find((x) => x.id === editing.id);
  if (p) Object.assign(p, fields);
  else state.parts.push({ id: makeId(), ...fields });
  commit();
});
$('p-delete').addEventListener('click', () => deleteFromForm('part'));

// ---------- Ammo ----------

FORMS.ammo = {
  dialog: 'ammo-dialog',
  fill(id, preset) {
    const a = state.ammo.find((x) => x.id === id) || {};
    $('ammo-title').textContent = id ? 'Edit Ammo' : 'Add Ammo';
    $('a-save').textContent = id ? 'Save' : 'Add';
    $('a-caliber').value = a.caliber || firearmById(preset.firearmId)?.caliber || '';
    $('a-name').value = a.name || '';
    $('a-qty').value = id ? a.quantity : '';
    $('a-min').value = a.min ?? '';
    $('a-use').value = a.use || '';
    $('a-location').value = a.location || '';
    $('a-notes').value = a.notes || '';
  },
};

$('ammo-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fields = {
    caliber: val('a-caliber'), name: val('a-name'),
    quantity: Math.max(0, Math.floor(Number(val('a-qty')) || 0)),
    min: optNum('a-min') === null ? null : Math.max(0, Math.floor(optNum('a-min'))),
    use: $('a-use').value, location: val('a-location'), notes: val('a-notes'),
  };
  const a = state.ammo.find((x) => x.id === editing.id);
  if (a) Object.assign(a, fields);
  else state.ammo.push({ id: makeId(), ...fields });
  commit();
});
$('a-delete').addEventListener('click', () => deleteFromForm('ammo'));
