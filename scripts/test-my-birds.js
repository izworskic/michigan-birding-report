'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = vm.createContext({ window: {} });
for (const file of ['mi-counties', 'field-map', 'my-birds']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../public/' + file + '.js'), 'utf8'), context);
}
const { clean, sample } = context.window.BirdCheck;
const now = Date.parse('2026-12-16T17:51:00Z');
const bird = {
  speciesCode: 'baleag',
  comName: 'Bald Eagle',
  obsValid: true,
  locationPrivate: true,
  locName: 'Personal',
  lat: 43.58,
  lng: -83.8,
  obsDt: '2026-12-12 08:50',
};
const home = clean({
  county: '017',
  birds: [
    { code: 'baleag', name: 'Bald Eagle', place: 'Personal' },
    { code: 'bad/dir', name: 'invalid' },
  ],
});
assert.equal(home.birds.length, 1);
const packet = {
  region: 'US-MI-017',
  back: 14,
  observations: [bird],
  updated: new Date(now - 1500).toISOString(),
};
const check = sample(packet, home, now).next;
const saved = clean({ ...home, check });
assert.ok(saved.check);
assert.equal(JSON.stringify(saved).includes('Personal'), false);
assert.equal(clean({ ...saved, county: '109' }).check, null);
assert.equal(clean({ ...saved, county: '999' }).county, '');
assert.equal(clean({ ...saved, check: { ...check, rows: [['baleag', '2026-02-31']] } }).check, null);
assert.equal(sample(packet, saved, now).rows[0].change, '');
assert.equal(
  sample({ ...packet, observations: [{ ...bird, obsDt: '2026-12-12 13:10' }] }, saved, now).rows[0].change,
  '',
);
const later = {
  ...packet,
  updated: new Date(now + 2000).toISOString(),
  observations: [
    { ...bird, speciesCode: 'amerob', comName: 'American Robin', obsDt: '2026-12-10' },
    { ...bird, obsDt: '2026-12-15' },
    bird,
    { ...bird, speciesCode: 'expired', obsDt: '2026-12-02' },
  ],
};
const result = sample(later, saved, now + 3000);
assert.equal(result.rows.length, 2);
assert.equal(result.rows[0].change, 'newer');
assert.equal(result.rows[0].previous.day, '2026-12-12');
assert.equal(result.rows[1].change, 'listed');
assert.equal(
  sample({ ...later, observations: [later.observations[0]] }, saved, now + 3000).missing[0].code,
  'baleag',
);
assert.equal(sample({ ...packet, observations: [] }, saved, now).empty, true);
for (const bad of [{ region: 'US-MI-109' }, { back: 7 }, { observations: null }])
  assert.equal(sample({ ...packet, ...bad }, saved, now), null);
for (const bad of [
  { obsDt: '2026-12-17' },
  { obsDt: '2026-11-31' },
  { obsValid: false },
  { speciesCode: '<x>' },
  { subnational2Code: 'US-MI-109' },
]) {
  assert.equal(sample({ ...packet, observations: [bird, { ...bird, ...bad }] }, saved, now), null);
}
for (const updated of [
  null,
  '?',
  new Date(now + 1000).toISOString(),
  new Date(now - 3600000).toISOString(),
  new Date(now - 1600).toISOString(),
]) {
  const old = sample({ ...packet, updated }, saved, now);
  assert.equal(old.next, null);
  assert.equal(old.comparable, false);
}
const nextMonth = Date.parse('2027-01-01T00:10:00Z');
const restart = sample(
  { ...packet, updated: new Date(nextMonth).toISOString(), observations: [{ ...bird, obsDt: '2026-12-31' }] },
  saved,
  nextMonth,
);
assert.equal(restart.comparable, false);
assert.ok(restart.next);
assert.equal(restart.rows[0].seen.age, 0);
console.log('County checks, withheld locations, date changes and stale data passed.');
