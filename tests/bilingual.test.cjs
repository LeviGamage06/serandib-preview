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
test('headlines, card descriptions and accessible demo labels have Sinhala copy', () => {
  const context={window:{}};
  vm.runInNewContext(read('si.js'),context);
  const html=read('invitations.html');
  const copy=Array.from(html.matchAll(/class="design-description">([^<]+)</g),m=>m[1]);
  const labels=Array.from(html.matchAll(/aria-label="(Open the [^"]+|Enquire about [^"]+)"/g),
    m=>m[1].replaceAll('&amp;','&'));
  assert.equal(copy.length,4);
  assert.equal(labels.length,9);
  assert.equal(new Set(labels).size,6);
  for (const label of [...copy,...labels,'Digital wedding','invitations','View design',
      'Package details','Build my invitation','Custom invitation options','Enquire','Compare packages']) {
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
