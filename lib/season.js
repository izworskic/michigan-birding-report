'use strict';
// Three fixed historical samples. Do not infer arrival dates or absence
// from a missing record or a day with no submitted checklists.
async function history(req, res, historic, recent, now = new Date()) {
  const county = String(req.query.county || ''),
    month = Number(req.query.month);
  if (
    !/^\d{3}$/.test(county) ||
    +county > 165 ||
    +county % 2 !== 1 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  )
    return res.status(400).json({ error: 'Invalid county or month' });
  const region = 'US-MI-' + county;
  const today = now.toLocaleDateString('sv-SE', { timeZone: 'America/Detroit' });
  const years = [1, 2, 3].map((n) => Number(today.slice(0, 4)) - n);
  const results = await Promise.allSettled([
    recent(region, { back: 7, maxResults: 300 }),
    ...years.map((year) => historic(region, year, month, 15)),
  ]);
  const days = results.map((r, i) => {
    const date = i ? years[i - 1] + '-' + String(month).padStart(2, '0') + '-15' : today;
    if (!Array.isArray(r.value)) return { date, birds: null };
    const birds = new Set();
    for (const o of r.value) {
      const day = String(o?.obsDt || '').slice(0, 10);
      const age = (Date.parse(date) - Date.parse(day)) / 86400000;
      if (
        !Number.isInteger(age) ||
        age < 0 ||
        age > (i ? 0 : 6) ||
        new Date(day).toISOString().slice(0, 10) !== day ||
        o.obsValid === false ||
        (o.subnational2Code && o.subnational2Code !== region) ||
        !/^[a-z0-9]{2,20}$/.test(o.speciesCode)
      )
        continue;
      birds.add(o.speciesCode);
    }
    return { date, birds: [...birds] };
  });
  if (days.every((d) => !d.birds)) return res.status(503).json({ error: 'Reports unavailable' });
  res.setHeader('Cache-Control', 'public, s-maxage=900');
  return res.json({ days });
}
module.exports = { history };
