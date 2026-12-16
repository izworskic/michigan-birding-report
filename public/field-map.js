(() => {
  'use strict';
  // eBird observation dates are local civil dates, not the API response time.
  function admitNotable(packet,now=Date.now()){
    if(packet?.region!=='US-MI'||packet.back!==7||!Array.isArray(packet.sightings))return null;
    const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Detroit',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(now)).filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
    const base=Date.parse(parts.year+'-'+parts.month+'-'+parts.day+'T00:00:00Z');
    if(!Number.isFinite(base))return null;
    const sightings=packet.sightings.filter(s=>{
      if(!s||typeof s.obsDt!=='string'||!(/^\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?$/.test(s.obsDt)))return false;
      const d=s.obsDt.slice(0,10),at=Date.parse(d+'T00:00:00Z');
      if(!Number.isFinite(at)||new Date(at).toISOString().slice(0,10)!==d||at>base||base-at>=7*86400000)return false;
      return typeof s.speciesCode==='string'&&/^[a-z0-9-]+$/i.test(s.speciesCode)&&typeof s.comName==='string'&&s.comName.trim()&&
        typeof s.subnational2Code==='string'&&/^US-MI-\d{3}$/.test(s.subnational2Code)&&s.obsValid===true;
    });
    // An all-invalid source batch is not evidence of zero sightings.
    if(packet.sightings.length&&!sightings.length)return null;
    return sightings;
  }

  function mappable(s) {
    return typeof s.locName === 'string' && s.locName.trim().length > 0 && s.locationPrivate === false && s.obsValid === true && /^L[0-9]+$/.test(s.locId) &&
      Number.isFinite(s.lat) && Number.isFinite(s.lng) && s.lat >= 41 && s.lat <= 49 && s.lng >= -91 && s.lng <= -82;
  }
  function tiles(map, fallback) {
    const layer = L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png?key=cb1_2y8f_1_1ee5e3a872c91d0ebf5d7b88', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 16
    });
    let loaded = false;
    function hide() {
      const root = map.getContainer();
      root.hidden = true;
      fallback?.();
    }
    layer.on('loading', () => { loaded = false; });
    layer.on('tileload', () => { loaded = true; });
    layer.on('load', () => { if (!loaded) hide(); });
    layer.addTo(map);
  }
  function dateLabel(dt) {
    return new Date(dt.slice(0,10)+'T12:00Z').toLocaleDateString('en-US', {month:'short', day:'numeric', timeZone:'UTC'});
  }
  function pin(map, row) {
    const link = document.createElement('a');
    link.href = '/species/' + encodeURIComponent(row.speciesCode);
    link.textContent = row.comName + ' →';
    const popup = document.createElement('div');
    popup.append(link, document.createElement('br'), row.locName, ' · ', dateLabel(row.obsDt));
    const icon = L.divIcon({className:'report-pin',iconSize:[44,44],html:'<span></span>'});
    return L.marker([row.lat,row.lng],{icon,title: row.comName + ' at ' + row.locName + ', ' + dateLabel(row.obsDt)})
      .bindPopup(popup).addTo(map);
  }
  window.FieldMap = { admitNotable, mappable, tiles, dateLabel, pin };
})();
