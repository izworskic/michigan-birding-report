'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const js=fs.readFileSync('public/app.js','utf8');
test('notable admission keeps Michigan dated records and distinguishes invalid batch from empty results',()=>{
 const fn=js.match(/function admitNotable\(packet,now=Date\.now\(\)\)\{[\s\S]*?\n  \}/)?.[0];assert.ok(fn);
 const admit=vm.runInNewContext('('+fn+')'),now=Date.parse('2026-11-28T14:00:00Z');
 const record={speciesCode:'snoowl1',comName:'Snowy Owl',subnational2Code:'US-MI-017',obsDt:'2026-11-27 09:00',obsValid:true};
 const packet={region:'US-MI',back:7,sightings:[record]};
 const localeVariant=vm.runInNewContext('('+fn+')',{Intl:{DateTimeFormat:function(){return {format:()=>'11/28/2026',formatToParts:()=>[{type:'month',value:'11'},{type:'day',value:'28'},{type:'year',value:'2026'}]};}}});
 assert.equal(localeVariant(packet,now).length,1);
 assert.equal(localeVariant({...packet,sightings:[{...record,obsDt:'2020-01-01'}]},now),null);
 const brokenCalendar=vm.runInNewContext('('+fn+')',{Intl:{DateTimeFormat:function(){return {formatToParts:()=>[]};}}});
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
