// ---------- A rifle's suppressor ----------
// "Suppressor Configurator" on a rifle's Parts tab opens the suppressor's own
// page. Before a suppressor is set up, the page shows only the setup (the
// default setup, to start) and a Finish setup button; nothing is saved and
// no results show until it's tapped (Daniel's ask). After that: the gas
// model's result at the top, Stats for nerds, the pressure chart, the setup,
// and comparisons with other buffers, springs and cans. Every change is saved
// on the firearm and the model runs again. The model is suppressor-model.js.

const SUP_FIELDS = Object.keys(SUPPRESSOR.DEFAULT_SETUP);
const supField = (k) => $(`sup-${k}`);

const supOptions = (pairs) => pairs.map(([v, n]) => `<option value="${v}">${escapeHtml(n)}</option>`).join('');
$('sup-load').innerHTML = supOptions(Object.entries(SUPPRESSOR.LOADS).map(([k, l]) => [k, l.name]));
$('sup-barrel').innerHTML = supOptions(SUPPRESSOR.BARRELS.map((b) => [b, `${b} in`]));
$('sup-gas').innerHTML = supOptions(Object.entries(SUPPRESSOR.GAS).map(([k, g]) => [k, g.name]));
$('sup-block').innerHTML = supOptions(Object.entries(SUPPRESSOR.BLOCKS));
$('sup-bcg').innerHTML = supOptions(Object.entries(SUPPRESSOR.BCGS));
$('sup-buffer').innerHTML = supOptions(SUPPRESSOR.BUFFERS.map(([n, v]) => [v, n]));
$('sup-spring').innerHTML = supOptions(SUPPRESSOR.SPRINGS.map(([n, id]) => [id, n]));
$('sup-cal').innerHTML = supOptions(Object.entries(SUPPRESSOR.BORES));
$('sup-size').innerHTML = supOptions(Object.entries(SUPPRESSOR.SIZES));
$('sup-design').innerHTML = supOptions(Object.entries(SUPPRESSOR.DESIGNS));
for (const el of $('view-suppressor').querySelectorAll('[data-chev]')) el.innerHTML = icon('chevronDown');

// "Standard reduced-backpressure 5.56 can"
const SUP_SIZE_WORD = { compact: 'Compact', standard: 'Standard', large: 'Large' };
const SUP_DESIGN_WORD = { conventional: 'conventional', rbp: 'reduced-backpressure', flow: 'flow-through' };
const SUP_BORE_WORD = { 556: '5.56 can', 30: '.30-cal can' };
const suppressorName = (s) => `${SUP_SIZE_WORD[s.size]} ${SUP_DESIGN_WORD[s.design]} ${SUP_BORE_WORD[s.cal]}`;

