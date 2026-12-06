const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../suppressor-model.js');
const L = require('../logic.js');

test('a saved suppressor setup keeps good values and resets bad ones to the example', () => {
  assert.equal(S.normalizeSuppressor(null), null);
  assert.equal(S.normalizeSuppressor('can'), null);
  const s = S.normalizeSuppressor({ ...S.DEFAULT_SETUP, barrel: '14.5', gas: 'mid', buffer: '4.6', port: '0.5', margin: '7', design: 'flow' });
  assert.equal(s.barrel, '14.5');
  assert.equal(s.gas, 'mid');
  assert.equal(s.buffer, '4.6');
  assert.equal(s.design, 'flow');
  assert.equal(s.port, '');      // out of range: back to the typical port
  assert.equal(s.margin, '5');   // not a 5% step
  assert.deepEqual(S.normalizeSuppressor({}), S.DEFAULT_SETUP);
});

test('firearms keep their suppressor through normalize, and have none by default', () => {
  const d = L.normalize({ firearms: [
    { id: 'ar', name: 'AR-15', type: 'rifle', suppressor: { ...S.DEFAULT_SETUP, size: 'large' } },
    { id: 'g', name: 'Glock', type: 'handgun' },
  ] });
  assert.equal(d.firearms[0].suppressor.size, 'large');
  assert.equal(d.firearms[1].suppressor, null);
});

test('the model matches published M855 velocity from 14.5 in within 3%', () => {
  const v = S.ballistics(14.5, 'm855').muzzleFps;
  assert.ok(Math.abs(v - 2920) / 2920 < 0.03, `got ${v}`);
});

test('the default setup cycles, an adjustable block 5% over minimum is tuned close, and a can adds gas over none', () => {
  const s = S.DEFAULT_SETUP;
  assert.equal(s.barrel, '16'); assert.equal(s.gas, 'carbine'); assert.equal(s.block, 'fixed'); assert.equal(s.design, 'conventional');
  const e = S.evaluate(S.configFrom(s), s, false, true);
  assert.ok(e.cycles);
  const adj = { ...s, block: 'adj' };
  assert.equal(S.verdict(S.evaluate(S.configFrom(adj), adj, false, true))[0], 'Tuned close to minimum');
  assert.ok(e.face > 0);
  const fixed = { ...s, block: 'fixed' };
  const can = S.evaluate(S.configFrom(fixed), fixed, false, false);
  const none = S.evaluate(S.configFrom(fixed, { can: { type: 'none' } }), fixed, false, false);
  assert.ok(can.face > none.face, `${can.face} vs ${none.face}`);
});

test('a gas port too close to the muzzle is not a valid combination', () => {
  assert.equal(S.validGas(10.3, 'rifle'), false);
  assert.equal(S.validGas(16, 'mid'), true);
});

// ---------- The model against published figures (see the sources in suppressor-model.js) ----------

test('the pressure curve passes through the published carbine, mid-length and rifle port pressures', () => {
  const psi = (x) => S.boreP(x, S.LOADS.m855) / S.PSI;
  assert.ok(Math.abs(psi(7.8) - 33000) < 1);
  assert.ok(Math.abs(psi(9.8) - 27000) < 1);
  assert.ok(Math.abs(psi(12.8) - 19000) < 1);
  assert.ok(psi(1) <= 55000);
  for (let x = 2; x < 24; x += 0.5) assert.ok(psi(x + 0.5) < psi(x) + 1e-6, `pressure rises at ${x} in`);
});

test('M855 velocities match the published Swedish table within 3%, and 1.5% from 10 in up', () => {
  // velocity 4 m from the muzzle, plus about 13 fps lost over those 4 m
  const table = [[8.3, 2372], [9.4, 2507], [10.6, 2612], [11.8, 2707], [13.0, 2766], [14.2, 2841], [15.4, 2881], [16.5, 2927], [17.7, 2972], [18.9, 3002], [20.0, 3025]];
  for (const [L, v] of table) {
    const err = Math.abs(S.ballistics(L, 'm855').muzzleFps / (v + 13) - 1);
    assert.ok(err < (L >= 10 ? 0.015 : 0.03), `${L} in off by ${(err * 100).toFixed(1)}%`);
  }
});

test('each other load matches its published velocity within 1%', () => {
  for (const [load, L, v] of [['m193', 20, 3250], ['otm77', 18, 2750], ['r223', 24, 3240]]) {
    const err = Math.abs(S.ballistics(L, load).muzzleFps / v - 1);
    assert.ok(err < 0.01, `${load} off by ${(err * 100).toFixed(1)}%`);
  }
});

test('typical gas ports match published factory sizes', () => {
  for (const [L, gas, d] of [[10.3, 'carbine', 0.070], [10.5, 'carbine', 0.073], [11.5, 'carbine', 0.071], [12.5, 'carbine', 0.068], [14.5, 'carbine', 0.0625],
    [16, 'carbine', 0.0625], [13.7, 'mid', 0.0785], [14.5, 'mid', 0.077], [16, 'mid', 0.076], [18, 'rifle', 0.0995], [20, 'rifle', 0.093]]) {
    assert.equal(S.typicalPort(L, gas), d, `${L} in ${gas}`);
  }
});

