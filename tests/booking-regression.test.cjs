const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const engine=require('../venue-engine.js');
const directory=require('../venue-data.js');
const script=fs.readFileSync(__dirname+'/../consultation.js','utf8');

// Run the enhanced path in isolation. The only transport is an in-memory collector.
function fixture({online=true,fail=false}={}) {
 const posted=[], timers=[], nodes={};
 function element(tag) {
  const events={};
  return {tag,value:'',children:[],style:{},textContent:'',
   addEventListener(name,fn){(events[name]??=[]).push(fn)},
   fire(name){const e={preventDefault(){this.blocked=true}};for(const f of events[name]||[]) f(e);return e},
   append(child){this.children.push(child)},remove(){this.removed=true},
   replaceChildren(...kids){this.children=kids;this.textContent=kids.map(k=>k.textContent).join('')},
   querySelector(){return null},setAttribute(k,v){this[k]=v},setCustomValidity(){},before(n){nodes.host=n},
   after(n){nodes.retry=n},closest(){return element('label')},
   submit(){if(fail)throw Error('blocked');posted.push(this)}
  };
 }
 const form=nodes['consultation-form']=element('form');
 const button=element('button'),status=nodes['consultation-status']=element('p');
 nodes['email-draft']=element('button');nodes['whatsapp-draft']=element('button');
 const fields=form.elements=Object.fromEntries('_next _url _honey service consent email names date phone location guests vision shortlisted_venues shortlist_link'.split(' ').map(k=>[k,element('input')]));
 fields.service.options=[];fields.consent.checked=true;fields.names.value='Example';fields.email.value='qa@example.invalid';
 fields.guests.parentElement=element('label');fields.guests.value='125';
 form.querySelectorAll=()=>[button];form.querySelector=q=>q==='.notice'?null:button;
 form.reportValidity=()=>fields.consent.checked;
 const picker={names:['Bridal dressing'],code:'',target:'',valid(){return this.names.length>0},selected(){return this.names}};
 const win=element('window');win.serandibServices=()=>picker;
 const doc={body:element('body'),createElement:element,getElementById:id=>nodes[id],createTextNode:textContent=>({textContent})};
 let arrived; const ctx={AbortSignal,fetch:(url,opts)=>{if(fail)throw Error("blocked");posted.push({action:url.href,method:opts.method,children:Array.from(opts.body,([name,value])=>({name,value}))});return Promise.resolve({ok:true,json:async()=>({recorded:online===true})})},window:win,document:doc,location:{replace:url=>arrived=url,href:'https://example.test/consultation',protocol:'https:',search:'?features=RSVP+form&budget=35000'},
  URL,URLSearchParams,navigator:{onLine:online},Serandib:{readShared:()=>null},
  setTimeout:f=>timers.push(f),MutationObserver:class{observe(){}},
  FormData:class{constructor(){return Object.entries(fields).filter(([,f])=>!f.disabled).map(([k,f])=>[k,f.value])}}};
 vm.runInNewContext(script,ctx);
 return {arrival:()=>arrived,fields,nodes,button,status,picker,form,posted,timers,submit:()=>form.fire('submit')};
}
test('enhanced form waits for receipt, hides bridal guests and locks repeated clicks',async()=>{
 const f=fixture();
 assert.equal(f.submit().blocked,true);f.submit();
 assert.equal(f.posted.length,1);
 const p=f.posted[0];
 assert.equal(p.method,'POST');assert.equal(p.action,'https://example.test/api/enquiry');
 assert.equal(p.children.length,12);assert.equal(p.children.find(x=>x.name==='entry.2093234247').value,'');
 assert.equal(f.arrival(),undefined);assert.equal(f.button.disabled,true);
 await new Promise(setImmediate);assert.equal(f.arrival(),'https://example.test/thank-you?v=serandib-next-2');
});
test('unconfirmed response retains details on the form',async()=>{
 const f=fixture({online:'uncertain'});f.submit();await new Promise(setImmediate);
 assert.equal(f.arrival(),undefined);assert.equal(f.button.disabled,false);
 assert.match(f.status.textContent,/confirm delivery/);
});
test('multi-service includes guests, custom brief, coupon and date in POST fields only',()=>{
 const f=fixture();f.picker.names.push('Custom digital invitation');f.picker.code='DEMO';f.fields.date.value='June 2028';f.submit();
 const p=f.posted[0],body=Object.fromEntries(p.children.map(n=>[n.name,n.value]));
 assert.equal(body['entry.2093234247'],'125');assert.equal(body['entry.1179713667'],'DEMO');
 assert.equal(body['entry.227290243'],'RSVP form');assert.equal(body['entry.531066937'],'35000');
 assert.equal(body['entry.1766454496'],'June 2028');assert.equal(body['entry.99424861'],'Bridal dressing, Custom digital invitation');
 assert.equal(new URL(p.action).search,'');
});
test('offline, blocked, absent consent, blank service and honeypot never report success',()=>{
 for(const options of [{online:false},{fail:true},{consent:false},{empty:true},{honey:true}]){
  const f=fixture(options);if(options.empty)f.picker.names=[];if(options.honey)f.fields._honey.value='x';if(options.consent===false)f.fields.consent.checked=false;
  assert.equal(f.submit().blocked,true);assert.equal(f.posted.length,0);assert.equal(f.button.disabled,false);
  assert.doesNotMatch(f.status.textContent,/submitted|thank you/i);assert.equal(f.fields.email.value,'qa@example.invalid');
 }
});
for(const channel of ['email','whatsapp']){
 test(channel+' drafts expire on service, contact, coupon or consent change',()=>{
  const f=fixture();const prepare=()=>f.nodes[channel+'-draft'].fire('click');
  prepare();assert.doesNotMatch(f.status.children.at(-1).value,/Guests:/);
  f.picker.names.push('Luxury digital invitation');f.nodes.host.fire('servicechange');
  assert.match(f.status.textContent,/changed/);prepare();
  assert.match(f.status.children.at(-1).value,/Guests: 125/);
  assert.match(decodeURIComponent(f.status.children.find(x=>x.tag==='a').href),/Luxury digital invitation/);
  f.fields.phone.value='0000000000';f.form.fire('input');assert.match(f.status.textContent,/changed/);
  prepare();f.picker.code='DEMO';f.nodes.host.fire('servicechange');assert.match(f.status.textContent,/changed/);
  prepare();f.fields.consent.checked=false;f.form.fire('change');assert.match(f.status.textContent,/changed/);
 });
 test(channel+' link checks for silent autofill before use',()=>{
   const f=fixture();f.nodes[channel+'-draft'].fire('click');const link=f.status.children.find(x=>x.tag==='a');
   f.fields.email.value='new@example.invalid';assert.equal(link.fire('click').blocked,true);
 });
}
const search={city:'All Sri Lanka',year:2028,budget:2000000,reserve:100000,guests:150,today:'2026-12-16'};
test('future-year quote requests carry the venue and requested year without inventing a price',()=>{
 for(const year of [2028,2029,2030]){
   const input={...search,year};const r=engine.search(directory,input);
   for(const hotel of r.quoteVenues){
     const m=engine.quoteRequest(hotel,input);assert(m.includes(hotel.name));assert(m.includes('150 guests in '+year));assert(!m.includes('2027'));assert(!m.includes('2000000'));
   }
 }
 const exact=engine.quoteRequest(directory.venues[0],{...search,date:'2028-02-29',setting:'outdoor'});
 assert(exact.includes('2028-02-29')&&exact.includes('outdoor'));
});
test('customer quotation, allowance and budget differences stay separate from public prices',()=>{
 const previous=JSON.stringify(directory);
 for(const n of [0,-1,NaN,1.25,1000000001])assert.throws(()=>engine.compareQuote(search,n));
 for(const [total,remaining] of [[1800000,100000],[1900000,0],[2000000,-100000]]){
  assert.deepEqual(engine.compareQuote(search,total),{amount:total+100000,remaining});
 }
 assert.equal(JSON.stringify(directory),previous);
});
