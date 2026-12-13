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
