// Opt-in, on-device county checks. Each date describes an observation, never an arrival.
(() => {
  'use strict';
  const key = 'mbr.my-birds.v1';
  const dates = window.FieldMap;
  const countyOK = (id) => typeof id === 'string' && /^\d{3}$/.test(id) && !!window.miCounties?.[id];
  const codeOK = (code) => typeof code === 'string' && /^[a-z0-9-]{1,24}$/.test(code);
  const validBird = (b) =>
    codeOK(b?.code) && typeof b.name === 'string' && b.name.trim() && b.name.length <= 120;
  const day = 86400000;
  function clean(raw) {
    const county = countyOK(raw?.county) ? raw.county : '';
    const birds = new Map();
    if (Array.isArray(raw?.birds))
      for (const b of raw.birds) {
        if (validBird(b)) birds.set(b.code, { code: b.code, name: b.name });
      }
    const check = raw?.check;
    const ok =
      county &&
      check?.county === county &&
      Number.isSafeInteger(check.at) &&
      check.at > 0 &&
      Number.isSafeInteger(check.snapshot) &&
      check.snapshot <= check.at &&
      check.at - check.snapshot < 3600000 &&
      Array.isArray(check.rows) &&
      check.rows.length > 0 &&
      check.rows.length <= 200 &&
      check.rows.every(
        (r) =>
          Array.isArray(r) &&
          r.length === 2 &&
          codeOK(r[0]) &&
          typeof r[1] === 'string' &&
          r[1].length === 10 &&
          dates.inWindow(r[1], 14, check.snapshot),
      );
    return {
      county,
      birds: [...birds.values()],
      check: ok ? { county, at: check.at, snapshot: check.snapshot, rows: check.rows } : null,
    };
  }

  function sample(packet, state, now = Date.now()) {
    const { county, check } = state;
    const region = 'US-MI-' + county;
    if (
      !countyOK(county) ||
      packet?.region !== region ||
      packet.back !== 14 ||
      !Array.isArray(packet.observations) ||
      packet.observations.length > 200
    )
      return null;
    if (!packet.observations.length) return { empty: true };
    const stamp = packet.updated;
    const snapshot = typeof stamp === 'string' ? Date.parse(stamp) : NaN;
    // The API emits UTC instants. Reject unknown clocks and snapshots older than the saved one.
    const timed = Number.isFinite(snapshot) && new Date(snapshot).toISOString() === stamp && snapshot <= now;
    const fresh =
      timed && now - snapshot < 3600000 && (!check || (check.snapshot <= snapshot && check.at <= now));
    const current = new Map();
    for (const obs of packet.observations) {
      const seen = dates.observation(obs?.obsDt, now);
      if (
        !seen ||
        obs.obsValid !== true ||
        !validBird({ code: obs.speciesCode, name: obs.comName }) ||
        (obs.subnational2Code != null && obs.subnational2Code !== region) ||
        (timed && !dates.observation(obs.obsDt, snapshot))
      )
        return null;
      if (seen.age >= 14) continue; // eBird can include the boundary day.
      const code = obs.speciesCode;
      if (!current.has(code) || current.get(code).seen.day < seen.day)
        current.set(code, { code, name: obs.comName, seen, obs });
    }
    if (!current.size) return null;
    const comparable = !!(fresh && check && now - check.at < 14 * day);
    const prior = new Map(comparable ? check.rows : []);
    const followed = new Set(state.birds.map((b) => b.code));
    const rows = [...current.values()];
    for (const r of rows) {
      r.following = followed.has(r.code);
      r.previous = dates.observation(prior.get(r.code), now);
      r.change = !comparable ? '' : !r.previous ? 'listed' : r.seen.day > r.previous.day ? 'newer' : '';
    }
    const rank = (r) => (r.following ? 3 : 0) + (r.change === 'newer' ? 2 : r.change ? 1 : 0);
    rows.sort((a, b) => rank(b) - rank(a) || b.seen.day.localeCompare(a.seen.day));
    const next = fresh ? { county, at: now, snapshot, rows: rows.map((r) => [r.code, r.seen.day]) } : null;
    return { rows, next, comparable, missing: state.birds.filter((b) => !current.has(b.code)) };
  }
  if (typeof document === 'undefined') {
    window.BirdCheck = { clean, sample };
    return;
  }
  const root = document.querySelector('.my-birds');
  if (!root || !window.miCounties || !dates) return;
  const home = root.id === 'my-birds';
  const bird = window.__SPECIES_IDENTITY__;
  const local = location.pathname.match(/^\/county\/(\d{3})\/?$/)?.[1];
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const countyName = (id) => esc(window.miCounties[id].name) + ' County';
  const button = (id, label, primary = false) =>
    `<button type="button" data-do="${id}" class="${primary ? 'mb-primary' : 'mb-link'}">${label}</button>`;
  const link = '<a href="/#my-birds">See my birds →</a>';
  const savedTime = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Detroit',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
  let state,
    blocked,
    packet,
    request,
    expiry,
    editing = false,
    message = '';
  function read() {
    blocked = false;
    let value;
    try {
      value = localStorage.getItem(key);
    } catch {
      blocked = true;
    }
    try {
      return clean(JSON.parse(value));
    } catch {
      return clean(null);
    }
  }
  function save(next) {
    next = clean(next);
    try {
      if (!next.county && !next.birds.length) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(next));
      state = next;
      return true;
    } catch {
      blocked = true;
      return false;
    }
  }
  function choose(id) {
    if (!countyOK(id)) return;
    const next = { ...state, county: id, check: id === state.county ? state.check : null };
    if (!save(next)) {
      if (!home) return render();
      state = clean(next); // allow a read-only visit when storage is unavailable
    }
    if (!home) {
      location.href = '/#my-birds';
      return;
    }
    editing = false;
    load();
    (root.querySelector('[data-do=change],select') || root).focus();
  }
  function setup() {
    const choices = Object.keys(window.miCounties)
      .sort((a, b) => window.miCounties[a].name.localeCompare(window.miCounties[b].name))
      .map(
        (id) => `<option value="${id}" ${id === state.county ? 'selected' : ''}>${countyName(id)}</option>`,
      )
      .join('');
    return `<div class="mb-line">
      <div><h2>My Michigan Birds</h2>
      <p>${state.county ? 'Switching counties resets your last check.' : state.birds.length === 1 ? 'Choose a county to check for ' + esc(state.birds[0].name) + '.' : state.birds.length ? 'Choose a county to check the birds you follow.' : 'See what’s changed near home since your last check.'}</p></div>
      <form><select required aria-label="Choose your Michigan county" name="county"><option value="">Choose a county</option>${choices}</select>
      <button type="submit" class="mb-primary">${blocked ? 'View report' : 'Save county'}</button>${editing ? button('cancel', 'Cancel') : ''}</form></div>`;
  }
  function planner(b) {
    const query = new URLSearchParams({ county: state.county, bird: b.code, target: b.name });
    return `<a href="/predictions?${esc(query)}" aria-label="Plan a walk for ${esc(b.name)}">Plan a walk →</a>`;
  }
  function nameLink(b) {
    return `<a href="/species/${b.code}${state.county ? '?county=' + state.county : ''}">${esc(b.name)}</a>`;
  }
  function row(r, lead) {
    const place = dates.mappable(r.obs) ? esc(r.obs.locName) : 'County report · location withheld';
    const change =
      r.change === 'newer'
        ? 'Previously seen ' + r.previous.date
        : r.change
          ? 'New to this list · may be a late report'
          : '';
    return `<div class="mb-row ${lead ? 'mb-lead' : ''}">
      <div>${dates.stamp(r.seen.day)}
      <h3>${nameLink(r)}${r.following ? ' <small>Following</small>' : ''}</h3>
      <p>${place}</p>${change ? '<p class="mb-note">' + change + '</p>' : ''}${planner(r)}</div>
      ${lead && window.BirdPhotos ? window.BirdPhotos.slot(r.obs) : ''}</div>`;
  }
  function results() {
    if (packet === undefined) return '<p role="status">Checking dated reports…</p>';
    const s = sample(packet, state);
    if (!s || s.empty)
      return `<p role="status">${s ? 'This county sample is empty. Birds may still be present.' : 'We couldn’t verify the county report.'} ${state.check ? 'Your previous check is safe.' : ''}</p>${button('retry', 'Retry reports')}`;
    const newer = s.rows.filter((r) => r.change === 'newer').length;
    const added = s.rows.filter((r) => r.change === 'listed').length;
    const summary =
      [
        newer ? newer + (newer === 1 ? ' bird with a newer date' : ' birds with newer dates') : '',
        added ? added + ' new to this list' : '',
      ]
        .filter(Boolean)
        .join(' · ') || 'No newer dates or additions';
    const headline = !s.next
      ? 'Comparison paused. Refresh for a current report.'
      : s.comparable
        ? summary + ' since ' + savedTime.format(state.check.at)
        : state.check
          ? 'It’s been two weeks or more. Start a fresh check.'
          : blocked
            ? 'Local sightings from the past 14 days.'
            : 'Mark checked to compare all ' + s.rows.length + ' species next time.';
    const [first, ...rest] = s.rows;
    const more = rest.filter((r) => r.following || r.change);
    const missing = s.missing
      .map((b) => `<p>${nameLink(b)} · No match in this sample. ${planner(b)}</p>`)
      .join('');
    return `<p class="mb-summary" role="status">${esc(headline)}</p>
      ${missing ? (s.missing.length > 2 ? '<details><summary>' + s.missing.length + ' followed birds without a match</summary>' + missing + '</details>' : '<div class="mb-missing">' + missing + '</div>') : ''}
      ${row(first, true)}
      ${more.length ? `<details><summary>${more.length} more · ${more.every((r) => r.change) ? 'updated reports' : more.every((r) => r.following) ? 'following' : 'updates and birds you follow'}</summary><div class="mb-more">${more.map((r) => row(r, false)).join('')}</div></details>` : ''}
      <div class="mb-actions">${s.next && !blocked ? button('mark', 'Mark checked', true) : ''}
        ${button('retry', 'Refresh reports')}</div>
      <p class="mb-note">${s.rows.length} species · 14 days · eBird · <span data-mb-clock></span></p>`;
  }
  function manage() {
    const items = state.birds
      .map((b) => `<li>${nameLink(b)} ${button('remove-' + b.code, 'Unfollow ' + esc(b.name))}</li>`)
      .join('');
    return `<details><summary>My birds (${state.birds.length}) &amp; settings</summary>
      ${items ? '<ul>' + items + '</ul>' : ''}
      <p>Follow birds from the <a href="/species">field guide</a>. A missing report doesn’t mean a bird is gone.</p>
      <p>Mark checked saves the latest date for each species in this sample. We compare calendar days for two weeks. A newly listed bird may have been seen earlier.</p>
      <p>County, followed birds and your last check stay in this browser.</p>
      ${button('forget', 'Clear my birds, county and check')}</details>`;
  }
  function render(focus) {
    clearTimeout(expiry);
    const note = blocked
      ? '<p role="status">This browser can’t save changes. You can still browse reports.</p>'
      : '';
    let html = '';
    if (!home) {
      if (validBird(bird)) {
        const following = state.birds.some((b) => b.code === bird.code);
        html =
          button('follow', following ? 'Unfollow this bird' : 'Follow this bird', true) +
          ' ' +
          (following || state.county ? link : '<span>Save in this browser for local reports.</span>');
      } else if (countyOK(local))
        html =
          local === state.county
            ? link
            : button('county', 'Save ' + countyName(local) + ' on this device', true) +
              (state.check ? '<p>This replaces your previous county and last check.</p>' : '');
    } else {
      const id = state.county;
      if (!id || editing) {
        html = setup() + (!blocked && !id ? '<p class="mb-note">Saved only in this browser.</p>' : '');
      } else {
        html = `<div class="mb-line"><h2>${countyName(id)}</h2>${button('change', 'Change county')}
          <a href="/county/${id}">County map &amp; reports →</a></div>${results()}`;
      }
      if (id || state.birds.length) html += manage();
    }
    root.innerHTML = html + note + (message ? `<p role="status">${message}</p>` : '');
    message = '';
    const clock = root.querySelector('[data-mb-clock]');
    if (clock) {
      dates.note(clock, packet.updated);
      window.BirdPhotos?.hydrate(root);
      const left = Date.parse(packet.updated) + 3600000 - Date.now();
      if (left > 0 && left <= 3600000) expiry = setTimeout(() => render(), left + 30);
    }
    if (focus) (root.querySelector(focus) || root).focus();
  }
  async function load() {
    request?.abort();
    packet = undefined;
    render();
    if (!home || !state.county) return;
    const controller = (request = new AbortController());
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('/api/observations?region=US-MI-' + state.county + '&back=14&max=200', {
        signal: controller.signal,
      });
      const result = res.ok ? await res.json() : null;
      if (controller !== request) return;
      packet = result;
    } catch {
      if (controller !== request) return;
      packet = null;
    } finally {
      clearTimeout(timer);
    }
    if (!editing) render();
  }
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    choose(e.target.elements.county.value);
  });
  root.addEventListener('click', (e) => {
    const act = e.target.dataset.do;
    if (!act) return;
    if (act === 'county') return choose(local);
    if (act === 'follow') {
      const birds = state.birds.filter((b) => b.code !== bird.code);
      if (birds.length === state.birds.length) birds.push(bird);
      save({ ...state, birds });
      return render('[data-do=follow]');
    }
    if (act === 'change' || act === 'cancel') {
      editing = act === 'change';
      return render(editing ? 'select' : '[data-do=change]');
    }
    if (act === 'retry') {
      load();
      (root.querySelector('[data-do=change],select') || root).focus();
      return;
    }
    if (act === 'mark') {
      const check = sample(packet, state)?.next;
      if (check && save({ ...state, check })) message = 'Check saved in this browser.';
      return render('[data-do=mark]');
    }
    if (act.startsWith('remove-')) {
      save({ ...state, birds: state.birds.filter((b) => b.code !== act.slice(7)) });
      return render('details:last-of-type summary');
    }
    if (act === 'forget') {
      if (save(null)) {
        editing = false;
        message = 'Saved birds and county cleared.';
        load();
        (root.querySelector('[data-do=change],select') || root).focus();
      } else render();
    }
  });
  function restore() {
    state = read();
    editing = false;
    load();
  }
  // A background tab can sleep through the point where a report becomes stale.
  document.addEventListener('visibilitychange', () => {
    if (
      home &&
      !document.hidden &&
      !editing &&
      root.querySelector('[data-do=mark]') &&
      !sample(packet, state)?.next
    )
      render();
  });
  window.addEventListener('storage', (e) => {
    if (!e.key || e.key === key) restore();
  });
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) restore();
  });
  restore();
  // Only the two local guides reuse the county validator. No check or follow list leaves this closure.
  if (document.getElementById('local-guide')) window.BirdCheck = { sample, savedCounty: () => state.county };
})();
