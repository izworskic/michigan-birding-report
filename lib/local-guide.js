'use strict';

// Fixed reference photos keep the printed marks and credits paired with the right individual.
// Photo ID, observation ID, author (null for CC0), visual description.
const photos = {
  robin: [
    771196767,
    418564751,
    'Jackie Riley',
    'American Robin with a broken white eye ring and orange breast',
  ],
  blue: [762164609, 414053157, null, 'Eastern Bluebird with blue wings on a branch with red fruit'],
  adult: [755301449, 410654096, null, 'Adult Bald Eagle with a white head perched high in a tree'],
  young: [
    772999905,
    419444596,
    'Jackie Riley',
    'Bald Eagle in flight with scattered pale patches on its brown wings',
  ],
  golden: [
    755692939,
    410855679,
    null,
    'Golden Eagle from below with white patches near the ends of its wings',
  ],
};
function plate(key, label, hero = false) {
  const [id, obs, author, alt] = photos[key];
  const src = 'https://inaturalist-open-data.s3.amazonaws.com/photos/' + id + '/medium.jpg';
  const credit = author ? 'CC BY' : 'CC0';
  const license = author ? 'licenses/by/4.0/' : 'publicdomain/zero/1.0/';
  return `<figure ${hero ? 'id="portrait"' : ''} class="lg-photo">
    <a class="lg-zoom" href="${src}" aria-label="Enlarge ${label} photograph"><img ${hero ? 'fetchpriority="high"' : 'loading="lazy"'} src="${src}" alt="${alt}"><span aria-hidden="true">⤢</span></a>
    <figcaption>${hero ? 'Reference · ' : ''}<a href="https://www.inaturalist.org/observations/${obs}">${author || 'iNaturalist'}</a> · <a href="https://creativecommons.org/${license}">${credit}</a></figcaption>
    </figure>`;
}
const entries = {
  amerob: {
    title: 'American Robin',
    latin: 'Turdus migratorius',
    image: 'robin',
    question: 'Do robins migrate from Michigan?',
    answer:
      'Some fly south. Others spend winter here, often in flocks that move between fruiting trees. An empty lawn can be misleading.',
    group: 'What to watch for by season',
    views: [
      [
        'Winter',
        'Look above the snow',
        'Check crabapples and hawthorns that still hold fruit. A whole flock can land in one tree, feed for a while and move on.',
      ],
      [
        'Spring',
        'Listen before breakfast',
        'Listen for a clear, rolling song from a treetop. As flocks break up, males claim territories. The first robin on your lawn may have been nearby all winter.',
      ],
      [
        'Summer',
        'Watch a bird cross the grass',
        'Look for a short run, a pause and a quick pull at the ground. A robin with a spotted breast may be a youngster.',
      ],
      [
        'Fall',
        'Follow the fruit',
        'Scan fruiting trees along the edge of a park. As birds gather again, an afternoon flock gives little away about which birds will stay through winter.',
      ],
    ],
    source: [
      'https://www.allaboutbirds.org/news/is-it-unusual-to-see-american-robins-in-the-middle-of-winter/',
      'Cornell Lab · winter robins',
    ],
    compare: 'Robin or bluebird?',
    plates: [
      [
        'robin',
        'American Robin',
        'Look around the eye. Broken white arcs stand out against a dark head. The bill is long and often yellow.',
        'American_Robin',
      ],
      [
        'blue',
        'Eastern Bluebird',
        'Look for blue in the wings and a short, dark bill. Rust on the chest gives way to a white belly. Females may look gray above.',
        'Eastern_Bluebird',
      ],
    ],
    hint: 'Both can show orange on the breast. Try to see the bill and wings before you decide.',
    other: 'easblu',
  },
  baleag: {
    title: 'Bald Eagle',
    latin: 'Haliaeetus leucocephalus',
    image: 'adult',
    question: 'Where can I see Bald Eagles in Michigan?',
    answer:
      'Try a broad river or a Great Lakes shoreline. In winter, start where the water stays open. Scan the tallest trees along the bank before you search the sky.',
    group: 'Choose a place to look',
    views: [
      [
        'River',
        'Scan the far bank',
        'Check bare branches over the water from a public overlook. Give roosts and nests plenty of space. One place to try is the Refuge Gateway in Trenton.',
        'https://www.fws.gov/locations/detroit-river-international-wildlife-refuge',
        'Detroit River access',
      ],
      [
        'Lakeshore',
        'Start at the water’s edge',
        'From shore, scan for birds crossing over the water, then check the treetops along the beach. On Saginaw Bay, try Bay City State Park.',
        'https://www.michigan.gov/dnr/places/v-centers/saginaw-bay',
        'Saginaw Bay visitor information',
      ],
      [
        'In flight',
        'Watch the line of the shore',
        'In fall, follow the shoreline with binoculars. Look for a broad, fairly flat spread of wings and a head that projects well out in front.',
        'https://www.michigan.gov/dnr/things-to-do/wildlife-viewing/birding/fall',
        'Michigan DNR · fall flights',
      ],
    ],
    source: [
      'https://www.michigan.gov/en/dnr/things-to-do/wildlife-viewing/birding/winter',
      'Michigan DNR · winter eagles',
    ],
    compare: 'Young Bald Eagle or Golden Eagle?',
    plates: [
      [
        'young',
        'Bald Eagle',
        'A young bird can have a dark head. Look for a heavy bill and irregular patches of white scattered across the wings and body.',
        'Bald_Eagle',
      ],
      [
        'golden',
        'Golden Eagle',
        'Look for a golden nape. Young birds can show distinct white patches on the wings and a white tail base with a dark band at the tip.',
        'Golden_Eagle',
      ],
    ],
    hint: 'A brown head alone won’t settle it. Compare the pattern of white and the shape of the head in flight.',
    other: 'goleag',
  },
};

