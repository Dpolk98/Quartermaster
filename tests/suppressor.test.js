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
