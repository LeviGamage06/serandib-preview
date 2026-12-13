const test=require('node:test');
const assert=require('node:assert/strict');
const {read,active,localTime}=require('../editions.js');
const header='Publish,Type,Target,Headline or name,Discount %,Starts (SL),Ends (SL),Countdown,Home ad,Image URL,Image description,Terms or quote\n';
const row='ON,Offer,Essential,"Sale, ""one""",10,2028-02-01 00:00,2028-02-29 12:30,YES,NO,,,"Two\nlines"';
test('Colombo time, midnight, leap days and exclusive expiry',()=>{
 const {offers}=read(header+row);
 assert.equal(offers[0].title,'Sale, "one"');
 assert.equal(offers[0].copy,'Two\nlines');
 assert.equal(offers[0].home,false);
 assert.equal(offers[0].clock,true);
 const from=Date.parse('2028-01-31T18:30Z'),end=Date.parse('2028-02-29T07:00Z');
 for(const [time,n] of [[from-1,0],[from,1],[end-1,1],[end,0]])assert.equal(active(offers,time).length,n);
 for(const invalid of ['2027-02-29 12:30','2027-05-01 24:00',''])assert.ok(Number.isNaN(localTime(invalid)));
});
test('reject drafts, invalid amounts, malformed data and unavailable categories',()=>{
 for(const value of ['OFF','0','-1','101','2e2','10%',''])assert.equal(read(header+row.replace(',10,',','+value+',')).offers.length,0);
 for(const x of [row.replace('ON','OFF'),row.replace('Essential','Planning'),row.replace('2028-02-01','2029-01-01')])assert.equal(read(header+x).offers.length,0);
 assert.throws(()=>read('not a feed'));
 const data=read(header+row+'\n'+row);
 assert.equal(active(data.offers,data.offers[0].from).length,1);
});
test('reject unsafe images and unpublished testimonials',()=>{
 for(const url of ['http://example.com/a','javascript:prompt()','https://127.0.0.1/x','data:text/html,a'])assert.equal(read(header+'ON,Image,hero,,,,,,,'+url+',test,').images.size,0);
 assert.equal(read(header+'OFF,Testimonial,Home,Name,,,,,,,,Words').letters.length,0);
});
test('booking menu limits enquiries to bridal dressing and the four invitation choices',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const file=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
 const menu=file('consultation.html').match(/<select name="service" required>([\s\S]+?)<\/select>/)[1];
 assert.deepEqual([...menu.matchAll(/<option>(.*?)<\/option>/g)].map(m=>m[1]),['Bridal dressing',...['Essential','Signature','Luxury','Custom'].map(k=>k+' digital invitation')]);
 for(const page of ['index.html','studio.html'])assert.equal(file(page).match(/class="reserved"/g).length,3);
 for(const fileName of ['venue-finder.js','venue-detail.js','shortlist.js','consultation.js'])assert.doesNotMatch(file(fileName),/Venue%20shortlisting|service.value = 'Venue shortlisting'|Ask Serandib to help|enquiry\(\[/);
});
test('Google Sheets number formats and required switches',()=>{
 for (const raw of ['50.', '50.00','50','50.25']) {
  const data=read(header+row.replace(',10,',','+raw+','));
  assert.equal(data.offers[0].rate,Number(raw));
 }
 for (const sw of ['YES,','NO,MAYBE','MAYBE,YES'])assert.equal(read(header+row.replace('YES,NO',sw)).offers.length,0);
});
test('the first matching campaign wins until expiration, with independent clocks and ads',()=>{
 const data=read(header+row+'\n'+row.replace(',10,',',25,').replace('2028-02-29','2028-03-01').replace('YES,NO','NO,YES'));
 const at=data.offers[0].until;
 assert.equal(active(data.offers,at-1)[0].rate,10);
 const after=active(data.offers,at)[0];
 assert.equal(after.rate,25);assert.equal(after.home,true);assert.equal(after.clock,false);
});
test('date-only offers run through the final day and count down by default',()=>{
 const scheduled=(s,e)=>read(header+row.replace('2028-02-01 00:00,2028-02-29 12:30,YES',s+','+e+',')).offers;
 const start=Date.parse('2026-12-13T18:30:00Z'),end=Date.parse('2026-12-14T18:30:00Z');
 for(const date of ['2026.12.14','2026-12-14']){
   const offers=scheduled(date,date);
   assert.equal(offers[0].clock,true);
   for(const [time,n] of [[start-1,0],[start,1],[end-1,1],[end,0]])assert.equal(active(offers,time).length,n);
 }
 assert.equal(scheduled('2028-02-28','2028-02-29')[0].until,Date.parse('2028-02-29T18:30:00Z'));
 assert.equal(scheduled('2026-12-31','2027-01-01')[0].until,Date.parse('2027-01-01T18:30:00Z'));
 for(const e of ['','2026-12-12','2027-02-29','2026.12-14'])assert.equal(scheduled('2026-12-14',e).length,0);
});

const priceHeader=header.trimEnd()+',Input check,Default min,Default max,Deal min,Deal max,Recommended\n';
const priced=(values,on='ON')=>read(priceHeader+on+',Offer,Signature,,50,,2028-02-29,YES,YES,,,,,'+values);
test('price overrides, endpoint savings and independent recommendation',()=>{
 const data=priced('30000,40000,24000,30000,YES');
 assert.equal(data.recommended,'Signature');
 assert.deepEqual(data.prices.Signature,[30000,40000]);
 assert.deepEqual(data.offers[0].sale,[24000,30000]);
 assert.equal(data.offers[0].rate,'20–25');
 assert.equal(priced('25900,39900,20720,31920,YES').offers[0].rate,'20');
 const idle=priced('30000,40000,,,YES','OFF');
 assert.equal(idle.recommended,'Signature');
 assert.equal(idle.offers.length,0);
 assert.deepEqual(idle.prices.Signature,[30000,40000]);
 assert.equal(priced('30000,40000,,,NO','OFF').recommended,'');
});
test('bad ranges cannot activate a stale percentage',()=>{
 for(const pair of ['22000,','22000,41000','0,20000','25000,20000','30000,35000','20000.50,30000']){
  const input=priceHeader+'ON,Offer,Signature,Sale,50,2028-02-01,2028-02-29,YES,YES,,,,,30000,40000,'+pair+',YES';
  assert.equal(read(input).offers.length,0);
 }
 assert.deepEqual(read(header+row).offers[0].sale,[17910,23310]);
});
