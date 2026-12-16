(() => {
  'use strict';
  const byId = (id) => document.getElementById(id);
  const form = byId('trip-form'),
    start = byId('origin'),
    target = byId('target');
  const status = byId('trip-status'),
    body = byId('trip-body'),
    when = byId('when');
  const params = new URLSearchParams(location.search);
  const esc = (x) =>
    String(x).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const library = window.miCounties;
  for (const [id, c] of Object.entries(library).sort((a, b) => a[1].name.localeCompare(b[1].name)))
    start.add(new Option(c.name + ' County', id));
  if (Object.hasOwn(library, params.get('county'))) start.value = params.get('county');
  target.value = (params.get('target') || '').slice(0, 90);
  let coords,
    version = 0,
    map;
  const birdCodes = new Map(
    [...byId('bird-names').options].map((o) => [o.value.toLowerCase(), o.dataset.code]),
  );
  const bird = params.get('bird');
  if (/^[a-z0-9]{2,20}$/.test(bird || '') && target.value) birdCodes.set(target.value.toLowerCase(), bird);
  function reset() {
    version++;
    if (map) {
      map.remove();
      map = null;
    }
    body.replaceChildren();
    status.textContent = 'Choose Find birding spots to check these filters.';
  }
  form.addEventListener('input', reset);
  byId('locate').onclick = () => {
    reset();
    const current = version;
    function manual() {
      if (current !== version) return;
      status.textContent = 'Location unavailable. Choose a Michigan county instead.';
      start.focus();
    }
    if (!navigator.geolocation) return manual();
    status.textContent = 'Checking your location…';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (current !== version) return;
        const { latitude, longitude } = position.coords;
        if (latitude < 41 || latitude > 49 || longitude < -91 || longitude > -82) return manual();
        coords = { lat: +latitude.toFixed(2), lng: +longitude.toFixed(2) };
        if (!start.querySelector('[value="near"]')) start.add(new Option('My location', 'near'));
        start.value = 'near';
        form.requestSubmit();
      },
      manual,
      { timeout: 8000, maximumAge: 300000 },
    );
  };
  function dates(now, choice) {
    const day = new Date(now.toLocaleDateString('sv-SE', { timeZone: 'America/Detroit' }) + 'T12:00Z');
    const plus = (n) => new Date(+day + n * 864e5).toISOString().slice(0, 10);
    if (choice !== 'weekend') return [plus(choice === 'tomorrow' ? 1 : 0)];
    const sat = (6 - day.getUTCDay()) % 7;
    return day.getUTCDay() === 0 ? [plus(0)] : [plus(sat), plus(sat + 1)];
  }
  function weatherText(hours, days, group) {
    const available = hours.filter(
      (h) => days.includes(h.time.slice(0, 10)) && Date.parse(h.time) >= Date.now(),
    );
    const timed = available.filter((h) => Number.isFinite(h.rain) && /^\d+ mph$/i.test(h.wind));
    if (
      !available.length &&
      days.length === 1 &&
      days[0] === dates(new Date(), 'today')[0] &&
      hours.some((h) => h.time.slice(0, 10) > days[0])
    )
      return 'No full daylight hour left in today’s forecast. Choose Tomorrow to compare viewing hours.';
    if (!timed.length) return 'No matching daylight forecast. Check the NWS link before leaving.';
    const wind = (h) => parseInt(h.wind, 10);
    const late = (h) => Number(h.time.slice(11, 13)) >= 11;
    // Prefer a drier hour, then the target's usual viewing period and lighter wind.
    const score = (h) =>
      Math.floor(h.rain / 20) * 100 + (group === 'raptor' ? !late(h) : late(h)) * 15 + wind(h);
    const h = timed.sort((a, b) => score(a) - score(b) || a.time.localeCompare(b.time))[0];
    const day = new Date(h.time.slice(0, 10) + 'T12:00Z').toLocaleDateString('en-US', {
      timeZone: 'UTC',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const clock = (stamp) => {
      const n = Number(stamp.slice(11, 13));
      return (n % 12 || 12) + (n < 12 ? ' am' : ' pm');
    };
    const guidance =
      h.rain >= 60 || wind(h) >= 20 || /storm|heavy|fog|blizzard/i.test(h.sky)
        ? 'Conditions may limit viewing'
        : 'Consider';
    return (
      guidance +
      ' · ' +
      day +
      ', ' +
      clock(h.time) +
      '–' +
      clock(h.end) +
      ' local. NWS · ' +
      h.sky +
      ', ' +
      h.rain +
      '% precipitation, wind ' +
      h.wind +
      '.'
    );
  }
  async function forecast(p, days, group, current, el) {
    el.textContent = 'Checking NWS daylight hours…';
    try {
      const query = new URLSearchParams({
        mode: 'weather',
        miles: 15,
        lat: p.lat.toFixed(3),
        lng: p.lng.toFixed(3),
      });
      const r = await fetch('/api/observations?' + query, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw Error();
      const data = await r.json();
      if (version === current) el.textContent = weatherText(data.hours, days, group);
    } catch {
      el.textContent = 'Local forecast unavailable. Check the NWS link below.';
    }
  }
  function draw(stops) {
    const el = byId('stop-map');
    try {
      map = L.map(el, { scrollWheelZoom: false });
      let loaded = false;
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '© OpenStreetMap © CARTO',
        maxZoom: 16,
      })
        .on('tileload', () => {
          loaded = true;
        })
        .on('load', () => {
          if (!loaded) {
            el.hidden = true;
            el.parentElement.style.display = 'block';
          }
        })
        .addTo(map);
      const pts = stops.map((p, i) => {
        const xy = [p.lat, p.lng];
        const icon = L.divIcon({ className: 'stop-pin', iconSize: [34, 34], html: String(i + 1) });
        const link = document.createElement('a');
        link.href = '#stop-' + i;
        link.textContent = p.name + ' →';
        L.marker(xy, { icon, title: p.name }).addTo(map).bindPopup(link);
        return xy;
      });
      map.fitBounds(pts, { padding: [28, 28], maxZoom: 11 });
    } catch {
      el.hidden = true;
    }
    if (el.hidden) el.parentElement.style.display = 'block';
  }
  function card(p, i) {
    const birds = p.birds
      .slice(0, 5)
      .map((b) => '<a href="/species/' + encodeURIComponent(b.code) + '">' + esc(b.name) + '</a>')
      .join(', ');
    const extra =
      p.count > 5
        ? '<details><summary>All ' +
          p.count +
          ' species</summary>' +
          p.birds
            .map(
              (b) =>
                '<div>' +
                esc(b.date) +
                ' · <a href="/species/' +
                encodeURIComponent(b.code) +
                '">' +
                esc(b.name) +
                '</a></div>',
            )
            .join('') +
          '</details>'
        : '';
    return (
      '<article class="trip" id="stop-' +
      i +
      '"><div class="trip-index">' +
      (i + 1) +
      ' &nbsp; / &nbsp; ' +
      p.distance +
      ' MI &nbsp; · &nbsp; LATEST ' +
      esc(p.birds[0].date) +
      '</div>' +
      '<h3>' +
      esc(p.name) +
      '</h3><p>' +
      p.count +
      ' matching species · ' +
      birds +
      '</p>' +
      extra +
      '<div class="weather" role="status">' +
      (i ? '<button type="button" class="check-weather">Check viewing hours</button>' : '') +
      '</div>' +
      '<div class="route-links"><a href="https://www.google.com/maps/dir/?api=1&amp;destination=' +
      p.lat +
      ',' +
      p.lng +
      '">Directions</a>' +
      '<a href="https://ebird.org/hotspot/' +
      encodeURIComponent(p.id) +
      '">eBird hotspot</a>' +
      '<a href="https://forecast.weather.gov/MapClick.php?lat=' +
      p.lat +
      '&amp;lon=' +
      p.lng +
      '">NWS</a></div></article>'
    );
  }
  form.onsubmit = async (event) => {
    event.preventDefault();
    reset();
    const current = version;
    const origin = start.value === 'near' ? coords : library[start.value];
    if (!origin) return;
    const group = byId('group').value,
      miles = byId('radius').value,
      name = target.value.trim().toLowerCase();
    const days = dates(new Date(), when.value);
    const q = new URLSearchParams({ lat: origin.lat, lng: origin.lng, mode: 'plan', miles, group });
    if (name && birdCodes.has(name)) q.set('bird', birdCodes.get(name));
    else if (name) q.set('target', name);
    status.textContent = 'Checking recent eBird hotspot reports…';
    try {
      const result = await fetch('/api/observations?' + q, { signal: AbortSignal.timeout(11500) });
      if (!result.ok) throw Error();
      const { partial, stops, day } = await result.json();
      if (version !== current) return;
      if (day !== dates(new Date(), 'today')[0]) throw Error();
      status.textContent =
        (partial ? 'Partial area coverage. ' : '') +
        (stops.length
          ? 'Showing ' +
            stops.length +
            ' stops within ' +
            miles +
            ' miles · latest report first, then matching species and distance.'
          : 'No matching hotspot reports in this seven-day sample. Try a larger radius or clear the bird name. A quiet report does not mean birds are absent.');
      if (!stops.length) return;
      body.innerHTML =
        '<div class="outing-grid"><div id="stop-map" aria-label="Numbered birding stops"></div><div>' +
        stops.map(card).join('') +
        '</div></div>' +
        '<p>Seven days of eBird reports, sampled by species. Coverage varies with observer effort and may cross state or international borders. Hotspots can require permission. Check local access before leaving.</p>' +
        '<p>Viewing hours favor lower precipitation, then time of day and wind. Weather is a planning aid. Recent reports do not guarantee a sighting.</p>';
      draw(stops);
      const lens = group === 'any' && /hawk|eagle|vulture|falcon/.test(name) ? 'raptor' : group;
      body.querySelectorAll('.weather').forEach((el, i) => {
        const show = () => forecast(stops[i], days, lens, current, el);
        if (!i) show();
        else el.firstChild.onclick = show;
      });
      byId('trip-results').focus({ preventScroll: true });
      byId('trip-results').scrollIntoView({ block: 'start' });
    } catch {
      if (version === current)
        status.textContent = 'Live reports unavailable. Try again or check the regional map below.';
    }
  };
  if (start.value) form.requestSubmit();
})();
