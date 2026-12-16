(function(){
  'use strict';

  // -- Owned-domain network measurement --
  function installOwnedNetworkMeasurement(){
    window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments);};
    if(!document.querySelector('script[src="/_vercel/insights/script.js"]')){
      const s=document.createElement('script');
      s.defer=true;
      s.src='/_vercel/insights/script.js';
      document.head.appendChild(s);
    }
    const owned={
      'chrisizworski.com':'chris-home',
      'michigantroutreport.com':'trout-report',
      'greatlakeslevels.org':'great-lakes-levels',
      'freighterviewfarms.com':'freighter-view-farms'
    };
    const links=[...document.querySelectorAll('.footer a')].filter(a=>{
      try{return Boolean(owned[new URL(a.href,location.href).hostname]);}catch{return false;}
    });
    const destinations=[];
    links.forEach(a=>{
      const host=new URL(a.href,location.href).hostname;
      const destination=owned[host];
      a.dataset.ownedNetworkDestination=destination;
      if(!destinations.includes(destination)) destinations.push(destination);
    });
    if(destinations.length){
      window.va('event',{name:'Network Amplification Exposure',data:{source:'birding',surface:'owned-domain-footer',destinations:destinations.join(',')}});
    }
    document.addEventListener('click',e=>{
      const a=e.target.closest('[data-owned-network-destination]');
      if(!a)return;
      window.va('event',{name:'Contextual Tool Handoff',data:{source:'birding',destination:a.dataset.ownedNetworkDestination,surface:'owned-domain-footer'}});
    });
  }

  const el = id => document.getElementById(id);
  const safe = x => String(x ?? '').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const {admitNotable, mappable, stamp} = FieldMap;
  const specUrl = row => '/species/' + encodeURIComponent(row.speciesCode);
  const countyId = row => row.subnational2Code.slice(-3);
  const county = row => window.miCounties?.[countyId(row)]?.name;
  const photo = row => window.BirdPhotos?.slot(row) || '';

  // Keep the four primary tasks adjacent to the report, even on narrow screens.
  el('nextSteps').innerHTML = `
    <nav class="bird-intent-grid" aria-label="Choose what you want to do">
      <a class="bird-intent" href="/counties" data-bird-intent="near-me"><strong>Birds near me</strong><span>See your county’s reports</span></a>
      <a class="bird-intent" href="/predictions" data-bird-intent="today"><strong>Where should I bird today?</strong><span>Compare stops and weather</span></a>
      <a class="bird-intent" href="/migration" data-bird-intent="migration"><strong>Track migration</strong><span>Check tonight’s conditions</span></a>
      <a class="bird-intent" href="/species" data-bird-intent="species"><strong>Find a bird</strong><span>See photos and field marks</span></a>
    </nav>`;
  document.querySelectorAll('.site-bar nav a').forEach(a=>{
    if(a.getAttribute('href')==='/predictions') a.textContent='Today';
  });
  const trip = document.querySelector('.ql[href="/predictions"]');
  trip.querySelector('h3').textContent='Where Should I Bird Today?';
  trip.querySelector('p').textContent='Compare recent reports, daylight hours and local forecasts.';

  el('find').addEventListener('submit', event => {
    event.preventDefault();
    const text = el('search').value.trim().replace(/\s+/g,' ');
    if (!text) return;
    const match = [...el('bird-names').options].find(o => o.value.toLowerCase() === text.toLowerCase());
    const sighting = all.find(o => o.comName.toLowerCase() === text.toLowerCase());
    const code = match?.dataset.code || sighting?.speciesCode;
    location.href = code ? '/species/'+encodeURIComponent(code) : '/predictions?target='+encodeURIComponent(text);
  });

  // This is a regional report. Never imply it describes the selected peninsula.
  fetch('/api/predict?mode=forecast&region=saginaw-bay')
    .then(r=>r.ok ? r.json() : null)
    .then(d=>{
      if (!d?.weather) return;
      const {temp,wind,forecast} = d.weather;
      el('cond').textContent = `Saginaw Bay · ${temp}°F · ${wind} · ${forecast}`;
      el('cond').hidden = false;
    }).catch(()=>{});

  // -- Regions --
  const UP='003,013,033,041,043,053,061,071,083,095,097,103,109,131,153'.split(',');
  const NLP='001,007,009,019,029,031,039,047,055,069,079,085,089,101,107,113,119,129,135,137,141,143,157,165'.split(',');
  const RM={};
  UP.forEach(c=>RM['US-MI-'+c]='UP');
  NLP.forEach(c=>RM['US-MI-'+c]='NLP');
  function regionOf(c){return RM[c]||(c?.startsWith('US-MI-')?'SLP':'US-MI');}

  let region='US-MI', all=[], map, markers=[], notableState='loading';
  let failed = false;
  function withoutMap() {
    failed = true;
    el('map').hidden = true;
    el('mapCount').textContent = 'Map unavailable. See the report list below.';
  }
  function plotMap(rows) {
    if (failed || !window.L) return withoutMap();
    try {
      markers.forEach(m => map.removeLayer(m));
      markers = [];
      el('map').hidden = rows.length === 0;
      if (!rows.length) {
        el('mapCount').textContent = 'No shared locations to map.';
        return;
      }
      if (!map) {
        map = L.map('map',{scrollWheelZoom:false});
        FieldMap.tiles(map, withoutMap);
      }
      map.invalidateSize();
      markers = rows.map(s => {
        const marker = FieldMap.pin(map,s);
        marker.row = s;
        marker.on('popupopen', () => showLead(s));
        return marker;
      });
      map.fitBounds(rows.map(s=>[s.lat,s.lng]),{padding:[30,30],maxZoom:9,animate:false});
      highlight(rows[0]);
      el('mapCount').textContent = rows.length + (rows.length === 1 ? ' report' : ' reports') + ' mapped · Shared locations only';
    } catch { withoutMap(); }
  }

  function highlight(row) {
    for (const m of markers) m.getElement()?.classList.toggle('featured', m.row === row);
  }
  function showLead(first) {
    const lead = el('lead');
    const id = countyId(first);
    const local = county(first);
    const plan = new URLSearchParams({bird:first.speciesCode, target:first.comName});
    if (local) plan.set('county',id);
    lead.innerHTML = `<div class="lead-text">
      <div class="overline">Notable sightings · Past 7 days</div>
      <h2><a href="${specUrl(first)}">${safe(first.comName)}</a></h2>
      <p class="where">${safe(first.locName.replaceAll('--',' · '))}</p>
      <p class="when">${local ? '<a href="/county/'+id+'">'+safe(local)+' County</a> · ':''}${stamp(first.obsDt)}</p>
      <a class="lead-county" href="/counties">Choose your county →</a></div>
      <div class="lead-photo">${photo(first)}</div>
      <div class="actions">
        <a class="plan" href="/predictions?${safe(plan.toString())}">Plan a trip</a>
        <a href="${specUrl(first)}">Bird profile →</a>
      </div>`;
    window.BirdPhotos?.hydrate(lead);
    highlight(first);
  }
  function renderNotableState(){
    const lead = el('lead');
    const feed = el('feed');
    if(notableState!=='ready'){
      el('map').hidden=true;
      el('mapCount').textContent='Map unavailable';
      lead.innerHTML='<h2>Reports unavailable</h2><p>We couldn’t check this week’s data.</p><a href="/">Retry reports →</a>';
      feed.textContent='You can still browse the Michigan field guide.';
      return;
    }
    const list = all.filter(s=>region==='US-MI'||regionOf(s.subnational2Code)===region);
    const places = list.filter(mappable);
    const first = places[0];
    const area = el('filters').querySelector('.active').textContent;
    el('feedTitle').textContent = 'Past 7 days · ' + area;
    if (first) {
      showLead(first);
    } else {
      lead.innerHTML = '<div class="lead-text"><h2>'+ (list.length ? 'Locations withheld' : 'No notable reports in this sample') +'</h2><p>Try a county for a wider list of recent birds.</p><a href="/counties">Choose a county →</a></div>';
    }
    feed.innerHTML = list.map(s=>`<article class="f-card">
      ${photo(s)}
      <div class="f-body">
        <a class="bird-species-link" href="${specUrl(s)}">${safe(s.comName)}</a>
        <div class="f-loc">${mappable(s)?safe(s.locName):'Location withheld'}</div>
        <div class="f-when">${stamp(s.obsDt)}${s.howMany?' · '+safe(s.howMany)+' reported':''}</div>
        ${county(s)?'<a class="county-link" href="/county/'+countyId(s)+'">'+safe(county(s))+' County →</a>':''}
      </div></article>`).join('') || 'No reports returned for this area. Birds may still be present.';
    if (window.BirdPhotos) window.BirdPhotos.hydrate(feed);
    plotMap(places);
  }

  // -- Load --
  el('lead').textContent = 'Checking seven days of eBird reports…';
  fetch('/api/notable?region=US-MI&back=7',{signal:AbortSignal.timeout(10000)})
    .then(r=>{if(!r.ok)throw Error('Notable source unavailable');return r.json();})
    .then(d=>{
      const accepted=admitNotable(d);
      if(accepted===null)throw Error('Notable source scope or observations unverified');
      FieldMap.note(el('notable-snapshot'),d.updated);
      all=accepted.sort((a,b)=>b.obsDt.localeCompare(a.obsDt));notableState='ready';renderNotableState();
    })
    .catch(()=>{
      all=[];notableState='unavailable';renderNotableState();
    });

  // -- Filters --
  document.querySelectorAll('.filter-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.filter-btn').forEach(b=>{
        b.classList.toggle('active',b===btn);
        b.setAttribute('aria-pressed',String(b===btn));
      });
      region=btn.dataset.r;
      renderNotableState();
    });
  });

  // -- County footer --
  const counties={'017':'Bay','145':'Saginaw','069':'Iosco','063':'Huron','011':'Arenac','111':'Midland','157':'Tuscola','081':'Kent','161':'Washtenaw','163':'Wayne','125':'Oakland','099':'Macomb','049':'Genesee','077':'Kalamazoo','139':'Ottawa','065':'Ingham','115':'Monroe','021':'Berrien','033':'Chippewa','103':'Marquette','055':'Grand Traverse','089':'Leelanau','121':'Muskegon','047':'Emmet'};
  const cf=document.getElementById('cfooter');
  if(cf) cf.innerHTML=Object.entries(counties).map(([f,n])=>`<a href="/county/${f}">${n}</a>`).join('');

  installOwnedNetworkMeasurement();
})();