// The model's verdicts in the app's colors: green, amber, red.
const SUP_TONE = { good: 'tone-ok', '': 'tone-warn', bad: 'tone-bad' };
const supFmt = (v, d = 0) => (isFinite(v) ? v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
const supPort = (d) => d.toFixed(4).replace(/0$/, '');

// Results already worked out this session, by setup. A setup's main result
// takes a moment, and the comparison tables a good deal longer.
const supResults = new Map();
const supCompared = new Map();
const supKey = (s) => JSON.stringify(s);
function remember(map, key, value) {
  map.set(key, value);
  if (map.size > 40) map.delete(map.keys().next().value);
  return value;
}

// The setup's result, or null when its gas port sits too close to the muzzle.
function supResult(s) {
  const key = supKey(s);
  if (supResults.has(key)) return supResults.get(key);
  const valid = SUPPRESSOR.validGas(parseFloat(s.barrel), s.gas);
  return remember(supResults, key, valid ? SUPPRESSOR.evaluate(SUPPRESSOR.configFrom(s), s, true, true) : null);
}

// ---------- On the rifle's Parts tab ----------

function openSuppressorConfigurator(firearmId) {
  location.hash = `#/suppressor/${firearmId}`;
}

// Where a new setup starts: the default setup, with .223 ammo for a .223.
function startingSetup(fa) {
  const setup = { ...SUPPRESSOR.DEFAULT_SETUP };
  if (/\.?223\s*rem/i.test(fa.caliber)) setup.load = 'r223';
  return setup;
}

function suppressorCard(fa) {
  const s = fa.suppressor;
  $('fa-sup-card').href = `#/suppressor/${fa.id}`;
  $('fa-sup-name').textContent = suppressorName(s);
  const key = supKey(s);
  if (supResults.has(key)) { fillSuppressorCard(supResults.get(key)); return; }
  $('fa-sup-face').textContent = 'Working out the gas…';
  $('fa-sup-verdict').textContent = '';
  // Worked out after the page is drawn, so it opens without a wait.
  setTimeout(() => {
    const e = supResult(s);
    const now = firearmById(fa.id);
    if (currentPage().firearmId === fa.id && now?.suppressor && supKey(now.suppressor) === key) fillSuppressorCard(e);
  }, 30);
}

function fillSuppressorCard(e) {
  if (!e) {
    $('fa-sup-face').textContent = 'The gas port is too close to the muzzle for this barrel.';
    $('fa-sup-verdict').textContent = '';
    return;
  }
  const [text, tone] = SUPPRESSOR.verdict(e);
  $('fa-sup-face').textContent = `${supFmt(e.face)} mg of gas into the upper per shot ·`;
  $('fa-sup-verdict').textContent = text;
  $('fa-sup-verdict').className = `sup-tone ${SUP_TONE[tone]}`;
}

// ---------- The suppressor's page ----------

let supShown = null; // the rifle whose suppressor page is showing
let supToken = 0;    // bumped to stop work for a setup that's no longer shown
let supLast = null;  // the result on screen, for redrawing the chart
let supDraft = null; // the setup being chosen before Finish setup, not yet saved

function leaveSuppressor() {
  if (!supShown) return;
  supShown = null;
  supToken++;
}

function renderSuppressor(page) {
  const fa = firearmById(page.suppressorFor);
  $('sup-back').href = `#/firearm/${fa.id}`;
  $('sup-back-label').textContent = fa.name;
  $('sup-icon').innerHTML = icon(typeOf(fa).icon);
  if (supShown === fa.id) return; // already showing: its own fields keep it current
  supShown = fa.id;
  for (const d of $('view-suppressor').querySelectorAll('details')) d.open = false; // collapsibles start closed each time
  supDraft = fa.suppressor ? null : startingSetup(fa);
  fillSuppressorForm(fa.suppressor || supDraft);
  showSetupMode(fa);
  runSuppressor();
}

// Before Finish setup: only the setup and the button. After: everything else.
function showSetupMode(fa) {
  const done = Boolean(fa.suppressor);
  for (const el of $('view-suppressor').querySelectorAll('[data-sup-done]')) el.hidden = !done;
  $('sup-intro').hidden = done;
  // Your setup can't be closed until the suppressor is set up; after that it
  // opens and closes like the other sections, starting closed.
  $('sup-setup').classList.toggle('setting-up', !done);
  $('sup-setup').open = !done;
  $('sup-finish').hidden = done;
  $('sup-sub').textContent = done ? `${fa.name} · ${suppressorName(fa.suppressor)}` : `${fa.name} · Set up your suppressor`;
}

const supSetup = (fa) => fa.suppressor || supDraft;

function fillSuppressorForm(s) {
  for (const k of SUP_FIELDS) supField(k).value = s[k];
}

$('sup-setup').querySelector('summary').addEventListener('click', (e) => {
  if ($('sup-setup').classList.contains('setting-up')) e.preventDefault();
});

// Finish setup saves the suppressor and shows the results from the top.
$('sup-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const fa = firearmById(supShown);
  if (!fa || fa.suppressor || !SUPPRESSOR.validGas(parseFloat(supDraft.barrel), supDraft.gas)) return;
  fa.suppressor = supDraft;
  supDraft = null;
  saveState();
  showSetupMode(fa);
  runSuppressor();
  window.scrollTo(0, 0);
});
$('sup-form').addEventListener('input', (e) => {
  if (e.target.id === 'sup-margin') $('sup-marginv').textContent = `${e.target.value}%`;
});
$('sup-form').addEventListener('change', () => {
  const fa = firearmById(supShown);
  if (!fa) return;
  const setup = SUPPRESSOR.normalizeSuppressor(Object.fromEntries(SUP_FIELDS.map((k) => [k, supField(k).value])));
  if (fa.suppressor) {
    fa.suppressor = setup;
    saveState();
    $('sup-sub').textContent = `${fa.name} · ${suppressorName(fa.suppressor)}`;
  } else supDraft = setup; // not saved until Finish setup
  fillSuppressorForm(setup); // a number out of range goes back to what it was
  runSuppressor();
});

$('sup-remove').addEventListener('click', () => {
  const fa = firearmById(supShown);
  if (!fa || !confirm(`Remove the suppressor from ${fa.name}? Its setup won’t be kept.`)) return;
  fa.suppressor = null;
  saveState();
  location.hash = `#/firearm/${fa.id}`;
});

