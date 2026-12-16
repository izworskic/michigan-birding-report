'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const { rank, km, circles, aboveHorizon } = require('../lib/outing');
const { history } = require('../lib/season');
const { notes } = require('../lib/guide');
const { resolveSpeciesIdentity } = require('../lib/species-identity');
const { renderSpeciesPage } = require('../lib/species-page');
const origin = { lat: 43.6, lng: -83.9 };
const options = { origin, miles: 15, group: 'any' };
const now = Date.parse('2026-12-16T02:00:00Z');
const mallard = {
  ...origin,
  locId: 'L1',
  locName: 'Marsh',
  speciesCode: 'mallar3',
  comName: 'Mallard',
  obsDt: '2026-12-15',
};
const eagle = {
  ...mallard,
  locId: 'L2',
  locName: 'River',
  speciesCode: 'baleag',
  comName: 'Bald Eagle',
  obsDt: '2026-12-14',
};
const observations = [
  mallard,
  mallard,
  eagle,
  ...[
    { locationPrivate: true },
    { obsValid: false },
    { obsDt: '2026-12-16' },
    { obsDt: '2026-12-08' },
    { lat: 44 },
    { lng: null },
    { obsDt: 'not a date' },
  ].map((x, i) => ({ ...mallard, locId: 'L' + (3 + i), ...x })),
];
const stops = rank(observations, options, now);
assert.deepEqual(
  stops.map((p) => p.id),
  ['L1', 'L2'],
);
assert.equal(stops[0].count, 1);
assert.equal(stops[0].age, 0);
for (const [group, id] of [
  ['raptor', 'L2'],
  ['water', 'L1'],
]) {
  assert.deepEqual(
    rank(observations, { ...options, group }, now).map((p) => p.id),
    [id],
  );
}
assert.equal(rank(observations, { ...options, code: 'goleag' }, now).length, 0);
assert.equal(rank(observations, { ...options, name: 'eagle' }, now)[0].id, 'L2');
assert.equal(circles(origin, 30).length, 1);
const disks = circles(origin, 60);
assert.equal(disks.length, 7);
for (let i = 0; i < 360; i++) {
  const angle = (i * Math.PI) / 180;
  const p = { lat: origin.lat + 0.858 * Math.cos(angle), lng: origin.lng + 1.188 * Math.sin(angle) };
  assert(disks.some((d) => km(d, p) < 50));
}
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'mbr-'));
try {
  for (const dir of ['public', 'lib', 'scripts'])
    fs.cpSync(dir, path.join(sandbox, dir), { recursive: true });
  execFileSync(process.execPath, ['scripts/field-build.cjs'], { cwd: sandbox });
  const read = (p) => fs.readFileSync(path.join(sandbox, 'public', p), 'utf8');
  const counties = JSON.parse(read('mi-counties.js').split('window.miCounties = ')[1].trim().slice(0, -1));
  assert.equal(Object.keys(counties).length, 83);
  assert.deepEqual(counties['109'].near, ['041', '043', '103']);
  for (const [id, c] of Object.entries(counties)) {
    const html = read('county/' + id + '/index.html');
    assert(html.includes('id="countyName">' + c.name + ' County Birding'));
    assert(html.includes('/predictions?county=' + id));
    assert(c.near.length && !c.near.includes(id));
    for (const neighbor of c.near) {
      assert(counties[neighbor].near.includes(id));
      assert(html.includes('href="/county/' + neighbor + '"'));
    }
    assert(!html.includes('const NEARBY'));
    assert(html.includes('id="county-snapshot"') && html.includes('FieldMap.datedLink('));
    assert.doesNotMatch(html, /within 15 minutes of public release|every 15 minutes|live sightings feed/i);
  }
  const hub = read('species/index.html');
  assert.equal(Object.keys(notes).length, 24);
  for (const [code, [name, , , , other, , months]] of Object.entries(notes)) {
    assert.match(months, /^[012]{12}$/);
    assert(hub.includes('/species/' + code + '"'));
    assert(read('sitemap.xml').includes('/species/' + code + '</loc>'));
    const html = fs.existsSync(path.join(sandbox, 'public/species', code))
      ? read('species/' + code + '/index.html')
      : renderSpeciesPage(read('species.html'), { code, name });
    assert.equal((html.match(/<h1>/g) || []).length, 1);
    assert(html.includes('class="field-intro"') && html.includes('id="portrait"'));
    assert(!html.includes('&amp;#x27;'));
    assert(html.includes('href="/predictions?bird=' + code + '&amp;target='));
    if (other) assert(html.includes('href="/species/' + other + '"'));
  }
  const oriole = read('species/balori/index.html');
  for (const term of [
    'Late April through May',
    'July through August',
    'Orchard Oriole',
    'ori-county',
    'ori-history',
    'ori-retry',
    'Daniel Z',
    'CC0',
    'CC BY',
  ]) {
    assert(oriole.includes(term), term);
  }
  assert(!read('species/amerob/index.html').includes('/oriole.js'));
  const { historic } = require('../public/oriole');
  const days = [
    { date: '2026-12-15', birds: ['balori'] },
    { date: '2025-05-15', birds: ['baleag'] },
    { date: '2024-05-15', birds: null },
    { date: '2023-05-15', birds: ['balori'] },
  ];
  const matches = (month) => historic({ days }, 2026, month).map((row) => row.seen);
  assert.deepEqual(matches(5), [true, null, false]);
  assert.deepEqual(matches(8), [null, null, null]);
  days[1].birds = [];
  days.push(days[3]);
  assert.deepEqual(matches(5), [null, null, null]);
  assert.equal((read('predictions.html').match(/<option data-code=/g) || []).length, 24);
  for (const file of ['trip.js', 'season.js', 'mi-counties.js']) new Function(read(file));
} finally {
  fs.rmSync(sandbox, { recursive: true, force: true });
}

(async () => {
  const id = await resolveSpeciesIdentity({ code: 'myrwar' }, async (q) =>
    q.cat?.includes('issf') ? [{ speciesCode: q.species, comName: 'Yellow-rumped Warbler (Myrtle)' }] : [],
  );
  assert.match(id.name, /Myrtle/);
  const response = {
    setHeader() {},
    status(n) {
      this.code = n;
      return this;
    },
    json(d) {
      return d;
    },
  };
  const sample = await history(
    { query: { county: '017', month: 5 } },
    response,
    async (region, y) => {
      if (y === 2024) throw Error();
      return [{ ...mallard, obsDt: y + '-05-15' }];
    },
    async () => [eagle],
    new Date(now),
  );
  assert.deepEqual(
    sample.days.map((d) => d.birds),
    [['baleag'], ['mallar3'], null, ['mallar3']],
  );
  assert.equal(sample.days[1].date, '2025-05-15');
  console.log('Field guide, county geometry, planner, calendar and taxonomy checks passed.');
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});

// Saginaw Bay on winter and summer dates, plus a western UP time zone.
assert.equal(aboveHorizon('2026-12-16T06:00:00-05:00', 43.624, -83.904), false);
assert.equal(aboveHorizon('2026-12-16T09:00:00-05:00', 43.624, -83.904), true);
assert.equal(aboveHorizon('2026-12-16T18:00:00-05:00', 43.624, -83.904), false);
assert.equal(aboveHorizon('2026-06-16T19:00:00-04:00', 43.624, -83.904), true);
assert.equal(aboveHorizon('2026-12-16T12:00:00-06:00', 45.58, -87.55), true);
assert.equal(aboveHorizon('bad', 45.58, -87.55), false);
