const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = f => fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');

test('only Digital Invitations loads the language controls and translations', () => {
  const pages = fs.readdirSync(__dirname+'/..').filter(f=>f.endsWith('.html'));
  assert.ok(pages.includes('invitations.html') && pages.length >= 13);
  for (const f of pages) {
    const page = read(f);
    assert.match(page,/id="unveil"/);
    assert.match(page,/href="arrival-brand.css"/);
    for (const key of ['id="languages"','src="si.js"','src="language.js"','href="language.css"']) {
      assert.equal(page.split(key).length-1, Number(f==='invitations.html'), f+' '+key);
    }
  }
});
test('invitation headlines and preview scenes have Sinhala copy', () => {
  const context={window:{}};
  vm.runInNewContext(read('si.js'),context);
  const scenes=Array.from(read('invitations.html').matchAll(/data-scene="([^"]+)"/g),m=>m[1].replaceAll('&amp;','&'));
  assert.ok(scenes.length>=12);
  for (const label of [...scenes,'Three worlds.','Play','Pause','Retry']) {
    assert.match(context.window.serandibSI[label],/[අ-෴]/,label);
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
