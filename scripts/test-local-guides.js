'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { renderSpeciesPage } = require('../lib/species-page');
const { localGuide } = require('../lib/local-guide');
const { guide } = require('../lib/guide');
const read = (file) => fs.readFileSync(path.join(__dirname, '../public', file), 'utf8');
const template = read('species.html');
const browser = vm.createContext({ window: {} });
for (const file of ['field-map', 'mi-counties', 'my-birds']) vm.runInContext(read(file + '.js'), browser);
new vm.Script(read('local-guide.js'));
const { sample } = browser.window.BirdCheck;
for (const [code, other, count, mark] of [
  ['amerob', 'easblu', 4, 'crabapples'],
  ['baleag', 'goleag', 3, 'Saginaw Bay'],
]) {
  const name = guide(code).name;
  const html = renderSpeciesPage(template, { code, name });
  assert.equal((html.match(/<h1>/g) || []).length, 1);
  assert(html.includes('<h1>' + name + '</h1>'));
  assert(
    html.includes('<link rel="canonical" href="https://michiganbirdingreport.com/species/' + code + '">'),
  );
  assert(html.includes(guide(code).title.replaceAll('&', '&amp;')));
  assert(html.indexOf('/local-guide.js') > html.indexOf('/my-birds.js'));
  assert(html.includes('id="my-bird-follow"'));
  assert(html.includes('id="lg-county"') && html.includes('id="reports"'));
  assert(html.includes('href="/species/' + other + '"'));
  const { header, compare } = localGuide(code);
  assert(header.includes(mark));
  assert.equal((header.match(/aria-controls="lg-note-/g) || []).length, count);
  for (let i = 0; i < count; i++) assert(header.includes('id="lg-note-' + i + '"'));
  assert(compare.includes('Jackie Riley') && compare.includes('CC BY') && compare.includes('CC0'));
  assert.equal(((header + compare).match(/www\.inaturalist\.org\/observations\//g) || []).length, 3);
  assert(!/CC BY-NC|\/licenses\/by-nc\//.test(header + compare));
  const now = Date.parse('2026-12-16T18:05:00Z');
  const current = {
    speciesCode: code,
    comName: name,
    obsValid: true,
    obsDt: '2026-12-15',
    locationPrivate: true,
  };
  const packet = {
    observations: [current],
    region: 'US-MI-017',
    updated: new Date(now).toISOString(),
    back: 14,
  };
  const state = { county: '017', birds: [] };
  const hit = sample(packet, state, now).rows.find((r) => r.code === code);
  assert.equal(hit.seen.relative, 'Yesterday');
  assert.equal(browser.window.FieldMap.mappable(hit.obs), false);
  assert.equal(sample(packet, { ...state, county: '109' }, now), null);
  assert.equal(sample({ ...packet, observations: [] }, state, now).empty, true);
  assert(!sample(packet, state, now + 3600000).next);
}
for (const code of ['balori', 'goleag', '__proto__', 'baleag"><img>']) {
  assert.equal(localGuide(code), null);
  assert(!renderSpeciesPage(template, { code, name: 'Test' }).includes('/local-guide.js'));
}
console.log('Robin and eagle guides, photo credits, county data and canonical URLs passed.');
