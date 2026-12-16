(() => {
  'use strict';
  const root = document.getElementById('local-guide');
  if (!root) return;
  const code = root.dataset.code;
  const switching = root.querySelector('.lg-switch');
  const buttons = [...switching.querySelectorAll('button')];
  const notes = [...root.querySelectorAll('.lg-pages section')];
  function show(i) {
    buttons.forEach((btn, j) => btn.setAttribute('aria-pressed', String(i === j)));
    notes.forEach((note, j) => (note.hidden = i !== j));
  }
  const month = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/Detroit', month: 'numeric' }).format(
    new Date(),
  );
  show(code === 'amerob' ? Math.floor((month % 12) / 3) : 0);
  let choseTip = false;
  buttons.forEach((btn, i) =>
    btn.addEventListener('click', () => {
      choseTip = true;
      show(i);
    }),
  );
  switching.hidden = false;

  const dialog = document.getElementById('lg-large');
  for (const zoom of document.querySelectorAll('.lg-zoom')) {
    const img = zoom.querySelector('img');
    const missing = () => {
      zoom.closest('figure').hidden = true;
      if (zoom.closest('#portrait')) root.classList.add('lg-text');
    };
    img.addEventListener('error', missing);
    if (img.complete && !img.naturalWidth) missing();
    zoom.addEventListener('click', (e) => {
      if (!dialog?.showModal || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      const copy = img.cloneNode();
      copy.loading = 'eager';
      const caption = zoom.nextElementSibling.cloneNode(true);
      dialog.querySelector('div').replaceChildren(copy, caption);
      dialog.showModal();
    });
  }
  const county = document.getElementById('lg-county');
  const result = document.getElementById('lg-result');
  const retry = document.getElementById('lg-retry');
  const counties = window.miCounties;
  const reports = window.BirdCheck;
  const dates = window.FieldMap;
  if (!reports || !counties || !dates) return;
  const params = new URLSearchParams(location.search);
  const valid = (id) => typeof id === 'string' && /^\d{3}$/.test(id) && Object.hasOwn(counties, id);
  const auto = () => [params.get('county'), reports.savedCounty()].find(valid) || '';
  const primary = root.querySelector('.field-primary');
  const trip = params.get('trip') === '1';
  let plan = primary;
  if (trip) {
    // The profile builds a separate "Find nearby" link for trips targeting a different bird.
    plan =
      root.querySelector('.field-actions a:not(.field-primary):not(#lg-state)') ||
      document.createElement('a');
    if (!plan.isConnected) primary.after(plan);
  }
  const other = document.getElementById('lg-other');
  const otherPath = other.getAttribute('href');
  const species = root.querySelector('h1').textContent;
  const options = Object.entries(counties).sort((a, b) => a[1].name.localeCompare(b[1].name));
  for (const [id, c] of options) county.add(new Option(c.name + ' County', id));
  let controller,
    packet,
    manual = false,
    expires;
  function navigation(id) {
    if (code === 'baleag' && !choseTip) show(id === '017' ? 1 : 0);
    const q = new URLSearchParams({ bird: code, target: species });
    if (id) q.set('county', id);
    plan.href = '/predictions?' + q;
    plan.textContent = id ? 'Plan a trip' : 'Find nearby';
    plan.hidden = trip && id === (params.get('county') || '') && params.get('bird') === code;
    other.href = otherPath + (id ? '?county=' + id : '');
  }
  function paragraph(text, cls) {
    const el = document.createElement('p');
    el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function draw() {
    clearTimeout(expires);
    const id = county.value;
    if (!valid(id)) return;
    const sample = reports.sample(packet, { county: id, birds: [] });
    retry.hidden = !!sample?.next;
    const parts = [];
    if (!sample || sample.empty) {
      parts.push(
        paragraph(
          sample
            ? 'This county sample is empty. Birds may still be present.'
            : 'County report unavailable. Try again or check the statewide reports.',
        ),
      );
    } else {
      const row = sample.rows.find((r) => r.code === code);
      if (!sample.next)
        parts.push(paragraph('The report may be out of date. Check again before a trip.', 'lg-alert'));
      if (row) {
        const { obs, seen } = row;
        const publicName =
          dates.mappable(obs) &&
          !/\b(?:nest(?:ing|s)?|roost(?:ing|s)?|private|permission|restricted)\b/i.test(obs.locName);
        const place = publicName ? obs.locName.replaceAll('--', ' · ') : 'Location withheld';
        const time = document.createElement('time');
        time.dataset.seen = '';
        time.dateTime = seen.day;
        time.textContent = seen.label;
        const line = paragraph('');
        line.append(time, document.createTextNode(' · ' + place));
        parts.push(line);
        const caution =
          seen.age >= 7
            ? 'Older sighting. The trip planner checks the past seven days.'
            : 'Check access before going. A sighting doesn’t guarantee the bird is still there.';
        parts.push(paragraph(caution, 'lg-small'));
      } else {
        parts.push(paragraph('No ' + species + ' in this sample. Birds may still be present.'));
      }
      const clock = paragraph('', 'lg-small');
      dates.note(clock, packet.updated);
      parts.push(clock);
      if (sample.next) {
        const remaining = sample.next.snapshot + 3600000 - Date.now();
        expires = setTimeout(draw, Math.max(0, remaining) + 50);
      }
    }
    const link = document.createElement('a');
    link.href = '/county/' + id;
    link.textContent = counties[id].name + ' County map →';
    parts.push(link);
    result.replaceChildren(...parts);
  }
  async function update() {
    controller?.abort();
    clearTimeout(expires);
    packet = undefined;
    const id = county.value;
    navigation(id);
    retry.hidden = true;
    result.replaceChildren();
    if (!valid(id)) return;
    result.textContent = 'Checking ' + counties[id].name + ' County…';
    const task = (controller = new AbortController());
    const timer = setTimeout(() => task.abort(), 12000);
    try {
      const response = await fetch('/api/observations?region=US-MI-' + id + '&back=14&max=200', {
        signal: task.signal,
      });
      const incoming = response.ok ? await response.json() : null;
      if (controller !== task || task.signal.aborted || county.value !== id) return;
      packet = incoming;
    } catch {
      if (controller !== task) return;
      packet = null;
    } finally {
      clearTimeout(timer);
      if (controller === task && county.value === id) draw();
    }
  }
  county.value = auto();
  county.addEventListener('change', () => {
    manual = true;
    update();
  });
  retry.addEventListener('click', () => {
    county.focus();
    update();
  });
  window.addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    if (!manual) county.value = auto();
    update();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && packet) draw();
  });
  root.querySelector('.lg-local').hidden = false;
  update();
})();