function localGuide(code) {
  if (!Object.hasOwn(entries, code)) return null;
  const g = entries[code];
  const buttons = g.views
    .map(
      ([label], i) =>
        `<button type="button" aria-controls="lg-note-${i}" aria-pressed="${i === 0}">${label}</button>`,
    )
    .join('');
  const notes = g.views
    .map(
      ([label, title, copy, url, name], i) => `<section id="lg-note-${i}">
    <h3><span class="lg-prefix">${label} · </span>${title}</h3><p>${copy}</p>${url ? `<a href="${url}">${name} ↗</a>` : ''}</section>`,
    )
    .join('');
  const fieldTips = `<div class="lg-switch" role="group" aria-label="${g.group}" hidden>${buttons}</div>
          <div class="lg-pages" aria-live="polite">${notes}</div>`;
  const examples = g.plates
    .map(
      ([key, name, description, source]) => `<div>${plate(key, name)}
     <h3>${name}</h3><p>${description}</p><a href="https://www.allaboutbirds.org/guide/${source}/id">${name} ID ↗</a></div>`,
    )
    .join('');
  return {
    header: `<div id="local-guide" data-code="${code}"><header class="field-intro">
        <div class="lg-name"><a class="field-overline" href="/species">Michigan field guide</a>
          <h1>${g.title}</h1><p class="species-sci">${g.latin}</p></div>
        ${plate(g.image, g.title, true)}
        <div class="lg-body">
          <h2>${g.question}</h2><p id="fieldAnswer">${g.answer}</p>
          ${code === 'amerob' ? fieldTips : ''}
          <div class="lg-local" hidden>
            <label for="lg-county">County reports · past 14 days</label>
            <select id="lg-county"><option value="">Choose a Michigan county</option></select>
            <div id="lg-result" role="status" aria-atomic="true"></div>
            <button id="lg-retry" type="button" hidden>Refresh county report</button>
          </div>
          <div class="field-actions">
            <a class="field-primary" href="/predictions?bird=${code}&amp;target=${encodeURIComponent(g.title)}">Find nearby</a>
            <a id="lg-state" href="#reports">Michigan reports ↓</a>
          </div>
          ${code === 'baleag' ? fieldTips : ''}
        </div>
      </header></div>`,
    compare: `<div class="lg-more">
      <details id="lg-compare"><summary>${g.compare} <span>Compare photos</span></summary>
      <p>${g.hint}</p><div class="lg-pair">${examples}</div>
      <p>Reference photos show different individuals and viewing angles. <a id="lg-other" href="/species/${g.other}">Open the ${g.plates[1][1]} guide →</a></p></details>
      <a class="lg-source" href="${g.source[0]}">${g.source[1]} ↗</a>
      <dialog id="lg-large" aria-label="Enlarged reference photograph"><form method="dialog"><button autofocus>Close photo</button></form><div></div></dialog>
    </div>`,
  };
}
module.exports = { localGuide };
