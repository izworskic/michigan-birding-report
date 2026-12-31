import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const personId = 'https://chrisizworski.com/#person';
const profile = 'https://chrisizworski.com/chris-izworski/';
const homepage = 'https://chrisizworski.com/';
const expectedCanonicals = new Map([
  ['public/index.html', 'https://michiganbirdingreport.com'],
  ['public/chris-izworski.html', 'https://michiganbirdingreport.com/chris-izworski'],
  ['public/chris-izworski-michigan-birding-field-notes.html', 'https://michiganbirdingreport.com/chris-izworski-michigan-birding-field-notes'],
  ['public/chris-izworski-saginaw-bay-birding.html', 'https://michiganbirdingreport.com/chris-izworski-saginaw-bay-birding'],
]);

function walk(value, visit) {
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
  } else if (value && typeof value === 'object') {
    visit(value);
    for (const child of Object.values(value)) walk(child, visit);
  }
}

for (const [path, expectedCanonical] of expectedCanonicals) {
  const html = readFileSync(path, 'utf8');
  assert.ok(html.includes(`<link rel="author" href="${profile}">`), `${path} author metadata must link to the canonical profile`);
  assert.ok(html.includes(`<link rel="canonical" href="${expectedCanonical}"`), `${path} canonical URL must remain unchanged`);
  const body = html.split(/<\/head>/i)[1] ?? '';
  assert.match(body, /<a\b[^>]*href="https:\/\/chrisizworski\.com\/chris-izworski\//i, `${path} must retain a visible link to the canonical profile`);

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  const schemas = blocks.map(([, source]) => JSON.parse(source));
  const definitions = [];
  const publisherNodes = [];
  for (const schema of schemas) {
    walk(schema, object => {
      const types = Array.isArray(object['@type']) ? object['@type'] : [object['@type']];
      if (object['@id'] === personId && types.includes('Person')) definitions.push(object);
      if (types.some(type => ['WebSite', 'WebPage', 'ProfilePage', 'Article'].includes(type))) publisherNodes.push(object);
    });
  }
  assert.equal(definitions.length, 1, `${path} must define one full canonical Person`);
  assert.equal(definitions[0].name, 'Chris Izworski', `${path} Person name must be complete`);
  assert.equal(definitions[0].url, homepage, `${path} Person URL must be the homepage`);
  assert.ok(publisherNodes.length > 0, `${path} must have page-level structured data`);
  for (const node of publisherNodes) {
    assert.equal(node.author?.['@id'], personId, `${path} ${node['@type']} author must reference the canonical Person`);
    assert.equal(node.publisher?.['@id'], personId, `${path} ${node['@type']} publisher must reference the canonical Person`);
  }
}

console.log('Creator entity checks passed for homepage and all author pages.');

// A profile photo must be visible, attributed to the right person and discoverable.
{
  const page = readFileSync('public/chris-izworski.html', 'utf8');
  const photo = 'https://chrisizworski.com/assets/portraits/chris-izworski.webp';
  const nodes = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .flatMap(match => JSON.parse(match[1])['@graph'] ?? []);
  assert.equal(nodes.find(n => n['@type'] === 'Person' && n['@id'] === 'https://chrisizworski.com/#person')?.image, photo);
  assert.ok(page.split('<body').at(-1).includes('<img src="' + photo + '" alt="Chris Izworski'));
  const map = readFileSync('public/sitemap.xml', 'utf8');
  const entry = map.split('<url>').find(s => s.includes('<loc>https://michiganbirdingreport.com/chris-izworski</loc>'));
  assert.ok(entry?.split('</url>')[0].includes('<image:loc>' + photo + '</image:loc>'));
}

// Check the three published birding views against their actual photos and links.
{
  const map = readFileSync('public/sitemap.xml', 'utf8');
  const leads = new Set();
  const pages = new Map();
  for (const [path, url] of expectedCanonicals) {
    if (!url.includes('/chris-izworski')) continue;
    const html = readFileSync(path, 'utf8');
    pages.set(new URL(url).pathname, html);
    const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
    const page = graph.find(n => n.url === url);
    const image = page.primaryImageOfPage;
    const lead = image.contentUrl;
    assert.equal(image.creator['@id'], personId, path);
    assert.equal(image.copyrightNotice, '© Chris Izworski', path);
    assert.equal(image.acquireLicensePage, 'https://chrisizworski.com/connect/', path);
    assert.ok(html.split('<figcaption>')[1].split('</figcaption>')[0].includes('href="' + image.acquireLicensePage + '"'), path);
    assert.match(lead, /^https:\/\/.+\.jpg$/, path);
    assert.ok(html.includes('property="og:image" content="' + lead + '"'), path);
    assert.ok(html.includes('name="twitter:image" content="' + lead + '"'), path);
    assert.ok(html.includes('<img src="' + lead + '" width="' + image.width + '" height="' + image.height + '"'), path);
    const entry = map.split('<url>').find(s => s.includes('<loc>' + url + '</loc>'))?.split('</url>')[0];
    assert.ok(entry?.includes('<image:loc>' + lead + '</image:loc>'), path);
    const article = graph.find(n => n['@type'] === 'Article');
    if (article) {
      assert.equal(article.image['@id'], image['@id'], path);
      assert.equal(article.mainEntityOfPage['@id'], page['@id'], path);
      assert.ok(html.includes('href="' + image.url + '"'), path);
    }
    leads.add(lead);
  }
  assert.equal(leads.size, 3, 'Use a different field photograph for each page');
  pages.set('/saginaw-bay', readFileSync('public/saginaw-bay.html', 'utf8'));
  const profile = pages.get('/chris-izworski');
  const field = profile.match(/<figure [^>]*id="waterline">([\s\S]*?)<\/figure>/)?.[1];
  const flock = 'https://michiganbirdingreport.com/images/saginaw-bay-flock-and-wader.jpg';
  assert.ok(field?.includes('<summary>Show the bird at the waterline</summary>'));
  assert.equal(field.split('src="' + flock + '"').length-1, 2, 'Reuse the full photograph for the detail');
  assert.ok(field.includes('chris-izworski-photos/#frame-127'));
  assert.ok(pages.get('/saginaw-bay').includes('href="/chris-izworski#waterline"'));
  const node = JSON.parse(profile.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'].find(n => n['@type'] === 'ProfilePage');
  assert.equal(node.primaryImageOfPage.url, node.url + '#waterline');
  assert.equal(node.primaryImageOfPage.creditText, 'Chris Izworski');
  assert.equal(new Date(node.dateModified).toISOString(), node.dateModified.replace(/Z$/, '.000Z'), 'Profile time must include UTC hours, minutes and seconds');
  for (const url of ['https://www.saveourshoreline.org/board-of-directors', 'https://www.michigan.gov/recsearch/parks/baycity']) {
    assert.ok(node.citation.includes(url), 'Missing source for the creator or field visit');
    assert.ok(profile.split('<main')[1].includes('<a href="' + url + '">'), 'Missing visible source ' + url);
    assert.ok(!profile.includes('<a href="' + url + '" rel="me"'), 'Independent records are citations');
  }
  assert.ok(map.split('<loc>' + node.url + '</loc>')[1].split('</url>')[0].includes('<lastmod>' + node.dateModified + '</lastmod>'));

  for (const [path, html] of pages) {
    for (const [, target, id] of html.matchAll(/href="(\/chris-izworski[^"#]*)?#([^"]+)"/g)) {
      assert.ok(pages.get(target || path)?.includes('id="' + id + '"'), path + ' links to missing ' + id);
    }
  }
  const journal = pages.get('/chris-izworski-saginaw-bay-birding');
  const notes = pages.get('/chris-izworski-michigan-birding-field-notes');
  const frame = 'https://chrisizworski.com/assets/garden/chris-izworski-garden-photograph.jpg';
  const count = readFileSync('public/count-waterfowl.js', 'utf8');
  assert.ok(pages.get('/saginaw-bay').includes('href="/chris-izworski-michigan-birding-field-notes#count"'));
  assert.ok(notes.includes('id="count"') && notes.includes('defer src="/count-waterfowl.js"'));
  assert.match(notes, /class="count-views"[^>]+hidden>/, 'The controls require the original photograph');
  assert.match(notes, /<details[^>]+id="count-answer">\s*<summary>Check your count<\/summary>\s*<p>Six\./, 'Answer works without JavaScript');
  assert.ok(notes.includes('<img src="' + frame + '" width="1280" height="853"'));
  assert.ok(notes.includes('href="https://chrisizworski.com/chris-izworski-photos/#frame-100"'));
  assert.ok(count.includes(frame) && count.includes('image.naturalWidth') && count.includes('image.naturalHeight'));
  for (const id of ['great-egrets-may-17-2026', 'white-pelicans-may-14-2026', 'trumpeter-swans-may-1-2026', 'lesser-yellowlegs-march-27-2026']) {
    assert.ok(journal.includes('class="field-note" id="' + id + '"'), id);
    assert.ok(notes.includes('href="/chris-izworski-saginaw-bay-birding#' + id + '"'), id);
  }
  console.log('Birding photo, credit and field journal checks passed.');
}

// Keep the archival photograph separate from the feed of recent sightings.
{
  const html = readFileSync('public/index.html', 'utf8');
  const page = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map(m => JSON.parse(m[1])).find(n => n['@type'] === 'WebPage');
  const image = page.primaryImageOfPage;
  const path = '/images/saginaw-bay-flock-and-wader.jpg';
  assert.equal(createHash('sha256').update(readFileSync('public' + path)).digest('hex'),
    '4e0767adadc1b97f39af016e232dc8268bca6a406930b31a5d5e741b8f5ceec3');
  assert.equal(image.contentUrl, page.url + path);
  assert.deepEqual([image.width, image.height, image.creator['@id'], image.creditText], [1280, 853, personId, 'Chris Izworski']);
  assert.equal(image.copyrightNotice, '© Chris Izworski');
  assert.equal(image.url, page.url + '/#flock');
  assert.equal(page.citation[0], 'https://freighterviewfarms.com/2024/09/17/cormorants-saginaw-bay/');
  const lesson = html.split('id="flock"')[1].split('</section>')[0];
  assert.ok(lesson.includes('href="' + page.citation[0] + '"') && lesson.includes('September 17, 2024'));
  assert.ok(lesson.includes('href="/chris-izworski#waterline">Chris Izworski</a>'));
  assert.ok(lesson.includes('href="' + image.acquireLicensePage + '"'));
  assert.ok(readFileSync('public/chris-izworski.html', 'utf8').includes('id="waterline"'));
  assert.ok(lesson.includes('<img src="' + image.contentUrl + '" width="1280" height="853" alt="' + image.caption + '"'));
  assert.match(lesson, /practice count[\s\S]+<details>\s*<summary>Check your count<\/summary>\s*<p><strong>At least 12\./);
  for (const key of ['og:image', 'og:image:secure_url']) {
    assert.ok(html.includes('"' + key + '" content="' + image.contentUrl + '"'));
  }
  const published = html.includes('name="creator" content="Chris Izworski"');
  const xImage = published
    ? 'https://chrisizworski.com/assets/x-cards/michigan-birding-report-1a4d69d9-chris-izworski.jpg'
    : image.contentUrl;
  assert.equal(html.match(/name="twitter:image"/g)?.length, 1);
  assert.ok(html.includes('name="twitter:image" content="' + xImage + '"'));
  if (published) {
    assert.ok(html.includes('name="twitter:image:alt" content="A flock rises over Saginaw Bay while a long-necked bird stands in the shallows. Page by Chris Izworski."'));
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'));
  }
  assert.ok(html.includes('property="og:image:type" content="image/jpeg"'));
  assert.ok(html.indexOf('id="map"') < html.indexOf('id="feed"') && html.indexOf('id="feed"') < html.indexOf('id="flock"'));
  const map = readFileSync('public/sitemap.xml', 'utf8');
  const entry = map.split('<loc>' + page.url + '/</loc>')[1].split('</url>')[0];
  assert.ok(entry.includes('<image:loc>' + image.contentUrl + '</image:loc>'));
  console.log('Home field lesson, credited original and journal link passed.');
}
