'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('public/app.js','utf8');
function loadFieldMap(intl=Intl) {
  const window={};
  vm.runInNewContext(fs.readFileSync('public/field-map.js','utf8'), {window, Intl:intl});
  return window.FieldMap;
}
test('notable admission keeps Michigan dated records and distinguishes invalid batch from empty results',()=>{
 const admit=loadFieldMap().admitNotable,now=Date.parse('2026-11-28T14:00:00Z');
 const record={speciesCode:'snoowl1',comName:'Snowy Owl',subnational2Code:'US-MI-017',obsDt:'2026-11-27 09:00',obsValid:true};
 const packet={region:'US-MI',back:7,sightings:[record]};
 const localeVariant=loadFieldMap({DateTimeFormat:function(){return {format:()=>'11/28/2026',formatToParts:()=>[{type:'month',value:'11'},{type:'day',value:'28'},{type:'year',value:'2026'}]};}}).admitNotable;
 assert.equal(localeVariant(packet,now).length,1);
 assert.equal(localeVariant({...packet,sightings:[{...record,obsDt:'2020-01-01'}]},now),null);
 const brokenCalendar=loadFieldMap({DateTimeFormat:function(){return {formatToParts:()=>[]};}}).admitNotable;
 assert.equal(brokenCalendar(packet,now),null);
 assert.equal(admit(packet,now).length,1);
 assert.equal(admit({...packet,sightings:[]},now).length,0);
 for(const bad of [{...record,obsDt:'2020-01-01'},{...record,obsDt:'2026-11-29 09:00'},{...record,obsDt:'2026-11-31'},{...record,obsDt:null},{...record,subnational2Code:'US-OH-001'},{...record,obsValid:false}]){
  assert.equal(admit({...packet,sightings:[bad]},now),null);
  assert.equal(admit({...packet,sightings:[bad,record]},now).length,1);
 }
 assert.equal(admit({...packet,region:'US-OH'},now),null);assert.equal(admit({...packet,back:14},now),null);
 assert.match(js,/if\(!r\.ok\)throw Error\('Notable source unavailable'\)/);
 assert.match(js,/notableState='unavailable';renderNotableState\(\)/);
 assert.match(js,/if\(notableState!=='ready'\)/);
});

test('screens agree on shared locations and redact personal observations before serialization', () => {
  // The CI job runs without installed dependencies or service credentials.
  const module = { exports: {} };
  vm.runInNewContext(fs.readFileSync('lib/ebird.js','utf8'), {
    module, require: () => ({}), process: {env:{}}
  });
  const { reportRows } = module.exports;
  const { mappable, admitNotable } = loadFieldMap();
  const sample = {speciesCode:'baleag',comName:'Bald Eagle',subnational2Code:'US-MI-017',
    obsValid:true, locationPrivate:false, obsDt:'2026-11-27', lat:43.5,lng:-83.9, locName:'Marsh',locId:'L10'};
  const privateRow = {...sample, locationPrivate:true, locName:'Hidden', locId:'L100',subId:'abc',
    loc:{name:'Hidden',lat:sample.lat,lng:sample.lng},userDisplayName:'Observer'};
  const rows = reportRows([privateRow, sample, {...sample,obsValid:false}, {...sample,obsValid:undefined}]);
  assert.equal(rows.length,2);
  assert(!JSON.stringify(rows[0]).match(/Hidden|abc|L100|Observer|43\.5|-83\.9/));
  assert(!mappable(rows[0]));
  assert(mappable(rows[1]));
  for (const change of [{obsValid:false},{locationPrivate:undefined},{locationPrivate:true},
      {locId:null},{lat:0},{lng:NaN}]) assert(!mappable({...sample,...change}));
  assert.equal(reportRows([]).length,0);
  assert.throws(()=>reportRows([{...sample,obsValid:false}]));
  const packet = {region:'US-MI',back:7,sightings:[...rows,{...sample,obsDt:'2026-11-21'}]};
  assert.equal(admitNotable(packet,Date.parse('2026-11-28T14:00:00Z')).filter(mappable).length,1);
  for (const file of ['index','predictions','county','species']) {
    const html=fs.readFileSync('public/'+file+'.html','utf8');
    assert.match(html,/src="\/field-map\.js"/);
    assert.doesNotMatch(html,/basemaps\.cartocdn/);
  }
  assert.match(fs.readFileSync('public/predictions.html','utf8'),/rows\.filter\(FieldMap\.mappable\)/);
  assert.match(fs.readFileSync('public/trip.js','utf8'),/FieldMap\.tiles\(map\)/);
});

test('shared pins date each bird by Detroit calendar day and reject impossible reports', () => {
  const { observation, inWindow, stamp } = loadFieldMap();
  const now = Date.parse('2026-12-16T12:46:55Z');
  assert.equal(observation('2026-12-16',now).label,'Seen Dec 16 · Today');
  assert.equal(observation('2026-12-15 07:00',now).label,'Seen Dec 15 · Yesterday');
  assert.equal(observation('2026-12-13T14:00:00',now).label,'Seen Dec 13 · 3 days ago');
  assert.match(stamp('2026-12-03',now),/datetime="2026-12-03" data-age="older">Seen Dec 3 · 13 days ago/);
  for (const dt of [null, undefined, '', '2026-02-30', '2026-12-17', '2026-12-14 24:00','2026-12-15 BAD']) {
    assert.equal(observation(dt,now),null);
    assert.match(stamp(dt,now),/Date unavailable/);
    assert.equal(inWindow(dt,14,now),false);
  }
  for (const days of [7,14,30]) {
    const date = n => new Date(now-n*86400000).toISOString().slice(0,10);
    assert.equal(inWindow(date(days-1),days,now),true);
    assert.equal(inWindow(date(days),days,now),false);
  }
  assert.equal(observation('2026-12-15',Date.parse('2026-12-16T04:59:59Z')).age,0);
  assert.equal(observation('2026-12-15',Date.parse('2026-12-16T05:00:00Z')).age,1);
  assert.equal(observation('2026-03-08',Date.parse('2026-03-09T04:00:00Z')).age,1);
  assert.equal(observation('2026-11-01',Date.parse('2026-11-02T04:59:59Z')).age,0);
  assert.equal(observation('2026-12-31',Date.parse('2027-01-01T05:00:00Z')).date,'Dec 31, 2026');
});

test('snapshot warning uses the time of the report packet independently of observation age', () => {
  const {snapshot} = loadFieldMap();
  const now = Date.parse('2026-12-16T13:00:00Z');
  assert.doesNotMatch(snapshot('2026-12-16T12:00:01Z',now),/Refresh/);
  assert.match(snapshot('2026-12-16T12:00:00.000Z',now),/Dec 16.*7:00 AM EST.*Refresh/);
  for (const dt of [null, '', '2026-02-30T10:00:00Z','2026-12-16','2026-12-17T12:00:00Z']) {
    assert.match(snapshot(dt,now),/unavailable/);
  }
});
