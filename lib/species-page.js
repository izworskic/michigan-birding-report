'use strict';

const { localGuide } = require('./local-guide');
const { orioleGuide } = require('./oriole-guide');
const { guide } = require('./guide');
const SITE_URL = 'https://michiganbirdingreport.com';
const SITE_NAME = 'Michigan Birding Report';
const DEFAULT_IMAGE = `${SITE_URL}/og-card.png`;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJson(value) {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function replaceRequired(source, marker, replacement) {
  if (!source.includes(marker)) {
    throw new Error(`Species page template marker not found: ${marker.slice(0, 60)}`);
  }
  return source.replace(marker, replacement);
}

function getSpeciesMetadata(identity) {
  const scientific = identity.sciName ? ` (${identity.sciName})` : '';
  const note = guide(identity.code);
  const title = note?.title || `${identity.name} in Michigan: ${SITE_NAME}`;
  const description = note?.answer || `${identity.name}${scientific} in Michigan: identification, habitat, seasonal activity, and recent eBird sightings.`;
  const canonical = `${SITE_URL}/species/${encodeURIComponent(identity.code)}`;

  return { title, description, canonical };
}

function renderSpeciesPage(template, identity) {
  const { title, description, canonical } = getSpeciesMetadata(identity);
  const escapedName = escapeHtml(identity.name);
  const escapedSciName = escapeHtml(identity.sciName);
  const escapedTitle = escapeHtml(title);
  const escapedDescription = escapeHtml(description);
  const escapedCanonical = escapeHtml(canonical);

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        name: title,
        description,
        url: canonical,
        isPartOf: {
          '@type': 'WebSite',
          name: SITE_NAME,
          url: SITE_URL,
        },
        author: {
          '@type': 'Person',
          '@id': 'https://chrisizworski.com/#person',
          name: 'Chris Izworski',
          url: 'https://chrisizworski.com',
        },
        about: {
          '@type': 'Thing',
          name: identity.name,
          ...(identity.sciName ? { alternateName: identity.sciName } : {}),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: SITE_NAME,
            item: SITE_URL,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: identity.name,
            item: canonical,
          },
        ],
      },
    ],
  };

  const head = `
  <title>${escapedTitle}${title.includes("Chris Izworski") ? "" : " | Chris Izworski"}</title>
  <meta name="description" content="${escapedDescription}${description.includes("Chris Izworski") ? "" : " By Chris Izworski."}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${escapedCanonical}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${escapedTitle}">
  <meta property="og:description" content="${escapedDescription}">
  <meta property="og:url" content="${escapedCanonical}">
  <meta property="og:image" content="${DEFAULT_IMAGE}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapedTitle}">
  <meta name="twitter:description" content="${escapedDescription}">
  <meta name="twitter:image" content="${DEFAULT_IMAGE}">
  <script type="application/ld+json" id="speciesStructuredData">${safeJson(structuredData)}</script>`;

  const entry = guide(identity.code);
  const code = encodeURIComponent(identity.code);
  const months = entry?.months ? [...entry.months].map((value, i) => {
    const month = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[i];
    const label = ['Passage or variable','Regular season','Less typical'][value];
    return `<span data-level="${value}" title="${month} · ${label}">${month}<span class="sr-season"> · ${label}</span></span>`;
  }).join('') : '';
  const oriole = identity.code === 'balori';
  const local = localGuide(identity.code);
  const intro = local ? local.header : oriole ? orioleGuide() : `
    <header class="field-intro">
      <div class="field-copy">
        <a href="/species" class="field-overline">Michigan field guide &nbsp; / &nbsp; All birds</a>
        <h1>${escapedName}</h1>
        ${identity.sciName ? `<p class="species-sci">${escapedSciName}</p>` : ''}
        <h2>${escapeHtml(entry?.question || 'Where has it been reported in Michigan?')}</h2>
        <p id="fieldAnswer">${escapeHtml(entry?.answer || 'Check dated reports across the state or choose your county to look for nearby sightings.')}</p>
        <div class="field-actions">
          <a class="field-primary" href="/predictions?bird=${code}&amp;target=${encodeURIComponent(identity.name)}">Find nearby</a>
          <a href="#reports">Michigan reports ↓</a>
        </div>
      </div>
      <figure id="portrait"><span class="bird-photo-slot" data-code="${code}" data-name="${escapedName}" data-sci="${escapedSciName}"><span class="bird-photo-empty">Reference photo · ${escapedName}</span></span></figure>
    </header>`;
  const shell = `<main>
    ${intro}
    <div class="my-birds" id="my-bird-follow" tabindex="-1"></div>
    ${local?.compare || ''}
    <section class="field-id">
      <div>
        <h2>Field marks</h2>
        <p id="marks">${escapeHtml(entry?.mark || 'Check shape, size and plumage against the identification photos in the eBird guide.')}</p>
        ${entry?.other ? `<a href="/species/${entry.other}">Compare with ${escapeHtml(entry.label)} →</a> · ` : ''}
        <a href="https://ebird.org/species/${code}">eBird ID guide ↗</a>
      </div>
      <div>
        <h2>Michigan calendar</h2>
        ${months ? `<div class="field-months">${months}</div><p class="legend">Dark · regular &nbsp; Gold · passage or variable &nbsp; Pale · less typical</p>` : '<p>Compare weekly reporting frequency across years on eBird.</p>'}
        <a href="https://ebird.org/barchart?byr=1900&amp;eyr=Now&amp;bmo=1&amp;emo=12&amp;r=US-MI&amp;spp=${code}">Historical reports ↗</a> · <a href="/migration#season-guide">Season guide</a>
      </div>
    </section>
    <div id="reports"></div>
    <div id="pageContent">
      <p class="field-wait" role="status">Checking recent eBird reports…</p>
      <noscript><a href="https://ebird.org/region/US-MI">See Michigan reports on eBird</a></noscript>
    </div>
  </main>`;

  const seed = `<script>window.__SPECIES_IDENTITY__=${safeJson(identity)};</script>\n  <script>`;

  let html = replaceRequired(
    template,
    `  <title>Species Profile: Michigan Birding Report | Chris Izworski</title>
  <meta name="description" content="Explore Michigan bird sightings, seasonal timing and species profiles in Michigan Birding Report by Chris Izworski.">`,
    head
  );
  html = replaceRequired(
    html,
    `  <div id="pageContent">
    <div class="loading-page">
      <div class="loading-spinner"></div>
      <p>Loading species profile...</p>
    </div>
  </div>`,
    shell
  );
  if (local) {
    html = replaceRequired(html, '</head>', `  <link rel="stylesheet" href="/local-guide.css">
  <script defer src="/local-guide.js"></script>
</head>`);
  }
  if (oriole) {
    html = replaceRequired(html, '</head>', `  <link rel="stylesheet" href="/oriole.css">
  <script defer src="/oriole.js"></script>
</head>`);
  }
  html = replaceRequired(html, '  <script>\n  (function() {', `  ${seed}\n  (function() {`);

  return html;
}

function renderSpeciesErrorPage(statusCode, heading, message) {
  const title = `${heading}: ${SITE_NAME}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)} | Chris Izworski</title>
  <meta name="description" content="Find bird sightings and species profiles in Michigan Birding Report by Chris Izworski.">
  <meta name="robots" content="noindex, follow">
  <link rel="stylesheet" href="/styles.css">
</head>
<body>
  <main class="loading-page">
    <p>${statusCode}</p>
    <h1>${escapeHtml(heading)}</h1>
    <p>${escapeHtml(message)}</p>
    <p><a href="/">Return to Michigan Birding Report</a></p>
  </main>
</body>
</html>`;
}

module.exports = {
  getSpeciesMetadata,
  renderSpeciesErrorPage,
  renderSpeciesPage,
};
