(() => {
  const county = document.getElementById('watch-county'),
    month = document.getElementById('watch-month');
  const note = document.getElementById('watch-note'),
    data = document.getElementById('watch-data');
  const source = document.getElementById('watch-source'),
    intro = source.textContent;
  const bird = {
    baleag: 'Bald Eagle',
    goleag: 'Golden Eagle',
    amerob: 'American Robin',
    truswa: 'Trumpeter Swan',
    wooduc: 'Wood Duck',
    rthhum: 'Ruby-throated Hummingbird',
    balori: 'Baltimore Oriole',
    yerwar: 'Yellow-rumped Warbler',
    sancra: 'Sandhill Crane',
    easblu: 'Eastern Bluebird',
    scatan: 'Scarlet Tanager',
    comloo: 'Common Loon',
    indbun: 'Indigo Bunting',
    snoowl1: 'Snowy Owl',
    turvul: 'Turkey Vulture',
  };
  const months = [
    [
      'Scan open river channels for eagles and swans. Snowy Owl visits vary widely by winter. Give resting birds plenty of space.',
      'baleag truswa snoowl1',
    ],
    [
      'Check fruiting trees for winter robins. Look for waterbirds along the first stretches of open water.',
      'amerob truswa baleag',
    ],
    [
      'Listen for cranes over farm fields. As marshes thaw, check wooded pools for returning ducks.',
      'sancra wooduc turvul',
    ],
    [
      'Watch for early warblers. In southern Michigan, clean hummingbird and oriole feeders and get them ready by late April.',
      'yerwar rthhum balori wooduc',
    ],
    [
      'Look for orioles in flowering trees, hummingbirds near nectar and warblers along sheltered lakeshore edges. Northern arrivals often lag the south.',
      'rthhum balori yerwar scatan',
    ],
    [
      'Start early and listen for breeding birds along forest edges. Keep well away from nests.',
      'indbun scatan balori comloo',
    ],
    [
      'Check a quiet lake from shore, then listen for buntings in open brush. Keep nectar feeders clean in the heat.',
      'comloo indbun rthhum',
    ],
    [
      'Watch for southbound songbirds. Check flowering patches for hummingbirds and keep fresh nectar available.',
      'rthhum balori scatan',
    ],
    [
      'Check sheltered woods for mixed flocks and open ridges for migrating raptors. Keep feeders up for late hummingbirds.',
      'yerwar turvul rthhum',
    ],
    [
      'Scan fields near wetlands before sunset for gathering cranes. Watch open lakes for returning waterfowl.',
      'sancra truswa wooduc',
    ],
    [
      'As inland water freezes, try a public lakeshore overlook. Watch the horizon for passing eagles.',
      'goleag baleag truswa',
    ],
    [
      'Try open rivers for eagles and swans. Check fruit trees for robins even when lawns are snow-covered.',
      'baleag truswa amerob',
    ],
  ];
  for (const [id, c] of Object.entries(window.miCounties).sort((a, b) => a[1].name.localeCompare(b[1].name)))
    county.add(new Option(c.name + ' County', id));
  months.forEach((_, i) =>
    month.add(new Option(new Date(2024, i, 15).toLocaleString('en-US', { month: 'long' }), i + 1)),
  );
  month.value = new Intl.DateTimeFormat('en-US', { month: 'numeric', timeZone: 'America/Detroit' }).format(
    new Date(),
  );
  const id = new URLSearchParams(location.search).get('county');
  if (Object.hasOwn(window.miCounties, id)) county.value = id;
  let ticket = 0;
  async function render() {
    const request = ++ticket,
      selected = county.value;
    const [text, codes] = months[+month.value - 1];
    note.textContent = text;
    document.getElementById('bar-link').href =
      'https://ebird.org/barchart?r=US-MI' + (selected ? '-' + selected : '');
    const paint = (days) => {
      data.innerHTML = codes
        .split(' ')
        .map((code) => {
          const live = days?.[0].birds;
          const history = days?.slice(1).filter((d) => d.birds?.length);
          const reports = history?.filter((d) => d.birds.includes(code)).map((d) => d.date.slice(0, 4));
          const observed = !live
            ? 'Recent feed unavailable'
            : live.includes(code)
              ? 'Reported in the last 7 days'
              : 'No recent match in sample';
          const past = !history?.length
            ? 'No historical sample'
            : reports.length
              ? 'Reported · ' + reports.join(', ')
              : 'No match in sampled years';
          return (
            '<article><a href="/species/' +
            code +
            '">' +
            bird[code] +
            '</a>' +
            (days ? '<p>' + observed + '<br>' + past + '</p>' : '') +
            '<a href="/predictions?bird=' +
            code +
            '&amp;target=' +
            encodeURIComponent(bird[code]) +
            '&amp;county=' +
            selected +
            '">Find nearby →</a></article>'
          );
        })
        .join('');
    };
    paint();
    source.textContent = intro;
    if (!selected) return;
    source.textContent = 'Checking county history and current eBird reports…';
    try {
      const r = await fetch('/api/observations?mode=history&county=' + selected + '&month=' + month.value, {
        signal: AbortSignal.timeout(10000),
      });
      if (!r.ok) throw Error();
      const { days } = await r.json();
      if (request !== ticket) return;
      paint(days);
      source.textContent =
        'Current through ' +
        days[0].date +
        '. Historical sample · ' +
        days
          .slice(1)
          .map((d) => d.date + ' (' + (!d.birds ? 'unavailable' : d.birds.length + ' taxa') + ')')
          .join(', ') +
        '. One day per year can miss a bird. Use weekly history for timing.';
    } catch {
      if (request === ticket)
        source.textContent = 'County data unavailable. The seasonal guidance above is statewide.';
    }
  }
  county.onchange = month.onchange = render;
  render();
})();
