// ---------- Navigation ----------

// Menu groups. Pages tagged with a group are nested under its heading, which
// opens and closes; the choice is remembered in this browser. Pages without a
// group (Overview, Settings, and Print summary) sit on their own.
const NAV_GROUPS = { armory: 'Armory', supplies: 'Supplies' };
const NAV_GROUPS_KEY = 'quartermaster:nav-groups';
let navGroupChoices = {};
try { navGroupChoices = JSON.parse(localStorage.getItem(NAV_GROUPS_KEY)) || {}; } catch { /* no storage */ }

// A count beside a menu entry: maintenance due (red) or coming up (amber),
// and low-stock parts or ammo (amber).
function navCounts(p) {
  if (p.slug === 'maintenance') {
    const all = tasksByUrgency(state);
    return { bad: all.filter((t) => t.status === 'due').length, warn: all.filter((t) => t.status === 'soon').length };
  }
  if (p.slug === 'parts') return { bad: 0, warn: state.parts.filter(isLow).length };
  if (p.slug === 'ammo') return { bad: 0, warn: state.ammo.filter(isLow).length };
  return { bad: 0, warn: 0 };
}

function navAlert(pages) {
  const a = pages.reduce((sum, p) => {
    const n = navCounts(p);
    return { bad: sum.bad + n.bad, warn: sum.warn + n.warn };
  }, { bad: 0, warn: 0 });
  const n = a.bad + a.warn;
  return n ? `<span class="nav-alert ${a.bad ? 'bad' : 'warn'}" title="${n} need${n === 1 ? 's' : ''} attention">${n}</span>` : '';
}

function navLink(p, page) {
  return `
    <a class="nav-link" href="#/${p.slug}" ${p === page || p.slug === page.parent ? 'aria-current="page"' : ''}>
      ${icon(p.icon)}<span>${escapeHtml(p.name)}</span>${navAlert([p])}
    </a>`;
}

function renderNav(page) {
  const html = [];
  PAGES.forEach((p, i) => {
    if (!p.group) {
      html.push(`<li class="${p.slug === 'settings' ? 'sep' : ''}">${navLink(p, page)}</li>`);
      return;
    }
    if (PAGES[i - 1]?.group === p.group) return; // already drawn with its group
    const pages = PAGES.filter((q) => q.group === p.group);
    const open = pages.some((q) => q === page || q.slug === page.parent) || navGroupChoices[p.group] !== false;
    html.push(`
      <li class="sep">
        <details class="nav-group" data-group="${p.group}" ${open ? 'open' : ''}>
          <summary><span>${NAV_GROUPS[p.group]}</span><span class="nav-group-alert">${navAlert(pages)}</span></summary>
          <ul>${pages.map((q) => `<li>${navLink(q, page)}</li>`).join('')}</ul>
        </details>
      </li>`);
  });
  $('nav-list').innerHTML = html.join('');
}

// Saved on the tap itself rather than the "toggle" event, which arrives later.
$('nav-list').addEventListener('click', (e) => {
  const summary = e.target.closest('.nav-group > summary');
  if (!summary) return;
  const details = summary.parentElement;
  navGroupChoices[details.dataset.group] = !details.open;
  try { localStorage.setItem(NAV_GROUPS_KEY, JSON.stringify(navGroupChoices)); } catch { /* no storage */ }
});

function openDrawer() {
  $('drawer').inert = false;
  $('drawer').classList.add('open');
  showWithMotion($('scrim'), 'fade');
  $('menu-btn').setAttribute('aria-expanded', 'true');
  ($('drawer').querySelector('[aria-current]') || $('menu-close')).focus();
}

function closeDrawer({ restoreFocus = true } = {}) {
  if (!$('drawer').classList.contains('open')) return;
  $('drawer').classList.remove('open');
  $('drawer').inert = true;
  hideWithMotion($('scrim'), 'fade');
  $('menu-btn').setAttribute('aria-expanded', 'false');
  if (restoreFocus) $('menu-btn').focus();
}

$('menu-btn').innerHTML = icon('sliders');
$('menu-btn').addEventListener('click', openDrawer);
$('menu-close').addEventListener('click', () => closeDrawer());
$('scrim').addEventListener('click', () => closeDrawer());
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeDrawer();
});

// ---------- Bottom tab bar and the + sheet ----------

for (const el of document.querySelectorAll('[data-icon]')) el.innerHTML = icon(el.dataset.icon);

// Home is lit on Home and on a firearm's page, Service on a task's page;
// the others on their own page.
function renderTabbar(page) {
  const on = page.tab || (page.firearmId ? 'overview' : page.slug === '' ? 'overview' : page.slug);
  for (const t of document.querySelectorAll('#tabbar [data-tab-for]')) {
    if (t.dataset.tabFor === on) t.setAttribute('aria-current', 'page');
    else t.removeAttribute('aria-current');
  }
}

$('add-btn').addEventListener('click', () => {
  closeDrawer({ restoreFocus: false });
  $('add-sheet').showModal();
});
$('add-sheet-close').addEventListener('click', () => $('add-sheet').close());
// Tapping the dimmed page around the sheet closes it.
$('add-sheet').addEventListener('click', (e) => { if (e.target === $('add-sheet')) $('add-sheet').close(); });
$('add-sheet').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sheet]');
  if (!b) return;
  $('add-sheet').close();
  const firearmId = currentPage().firearmId || null;
  const kind = b.dataset.sheet;
  if (kind !== 'ammo') { openForm(kind, null, { firearmId }); return; }
  // Add ammo: rounds onto a load already on the list (opened right away when
  // there's only one, or one that fits this firearm), or a new load.
  if (!state.ammo.length) { openForm('ammo'); return; }
  const fa = firearmId && firearmById(firearmId);
  const fits = fa ? state.ammo.filter((a) => caliberKey(a.caliber) === caliberKey(fa.caliber)) : [];
  const pick = state.ammo.length === 1 ? state.ammo[0] : fits.length === 1 ? fits[0] : null;
  if (pick) goAddRounds(pick.id);
  else location.hash = '#/ammo';
});

window.addEventListener('hashchange', () => {
  closeDrawer({ restoreFocus: false });
  openMenuKey = null;
  render();
  window.scrollTo(0, 0);
});

// ---------- Number fields: select on focus ----------
// Tapping into a number field highlights what's already there (including a
// 0), so typing replaces it instead of the user having to delete it first.

let selectOnRelease = null;

document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!(el instanceof HTMLInputElement) || el.type !== 'number') return;
  el.select();
  setTimeout(() => { if (document.activeElement === el) el.select(); }, 0);
});

document.addEventListener('pointerdown', (e) => {
  const el = e.target;
  const isNumber = el instanceof HTMLInputElement && el.type === 'number';
  selectOnRelease = isNumber && document.activeElement !== el ? el : null;
});

document.addEventListener('mouseup', (e) => {
  if (selectOnRelease && e.target === selectOnRelease) {
    e.preventDefault();
    selectOnRelease.select();
  }
  selectOnRelease = null;
});
