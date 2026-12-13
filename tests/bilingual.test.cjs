const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = f => fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');

test('every route offers the same language switch and arrival mark', () => {
  const pages=fs.readdirSync(__dirname+'/..').filter(f=>f.endsWith('.html'));
  assert.ok(pages.length>=13);
  for (const f of pages) {
    const page=read(f);
    for (const key of ['id="languages"','id="unveil"','src="si.js"','src="language.js"']) {
      assert.equal(page.split(key).length,2,f+' '+key);
    }
  }
});
test('Sinhala includes actions and all venue descriptions', () => {
  const context={window:{}};
  vm.runInNewContext(read('si.js'),context);
  const d=context.window.serandibSI;
  const descriptions=Array.from(read('venue-data.js').matchAll(/"description": "([^"]+)"/g),m=>m[1]);
  assert.ok(descriptions.length>=47);
  for (const label of [...descriptions,'Send enquiry','Your names','Wedding year','Find venues','Your planning checklist']) {
    assert.match(d[label],/[අ-෴]/,label);
  }
});
test('enquiry includes the second address and XLSX template',()=>{
  const html=read('consultation.html');
  assert.ok(html.includes('name="_cc" value="levi.quidedge@gmail.com"'));
  assert.ok(html.includes('enctype="multipart/form-data"'));
  const context={window:{}};
  vm.runInNewContext(read('enquiry-template.js'),context);
  const sheet=context.window.enquiryTemplate['xl/worksheets/sheet1.xml'];
  assert.equal(sheet.match(/FIELD_\d+_VALUE/g).length,13);
});

test('Sinhala suggestions and all English city names resolve to the same venue sets', () => {
  const context = {}; context.window = context;
  for (const f of ['si.js','venue-engine.js','venue-data.js']) vm.runInNewContext(read(f), context);
  const {serandibSI:si,SerandibVenueData:data,SerandibVenueEngine:engine} = context.window;
  for (const city of ['All Sri Lanka',...data.suggestedCities]) {
    assert.match(si[city],/[අ-෴]/,city);
    const find = city => engine.search(data,{city,year:2027,budget:2000000,guests:150,reserve:0})
      .cityVenues.map(v=>v.id);
    assert.equal(engine.canonicalCity(data,si[city]),engine.canonicalCity(data,city),city);
    assert.deepEqual(find(si[city]),find(city),city);
  }
  assert.equal(engine.canonicalCity(data,'නුවර'),'Kandy');
  assert.equal(engine.canonicalCity(data,'නුවර එළිය'),'Nuwara Eliya');
  assert.equal(engine.canonicalCity(data,'වෙනත් තැනක්'),'වෙනත් තැනක්');
});
