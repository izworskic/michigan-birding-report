// Unify the original standalone pages with the runtime templates at build.
// Retain their authored field notes, canonical URLs and publisher attribution.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const { renderSpeciesPage } = require('../lib/species-page');
const read = (f) => fs.readFileSync('public/' + f, 'utf8');
const write = (f, s) => fs.writeFileSync('public/' + f, s);
const counties = JSON.parse(read('mi-counties.js').split('window.miCounties = ')[1].trim().slice(0, -1));
const template = read('species.html');
const county = read('county.html');
function fieldNotes(s) {
  const note = s.match(/<section style="max-width:760px;[\s\S]*?<\/section>/)?.[0];
  assert(note, 'Original field notes must be preserved');
  return note
    .replaceAll('color:var(--text-light)', 'color:#44554a')
    .replaceAll('below this section', 'above')
    .replace(', updated every 15 minutes.', '.')
    .replace('The live sightings feed above pulls the most recent eBird reports from the past 14 days and is the right reference for planning a current trip.', 'The list above shows one eBird record per species from the past 14 days.')
    .replace(/The interactive map, statistics, and recent species list above pull live data[^<]+?within 15 minutes of public release\./,
      'A map pin can include birds seen on different days. “Seen” gives the observation date for each bird. The report snapshot shows when this site assembled the list. There can be a delay before a sighting appears.')
    .replace('The sightings table above', 'The sightings list above');
}
for (const code of fs
  .readdirSync('public/species')
  .filter((x) => fs.statSync('public/species/' + x).isDirectory())) {
  const f = 'species/' + code + '/index.html',
    src = read(f);
  if (src.includes('class="field-intro"')) continue;
  const [_, name, sciName] = src.match(/<meta name="description" content="(.+?) \(([^)]+)\) in Michigan/);
  const html = renderSpeciesPage(template, { code, name: name.replaceAll('&#x27;', "'"), sciName });
  write(f, html.replace('</main>', fieldNotes(src) + '\n</main>'));
}
for (const [id, c] of Object.entries(counties)) {
  const f = 'county/' + id + '/index.html',
    src = read(f)
      .replaceAll('Real-time bird sightings, species list, and hotspots', 'Dated eBird sightings, species list, and hotspots')
      .replaceAll(' Updated from eBird every 15 minutes.', '');
  const near = c.near
    .map((n) => '<a class="nearby-link" href="/county/' + n + '">' + counties[n].name + ' County</a>')
    .join(' ');
  const names = [...src.matchAll(/Key birding hotspots[^<]+((?:<strong>[^<]+<\/strong>(?:, )?)+)/g)][0]?.[1];
  const local = names
    ? '<p class="county-habitat">Places to research · ' + names.replace(/, $/, '') + '</p>'
    : '';
  const html =
    src.slice(0, src.indexOf('  <style>')) +
    '  <link rel="stylesheet" href="/bird-photo.css">\n' +
    county
      .slice(county.indexOf('  <style>'))
      .replace(
        '<script type="application/ld+json" id="jsonLd"></script>',
        () => src.match(/<script type="application\/ld\+json" id="jsonLd">.*?<\/script>/)[0],
      )
      .replace('id="countyName">Loading...', 'id="countyName">' + c.name + ' County Birding')
      .replace('id="countyLead">', 'id="countyLead">Recent sightings across ' + c.name + ' County, Michigan')
      .replace('href="/predictions" id="planCounty"', 'href="/predictions?county=' + id + '" id="planCounty"')
      .replace('id="nearbyCounties"></div>', 'id="nearbyCounties">' + near + '</div>' + local)
      .replace('<footer class="footer">', fieldNotes(src) + '\n  <footer class="footer">');
  write(f, html);
}
const hub = read('species/index.html');
const choices = [...hub.matchAll(/<a href="\/species\/(\w+)">([^<]+)<\/a>/g)]
  .map(([, id, name]) => '<option data-code="' + id + '" value="' + name + '"></option>')
  .join('');
assert(choices);
for (const page of ['index.html', 'predictions.html']) write(
  page,
  read(page).replace(
    '<datalist id="bird-names"></datalist>',
    '<datalist id="bird-names">' + choices + '</datalist>',
  ),
);
