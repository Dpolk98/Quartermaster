// ---------- List rows ----------
// Every list (firearms, range trips, tasks, parts, ammo, the maintenance log)
// uses the same row: a title with an optional badge, a ⋯ menu of actions,
// and one labelled line per detail. Rows carry data-kind and data-id; one
// listener below handles every row's actions.

// The open ⋯ menu, as "kind:id", kept while lists are redrawn.
let openMenuKey = null;

// actions: [{ act, label, sym?, danger? }]. facts: [[label, html], …]; empty
// values are left out. `extra` is HTML after the facts (like a Done button).
// `rowLink` makes the whole row open `href` when tapped (see the listener below).
function row({ kind, id, title, href = '', rowLink = false, badges = '', actions = [], facts = [], extra = '', cls = '' }) {
  const name = href ? `<a href="${href}">${escapeHtml(title)}</a>` : escapeHtml(title);
  const factHtml = facts.filter((f) => f && f[1] !== '' && f[1] !== null && f[1] !== undefined)
    .map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('');
  return `
    <li class="item${rowLink && href ? ' row-link' : ''}${cls ? ` ${cls}` : ''}" data-kind="${kind}" data-id="${escapeHtml(id)}"${rowLink && href ? ` data-href="${href}"` : ''}>
      <div class="item-head">
        <div class="title">${name}${badges}</div>
        ${itemMenu(kind, id, title, actions)}
      </div>
      ${factHtml ? `<dl class="facts">${factHtml}</dl>` : ''}
      ${extra}
    </li>`;
}

// The ⋯ button and its menu, for a row (or a card built like one).
function itemMenu(kind, id, title, actions) {
  if (!actions.length) return '';
  const open = openMenuKey === `${kind}:${id}`;
  return `
        <div class="item-menu">
          <button type="button" class="menu-btn" data-act="menu" aria-expanded="${open}"
            aria-controls="menu-${kind}-${escapeHtml(id)}" aria-label="Actions for ${escapeHtml(title)}">${icon('dots')}</button>
          <div class="menu" id="menu-${kind}-${escapeHtml(id)}" ${open ? '' : 'hidden'}>
            ${actions.map((a) => `<button type="button" data-act="${a.act}" ${a.danger ? 'class="danger"' : ''}>${a.sym ? `<span class="menu-sym" aria-hidden="true">${a.sym}</span>` : ''}${escapeHtml(a.label)}</button>`).join('')}
          </div>
        </div>`;
}

const EDIT = { act: 'edit', label: 'Edit' };
const DELETE = { act: 'del', label: 'Delete', danger: true };

function closeItemMenu({ focus = false } = {}) {
  if (!openMenuKey) return;
  const [kind, id] = openMenuKey.split(/:(.*)/s);
  openMenuKey = null;
  for (const r of document.querySelectorAll(`.item[data-kind="${kind}"]`)) {
    if (r.dataset.id !== id) continue;
    hideWithMotion(r.querySelector('.menu'));
    const btn = r.querySelector('.menu-btn');
    btn.setAttribute('aria-expanded', 'false');
    if (focus) btn.focus();
  }
}

// Each kind of row says what its actions do. Handlers return true when they
// changed the data, so it's saved and redrawn.
const ROW_ACTIONS = {};
// Actions that leave an open ⋯ menu alone: steppers, and the ammo adder's controls.
const KEEP_MENU = new Set(['inc', 'dec', 'add-step', 'add-less', 'add-more']);

document.querySelector('main').addEventListener('click', (e) => {
  const btn = e.target.closest('.item [data-act]');
  if (!btn) return;
  const r = btn.closest('.item');
  const { kind, id } = r.dataset;
  const act = btn.dataset.act;

  if (act === 'menu') {
    const key = `${kind}:${id}`;
    const wasOpen = openMenuKey === key;
    closeItemMenu();
    if (!wasOpen) {
      openMenuKey = key;
      btn.setAttribute('aria-expanded', 'true');
      const menu = btn.nextElementSibling;
      showWithMotion(menu);
      menu.querySelector('button').focus();
    }
    return;
  }
  // Everything but steppers and the ammo adder closes the menu.
  if (!KEEP_MENU.has(act)) closeItemMenu();
  // A handler returns true when it changed the data (saved, then redrawn),
  // or 'redraw' when only what's shown changed.
  const changed = ROW_ACTIONS[kind]?.(act, id, btn);
  if (!changed) return;
  if (changed !== 'redraw') saveState();
  render();
  // The list was rebuilt; keep focus on the button that was tapped (or, for
  // a step chip, the same chip).
  const again = [...document.querySelectorAll(`.item[data-kind="${kind}"]`)].find((x) => x.dataset.id === id);
  const sel = btn.dataset.n ? `[data-act="${act}"][data-n="${btn.dataset.n}"]` : `[data-act="${act}"]`;
  (again?.querySelector(`${sel}:not([hidden])`) || again?.querySelector('.add-qty'))?.focus();
});

// A row with a link (a firearm on the Firearms page) opens it when tapped
// anywhere, except on its own buttons and links. Keyboard users still reach
// it through the title link.
document.querySelector('main').addEventListener('click', (e) => {
  const r = e.target.closest('.item.row-link');
  if (!r || e.target.closest('a, button, input, select, textarea, .item-menu')) return;
  if (openMenuKey) return; // this tap only closes the open menu
  location.hash = r.dataset.href;
});

// Tapping anywhere outside an open menu, or pressing Escape, closes it.
document.addEventListener('click', (e) => {
  if (openMenuKey && !e.target.closest('.item-menu')) closeItemMenu();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && openMenuKey) closeItemMenu({ focus: true });
});

// "Add a firearm", "Log a range trip" and the like, anywhere on a page.
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-open]');
  if (!btn) return;
  const page = currentPage();
  openForm(btn.dataset.open, null, { firearmId: page.firearmId || null });
});
