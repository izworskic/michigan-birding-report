(() => {
  'use strict';
  // eBird observation dates are local civil dates, not the API response time.
  function admitNotable(packet, now = Date.now()) {
    if (packet?.region !== 'US-MI' || packet.back !== 7 || !Array.isArray(packet.sightings)) return null;
    const sightings = packet.sightings.filter((s) => {
      if (!inWindow(s?.obsDt, 7, now)) return false;
      return (
        typeof s.speciesCode === 'string' &&
        /^[a-z0-9-]+$/i.test(s.speciesCode) &&
        typeof s.comName === 'string' &&
        s.comName.trim() &&
        typeof s.subnational2Code === 'string' &&
        /^US-MI-\d{3}$/.test(s.subnational2Code) &&
        s.obsValid === true
      );
    });
    // An all-invalid source batch is not evidence of zero sightings.
    if (packet.sightings.length && !sightings.length) return null;
    return sightings;
  }

  function mappable(s) {
    return (
      typeof s.locName === 'string' &&
      s.locName.trim().length > 0 &&
      s.locationPrivate === false &&
      s.obsValid === true &&
      /^L[0-9]+$/.test(s.locId) &&
      Number.isFinite(s.lat) &&
      Number.isFinite(s.lng) &&
      s.lat >= 41 &&
      s.lat <= 49 &&
      s.lng >= -91 &&
      s.lng <= -82
    );
  }
  function tiles(map, fallback) {
    const layer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_2y8f_1_1ee5e3a872c91d0ebf5d7b88',
      {
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>',
        maxZoom: 16,
      },
    );
    let loaded = false;
    function hide() {
      const root = map.getContainer();
      root.hidden = true;
      fallback?.();
    }
    layer.on('loading', () => {
      loaded = false;
    });
    layer.on('tileload', () => {
      loaded = true;
    });
    layer.on('load', () => {
      if (!loaded) hide();
    });
    layer.addTo(map);
  }
  // obsDt is the local observation date. Do not parse it in the viewer's
  // timezone, substitute the server clock or invent a time for date-only rows.
  const calendar = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Detroit',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const shortDay = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const builtAt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Detroit',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });
  function observation(dt, now = Date.now()) {
    if (
      typeof dt !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}(?:[ T](?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?)?$/.test(dt)
    )
      return null;
    const day = dt.slice(0, 10);
    const at = Date.parse(day + 'T00:00:00Z');
    if (!Number.isFinite(at) || new Date(at).toISOString().slice(0, 10) !== day) return null;
    const p = Object.fromEntries(calendar.formatToParts(now).map((k) => [k.type, k.value]));
    const age = (Date.UTC(+p.year, +p.month - 1, +p.day) - at) / 86400000;
    if (!Number.isInteger(age) || age < 0) return null;
    const date = shortDay.format(at) + (day.slice(0, 4) === p.year ? '' : ', ' + day.slice(0, 4));
    const relative = age === 0 ? 'Today' : age === 1 ? 'Yesterday' : age + ' days ago';
    return { day, age, date, relative, label: 'Seen ' + date + ' · ' + relative };
  }
  function inWindow(dt, days, now = Date.now()) {
    const seen = observation(dt, now);
    return !!seen && seen.age < days;
  }
  function stamp(dt, now = Date.now()) {
    const seen = observation(dt, now);
    if (!seen) return '<span class="seen-date">Date unavailable</span>';
    // Only validated civil dates, fixed labels and integer ages enter this HTML.
    return `<time class="seen-date" data-seen datetime="${seen.day}" data-age="${band(seen.age)}">${seen.label}</time>`;
  }
  function band(age) {
    return age === 0 ? 'today' : age > 7 ? 'older' : 'recent';
  }
  function snapshot(dt, now = Date.now()) {
    const time =
      typeof dt === 'string' &&
      /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?Z$/.test(dt)
        ? Date.parse(dt)
        : NaN;
    if (
      !Number.isFinite(time) ||
      new Date(time).toISOString().slice(0, 10) !== dt.slice(0, 10) ||
      time > now + 300000
    )
      return 'Report update time unavailable.';
    const elapsed = now - time;
    return (
      'Report snapshot · ' +
      builtAt.format(time) +
      (elapsed >= 3600000 ? ' · At least an hour old. Refresh for new reports.' : '')
    );
  }
  function note(node, dt) {
    node.dataset.snapshot = typeof dt === 'string' ? dt : '';
    node.textContent = snapshot(dt);
  }
  function refresh(root = document) {
    const now = Date.now();
    for (const time of root.querySelectorAll('[data-seen]')) {
      const seen = observation(time.getAttribute('datetime'), now);
      const label = seen?.label || 'Date unavailable';
      if (time.textContent !== label) {
        time.textContent = label;
        time.dataset.age = seen ? band(seen.age) : 'unknown';
      }
    }
    for (const elem of root.querySelectorAll('[data-snapshot]')) {
      const label = snapshot(elem.dataset.snapshot, now);
      if (elem.textContent !== label) elem.textContent = label;
    }
  }
  // Keep an open field guide honest after midnight or a return from a trip.
  if (typeof document !== 'undefined') {
    window.addEventListener('pageshow', () => refresh());
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refresh();
    });
    setInterval(() => {
      if (!document.hidden) refresh();
    }, 60000);
  }
  function datedLink(row, url) {
    const item = document.createElement('a');
    item.href = url;
    item.className = 'observed-link';
    const name = document.createElement('span');
    name.textContent = row.comName;
    item.append(name);
    item.insertAdjacentHTML('beforeend', stamp(row.obsDt));
    return item;
  }
  function pin(map, row) {
    const popup = document.createElement('div');
    popup.className = 'sighting-popup';
    popup.append(
      datedLink(row, '/species/' + encodeURIComponent(row.speciesCode)),
      document.createTextNode(row.locName),
    );
    const icon = L.divIcon({ className: 'report-pin', iconSize: [44, 44], html: '<span></span>' });
    return L.marker([row.lat, row.lng], {
      icon,
      title: row.comName + ' at ' + row.locName + ', seen ' + observation(row.obsDt).date,
    })
      .bindPopup(popup, { maxWidth: 245 })
      .on('popupopen', () => refresh(popup))
      .addTo(map);
  }
  window.FieldMap = {
    admitNotable,
    mappable,
    tiles,
    observation,
    inWindow,
    stamp,
    snapshot,
    note,
    refresh,
    datedLink,
    pin,
  };
})();
