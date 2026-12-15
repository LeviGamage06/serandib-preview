(function(root){
'use strict';
function today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Colombo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
function validate(input){
 if(!input||typeof input.city!=='string'||!input.city.trim())throw new Error('Choose a city.');
 if(!Number.isInteger(input.year)||input.year<2027||input.year>2030)throw new Error('Choose a valid wedding year.');
 if(input.date&&input.year&&Number(input.date.slice(0,4))!==input.year)throw new Error('Your wedding date must be in the selected year.');
 if(!Number.isSafeInteger(input.guests)||input.guests<1||input.guests>10000)throw new Error('Enter a whole guest count between 1 and 10,000.');
 if(!Number.isFinite(input.budget)||input.budget<=0||input.budget>1000000000)throw new Error('Enter a venue budget between LKR 1 and LKR 1,000,000,000.');
 if(!Number.isFinite(input.reserve)||input.reserve<0||input.reserve>input.budget)throw new Error('Your extra-cost allowance must be zero or more and no larger than your budget.');
 if(input.date){const d=new Date(input.date+'T12:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(input.date)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==input.date)throw new Error('Enter a valid wedding date.');}
 return input;
}
// Require an explicit price year or a bounded period, never infer years from PDF upload dates.
function covers(p,input){
 if(input.setting && p.setting!==input.setting)return false;
 const year=input.year||Number((input.date||input.today||today()).slice(0,4));
 if((input.date&&Number(input.date.slice(0,4))!==year)||year<2027||year>2030||p.requiresYearConfirmation)return false;
 if(p.priceYear!==year && (p.priceYear||!p.validFrom||!p.validUntil))return false;
 return (!p.validFrom||p.validFrom<=(input.date||year+'-12-31')) &&
        (!p.validUntil||p.validUntil>=(input.date||year+'-01-01'));
}
function estimate(venue,p,input){
 const now=input.today||today();const year=input.year||Number((input.date||now).slice(0,4));const start=input.date||[now,year+'-01-01'].sort().pop();const end=input.date||year+'-12-31';const date=input.date||start;const reasons=[];
 if(p.kind==='quote')reasons.push('No published package price. Request a current quotation.');
 if(end<now)reasons.push('Historical price only. This date has passed.');
 if(p.kind!=='quote'&&!covers(p,input))return {venue,package:p,id:p.id,status:'quote',base:null,subtotal:null,planningTotal:null,remaining:null,reasons:['No verified rate for this period.']};
 if(p.validFrom&&end<p.validFrom)reasons.push('Published rate starts '+p.validFrom+'.');
 if(p.requiresYearConfirmation)reasons.push('This published price has no confirmed validity for '+year+'. Request a year-specific quote.');
 if(venue.maxGuests&&input.guests>venue.maxGuests)reasons.push('Exceeds the published banquet capacity.');
 if(p.maxGuests&&input.guests>p.maxGuests)reasons.push('Exceeds this package’s published venue capacity.');
 if(p.minGuests&&input.guests<p.minGuests)reasons.push('Below the published minimum guest count of '+p.minGuests+'.');
 if(p.validUntil&&start>p.validUntil)reasons.push('Published rate expires '+p.validUntil+'. A new quote is needed.');
 if(p.priceYear&&year!==p.priceYear)reasons.push('This brochure covers '+p.priceYear+'; a quote for your year is needed.');
 if(Date.parse(now+'T00:00:00Z')-Date.parse(venue.checkedAt+'T00:00:00Z')>90*86400000)reasons.push('Source was checked over 90 days ago; refresh pricing before matching.');
 if(p.restrictedDays&&!input.allowSpecialDays)reasons.push('Sunday / Poya offers are excluded by your filter.');
 // A non-Sunday may be a Poya day. Never infer Poya dates or confirm eligibility.
 const needsDayConfirmation=p.restrictedDays&&(!input.date||new Date(input.date+'T12:00:00Z').getUTCDay()!==0);
 let base=null;let fixed=p.fixedFees||0;
 if(p.kind==='perPerson')base=p.rate*input.guests;
 if(p.kind==='guestTiers'){base=p.tiers[input.guests]??null;if(base===null)reasons.push('Published totals cover '+Object.keys(p.tiers).join(', ')+' guests; no price is interpolated.');fixed+=(p.tierFixedFees?.[input.guests]||0);}
 const service=base===null?0:Math.round(base*(p.servicePercent||0)/100);
 const subtotal=base===null?null:Math.round(base+service+fixed);const planningTotal=subtotal===null?null:subtotal+input.reserve;
 const status=reasons.length?'quote':planningTotal>input.budget?'over':'potential';
 return {venue,package:p,id:p.id,base,fixed,service,subtotal,planningTotal,status,reasons,needsDayConfirmation,remaining:planningTotal===null?null:input.budget-planningTotal};
}
function canonicalCity(data,city){const key=city.trim().replace(/\s+/g,' ').toLowerCase();if(key==='all sri lanka')return 'All Sri Lanka';return data.cityAliases?.[key]||data.venues.find(v=>v.city.toLowerCase()===key)?.city||city.trim();}
function search(data,input){validate(input);const city=canonicalCity(data,input.city);const cityVenues=data.venues.filter(v=>
 (city==='All Sri Lanka'||v.city===city) &&
 (!input.province||input.province===v.province) &&
 (!input.district||input.district===v.district) &&
 (!input.setting||v.settings.includes(input.setting)) &&
 (!input.facility||v.facilities?.[input.facility]===true)
 );const packages=cityVenues.flatMap(v=>v.packages.filter(p=>covers(p,input)).map(p=>estimate(v,p,input)));const order=(a,b)=>(a.planningTotal??Infinity)-(b.planningTotal??Infinity)||a.venue.name.localeCompare(b.venue.name)||a.package.name.localeCompare(b.package.name);return {cityVenues,matching:packages.filter(p=>p.status==='potential').sort(order),over:packages.filter(p=>p.status==='over').sort(order),unconfirmed:packages.filter(p=>p.status==='quote').sort(order),quoteVenues:cityVenues.filter(v=>!v.packages.some(p=>covers(p,input)))};}
// An entered quotation is never added to the published package directory.
function compareQuote(input,total){
 validate(input);
 if (!Number.isSafeInteger(total) || total<1 || total>1e9) throw Error('Enter the hotel’s total in whole rupees from 1 to 1,000,000,000.');
 const amount=total+input.reserve;
 return {amount,remaining:input.budget-amount};
}
function quoteRequest(venue,input){
 validate(input);
 const setting=input.setting ? ' ('+input.setting+')' : '';
 return 'Hello '+venue.name+', could you please confirm availability for a wedding in '+venue.city+setting+
   ' for '+input.guests+' guests '+(input.date?'on '+input.date:'in '+input.year)+
   '? Please send a dated quotation in LKR showing the total including taxes, service, venue fees and any minimum spend. Please include package details, validity, deposit and cancellation terms. Thank you.';
}
const api={covers,search,estimate,validate,today,canonicalCity,compareQuote,quoteRequest};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SerandibVenueEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