function runSuppressor() {
  const fa = firearmById(supShown);
  const s = supSetup(fa);
  const barrel = parseFloat(s.barrel);
  $('sup-adjbox').hidden = s.block !== 'adj';
  $('sup-bufcl').hidden = s.buffer !== '0';
  $('sup-sprcl').hidden = s.spring !== 'custom';
  $('sup-marginv').textContent = `${s.margin}%`;
  const typical = supPort(SUPPRESSOR.typicalPort(barrel, s.gas));
  $('sup-port').placeholder = typical;
  $('sup-porthint').textContent = `Typical for this barrel: ${typical} in. Leave it blank to use that.`;
  const valid = SUPPRESSOR.validGas(barrel, s.gas);
  $('sup-gaswarn').hidden = valid;
  $('sup-gaswarn').textContent = valid ? '' : `${SUPPRESSOR.GAS[s.gas].name} gas puts the port too close to the muzzle of a ${barrel} in barrel. Pick a shorter gas system.`;
  $('sup-gridlead').textContent = 'Gas to face for each buffer and spring, with this barrel, gas block and suppressor.'
    + (s.block === 'adj' ? ' With a set screw adjustable block, each one is retuned to the same setting above its own minimum.' : '');

  $('sup-finish').disabled = !valid;

  const my = ++supToken;
  if (!fa.suppressor) return; // nothing to work out until Finish setup
  $('view-suppressor').classList.add('sup-busy');
  setTimeout(() => {
    if (my !== supToken) return;
    const e = supResult(s);
    $('view-suppressor').classList.remove('sup-busy');
    if (!e) { showSuppressorInvalid(); return; }
    showSuppressorResult(e);
    compareSuppressor(s, e, my);
  }, 30);
}

function showSuppressorInvalid() {
  supLast = null;
  $('sup-face').textContent = '–';
  $('sup-verdict').textContent = 'Not a valid combination';
  $('sup-verdict').className = 'sup-verdict tone-bad';
  $('sup-facts').innerHTML = '';
  $('sup-chart').innerHTML = '';
  $('sup-grid').innerHTML = '';
  $('sup-cans').innerHTML = '';
  $('sup-gridstat').textContent = '';
}

function showSuppressorResult(e) {
  supLast = e;
  const r = e.r;
  $('sup-face').innerHTML = `${supFmt(e.face)}<small>mg</small>`;
  const [text, tone] = SUPPRESSOR.verdict(e);
  $('sup-verdict').textContent = text;
  $('sup-verdict').className = `sup-verdict ${SUP_TONE[tone]}`;
  const ratio = e.a / e.amin;
  if (e.band === undefined) e.band = SUPPRESSOR.idealBand(e);
  $('sup-facts').innerHTML = [
    ['Gas vs minimum', isFinite(ratio) ? `${supFmt(ratio, 2)}×` : '–'],
    ['Bolt unlocks', r.t_unl > 0 ? `${supFmt(r.t_unl * 1e3, 2)} ms` : 'Never'],
    ['Barrel pressure at unlock', r.t_unl > 0 ? `${supFmt(r.P_unl / SUPPRESSOR.PSI - 14.7)} psi` : '–'],
    ['Ideal pressure at unlock', e.band ? `${supFmt(e.band.pLo)}–${supFmt(e.band.pHi)} psi` : '–'],
    ['Carrier after unlock', `${supFmt(r.v_unl / 0.3048, 1)} ft/s`],
    ['Carrier at full stroke', e.cycles ? `${supFmt(r.v_full / 0.3048, 1)} ft/s` : 'Stops short'],
    ['Muzzle velocity', `${supFmt(e.p.muzzleFps)} fps`],
    ['Gas via tube and vents', `${supFmt(r.G_gs * 1e6)} mg`],
    ['Gas via open chamber', `${supFmt(r.G_ch * 1e6)} mg`],
  ].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
  drawSuppressorChart(e);
}

