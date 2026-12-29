document.addEventListener('DOMContentLoaded',async()=>{
'use strict';
const data=await Serandib.directory(),engine=window.SerandibVenueEngine;
if(!data||!Array.isArray(data.venues)||!engine){const error=document.getElementById('filter-error');error.textContent='The venue directory could not load. Please refresh this page or contact Serandib for help.';error.hidden=false;return;}
const $=id=>document.getElementById(id),form=$('venue-filters');
const money=Serandib.money;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let current=null,result=null,selected=new Set(),timer;
const params=new URLSearchParams(location.search);
if(!/^(?:202[7-9]|2030)$/.test(params.get('year')))params.delete('year');
for(const key of ['city','year','budget','guests','reserve'])if(params.has(key))$(key).value=params.get(key);if(params.has('date'))$('wedding-date').value=params.get('date');if(params.has('allowSpecialDays'))$('special-days').checked=params.get('allowSpecialDays')==='true';
for(const [param,id] of [['setting','venue-setting'],['facility','venue-facility'],['sort','sort-order']])if(params.has(param))$(id).value=params.get(param);
const province=$('province'),district=$('district');
const regions=Object.keys(data.regions);
for(const name of regions)province.add(new Option(name,name));
function fillDistricts(){
 const list=province.value?data.regions[province.value]:Object.values(data.regions).flat().sort();
 district.replaceChildren(new Option('All districts',''),...list.map(name=>new Option(name,name)));
}
const chosenDistrict=params.get('district');
const regionFor=name=>regions.find(region=>data.regions[region].includes(name))||'';
province.value=regionFor(chosenDistrict)||(regions.includes(params.get('province'))?params.get('province'):'');
fillDistricts();
if(regionFor(chosenDistrict))district.value=chosenDistrict;
$('city').placeholder='All towns';
if(province.value&&(!params.has('city')||$('city').value==='All Sri Lanka'))$('city').value='';
province.onchange=()=>{fillDistricts();$('city').value=''};
district.onchange=()=>{
 if(district.value&&!province.value){const name=district.value;province.value=regionFor(name);fillDistricts();district.value=name}
 $('city').value='';
};
const initialIds=(params.get('ids')||'').split(',').filter(Boolean);
function syncDate(){
 const el=$('wedding-date'),year=$('year').value;
 el.min=year+'-01-01';el.max=year+'-12-31';
 if(el.value&&!el.value.startsWith(year+'-'))el.value='';
}
syncDate();
$('year').addEventListener('change',syncDate);
$('city-options').innerHTML=['All Sri Lanka',...data.suggestedCities].map(city=>`<option value="${esc(city)}"></option>`).join('');
$('coverage-description').textContent=`${data.venues.length} hotels and venues across ${new Set(data.venues.map(v=>v.city)).size} cities and localities; ${data.venues.reduce((n,v)=>n+v.packages.length,0)} dated package records from ${data.venues.filter(v=>v.packages.length).length} hotels. This is a growing directory, not every hotel in Sri Lanka. A city suggestion does not mean we have verified venues there. Listings do not imply partnerships or available dates.`;
function read(){return{province:province.value,district:district.value,city:engine.canonicalCity(data,$('city').value.trim()||'All Sri Lanka'),year:Number($('year').value),budget:Number($('budget').value),guests:Number($('guests').value),reserve:Number($('reserve').value),date:$('wedding-date').value,allowSpecialDays:$('special-days').checked,setting:$('venue-setting').value,facility:$('venue-facility').value,sort:$('sort-order').value};}
function choices(){return result?[...result.matching,...result.over,...result.unconfirmed,...result.quoteVenues.map(v=>engine.estimate(v,{id:'venue__'+v.id,name:'Venue quotation',kind:'quote',includes:[],taxNote:'Request the full price, taxes and inclusions.'},current))]:[];}
function source(item){return item.package.source||(current.setting==='outdoor'&&item.venue.outdoorSource)||item.venue.source;}
function settingInfo(v){
 const labels=v.settings.map(k=>k==='indoor'?'Indoor':'Outdoor').join(' · ')||'Setting to confirm';
 const link=v.outdoorSource?` · <a class="source-link" href="${esc(v.outdoorSource)}" target="_blank" rel="noopener">Outdoor source</a>`:'';
 return `<p class="setting-note">${esc(v.district)} District · ${esc(v.province)} Province<br>${labels}${link}</p>`;
}
function rateLabel(p){return p.kind==='quote'?'Quote required':p.kind==='perPerson'?money(p.rate)+' / guest':p.tiers[current.guests]?money(p.tiers[current.guests])+' for '+current.guests+' guests':'Quote required for '+current.guests+' guests';}
function details(item){const p=item.package;const warnings=[...item.reasons,...(p.conditions||[])];if(item.needsDayConfirmation)warnings.unshift('Date must be confirmed as an eligible Sunday or Poya day.');if(!p.validUntil&&!p.priceYear)warnings.push('The source does not specify a rate expiry; confirm validity.');return `<details class="price-details"><summary>Price breakdown, inclusions & conditions</summary>${item.base!==null?`<dl><dt>${p.kind==='perPerson'?esc(money(p.rate)+' × '+current.guests+' guests'):'Hotel package total'}</dt><dd>${money(item.base)}</dd>${item.service?`<dt>Published service charge (${p.servicePercent}%)</dt><dd>${money(item.service)}</dd>`:''}${item.fixed?`<dt>${esc(p.fixedFeeLabel||'Published hall charge')}</dt><dd>${money(item.fixed)}</dd>`:''}<dt>Calculated subtotal</dt><dd>${money(item.subtotal)}</dd><dt>Your extra-cost allowance</dt><dd>${money(current.reserve)}</dd><dt>Planning amount before unconfirmed charges</dt><dd>${money(item.planningTotal)}</dd></dl>`:''}<p>${esc(p.taxNote||'Confirm all applicable charges with the hotel.')}</p><ul>${(p.includes||[]).map(s=>`<li>${esc(s)}</li>`).join('')}</ul><ul>${warnings.map(s=>`<li>${esc(s)}</li>`).join('')}</ul><p>${p.sourcePublishedLabel?esc(p.sourcePublishedLabel)+' · ':''}${p.validUntil?'Published rate valid until '+esc(p.validUntil):p.priceYear?'Brochure year: '+p.priceYear:'Validity not stated'} · Source checked ${esc(item.venue.checkedAt)}</p><a class="source-link" href="${esc(source(item))}" target="_blank" rel="noopener">Read the hotel’s original package source</a></details>`;}
function packageHTML(item,allowCompare){const p=item.package;const archived=(p.validUntil||current.year+'-12-31')<engine.today() || (current.date&&current.date<engine.today());const label=archived?'Historical rate':item.status==='potential'?'Potential fit · quote needed':item.status==='over'?'Above budget':'Quote needed';return `<div class="package-row"><div><h4>${esc(p.name)}</h4><p class="setting-note">${esc(p.settingLabel)}</p><p>${p.validUntil?'Through '+esc(p.validUntil):p.priceYear} · <a class="source-link" href="${esc(source(item))}" target="_blank" rel="noopener">Hotel source</a></p><p>${esc(rateLabel(p))}${p.servicePercent?' + '+p.servicePercent+'% service + taxes':''}</p>${details(item)}</div><div>${item.subtotal!==null?`<span class="price-label">${item.status==='quote'?'Reference subtotal · not a valid quote for your search':'Calculated subtotal, not final total'}</span><div class="price">${money(item.subtotal)}</div><p>${esc(p.taxNote)}</p>${current.reserve?`<p>With your allowance: <strong>${money(item.planningTotal)}</strong></p>`:''}${item.status==='quote'?'<p>'+esc(item.reasons.join(' '))+'</p>':'<p>'+(item.remaining>=0?money(item.remaining)+' left before unconfirmed costs':money(-item.remaining)+' above your budget')+'</p>'}`:`<div class="price">Quote required</div><p>${esc(item.reasons.join(' '))}</p>`}${item.needsDayConfirmation?'<p><strong>Sunday / Poya eligibility to confirm</strong></p>':''}</div><div class="package-actions"><span class="badge">${label}</span>${allowCompare?`<button class="outline-button compare-button" data-compare="${esc(item.id)}" type="button" aria-pressed="${selected.has(item.id)}">${selected.has(item.id)?'Remove from comparison':'Add to comparison'}</button>`:''}</div></div>`;}
function groups(items,allowCompare){const grouped=new Map();items.forEach(i=>{if(!grouped.has(i.venue.id))grouped.set(i.venue.id,[]);grouped.get(i.venue.id).push(i)});return [...grouped.values()].map(list=>{const v=list[0].venue;return `<article class="venue-card"><div class="venue-card-head"><div><span class="eyebrow">${esc(v.city)} · ${list.length} ${list.length===1?'package':'packages'}</span><h3><a href="venue.html?id=${encodeURIComponent(v.id)}&amp;year=${encodeURIComponent(current.year)}&amp;date=${encodeURIComponent(current.date)}&amp;setting=${encodeURIComponent(current.setting)}">${esc(v.name)}</a></h3><p>${esc(v.description)}</p>${settingInfo(v)}</div><div class="source-block"><a class="source-link" href="${esc(v.source)}" target="_blank" rel="noopener">Official hotel website</a><small>Checked ${esc(v.checkedAt)}</small></div></div>${list.map(i=>packageHTML(i,allowCompare)).join('')}</article>`}).join('');}
const quoteTool=$('quote-tool'), hotelChoice=$('quote-hotel'), quoteInput=$('quote-amount');
let quoteKey='';
function resetQuote(){
 quoteInput.value='';
 $('quote-balance').textContent='';
 $('copy-result').textContent='';
}
function showHotel(){
 resetQuote();
 const hotel=result?.quoteVenues.find(v=>v.id===hotelChoice.value);
 if(!hotel) return;
 $('quote-message').value=engine.quoteRequest(hotel,current);
 $('quote-source').href=hotel.source;
 $('quote-help').textContent='Send this request using the hotel’s official contact details. Nothing is sent automatically.'+
   (hotel.maxGuests&&current.guests>hotel.maxGuests?' Your guest count exceeds the published banquet capacity.':'');
}
function updateQuotes(){
 const hotels=result?.quoteVenues||[];
 quoteTool.hidden=!hotels.length;
 const key=JSON.stringify([current,hotels.map(v=>v.id)]);
 if(quoteKey===key)return;
 quoteKey=key;
 const old=hotelChoice.value;
 resetQuote();
 hotelChoice.replaceChildren(...hotels.map(v=>new Option(v.name+' · '+v.city,v.id)));
 if(hotels.some(v=>v.id===old))hotelChoice.value=old;
 if(hotels.length){
   $('quote-heading').textContent='Request a quote for '+(current.date||current.year);
   showHotel();
 }
}
hotelChoice.addEventListener('change',showHotel);
$('copy-quote').addEventListener('click',async()=>{
 const field=$('quote-message'), text=field.value;
 try{
   await navigator.clipboard.writeText(text);
   if(text===field.value)$('copy-result').textContent='Request copied. Send it directly to the hotel for confirmation.';
 }catch{
   field.focus();field.select();
   $('copy-result').textContent='Select and copy the request above.';
 }
});
quoteInput.addEventListener('input',()=>{
 const output=$('quote-balance');
 if(!quoteInput.value&&!quoteInput.validity.badInput){output.textContent='';return}
 try{
   const q=engine.compareQuote(current,quoteInput.valueAsNumber);
   output.textContent='Your quote plus '+money(current.reserve)+' allowance = '+money(q.amount)+'. '+
    (q.remaining===0?'Exactly on budget.':money(Math.abs(q.remaining))+(q.remaining>0?' remaining.':' over budget.'));
 }catch(e){output.textContent=e.message}
});
$('quote-results').addEventListener('click',e=>{
 const link=e.target.closest('[data-quote-hotel]');
 if(!link)return;
 quoteTool.hidden=false;
 hotelChoice.value=link.dataset.quoteHotel;
 showHotel();
 hotelChoice.focus({preventScroll:true});
 quoteTool.scrollIntoView({block:'start'});
});
function render(){
 $('save-status').textContent='';
 try{current=engine.validate(read());}catch(e){$('filter-error').textContent=e.message;$('filter-error').hidden=false;$('matching-results').innerHTML='';$('above-budget').hidden=true;$('quote-required').hidden=true;document.body.classList.remove('has-comparison');$('comparison').hidden=true;$('shortlist-dock').hidden=true;$('result-summary').textContent='Update your search details to see accurate estimates.';$('budget-summary').textContent='';$('year-coverage').textContent='';selected.clear();result=null;updateQuotes();return;}
 $('filter-error').hidden=true;
 const previousIds=[...selected];
 result=engine.search(data,current);
 document.querySelector('.sort-note').textContent=$('sort-order').value==='name'?'Hotels ordered A–Z':'Venues ranked by their lowest matching calculated subtotal';
 if($('sort-order').value==='name'){for(const key of ['matching','over','unconfirmed'])result[key].sort((a,b)=>a.venue.name.localeCompare(b.venue.name)||a.planningTotal-b.planningTotal);}
 const available=new Set(choices().map(i=>i.id));selected=new Set(previousIds.filter(id=>available.has(id)));const removed=previousIds.length-selected.size;
 $('comparison-status').textContent=removed?`${removed} selection(s) no longer match your search. Your remaining choices are kept.`:'Choose up to three options to compare their prices and conditions.';
 const area=current.city==='All Sri Lanka'?current.district||current.province:current.city;
 $('results-title').textContent=area?'Possibilities in '+area:'Across Sri Lanka';
 const counts=new Set(data.venues.map(v=>v.district)).size;

 $('coverage-note').textContent=`Search 9 provinces and 25 districts. We have listings in ${counts} districts. `+(result.cityVenues.length?`${result.cityVenues.length} ${result.cityVenues.length===1?'venue matches':'venues match'} your location and filters.`:'No verified venues match these filters. Ask us to check your preferred location.');
 const dated=result.matching.length+result.over.length+result.unconfirmed.length;
 const past=(current.date||current.year+'-12-31')<engine.today();
 updateQuotes();
 if(past||dated)quoteTool.hidden=true;
 if(!dated&&!past&&result.cityVenues.length)document.querySelector('.sort-note').textContent='Contact hotels directly for dated prices.';
 $('year-coverage').textContent=(past?'Historical archive · Prices cannot be used for a new booking. ':'')+(dated?`${dated} dated package records for ${current.date||current.year}. Confirm exact dates and charges with the hotel.`:`No verified rates for ${current.date||current.year} with these filters. No other year’s prices are shown.`);
 const venueCount=new Set(result.matching.map(i=>i.venue.id)).size;
 $('result-summary').textContent=`${result.matching.length} potential package ${result.matching.length===1?'match':'matches'} at ${venueCount} ${venueCount===1?'venue':'venues'} · ${result.cityVenues.length} listed venues for this location.`;
 $('budget-summary').innerHTML=`<span>Wedding year <strong>${current.year}</strong></span><span>Venue budget <strong>${money(current.budget)}</strong></span><span><strong>${current.guests}</strong> guests</span><span>Budget per guest <strong>${money(current.budget/current.guests)}</strong></span>${current.reserve?`<span>Extra-cost allowance <strong>${money(current.reserve)}</strong></span>`:''}${current.date?`<span>Date <strong>${esc(current.date)}</strong></span>`:''}`;
 $('matching-results').innerHTML=result.matching.length?groups(result.matching,true):`<div class="empty-state"><h3>${result.cityVenues.length?'Let’s explore another possibility.':'No verified venues for these filters.'}</h3><p>${result.cityVenues.length?'No published package subtotal matches these filters. Review the quote-only options below, clear facility filters, or adjust your guest count or budget.':'Try another setting or browse another district.'}</p></div>`;
 if(!dated&&!past&&result.cityVenues.length){
 $('matching-results').innerHTML='';
 $('result-summary').textContent=result.cityVenues.length+' listed '+(result.cityVenues.length===1?'venue':'venues')+' · rates require confirmation for '+(current.date||current.year)+'.';
}
 if(past){
 $('matching-results').innerHTML=dated?groups(result.unconfirmed,true):'';
 $('result-summary').textContent=dated?'Archived hotel prices · For reference only':'No verified historical prices for this selection.';
 $('quote-results').innerHTML='';
}
 $('above-title').textContent=`Above your budget (${result.over.length} packages)`;$('above-results').innerHTML=groups(result.over,true);$('above-budget').hidden=!result.over.length;
 $('quote-title').textContent=`${past?"Archive & enquiries":"Needs confirmation"} (${result.quoteVenues.length} venues, ${result.unconfirmed.length} additional packages)`;$('quote-results').innerHTML=(past?'':groups(result.unconfirmed,true))+result.quoteVenues.map(v=>`<article class="quote-listing"><h3><a href="venue.html?id=${encodeURIComponent(v.id)}&amp;year=${encodeURIComponent(current.year)}&amp;date=${encodeURIComponent(current.date)}&amp;setting=${encodeURIComponent(current.setting)}">${esc(v.name)}</a></h3><p>${esc(v.description)}</p>${settingInfo(v)}<p>${esc('No verified '+(current.setting?current.setting+' ':'')+'price for this period. Request a dated quote.')}${v.maxGuests&&current.guests>v.maxGuests?' Your guest count exceeds the published banquet capacity.':''}</p><div class="quote-actions"><button type="button" class="outline-button" data-quote-hotel="${esc(v.id)}">Prepare quote request</button><button type="button" class="outline-button" data-compare="venue__${esc(v.id)}" aria-pressed="${selected.has('venue__'+v.id)}">Add to comparison</button><a href="${esc(v.source)}" target="_blank" rel="noopener" class="source-link">Official hotel details</a></div><p class="small-note">Source checked ${esc(v.checkedAt)} · Not included in budget matches</p></article>`).join('');$('quote-required').hidden=past||!(result.quoteVenues.length||result.unconfirmed.length);$('quote-required').open=!past&&!result.matching.length&&(!dated||!!result.unconfirmed.length);renderComparison();
}
function renderComparison(){
 const items=choices().filter(i=>selected.has(i.id));document.body.classList.toggle('has-comparison',!!items.length);$('comparison').hidden=!items.length;$('shortlist-dock').hidden=!items.length;$('dock-count').textContent=`${items.length} of 3 options selected`;
 document.querySelectorAll('[data-compare]').forEach(b=>{const checked=selected.has(b.dataset.compare);b.setAttribute('aria-pressed',String(checked));b.textContent=checked?'Remove from comparison':'Add to comparison';b.disabled=!checked&&selected.size>=3;});
 if(current&&result){const url=new URL(location.href);url.search=new URLSearchParams({...current,ids:[...selected].join(',')}).toString();history.replaceState(null,'',url);}
 if(!items.length)return;
 const row=(name,fn)=>`<tr><th scope="row">${name}</th>${items.map(i=>`<td>${fn(i)}</td>`).join('')}</tr>`;
 $('comparison-table').innerHTML=`<table><caption class="sr-only">Published package comparison for ${current.guests} guests in ${esc(current.city)}</caption><thead><tr><th scope="col">Your priorities</th>${items.map(i=>`<th scope="col">${esc(i.venue.name)}<br>${esc(i.package.name)}<br><button class="outline-button" type="button" data-remove="${esc(i.id)}">Remove</button></th>`).join('')}</tr></thead><tbody>${row('Match status',i=>esc(i.status==='potential'?'Potential fit; final quote required':i.reasons.join(' ')||'Above budget'))}${row('Setting',i=>esc(i.package.settingLabel||current.setting||'Confirm with hotel'))}${row('Published price',i=>esc(rateLabel(i.package)))}${row('Calculated subtotal',i=>money(i.subtotal))}${row('With your allowance',i=>money(i.planningTotal))}${row('Budget remaining before unconfirmed costs',i=>money(i.remaining))}${row('Tax & extra charges',i=>esc(i.package.taxNote))}${row('Selected inclusions',i=>'<ul>'+i.package.includes.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ul>')}${row('Conditions',i=>esc([...(i.package.conditions||[]),i.needsDayConfirmation?'Sunday / Poya eligibility requires confirmation.':''].filter(Boolean).join(' ')))}${row('Rate validity',i=>esc(i.package.validUntil|| (i.package.priceYear?'Brochure year '+i.package.priceYear:'Not specified; confirm with hotel')))}${row('Official source',i=>`<a class="source-link" href="${esc(source(i))}" target="_blank" rel="noopener">View source</a><br>Checked ${esc(i.venue.checkedAt)}`)}</tbody></table>`;
}
form.addEventListener('submit',e=>{e.preventDefault();clearTimeout(timer);render();});form.addEventListener('input',()=>{clearTimeout(timer);timer=setTimeout(render,250)});form.addEventListener('change',()=>{
  clearTimeout(timer);
  // A blur after the debounced search can otherwise replace a button mid-tap.
  const next=read();
  if(!result || !current || Object.keys(next).some(k=>current[k]!==next[k])) render();
});
document.querySelector('main').addEventListener('click',e=>{const button=e.target.closest('[data-compare]');if(!button)return;const id=button.dataset.compare;if(selected.has(id))selected.delete(id);else if(selected.size<3)selected.add(id);renderComparison();$('comparison-status').textContent=`${selected.size} of 3 options selected. Comparison table is below the matching venues.`;});
$('comparison-table').addEventListener('click',e=>{const button=e.target.closest('[data-remove]');if(!button)return;const id=button.dataset.remove;selected.delete(id);renderComparison();const original=document.querySelector(`[data-compare="${id}"]`);if(original)original.focus();$('comparison-status').textContent=`${selected.size} of 3 options selected.`;});
$('clear-comparison').addEventListener('click',()=>{selected.clear();renderComparison();$('comparison-status').textContent='Comparison cleared.';document.querySelector('[data-compare]')?.focus()});
$('save-shortlist').addEventListener('click',async()=>{const button=$('save-shortlist');button.disabled=true;$('save-status').textContent='Saving your shortlist…';try{clearTimeout(timer);render();if(!result||!selected.size)throw new Error('Choose at least one option before saving.');const saved=Serandib.saveShortlist({v:1,settings:current,ids:[...selected]});$('save-status').innerHTML=`${saved.persisted?'Saved on this browser.':'Browser saving is unavailable. Keep this link.'} <a class="text-link" href="${esc(saved.url)}">Open and share your shortlist</a>`}catch(e){$('save-status').textContent=e.message}finally{button.disabled=false}});
render();initialIds.filter(id=>choices().some(i=>i.id===id)).slice(0,3).forEach(id=>selected.add(id));renderComparison();
});
