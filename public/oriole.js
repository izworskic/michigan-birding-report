'use strict';
((historic) => {
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { historic };
    return;
  }

  const root = document.getElementById('oriole-guide');
  if (!root) return;
  const el = (id) => root.querySelector('#' + id);
  const links = root.querySelector('.ori-go');
  const planner = links.querySelector('.field-primary');
  const query = new URLSearchParams(location.search);
  const trip = query.get('trip') === '1';
  // Keep the original trip (including another target) separate from a new outing.
  let plan = planner;
  if (trip) {
    plan = links.querySelector('a:not(.field-primary):not(#ori-there)') || document.createElement('a');
    if (!plan.isConnected) planner.after(plan);
  }
  const historyBox = el('ori-history'),
    retry = el('ori-retry'),
    county = el('ori-county');
  const counties = window.miCounties || {};
  for (const [id, c] of Object.entries(counties).sort((a, b) => a[1].name.localeCompare(b[1].name)))
    county.add(new Option(c.name + ' County', id));
  county.value =
    [query.get('area'), query.get('county'), '017'].find((k) => Object.hasOwn(counties, k)) || '';
  const months = { 4: 'April', 5: 'May', 8: 'August', 9: 'September' };
  let month = Object.hasOwn(months, query.get('sample')) ? Number(query.get('sample')) : 5;
  let active = month < 8 ? 'spring' : 'fall';
  let job = 0,
    controller,
    requestKey = '';
  const cache = new Map();
  const set = (node, value) => node.setAttribute('aria-pressed', String(value));
  const result = (tag, text, cls) => {
    const node = document.createElement(tag);
    node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function display(rows) {
    const grid = result('div', '', 'ori-years');
    grid.setAttribute('role', 'group');
    grid.setAttribute('aria-label', county.selectedOptions[0].textContent + ' on ' + months[month] + ' 15');
    for (const row of rows) {
      const item = result('div', '');
      const label = row.seen === null ? 'Unavailable' : row.seen ? 'Reported' : 'No match';
      item.append(result('b', row.year), result('span', label, row.seen ? 'matched' : ''));
      grid.append(item);
    }
    const note = {
      4: 'April 15 is early. Keep looking as the month ends.',
      5: 'May 15 falls in the usual return window.',
      8: 'Some birds are already moving south by mid-August.',
      9: 'Some birds linger into September.',
    };
    historyBox.replaceChildren(
      grid,
      result(
        'p',
        note[month] + ' Each year shows one day of eBird reports. No match doesn’t rule out a bird.',
      ),
    );
    retry.hidden = !rows.some((row) => row.seen === null);
  }
  async function updateHistory(force = false) {
    const id = county.value;
    if (!Object.hasOwn(counties, id)) return;
    const year = Number(
      new Intl.DateTimeFormat('en-US', { timeZone: 'America/Detroit', year: 'numeric' }).format(new Date()),
    );
    const key = [year, id, month].join('/');
    if (!force && requestKey === key) return;
    requestKey = key;
    const token = ++job;
    controller?.abort();
    const name = counties[id].name + ' County';
    const link = el('ori-there');
    link.hidden = false;
    link.textContent = name + ' report ↗';
    link.href = '/county/' + id;
    const target = new URLSearchParams({ bird: 'balori', target: 'Baltimore Oriole', county: id });
    plan.href = '/predictions?' + target;
    plan.textContent = trip ? 'Plan for orioles ↗' : 'Plan a birding trip ↗';
    plan.hidden = trip && query.get('bird') === 'balori' && query.get('county') === id;
    if (cache.has(key) && !force) return display(cache.get(key));
    retry.hidden = true;
    historyBox.replaceChildren(result('p', 'Checking ' + months[month] + ' 15 in ' + name + '…'));
    const current = new AbortController();
    controller = current;
    const timer = setTimeout(() => current.abort(), 10000);
    try {
      const response = await fetch('/api/observations?mode=history&county=' + id + '&month=' + month, {
        signal: current.signal,
      });
      if (!response.ok) throw Error();
      const data = await response.json();
      if (token !== job) return;
      const rows = historic(data, year, month);
      if (rows.every((row) => row.seen === null)) throw Error();
      if (rows.every((row) => row.seen !== null)) cache.set(key, rows);
      display(rows);
    } catch {
      if (job !== token) return;
      historyBox.replaceChildren(
        result(
          'p',
          'Historical samples unavailable for ' + name + '. The Michigan timing above still applies.',
        ),
      );
      retry.hidden = false;
    } finally {
      clearTimeout(timer);
    }
  }
  function remember() {
    const u = new URL(location.href);
    u.searchParams.set('sample', month);
    if (county.value) u.searchParams.set('area', county.value);
    if (active === 'compare') u.searchParams.set('look', 'compare');
    else u.searchParams.delete('look');
    history.replaceState(history.state, '', u);
  }
  function render(next, save = true) {
    active = next;
    const comparing = active === 'compare';
    if (next === 'spring' && month >= 8) month = 5;
    if (next === 'fall' && month < 8) month = 8;
    const spring = month < 8;
    for (const id of ['spring', 'fall', 'compare']) set(el(id), next === id);
    root.classList.toggle('comparing', comparing);
    el('ori-timing').hidden = comparing;
    el('arrival').hidden = !spring;
    el('departure').hidden = spring;
    el('matchbox').hidden = !comparing;
    el('again').textContent = spring ? 'Back to spring timing' : 'Back to departure timing';
    for (const [id, num] of [
      ['early', spring ? 4 : 8],
      ['late', spring ? 5 : 9],
    ]) {
      const b = el(id);
      b.textContent = months[num] + ' 15';
      set(b, num === month);
      b.onclick = () => {
        month = num;
        render(active);
      };
    }
    if (!comparing && county.value) updateHistory();
    if (save) remember();
  }
  for (const id of ['spring', 'fall', 'compare'])
    el(id).onclick = () => {
      render(id);
      const nav = root.querySelector('.ori-switch');
      if (nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start', behavior: 'instant' });
    };
  county.onchange = () => render(active);
  retry.onclick = () => updateHistory(true);
  el('again').onclick = () => {
    render(month < 8 ? 'spring' : 'fall');
    el(active).focus();
  };
  const choices = [
    ['That fits an adult male Baltimore Oriole. Look for a solid black hood and orange in the tail.'],
    [
      'Chestnut suggests an adult male Orchard Oriole. Check for reddish brown extending across the belly.',
      'Orchard Oriole guide',
      '/species/orcori',
    ],
    ['Leave the identification open. Try for a side view of the head and wing bars.'],
    [
      'Keep the ID open. A greenish back and two narrow white wing bars can suggest a female Orchard Oriole. A young Baltimore Oriole can also look yellow.',
    ],
  ];
  const buttons = root.querySelectorAll('[data-color]');
  for (const b of buttons)
    b.onclick = () => {
      buttons.forEach((other) => set(other, b === other));
      const [text, label, url] = choices[b.dataset.color];
      const note = el('feedback');
      note.textContent = text + ' ';
      const more = result('a', label || 'Compare other plumages ↗');
      more.href = url || 'https://www.allaboutbirds.org/guide/Baltimore_Oriole/species-compare/';
      note.append(more);
      note.scrollIntoView({ block: 'nearest' });
    };
  const modal = el('ori-photo');
  for (const button of root.querySelectorAll('[data-zoom]')) {
    button.disabled = false;
    const image = button.querySelector('img');
    const missing = () => {
      button.disabled = true;
      button.replaceChildren(result('span', 'Reference photo unavailable', 'ori-missing'));
    };
    image.addEventListener('error', missing);
    if (image.complete && !image.naturalWidth) missing();
    button.onclick = () => {
      const orchard = button.dataset.zoom === 'orcori';
      el('ori-species').textContent = orchard ? 'Orchard Oriole' : 'Baltimore Oriole';
      el('ori-large').src = image.src;
      el('ori-large').alt = image.alt;
      el('ori-credit').textContent = orchard
        ? 'Adult male · Chrissy McClarren and Andy Reago, iNaturalist · CC0'
        : 'Adult male · © Daniel Z, iNaturalist · CC BY';
      modal.showModal();
    };
  }
  el('ori-close').onclick = () => modal.close();
  root.querySelector('a[href="#ori-sources"]').onclick = () => (el('ori-sources').open = true);
  render(query.get('look') === 'compare' ? 'compare' : active, false);
  el('ori-book').hidden = !county.value;
  root.querySelector('.ori-switch').hidden = false;
  root.classList.add('interactive');
})(
  // The first row is the current week. Only match the three explicit prior dates.
  function historic(data, year, m) {
    const days = data?.days;
    const suffix = '-' + String(m).padStart(2, '0') + '-15';
    return [year - 3, year - 2, year - 1].map((y) => {
      const matches = Array.isArray(days) ? days.slice(1).filter((d) => d?.date === y + suffix) : [];
      const birds = matches.length === 1 ? matches[0].birds : null;
      const valid =
        Array.isArray(birds) &&
        birds.length > 0 &&
        birds.every((code) => typeof code === 'string' && /^[a-z0-9]{2,20}$/.test(code));
      return { year: y, seen: valid ? birds.includes('balori') : null };
    });
  },
);
