const {test} = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const engine = require('../venue-engine.js');
const data = require('../venue-data.js');
const settings = {city:'Colombo',year:2027,guests:200,budget:3000000,reserve:100000,date:'',allowSpecialDays:false};
function platform({blocked=false, pathname='/serandib-preview/venues.html', storage=new Map()}={}) {
  const context = {window:{},document:{querySelector:()=>null,getElementById:()=>null},location:{href:'https://example.test'+pathname},URL,URLSearchParams,TextEncoder,TextDecoder,btoa,atob,
    localStorage:{getItem:k=>{if(blocked)throw Error('blocked');return storage.get(k)??null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');storage.set(k,v);},removeItem:k=>storage.delete(k)}};
  vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../platform.js'),'utf8'),context);
  return context.window.Serandib;
}
test('share links round-trip Unicode, contain preferences only and retain project path',()=>{
 const app=platform(), input={v:1,ids:['kingsbury-bronze'],settings:{...settings,city:'කොළඹ',contact:'private@example.test'},contact:'private'};
 const link=app.shortlistURL(input);assert.equal(new URL(link).pathname,'/serandib-preview/shortlist.html');
 const decoded=app.decode(new URLSearchParams(new URL(link).hash.slice(1)).get('list'));
 assert.equal(decoded.settings.city,'කොළඹ');assert.equal(decoded.settings.contact,undefined);assert.equal(decoded.contact,undefined);
});
test('malformed, oversized, invalid-date and excessive-selection links are rejected',()=>{
 const app=platform();for(const token of ['bad!','a'.repeat(7000),'e30'])assert.throws(()=>app.decode(token));
 for(const changes of [{date:'2027-02-30'},{guests:0},{budget:-1},{reserve:4000000},{year:NaN}])assert.throws(()=>app.encode({v:1,ids:['test'],settings:{...settings,...changes}}));
 assert.throws(()=>app.encode({v:1,ids:['a','b','c','d'],settings}));
});
test('saved lists deduplicate, cap at 30 and survive a new page instance',()=>{
 const storage=new Map(),app=platform({storage});
 for(let i=0;i<35;i++)app.saveShortlist({v:1,ids:['p'+i],settings});
 app.saveShortlist({v:1,ids:['p34'],settings});assert.equal(app.savedLists().length,30);
 assert.equal(platform({storage,pathname:'/serandib-preview/shortlist.html'}).savedLists().length,30);
 assert.equal(platform({storage,pathname:'/other/shortlist.html'}).savedLists().length,0);
});
test('blocked storage still generates a shareable shortlist',()=>{
 const app=platform({blocked:true}),result=app.saveShortlist({v:1,ids:['venue__test'],settings});
 assert.equal(result.persisted,false);assert.match(result.url,/#list=/);assert.equal(app.savedLists().length,0);
});
test('price calculation includes service, mandatory fees and reserve',()=>{
 const row=engine.estimate({name:'Test',checkedAt:'2026-10-02'}, {kind:'perPerson',rate:1000,servicePercent:10,fixedFees:5000,priceYear:2027},{...settings,today:'2026-10-04'});
 assert.equal(row.subtotal,225000);assert.equal(row.planningTotal,325000);assert.equal(row.status,'potential');
});
test('unpriced venues and unavailable guest tiers never become zero-price matches',()=>{
 for(const p of [{kind:'quote'},{kind:'guestTiers',tiers:{100:100000}}]){
 const row=engine.estimate({checkedAt:'2026-10-02'},p,{...settings,today:'2026-10-04'});
 assert.equal(row.subtotal,null);assert.equal(row.status,'quote');
 }
 assert.equal(platform().money(null),'Quote required');
});
test('expired, stale and wrong-year prices require a quote',()=>{
 for(const [v,p] of [[{checkedAt:'2025-01-01'},{}],[{checkedAt:'2026-10-02'},{priceYear:2025}],[{checkedAt:'2026-10-02'},{validUntil:'2026-01-01'}]]){
 assert.equal(engine.estimate(v,{kind:'perPerson',rate:1000,...p},{...settings,today:'2026-10-04'}).status,'quote');
 }
});
test('years are bounded and invalid search dates/guest counts fail',()=>{
 for(const year of [2023,2026,2031])assert.throws(()=>engine.validate({...settings,year}));
 assert.throws(()=>engine.validate({...settings,date:'2027-02-30',today:'2026-01-01'}));
 assert.throws(()=>engine.validate({...settings,guests:1.5}));
});
test('directory IDs are stable-safe and unique; package sources use HTTPS',()=>{
 const ids=new Set();
 for(const v of data.venues){
 assert.match(v.id,/^[a-zA-Z0-9_-]+$/);assert.ok(!ids.has('venue__'+v.id));ids.add('venue__'+v.id);assert.match(v.source,/^https:\/\//);
 for(const p of v.packages){assert.match(p.id,/^[a-zA-Z0-9_-]+$/);assert.ok(!ids.has(p.id));ids.add(p.id);assert.match(p.source||v.source,/^https:\/\//);}
 }
});
test('dated hotel prices are isolated by year, including shortlists',()=>{
 for(const [year,total] of [[2027,6],[2028,0],[2029,0],[2030,0]]){
  const input={...settings,city:'All Sri Lanka',today:'2026-12-13',year};
  const r=engine.search(data,input);
  const rows=[...r.matching,...r.over,...r.unconfirmed];
  assert.equal(rows.length,total);
  if(year>2027)assert.equal(r.matching.length+r.over.length,0);
  assert.equal(platform().decode(platform().encode({v:1,ids:['test'],settings:input})).settings.year,year);
 }
 const hotel=data.venues.find(v=>v.id==='radisson');
 const input={...settings,year:2027,today:'2026-12-13'};
 assert.equal(engine.estimate(hotel,hotel.packages[0],{...input,date:'2027-12-30'}).subtotal,2156000);
 assert.equal(engine.estimate(hotel,hotel.packages[0],{...input,date:'2027-12-31'}).subtotal,null);
 assert.equal(engine.covers({validUntil:'2027-01-01'},input),false);
 assert.equal(engine.covers({rate:1234},input),false);
});
test('all listed prices have dated primary sources, with no guessed guest tiers',()=>{
 for(const v of data.venues)for(const p of v.packages){
  assert.ok(p.priceYear || (p.validFrom && p.validUntil));
  assert.ok(!p.requiresYearConfirmation);
  assert.equal(v.checkedAt,'2026-12-13');
  assert.ok(['www.radissonhotels.com','gallefacehotel.com'].includes(new URL(p.source||v.source).hostname));
  if(p.kind==='guestTiers')assert.equal(engine.estimate(v,p,{...settings,guests:151}).subtotal,null);
 }
});
test('2027 hotel rates and 150-person subtotals agree with the reviewed sources',()=>{
 const expected={
  'Amethyst':[9800,1617000], 'Emerald':[11800,1947000], 'Diamond':[14300,2359500],
  'Heritage Celebration':[14900,2235000], 'Imperial Journey':[16900,2535000], 'Empress Experience':[20900,3135000]
 };
 const actual={};
 for(const v of data.venues)for(const p of v.packages){
  const input={...settings,guests:150,today:'2026-12-13'};
  actual[p.name]=[p.rate,engine.estimate(v,p,input).subtotal];
  for(const year of [2028,2029,2030])assert.equal(engine.estimate(v,p,{...input,year}).subtotal,null);
 }
 assert.deepEqual(actual,expected);
});
test('each province and district has an isolated result set, including coverage gaps',()=>{
 const districts=Object.values(data.regions).flat();
 assert.equal(Object.keys(data.regions).length,9);
 assert.equal(new Set(districts).size,25);
 const found=[];
 for(const [province,area] of Object.entries(data.regions)){
  for(const district of area){
   const input={...settings,city:'All Sri Lanka',province,district};
   const rows=engine.search(data,input).cityVenues;
   assert.ok(rows.every(v=>v.district===district&&v.province===province));
   found.push(...rows);
  }
 }
 assert.equal(found.length,data.venues.length);
 assert.equal(new Set(found.map(v=>v.id)).size,found.length);
});
test('setting prices cannot leak into other settings, shortlists or other districts',()=>{
 const input={...settings,city:'All Sri Lanka',province:'Western',district:'Colombo',setting:'outdoor',today:'2026-12-13'};
 const g=data.venues.find(v=>v.id==='galle-face');
 const result=engine.search(data,input);
 assert.ok(result.quoteVenues.includes(g));
 assert.equal(result.matching.length+result.over.length+result.unconfirmed.length,0);
 assert.equal(engine.estimate(g,g.packages[0],input).subtotal,null);
 assert.equal(engine.search(data,{...input,setting:'indoor'}).over.length,3);
 assert.equal(engine.search(data,{...input,setting:'indoor',guests:281}).unconfirmed.length,3);
 const saved=platform().decode(platform().encode({v:1,ids:['venue__galle-face'],settings:input})).settings;
 assert.equal(saved.province,'Western');assert.equal(saved.district,'Colombo');assert.equal(saved.setting,'outdoor');
 for(const setting of ['indoor','outdoor']){
  for(const year of [2027,2028,2029,2030]){
   const rows=engine.search(data,{...input,year,setting,province:'',district:''});
   for(const row of [...rows.matching,...rows.over,...rows.unconfirmed]){
    assert.equal(row.package.setting,setting);assert.equal(year,2027);
   }
  }
 }
});