test('springs use their measured bolt-closed and locked-back forces; old saved springs still load', () => {
  const rate = (id) => { const s = S.SPRINGS.find((x) => x[1] === id); return (s[3] - s[2]) / S.SPRING_TRAVEL; };
  assert.ok(Math.abs(rate('milspec') - 1.57) < 0.01);
  const cfg = S.configFrom({ ...S.DEFAULT_SETUP, spring: 'red' });
  assert.equal(cfg.springF1, 8.5);
  assert.ok(Math.abs(cfg.springK - 6.5 / 3.75) < 1e-9);
  assert.equal(S.normalizeSuppressor({ spring: '7.9' }).spring, 'blue');
  assert.equal(S.normalizeSuppressor({ spring: '0' }).spring, 'custom');
});

test('the dedicated suppressed block is gone; a setup saved with it loads as fixed', () => {
  assert.deepEqual(Object.keys(S.BLOCKS), ['fixed', 'adj']);
  assert.equal(S.normalizeSuppressor({ block: 'ded' }).block, 'fixed');
});

test('every valid barrel and gas system gives a finite result that cycles with a fixed block', () => {
  for (const barrel of S.BARRELS) for (const gas of Object.keys(S.GAS)) {
    if (!S.validGas(barrel, gas)) continue;
    const s = { ...S.DEFAULT_SETUP, barrel: String(barrel), gas };
    const e = S.evaluate(S.configFrom(s), s, false, false);
    assert.ok(Number.isFinite(e.face) && e.face > 0, `${barrel} in ${gas}`);
    assert.ok(e.cycles, `${barrel} in ${gas} should cycle with a full gas port`);
  }
});

// ---------- Gas reaching the carrier (calibrated to BRL-MR-3599) and the verdicts ----------

const PUBLISHED_PORTS = [[10.3, 'carbine'], [10.5, 'carbine'], [11.5, 'carbine'], [12.5, 'carbine'], [14.5, 'carbine'], [16, 'carbine'],
  [13.7, 'mid'], [14.5, 'mid'], [16, 'mid'], [18, 'rifle'], [20, 'rifle']];
const unsuppressed = (barrel, gas, load, buffer) => S.evaluate({ barrel, gas, load, bcg: 11.6, buffer, springF1: 6.2, springK: 5.9 / 3.75, can: { type: 'none' } },
  { port: '', block: 'fixed', margin: '0' }, false, true);

test('peak gas-key pressure stays near the 2,510 to 2,680 psi the Army measured', () => {
  for (const [barrel, gas] of PUBLISHED_PORTS) for (const load of ['m193', 'm855', 'r223']) {
    const p = S.makeParams({ barrel, gas, load, bcg: 11.6, buffer: 3, springF1: 6.2, springK: 5.9 / 3.75, can: { type: 'none' } });
    const d = S.typicalPort(barrel, gas), pk = S.simulate(Math.PI / 4 * d * d * S.IN2, p).pgMax / S.PSI;
    assert.ok(pk > 2200 && pk < 3400, `${barrel} in ${gas} ${load}: ${Math.round(pk)} psi`);
  }
});

test('unsuppressed rifles with published ports and an H buffer cycle without reading overgassed', () => {
  for (const [barrel, gas] of PUBLISHED_PORTS) for (const load of Object.keys(S.LOADS)) {
    const e = unsuppressed(barrel, gas, load, 3.8), k = e.a / e.amin;
    assert.ok(e.cycles, `${barrel} in ${gas} ${load} should cycle`);
    assert.ok(k > 1.1 && k < S.OVERGASSED, `${barrel} in ${gas} ${load}: ${k.toFixed(2)}x`);
    assert.notEqual(S.verdict(e)[0], 'Overgassed');
  }
});

test('a conventional can on the default rifle reads overgassed; a flow-through can does not', () => {
  const s = { ...S.DEFAULT_SETUP };
  assert.equal(S.verdict(S.evaluate(S.configFrom(s), s, false, true))[0], 'Overgassed');
  const f = { ...s, design: 'flow' };
  assert.notEqual(S.verdict(S.evaluate(S.configFrom(f), f, false, true))[0], 'Overgassed');
});

test('verdicts: ideal up to 1.25 times the minimum, moderately overgassed below twice, then overgassed', () => {
  const v = (k) => S.verdict({ cycles: true, capped: false, a: k, amin: 1 })[0];
  assert.equal(v(1.1), 'Tuned close to minimum');
  assert.equal(v(1.25), 'Moderately overgassed');
  assert.equal(v(1.99), 'Moderately overgassed');
  assert.equal(v(2), 'Overgassed');
});

test('the ideal band runs from the minimum gas to 1.25 times it', () => {
  const s = { ...S.DEFAULT_SETUP };
  const e = S.evaluate(S.configFrom(s), s, false, true), b = S.idealBand(e);
  assert.ok(b && b.pLo > 0 && b.pHi > b.pLo, 'more gas unlocks earlier, at higher pressure');
  assert.ok(b.tLo > 0 && b.tLo <= b.tHi);
  assert.equal(S.idealBand({ amin: NaN }), null);
});
