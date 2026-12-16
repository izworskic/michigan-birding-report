'use strict';
// Rank a sample of recent public hotspot records. The geo endpoint generally
// returns the latest record per species, not every checklist at each stop.
const rad = Math.PI / 180;
const earth = 6371.0088;
const dayMs = 86400000;
const calendar = (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'America/Detroit' });

function km(a, b) {
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * earth * Math.asin(Math.sqrt(h));
}
function circles(origin, miles) {
  // eBird limits a query to 50 km. A central disk and six overlapping
  // disks cover 60 mi. Clip to the original radius after de-duplication.
  if (miles < 60) return [{ ...origin, dist: Math.ceil(miles * 1.609344) }];
  const disks = [{ ...origin, dist: 50 }];
  const angle = 83.5 / earth,
    phi = origin.lat * rad;
  for (let i = 0; i < 6; i++) {
    const bearing = (i * Math.PI) / 3;
    const lat = Math.asin(
      Math.sin(phi) * Math.cos(angle) + Math.cos(phi) * Math.sin(angle) * Math.cos(bearing),
    );
    const delta = Math.atan2(
      Math.sin(bearing) * Math.sin(angle) * Math.cos(phi),
      Math.cos(angle) - Math.sin(phi) * Math.sin(lat),
    );
    disks.push({ lat: +(lat / rad).toFixed(4), lng: +(origin.lng + delta / rad).toFixed(4), dist: 50 });
  }
  return disks;
}
const groups = {
  water:
    /duck|merganser|goose|geese|swan|mallard|teal|pintail|scoter|scaup|eider|bufflehead|goldeneye|redhead|canvasback|wigeon|gadwall|shoveler|brant/i,
  raptor: /eagle|hawk|owl|falcon|kestrel|merlin|harrier|osprey|vulture|kite/i,
  song: /warbler|sparrow|finch|thrush|robin|bluebird|chickadee|titmouse|nuthatch|oriole|cardinal|waxwing|jay|crow|raven|blackbird|wren|kinglet|bunting|vireo|swallow|tanager|grosbeak|redpoll|grackle|siskin|starling|meadowlark|catbird|crossbill|mockingbird|lark|junco|towhee|bobolink|creeper|shrike|gnatcatcher|pipit|longspur|thrasher|martin|cowbird|chat\b/i,
};
function rank(rows, { origin, miles, group, code, name }, now = Date.now()) {
  const today = Date.parse(calendar(now)),
    places = new Map();
  for (const o of rows) {
    if (
      !o ||
      o.locationPrivate ||
      o.obsValid === false ||
      !/^L\d+$/.test(o.locId) ||
      !o.locName ||
      !o.comName ||
      !/^[a-z0-9]+$/.test(o.speciesCode) ||
      !Number.isFinite(o.lat) ||
      !Number.isFinite(o.lng)
    )
      continue;
    const date = String(o.obsDt || '').slice(0, 10);
    const age = (today - Date.parse(date)) / dayMs;
    if (!Number.isInteger(age) || age < 0 || age > 6 || new Date(date).toISOString().slice(0, 10) !== date)
      continue;
    const distance = km(origin, o) / 1.609344;
    if (
      distance > miles ||
      (code && code !== o.speciesCode) ||
      (name && !o.comName.toLowerCase().includes(name)) ||
      (Object.hasOwn(groups, group) && !groups[group].test(o.comName))
    )
      continue;
    if (!places.has(o.locId))
      places.set(o.locId, {
        id: o.locId,
        name: o.locName,
        lat: o.lat,
        lng: o.lng,
        distance: +distance.toFixed(1),
        birds: new Map(),
      });
    const byCode = places.get(o.locId).birds;
    if (!byCode.has(o.speciesCode) || byCode.get(o.speciesCode).age > age)
      byCode.set(o.speciesCode, { code: o.speciesCode, name: o.comName, date, age });
  }
  return Array.from(places.values(), (p) => {
    const birds = [...p.birds.values()].sort((a, b) => a.age - b.age || a.name.localeCompare(b.name));
    return { ...p, birds, age: birds[0].age, count: birds.length };
  })
    .sort((a, b) => a.age - b.age || b.count - a.count || a.distance - b.distance || a.id.localeCompare(b.id))
    .slice(0, 8);
}
async function records(disk, code, notable) {
  if (!process.env.EBIRD_API_KEY) throw Error('Reports unavailable');
  const params = new URLSearchParams({ ...disk, back: 7, maxResults: 500, hotspot: 'true' });
  // Only confirmed public hotspot IDs are eligible for the notable view.
  if (notable) params.set('detail', 'full');
  else if (!code) params.set('cat', 'species');
  const base = 'https://api.ebird.org/v2/data/obs/geo/recent';
  const url = base + (notable ? '/notable' : code ? '/' + code : '') + '?' + params;
  const result = await fetch(url, {
    headers: { 'X-eBirdApiToken': process.env.EBIRD_API_KEY },
    signal: AbortSignal.timeout(7400),
  });
  if (!result.ok) throw Error('Reports unavailable');
  const rows = await result.json();
  if (!Array.isArray(rows)) throw Error('Invalid reports');
  return rows;
}
// NOAA General Solar Position Calculations, UTC form.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
// NWS period labels can include pre-dawn hours. Keep only complete viewing
// intervals with the sun's center above the geometric horizon at both ends.
function aboveHorizon(timestamp, lat, lng) {
  const instant = new Date(timestamp);
  const year = instant.getUTCFullYear();
  const jan = Date.UTC(year, 0, 1);
  const gamma = (2 * Math.PI * (instant - jan - dayMs / 2)) / (Date.UTC(year + 1, 0, 1) - jan);
  const { cos, sin } = Math;
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * cos(gamma) -
      0.032077 * sin(gamma) -
      0.014615 * cos(2 * gamma) -
      0.040849 * sin(2 * gamma));
  const declination =
    0.006918 -
    0.399912 * cos(gamma) +
    0.070257 * sin(gamma) -
    0.006758 * cos(2 * gamma) +
    0.000907 * sin(2 * gamma) -
    0.002697 * cos(3 * gamma) +
    0.00148 * sin(3 * gamma);
  const minutes = instant.getUTCHours() * 60 + instant.getUTCMinutes() + equation + 4 * lng;
  const angle = (minutes / 4 - 180) * rad;
  return sin(lat * rad) * sin(declination) + cos(lat * rad) * cos(declination) * cos(angle) > 0;
}
async function getWeather(lat, lng) {
  const read = async (url) => {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'MichiganBirdingReport/1.0 (michiganbirdingreport.com)' },
      signal: AbortSignal.timeout(3600),
    });
    if (!res.ok) throw Error('No forecast');
    return (await res.json()).properties;
  };
  const point = await read('https://api.weather.gov/points/' + lat + ',' + lng);
  if (!/^https:\/\/api\.weather\.gov\/gridpoints\//.test(point.forecastHourly))
    throw Error('Unknown forecast grid');
  const forecast = await read(point.forecastHourly);
  const updated = Date.parse(forecast.updateTime || forecast.generatedAt);
  if (!Number.isFinite(updated) || Math.abs(Date.now() - updated) > dayMs) throw Error('Forecast stale');
  return forecast.periods
    .filter(
      (p) =>
        Date.parse(p.endTime) > Date.now() &&
        aboveHorizon(p.startTime, lat, lng) &&
        aboveHorizon(p.endTime, lat, lng),
    )
    .map((p) => ({
      time: p.startTime,
      end: p.endTime,
      wind: p.windSpeed,
      rain: p.probabilityOfPrecipitation?.value,
      sky: p.shortForecast,
    }));
}
async function outing(req, res) {
  const q = req.query,
    origin = { lat: Number(q.lat), lng: Number(q.lng) };
  const miles = Number(q.miles),
    group = String(q.group || 'any'),
    code = String(q.bird || '');
  const name = String(q.target || '')
    .toLowerCase()
    .trim()
    .slice(0, 90);
  if (
    !(origin.lat >= 41 && origin.lat <= 49 && origin.lng >= -91 && origin.lng <= -82) ||
    ![15, 30, 60].includes(miles) ||
    !['any', 'water', 'song', 'raptor', 'notable'].includes(group) ||
    !/^[a-z0-9]{0,20}$/.test(code)
  )
    return res.status(400).json({ error: 'Choose a Michigan starting point.' });
  try {
    res.setHeader('Cache-Control', 'public, s-maxage=900');
    if (q.mode === 'weather') return res.json({ hours: await getWeather(origin.lat, origin.lng) });
    const batch = await Promise.allSettled(
      circles(origin, miles).map((d) => records(d, code, group === 'notable')),
    );
    const good = batch.filter((r) => r.status === 'fulfilled');
    if (!good.length) throw Error('No coverage');
    const stops = rank(
      good.flatMap((r) => r.value),
      { origin, miles, group, code, name },
    );
    return res.json({ stops, updated: new Date().toISOString(), partial: good.length !== batch.length, day: calendar(Date.now()) });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'Data unavailable' });
  }
}
module.exports = { outing, rank, circles, km, aboveHorizon };
