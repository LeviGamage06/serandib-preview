const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const origin = 'https://www.serandibweddingplanning.web.lk';
async function visitor(state) {
  const {onRequest} = await import('../functions/GoldenPass.js');
  const response = await onRequest({request:new Request(origin+'/GoldenPass'),env:{FOUNDING_DB:{}}});
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /href="\/golden-pass\.css\?v=[^"]+"/);
  const script = html.match(/<script nonce="([^"]+)">([\s\S]*?)<\/script>/);
  assert.ok(response.headers.get('content-security-policy').includes('nonce-'+script[1]));
  const root = {}, signature={classList:{toggle(){}}}, events={}, requests=[];
  const field={value:'',addEventListener(type,fn){events[type]=fn}};
  const join={elements:{namedItem:name=>name==='name'?field:null,fb:{addEventListener(){}},ig:{addEventListener(){}}}};
  const ctx = {
    document:{getElementById:id=>({root,signature,join})[id]},
    location:new URL(origin+'/GoldenPass'), URLSearchParams,
    fetch:async (url,options)=>{
      requests.push([url, options.method||'GET']);
      return Response.json(state);
    }
  };
  await vm.runInNewContext(script[2], ctx);
  return {root, signature, events, field, requests, join};
}

test('the live pass preview keeps the name on the device and keeps both consents required', async () => {
  const {root,signature,events,field,requests,join}=await visitor({active:true});
  const html=root.innerHTML;
  assert.match(html,/href="#application"/);
  assert.match(html,/href="#membership-terms"/);
  assert.match(html,/id="membership-terms"/);
  assert.equal((html.match(/class="passTerms"/g)||[]).length,2);
  for(const name of ['name','phone','district','age','ig','fb','following','agree']){
    const tag=html.match(new RegExp('<input[^>]*name="'+name+'"[^>]*>'))?.[0];
    assert.ok(tag && tag.includes('required'),name);
  }
  assert.match(html,/private database and spreadsheet/);
  assert.match(html,/daily IP-based identifier/);
  assert.match(html,/email our team about enquiries/);
  assert.ok(html.includes('href="/privacy" target="_blank" rel="noopener noreferrer"'));
  assert.match(html,/mailto:serandib\.enquiries@gmail\.com/);
  assert.doesNotMatch(html,/Cloudflare|Google Forms/);
  assert.equal(typeof join.onsubmit,'function');
  field.value='  නිල්මිණි   Perera  '; events.input();
  assert.equal(signature.textContent,'නිල්මිණි Perera');
  field.value=''; events.input();
  assert.equal(signature.textContent,'Your name');
  assert.deepEqual(requests,[['?api=status','GET']]);
});

test('closed, paused and full periods retain access to an existing pass without a registration form', async () => {
  for(const [state,message] of [[{},'Registration is closed'],[{paused:true},'Registration is paused'],[{full:true},'All 100 passes claimed']]){
    const {root}=await visitor(state);
    assert.ok(root.innerHTML.includes(message));
    assert.doesNotMatch(root.innerHTML,/id="join"|id="registerLink"/);
    assert.match(root.innerHTML,/href="\/GoldenPass\?enquiry=1"/);
  }
});

test('the public style is scoped to the pass, including phone and reduced-motion rules', () => {
  const css=fs.readFileSync(path.join(__dirname,'../golden-pass.css'),'utf8');
  assert.match(css,/\.gp \.invitation/);
  assert.match(css,/max-width:800px/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});
