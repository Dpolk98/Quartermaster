const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

const today = new Date(2026, 11, 3); // Dec 3, 2026

function data(extra = {}) {
  return L.normalize({
    firearms: [{ id: 'g19', name: 'Carry pistol', caliber: '9mm Luger', baseRounds: 1000, type: 'handgun' }],
    sessions: [
      { id: 's1', firearmId: 'g19', date: '2026-10-01', rounds: 200 },
      { id: 's2', firearmId: 'g19', date: '2026-11-15', rounds: 150 },
    ],
    ...extra,
  });
}

test('round count adds the count from before tracking to every trip', () => {
  const d = data();
  assert.equal(L.roundCount(d, 'g19'), 1350);
  assert.equal(L.roundCount(d, 'g19', '2026-10-31'), 1200);
  assert.equal(L.totalRoundsFired(d), 1350);
  assert.equal(L.roundsInYear(d, 2026), 350);
});

test('a task is due by rounds, coming up near the end, and on schedule before', () => {
  const task = { id: 't', firearmId: 'g19', name: 'Clean', everyRounds: 500, lastDate: '2026-12-01' };
  const d = data({ tasks: [{ ...task, lastRounds: 800 }] });
  assert.equal(L.taskStatus(d.tasks[0], d, today).status, 'due'); // 550 of 500 used
  assert.equal(L.taskStatus(d.tasks[0], d, today).roundsLeft, -50);
  d.tasks[0].lastRounds = 900; // 450 of 500 used
  assert.equal(L.taskStatus(d.tasks[0], d, today).status, 'soon');
  d.tasks[0].lastRounds = 1300; // 50 of 500 used
  assert.equal(L.taskStatus(d.tasks[0], d, today).status, 'ok');
});

test('a task is due by time when its months run out first', () => {
  const d = data({ tasks: [{ id: 't', firearmId: 'g19', name: 'Clean', everyRounds: 5000, everyMonths: 6, lastDate: '2026-06-01', lastRounds: 1300 }] });
  const st = L.taskStatus(d.tasks[0], d, today);
  assert.equal(st.dueDate, '2026-12-01');
  assert.equal(st.status, 'due');
  d.tasks[0].lastDate = '2026-06-20';
  assert.equal(L.taskStatus(d.tasks[0], d, today).status, 'soon');
  d.tasks[0].lastDate = '2026-11-01';
  assert.equal(L.taskStatus(d.tasks[0], d, today).status, 'ok');
});

test('marking a task done never moves it backwards', () => {
  const task = { lastDate: '2026-11-01', lastRounds: 1200 };
  L.markTaskDone(task, '2026-10-01', 1000);
  assert.deepEqual(task, { lastDate: '2026-11-01', lastRounds: 1200 });
  L.markTaskDone(task, '2026-12-01', 1350);
  assert.deepEqual(task, { lastDate: '2026-12-01', lastRounds: 1350 });
});

test('addMonths keeps the day where it can', () => {
  assert.equal(L.addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(L.addMonths('2026-08-15', 6), '2027-02-15');
});

test('ammo totals match calibers written differently, and low stock uses the minimum', () => {
  const d = data({ ammo: [
    { id: 'a1', caliber: '9mm Luger', quantity: 300, min: 500 },
    { id: 'a2', caliber: '9MM luger', quantity: 100 },
    { id: 'a3', caliber: '.308 Winchester', quantity: 40, min: 20 },
  ] });
  assert.equal(L.ammoFor(d, '9 mm Luger'), 400);
  assert.deepEqual(d.ammo.filter(L.isLow).map((a) => a.id), ['a1']);
});

test('normalize drops entries for missing firearms and keeps parts as general', () => {
  const d = data({
    sessions: [{ id: 'x', firearmId: 'gone', date: '2026-01-01', rounds: 5 }],
    parts: [{ id: 'p', name: 'Spring', firearmId: 'gone', quantity: '2' }],
  });
  assert.equal(d.sessions.length, 0);
  assert.equal(d.parts[0].firearmId, null);
  assert.equal(d.parts[0].quantity, 2);
});

test('validateBackup accepts an export and turns away other files', () => {
  assert.deepEqual(L.validateBackup(data()), []);
  assert.match(L.validateBackup({ items: [] })[0], /isn’t a Quartermaster backup/);
  const bad = { firearms: [{ id: 'a', name: 'One' }, { id: 'a', name: '' }], sessions: [{ date: 'soon', rounds: 'many' }] };
  const problems = L.validateBackup(bad);
  assert.ok(problems.some((p) => /same id/.test(p)));
  assert.ok(problems.some((p) => /no name/.test(p)));
  assert.ok(problems.length <= 4);
});

test('adding rounds to ammo adds whole rounds and ignores bad amounts', () => {
  const a = { quantity: 250 };
  assert.equal(L.addRounds(a, 50), 50);
  assert.equal(a.quantity, 300);
  assert.equal(L.addRounds(a, '20.9'), 20);
  assert.equal(a.quantity, 320);
  for (const bad of [0, -100, '', 'abc', null, NaN]) assert.equal(L.addRounds(a, bad), 0);
  assert.equal(a.quantity, 320);
});

test('the soonest service comes first, judging rounds by the firearm\'s pace', () => {
  // 350 rounds over the 63 days since the first trip (Oct 1): about 5.6 a day.
  const d = data({ tasks: [
    // 90% of 1,500 used, 150 rounds left: about 27 days away
    { id: 'big', firearmId: 'g19', name: 'Big', everyRounds: 1500, lastDate: '2025-01-01', lastRounds: 0 },
    // a third of 150 used, 100 rounds left: about 18 days away
    { id: 'spring', firearmId: 'g19', name: 'Spring', everyRounds: 150, lastDate: '2026-11-20', lastRounds: 1300 },
    // by date: Dec 10, 7 days away
    { id: 'date', firearmId: 'g19', name: 'Optic battery', everyMonths: 12, lastDate: '2025-12-10' },
  ] });
  assert.ok(Math.abs(L.roundsPerDay(d, 'g19', today) - 350 / 63) < 0.01);
  assert.deepEqual(L.tasksBySoonest(d, 'g19', today).map((t) => t.task.id), ['date', 'spring', 'big']);
  // Ranking by share used instead puts the 90%-used task ahead of the sooner one.
  const urgency = L.tasksByUrgency(d, today).map((t) => t.task.id);
  assert.ok(urgency.indexOf('big') < urgency.indexOf('spring'));
});

test('with no recent trips, dated tasks come before rounds-only ones', () => {
  const d = data({ sessions: [], tasks: [
    { id: 'r', firearmId: 'g19', name: 'By rounds', everyRounds: 500, lastDate: '2026-01-01', lastRounds: 900 },
    { id: 'm', firearmId: 'g19', name: 'By months', everyMonths: 12, lastDate: '2026-06-01' },
  ] });
  assert.deepEqual(L.tasksBySoonest(d, 'g19', today).map((t) => t.task.id), ['m', 'r']);
});

test('an overdue task comes before one that is merely soon', () => {
  const d = data({ tasks: [
    { id: 'soon', firearmId: 'g19', name: 'Soon', everyMonths: 6, lastDate: '2026-06-10' },
    { id: 'over', firearmId: 'g19', name: 'Over', everyRounds: 300, lastDate: '2026-09-01', lastRounds: 1000 },
  ] });
  assert.deepEqual(L.tasksBySoonest(d, 'g19', today).map((t) => t.task.id), ['over', 'soon']);
});