// Barrel pressure (log scale, left) and carrier travel (right) over time,
// with the time the bolt is open shaded. Each is one unbroken line.
function drawSuppressorChart(e) {
  const svg = $('sup-chart');
  const W = svg.clientWidth, H = svg.clientHeight;
  if (!W || !H || !e) return;
  const r = e.r, rec = r.rec, IN = SUPPRESSOR.IN;
  const tmax = Math.max(8e-3, Math.min(30e-3, (r.t_unl > 0 ? r.t_unl : 4e-3) * 3.2));
  const L = 40, R = 36, T = 22, B = 28, w = W - L - R, h = H - T - B;
  const lo = 1, hi = Math.log10(40000);
  const X = (t) => L + t / tmax * w;
  const Y = (p) => T + h - (Math.log10(Math.max(p, 10)) - lo) / (hi - lo) * h;
  const shown = rec.x.filter((_, i) => rec.t[i] <= tmax);
  const xmax = Math.max(0.4, Math.ceil(Math.max(...shown) / IN * 4) / 4);
  const Yx = (x) => T + h - x / IN / xmax * h;
  let pp = '', px = '';
  for (let i = 0; i < rec.t.length && rec.t[i] <= tmax; i++) {
    const g = Math.max(rec.Pb[i] / SUPPRESSOR.PSI - 14.7, 10);
    pp += `${pp ? 'L' : 'M'}${X(rec.t[i]).toFixed(1)} ${Y(g).toFixed(1)}`;
    px += `${px ? 'L' : 'M'}${X(rec.t[i]).toFixed(1)} ${Yx(rec.x[i]).toFixed(1)}`;
  }
  const step = tmax > 16e-3 ? 4 : tmax > 9e-3 ? 2 : 1;
  let grid = '';
  for (const v of [10, 100, 1000, 10000]) {
    grid += `<line x1="${L}" x2="${L + w}" y1="${Y(v)}" y2="${Y(v)}" class="sup-gridline"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end">${v >= 1000 ? `${v / 1000}k` : v}</text>`;
  }
  for (let ms = 0; ms <= tmax * 1e3 + 1e-9; ms += step) grid += `<text x="${X(ms / 1e3)}" y="${H - 8}" text-anchor="middle">${ms}</text>`;
  grid += `<text x="${L + w}" y="${H - 22}" text-anchor="end">ms</text>`;
  for (const v of [0, xmax / 2, xmax]) grid += `<text x="${L + w + 6}" y="${Yx(v * IN) + 4}">${supFmt(v, 2)}</text>`;
  let shade = '';
  if (r.t_unl > 0 && r.t_unl < tmax) {
    shade = `<rect x="${X(r.t_unl)}" y="${T}" width="${L + w - X(r.t_unl)}" height="${h}" class="sup-open"/>`
      + `<line x1="${X(r.t_unl)}" x2="${X(r.t_unl)}" y1="${T}" y2="${T + h}" class="sup-unlock"/>`
      + `<text x="${X(r.t_unl) + 5}" y="${T + 13}" class="sup-unlock-label">bolt unlocked</text>`;
  }
  const te = e.p.t_exit;
  const exit = `<line x1="${X(te)}" x2="${X(te)}" y1="${T}" y2="${T + h}" class="sup-exit"/><text x="${X(te) + 5}" y="${T + 29}">bullet exits</text>`;
  // The ideal range: barrel pressure at unlock with 1 to 1.25 times the minimum gas, as a green
  // band across the chart (at least 10 px tall so a narrow range still shows), labelled at the
  // left where the lines never are, and a dot where this setup's bolt unlocks, in the verdict's colour.
  if (e.band === undefined) e.band = SUPPRESSOR.idealBand(e);
  let band = '', dot = '';
  if (e.band) {
    const y1 = Y(e.band.pHi), y2 = Y(e.band.pLo), mid = (y1 + y2) / 2;
    const top = Math.min(y1, mid - 5), bot = Math.max(y2, mid + 5);
    band = `<rect x="${L}" y="${top.toFixed(1)}" width="${w}" height="${(bot - top).toFixed(1)}" class="sup-ideal"/>`
      + `<text x="${L + 4}" y="${(bot + 13).toFixed(1)}" class="sup-ideal-label">ideal</text>`;
  }
  if (r.t_unl > 0 && r.t_unl < tmax) {
    const [, tone] = SUPPRESSOR.verdict(e), cx = X(r.t_unl), cy = Y(r.P_unl / SUPPRESSOR.PSI - 14.7);
    dot = `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" class="sup-yours ${SUP_TONE[tone]}"/>`
      + `<text x="${(cx + 8).toFixed(1)}" y="${(cy - 8).toFixed(1)}" class="sup-yours-label ${SUP_TONE[tone]}">yours</text>`;
  }
  svg.innerHTML = `${grid}${shade}${exit}${band}<text x="${L - 6}" y="${T - 9}" text-anchor="end">psi</text><text x="${L + w + 6}" y="${T - 9}">in</text>`
    + `<path d="${px}" class="sup-line-x"/><path d="${pp}" class="sup-line-p"/>${dot}`;
}

