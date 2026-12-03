// ---------- Rendering: page shell ----------

// Where a page's back button goes, or null for a page without one. The
// button is the same size as the page icon it replaces.
function pageBack(page) {
  if (page.parent === 'settings') return { href: '#/settings', label: 'Back to Settings' };
  if (page.parent === 'firearms') return { href: '#/firearms', label: 'Back to Firearms' };
  return null;
}

const VIEWS = ['overview', 'firearms', 'firearm', 'range', 'maintenance', 'parts', 'ammo', 'settings', 'print', 'welcome'];

function render() {
  const page = currentPage();
  setThemeColor();

  document.title = page.slug ? `${page.name} · ${APP_NAME}` : APP_NAME;
  $('page-icon').innerHTML = icon(page.icon);
  const back = pageBack(page);
  $('page-icon').hidden = Boolean(back);
  $('page-back').hidden = !back;
  if (back) {
    $('page-back').href = back.href;
    $('page-back').setAttribute('aria-label', back.label);
  }
  $('page-sub').hidden = !page.blurb;
  $('page-title').textContent = page.name;
  $('page-sub').textContent = page.blurb;

  renderNav(page);

  const view = page.slug === '' ? 'overview'
    : page.firearmId ? 'firearm'
    : page.parent === 'settings' ? 'settings'
    : page.slug;
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== view;

  if (view === 'overview') renderOverview();
  if (view === 'firearms') renderFirearms();
  if (view === 'firearm') renderFirearm(page);
  if (view === 'range') renderRange();
  if (view === 'maintenance') renderMaintenance();
  if (view === 'parts') renderParts();
  if (view === 'ammo') renderAmmo();
  if (view === 'settings') renderSettings(page);
  if (view === 'print') renderPrint();
  renderDatalists();
}

// Suggestions offered while typing: calibers, task and part names, and
// places already used.
const COMMON_CALIBERS = ['9mm Luger', '.380 ACP', '.40 S&W', '.45 ACP', '10mm Auto', '.38 Special', '.357 Magnum', '.22 LR',
  '5.56×45mm NATO', '.223 Remington', '.300 Blackout', '7.62×39mm', '.308 Winchester', '6.5 Creedmoor', '.30-06 Springfield',
  '12 gauge', '20 gauge', '.410 bore'];
const COMMON_TASKS = ['Clean and lubricate', 'Detail strip and inspect', 'Clean bore', 'Replace recoil spring', 'Replace firing pin spring',
  'Replace extractor', 'Replace magazine springs', 'Inspect bolt and lugs', 'Replace gas rings', 'Replace optic battery',
  'Check optic zero', 'Check scope mount torque', 'Replace light battery'];
const COMMON_PARTS = ['Recoil spring assembly', 'Firing pin spring', 'Extractor', 'Extractor spring', 'Magazine', 'Magazine spring',
  'Magazine follower', 'Gas rings', 'Bolt catch', 'Trigger spring', 'Optic battery (CR2032)', 'Light battery (CR123A)', 'O-rings'];

function fillDatalist(id, values) {
  const unique = [...new Map(values.filter(Boolean).map((v) => [v.toLowerCase(), v])).values()];
  $(id).innerHTML = unique.map((v) => `<option value="${escapeHtml(v)}"></option>`).join('');
}

function renderDatalists() {
  fillDatalist('caliber-list', [...state.firearms.map((f) => f.caliber), ...state.ammo.map((a) => a.caliber), ...COMMON_CALIBERS]);
  fillDatalist('task-names', [...state.tasks.map((t) => t.name), ...COMMON_TASKS]);
  fillDatalist('part-names', [...state.parts.map((p) => p.name), ...COMMON_PARTS]);
  fillDatalist('location-list', [...state.firearms, ...state.parts, ...state.ammo].map((x) => x.location));
  fillDatalist('range-locations', state.sessions.map((s) => s.location));
}
