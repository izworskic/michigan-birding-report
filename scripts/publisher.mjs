import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const origin = 'https://michiganbirdingreport.com';
const email = '<a href="mailto:izworski@gmail.com">izworski@gmail.com</a>';
const descriptions = {
  privacy: 'Chris Izworski explains how Michigan Birding Report handles location, saved birds, cookies, analytics and advertising.',
  contact: 'Contact Chris Izworski about Michigan Birding Report, suggest a correction or report an issue with a bird or county page.',
  terms: 'Read the terms for using Michigan Birding Report by Chris Izworski, including data sources and the limits of sighting reports.',
};
const pages = {
  privacy: ['Privacy policy', `
<p>Chris Izworski publishes Michigan Birding Report. You can read the report without creating an account. This policy covers michiganbirdingreport.com. Linked sites have their own privacy practices.</p>
<h2>When you check a report</h2>
<p>If you use My Michigan Birds, this browser stores your selected county, followed birds and, when you mark a check, species codes, sighting dates and check and report times. These choices stay in local storage until you change them or clear them in <a href="/#my-birds">My birds &amp; settings</a> or your browser. The home page requests a report for your saved county and may load bird photos. Your comparison happens on your device.</p>
<p>Our host, Vercel, receives your IP address, browser details, requested address and time to deliver pages and diagnose errors. Requests may reveal the county, bird or hotspot you look up. A county you select does not necessarily indicate where you live.</p>
<p>Google Analytics uses cookies and device identifiers to measure page visits, referral sources and engagement. Google may derive an approximate area from your connection. You can use the <a href="https://tools.google.com/dlpage/gaoptout">Analytics opt-out add-on</a>.</p>
<h2>Advertising and cookies</h2>
<p>Where ads appear, third-party vendors including Google use cookies to serve ads based on earlier visits to this and other websites. Google’s advertising cookies allow Google and its partners to personalize ads across the web. Other <a href="https://support.google.com/adsense/answer/9012903">Google advertising partners</a> may also serve ads and set cookies. Vendors may receive IP addresses, device identifiers and page URLs, and use web beacons to measure ads and detect fraud.</p>
<p>Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses information from partner sites</a>. Opt out of personalized Google ads in <a href="https://myadcenter.google.com/">My Ad Center</a> or manage participating vendors at <a href="https://optout.aboutads.info/">YourAdChoices</a>. You can also block or clear cookies in your browser. Turning off personalization may still leave contextual ads.</p>
<h2>Media and correspondence</h2>
<p>Loading fonts, maps, photos or recordings from another provider can send that provider your IP address, browser details and referring site. If you email Chris, he receives your address and anything you include to help answer your question or investigate a correction. For privacy questions or requests about your information, write to ${email}.</p>`],
  contact: ['Contact and corrections', `
<p>Reach <a href="/chris-izworski">Chris Izworski</a>, the publisher in Bay City, Michigan, at ${email}. Use the same address for privacy questions, accessibility problems and photo credits.</p>
<h2>Is a sighting out of date?</h2>
<p>Send the page link, bird name, county and date shown. A screenshot helps when a report has refreshed. Leave out precise nest locations and private addresses.</p>
<p>For example, if a Snowy Owl shows up on today’s report with an older observation date, include both dates. That helps distinguish a delayed checklist from a display error.</p>
<h2>Where to report a bird</h2>
<p>To contribute a sighting, <a href="https://ebird.org/submit">submit a checklist to eBird</a>. To correct your own checklist, edit it there. Chris can investigate how this site displays a record, but cannot change another observer’s checklist.</p>`],
  terms: ['Terms of use', `
<p>Michigan Birding Report is an independent field planning tool published by <a href="/chris-izworski">Chris Izworski</a>. Use it to decide where and when to look for birds.</p>
<h2>Reading the evidence</h2>
<p>An <a href="https://ebird.org/">eBird</a> checklist records what someone observed at a particular time. A quiet county may have few observers. A blank report does not mean the birds are gone.</p>
<p>A busy night on <a href="https://birdcast.info/">BirdCast</a> can mean many birds passed overhead without stopping. Read <a href="/how-to-read-michigan-bird-migration">how to interpret migration</a> before choosing a morning stop. Data can arrive late or be unavailable. No sighting is guaranteed.</p>
<h2>Access and wildlife</h2>
<p>A map marker does not grant permission to enter. Check current hours, closures and landowner rules. Keep your distance from roosts and nests and avoid sharing sensitive locations.</p>
<h2>Sharing and reuse</h2>
<p>You’re welcome to link to reports. Photos, recordings, maps and observations remain subject to their owners’ rights and source licenses. Check the credit and license before reusing any item. For permission to republish original writing or to flag a rights issue, <a href="/contact">contact Chris</a>.</p>`]
};
const nav = '<nav aria-label="Publisher information" style="display:flex;flex-wrap:wrap;justify-content:center;gap:12px 22px;background:#edf3ee;color:#154d41;padding:22px;font:16px/1.6 system-ui">' +
  Object.entries({'chris-izworski':'About',contact:'Contact and corrections',privacy:'Privacy policy',terms:'Terms of use'})
    .map(([path,label]) => `<a style="color:inherit;text-decoration:underline" href="/${path}">${label}</a>`).join('') + '</nav>';
for (const [slug,[title,body]] of Object.entries(pages)) {
  writeFileSync('public/'+slug+'.html', `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Michigan Birding Report | Chris Izworski</title>
<meta name="description" content="${descriptions[slug]}"><link rel="canonical" href="${origin}/${slug}">
<style>body{margin:0;background:#fafbf7;color:#193833;font:18px/1.65 system-ui}header{background:#123f37;padding:20px;text-align:center}header a{color:white;font-weight:700}main{max-width:66ch;margin:auto;padding:36px 22px 60px}h1,h2{line-height:1.15;font-family:Georgia,serif}h1{font-size:clamp(36px,6vw,54px);margin:0 0 12px}h2{margin-top:1.6em}a{color:#006052;text-underline-offset:3px;overflow-wrap:anywhere}small{color:#496359}</style></head>
<body><header><a href="/">Michigan Birding Report</a></header><main><h1>${title}</h1><small>Updated December 15, 2026</small>${body}</main></body></html>`);
}
const publisher = readFileSync('public/ads.txt','utf8').match(/^google\.com, (pub-\d{16}), DIRECT/m)?.[1];
assert(publisher);
for (const path of readdirSync('public',{recursive:true}).filter(p=>p.endsWith('.html'))) {
  const file = 'public/'+path;
  let html = readFileSync(file,'utf8');
  if (path==='index.html' && !html.includes('google-adsense-account'))
    html = html.replace('</head>', `<meta name="google-adsense-account" content="ca-${publisher}">\n</head>`);
  if (!html.includes('aria-label="Publisher information"'))
    html = html.replace(/<\/body>/i,nav+'\n</body>');
  assert(html.includes(nav),path);
  writeFileSync(file,html);
}