new ResizeObserver(() => { if (supShown && supLast) drawSuppressorChart(supLast); }).observe($('sup-fig'));

// The two comparison tables, filled in a cell at a time so the page stays
// responsive: every buffer and spring with this setup, then each can design.
const SUP_CANS = [['None', { type: 'none' }], ['Conventional', 'conventional'], ['Reduced backpressure', 'rbp'], ['Flow-through', 'flow']];

function compareSuppressor(s, cur, my) {
  const key = supKey(s);
  const out = supCompared.get(key) || remember(supCompared, key, {});
  const bufs = SUPPRESSOR.BUFFERS.filter((b) => b[1]);
  // Sprinco White is the same spring as mil-spec by Sprinco's own rating, so it gets no column.
  const sprs = SUPPRESSOR.SPRINGS.filter((b) => !['custom', 'white'].includes(b[1]));
  const jobs = [
    ...bufs.flatMap((b) => sprs.map((sp) => ({ id: `${b[1]}|${sp[1]}`, over: { buffer: b[1], springF1: sp[2], springK: (sp[3] - sp[2]) / SUPPRESSOR.SPRING_TRAVEL }, needMin: false }))),
    ...SUP_CANS.map(([n, d]) => ({ id: `can|${n}`, over: { can: d.type ? d : { type: 'can', caliber: s.cal, design: d, size: s.size } }, needMin: true })),
  ];
  const curB = parseFloat(s.buffer) || parseFloat(s.bufc);
  const curS = s.spring === 'white' ? 'milspec' : s.spring;
  const cells = bufs.length * sprs.length;

  const draw = () => {
    const vals = Object.entries(out).filter(([k, o]) => !k.startsWith('can|') && o.cycles).map(([, o]) => o.face);
    const mn = Math.min(...vals), mx = Math.max(...vals);
    const head = `<thead><tr><th>Buffer</th>${sprs.map((sp) => `<th>${sp[0].replace('Sprinco ', '').replace(/ \(.*/, '')}</th>`).join('')}</tr></thead>`;
    const body = bufs.map((b) => `<tr><td>${b[0].replace(/ \(.*/, '')}</td>${sprs.map((sp) => {
      const o = out[`${b[1]}|${sp[1]}`];
      const here = b[1] === curB && sp[1] === curS ? ' cur' : '';
      if (!o) return `<td class="cell${here}">…</td>`;
      if (!o.cycles) return `<td class="cell short${here}">short</td>`;
      const f = mx > mn ? (o.face - mn) / (mx - mn) : 0;
      // Red mixed toward black: the least gas is the darkest cell, in every theme.
      return `<td class="cell${here}" style="--heat:${Math.round(20 + f * 40)}%">${supFmt(o.face)}</td>`;
    }).join('')}</tr>`).join('');
    $('sup-grid').innerHTML = `${head}<tbody>${body}</tbody>`;
    const done = Object.keys(out).filter((k) => !k.startsWith('can|')).length;
    $('sup-gridstat').textContent = done < cells ? `Working: ${done} of ${cells}`
      : 'Milligrams of gas per shot. Darker means less gas. Outlined: your parts. “short”: won’t lock back.';
    $('sup-cans').innerHTML = `<thead><tr><th>Can design</th><th>Gas to face</th><th>vs yours</th></tr></thead><tbody>${SUP_CANS.map(([n]) => {
      const o = out[`can|${n}`];
      if (!o) return `<tr><td>${n}</td><td>…</td><td>…</td></tr>`;
      const pct = o.face / cur.face * 100 - 100;
      return `<tr><td>${n}</td><td>${o.cycles ? `${supFmt(o.face)} mg` : '–'}</td><td>${o.cycles ? `${pct >= 0 ? '+' : ''}${supFmt(pct)}%` : o.verdict}</td></tr>`;
    }).join('')}</tbody>`;
  };

  let i = 0;
  const step = () => {
    if (my !== supToken) return;
    while (i < jobs.length && out[jobs[i].id]) i++;
    if (i >= jobs.length) { draw(); return; }
    const job = jobs[i++];
    const e = SUPPRESSOR.evaluate(SUPPRESSOR.configFrom(s, job.over), s, false, job.needMin);
    out[job.id] = { cycles: e.cycles, face: e.face, verdict: SUPPRESSOR.verdict(e)[0] };
    draw();
    setTimeout(step, 0);
  };
  draw();
  setTimeout(step, 0);
}
