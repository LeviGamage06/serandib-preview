// Offline fixtures only. No live account, passkey, customer records or requests.
const test = require("node:test");
const assert = require("node:assert/strict");
const {readFileSync} = require("node:fs");
const {join} = require("node:path");
const {runInNewContext} = require("node:vm");
const {DatabaseSync} = require("node:sqlite");
const read = name => readFileSync(join(__dirname,"..",name),"utf8");
const desk = read("desk.html");
const verifier = desk.match(/const endpoint='(https:\/\/serandib-desk-auth[^']+)'/)[1];
const service = desk.match(/fetch\('(https:\/\/script\.google\.com\/macros\/s\/[^']+\/exec)'/)[1];
const site = "https://www.serandibweddingplanning.web.lk";
const path = "/GoldenPassStudio";
const endpoint = path + "?api=ceo-passkey";
const ticket = "t".repeat(43);
const token = "TR-" + "a".repeat(64);

function fixture(t, reply) {
  const db = new DatabaseSync(":memory:");
  t.after(()=>db.close());
  db.exec("CREATE TABLE founding_access(nonce TEXT PRIMARY KEY,session TEXT UNIQUE,expires INTEGER)");
  const storage = {
    prepare(sql) {
      const statement = db.prepare(sql);
      return {bind(...args) {
        return {first:()=>statement.get(...args),run:()=>({meta:statement.run(...args)})};
      }};
    },
    batch: queries => queries.map(q => q.run())
  };
  const calls = [];
  t.mock.method(globalThis,"fetch",async (url,init)=>{
    const data = init.body && JSON.parse(init.body);
    calls.push({url,init,data});
    return reply(data, url);
  });
  async function request(url=endpoint, {method="POST",origin=site,type="application/json",cookie="",data={ticket}}={}) {
    const {onRequest} = await import("../functions/GoldenPassStudio.js");
    const pending = [];
    const response = await onRequest({
      request:new Request(site+url,{method,headers:{origin,"content-type":type,cookie,accept:"text/html"},
        body:method==="POST"?JSON.stringify(data):undefined}),
      env:{FOUNDING_DB:storage}, waitUntil:p=>pending.push(p)
    });
    await Promise.all(pending);
    return response;
  }
  return {db,request,calls};
}

test("Studio accepts only a same-site ticket POST on its own route", async t=>{
  const {request,calls} = fixture(t);
  for (const options of [{origin:"https://example.test"},{origin:"null"},{method:"GET"},{type:"text/plain"},
                        {data:{ticket,role:"CEO"}},{data:{code:token}},{data:{ticket:"short"}},{data:{ticket:" ".repeat(43)}}]) {
    const res = await request(endpoint,options);
    assert.ok([400,403].includes(res.status));
    assert.ok(!res.headers.has("set-cookie"));
  }
  assert.equal((await request("/GoldenPass?api=ceo-passkey")).status,403);
  const page = await request(path,{method:"GET"});
  assert.ok(page.headers.get("content-security-policy").includes("connect-src 'self' "+verifier+";"));
  assert.ok((await page.text()).includes('data-verifier="'+verifier+'"'));
  assert.equal(calls.length,0);
});

test("Desk verifies the CEO role, then Studio issues and revokes an independent session",async t=>{
  const redirect="https://script.googleusercontent.com/macros/echo?fixture=1";
  const {db,request,calls}=fixture(t, data=>{
    if (!data) return Response.json({token});
    if (data.op==="travel") return Response.redirect(redirect,302);
    if (data.op==="list") return Response.json({role:"CEO",rows:[{name:"fixture-only"}]});
    return Response.json({ok:true});
  });
  const res=await request();
  assert.equal(res.status,200);
  assert.deepEqual(await res.json(),{ok:true});
  assert.equal(res.headers.get("cache-control"),"private, no-store");
  const header=res.headers.get("set-cookie");
  assert.match(header,/^__Host-serandib100=[a-f0-9]{64}; Path=\/; Max-Age=3600; HttpOnly; Secure; SameSite=Lax$/);
  const cookie=header.split(";")[0];
  assert.deepEqual(calls.map(c=>c.url),[service,redirect,service,service]);
  assert.deepEqual(calls.map(c=>c.data),[{op:"travel",ticket,portal:"owner"},undefined,
    {op:"list",code:token,portal:"owner"},{op:"signOut",code:token,portal:"owner"}]);
  assert.ok(calls.every(c=>c.init.redirect==="manual"));
  assert.equal(calls[1].init.headers,undefined);
  const record=db.prepare("SELECT * FROM founding_access").get();
  assert.match(record.session,/^[a-f0-9]{64}$/);
  for(const value of [cookie.split("=")[1],ticket,token,"fixture-only"])assert.ok(!JSON.stringify(record).includes(value));
  assert.ok(record.expires>Date.now() && record.expires<=Date.now()+3600000);
  const page=await request(path,{method:"GET",cookie});
  assert.equal(page.status,200);
  assert.match(await page.text(),/Owner dashboard/);
  assert.equal((await request(path+"?api=logout",{cookie,data:{}})).status,200);
  assert.equal((await request(path,{method:"GET",cookie})).status,403);
  const duplicate=await request();
  assert.equal(duplicate.status,403);
  assert.ok(!duplicate.headers.has("set-cookie"));
});

test("A Desk grant with an explicit CEO role requires no register read",async t=>{
  const {request,calls}=fixture(t,()=>Response.json({token,role:"CEO"}));
  assert.equal((await request()).status,200);
  assert.deepEqual(calls.map(c=>c.data.op),["travel","signOut"]);
});

test("Denied, incomplete or non-CEO Desk results never open Studio",async t=>{
  let grant, list;
  const {request,calls,db}=fixture(t, data=>Response.json(data.op==="travel"?grant:list));
  for ([grant,list] of [[{error:"denied"},{}],[{token:"invalid",role:"CEO"},{}],[{token,role:"Staff"},{}],
                      [{token},{role:"Editor"}],[{token},{}],[{token},{role:"CEO",error:"expired"}]]) {
    const res=await request();
    assert.equal(res.status,403);
    assert.ok(!res.headers.has("set-cookie"));
    if(grant.token===token) assert.equal(calls.at(-1).data.op,"signOut");
  }
  assert.equal(db.prepare("SELECT COUNT(*) n FROM founding_access").get().n,0);
});

test("Failures and unexpected service redirects fail closed",async t=>{
  let response;
  const {request,calls}=fixture(t,()=>response);
  for(response of [Response.redirect("https://example.test/result"),new Response("unavailable",{status:503}),new Response("bad json")]){
    const res=await request();
    assert.equal(res.status,503);
    assert.ok(!res.headers.has("set-cookie"));
  }
  assert.ok(calls.every(c=>c.url===service));
  assert.equal(calls.length,3);
});

function browser({cancel=false, supported=true, saved=true, reject=false}={}) {
  const requests=[], prompts=[], navigations=[];
  const button=()=>({disabled:true,addEventListener(name,fn){this[name]=fn;}});
  const ui={ceo:button(),phone:button(),feedback:{toggleAttribute(){}}};
  const context={
    document:{currentScript:{dataset:{verifier}},getElementById:id=>ui[id]},
    window:{isSecureContext:true,PublicKeyCredential:supported},atob,btoa,Uint8Array,AbortController,setTimeout,clearTimeout,
    location:{hostname:new URL(site).hostname,replace:url=>navigations.push(url)},
    localStorage:{getItem:key=>saved && key==="serandib.platform.v1"?JSON.stringify({id:"Cg",box:"private-fixture"}):null},
    navigator:{credentials:{get:async ({publicKey})=>{
      prompts.push(publicKey);
      if(cancel) throw new DOMException("Cancelled","NotAllowedError");
      return {type:"public-key",rawId:Uint8Array.of(10),response:{
        authenticatorData:Uint8Array.of(11),signature:Uint8Array.of(12),clientDataJSON:Uint8Array.of(13)}};
    }}},
    fetch:async (url,init)=>{
      const data=JSON.parse(init.body);
      requests.push({url,init,data});
      if (data.action==="options") return Response.json({challenge:"AAE"});
      if (data.action==="assert") return Response.json({ticket});
      return reject?new Response(null,{status:403}):Response.json({ok:true});
    }
  };
  runInNewContext(read("golden-pass-login.js"),context);
  return {ui,requests,prompts,navigations};
}

test("Existing device, synced passkey and nearby phone require user verification",async ()=>{
  for (const [button,saved] of [["ceo",true],["ceo",false],["phone",true]]) {
    const {ui,requests,prompts,navigations}=browser({saved});
    await Promise.all([ui[button].click(),ui[button].click()]);
    assert.equal(prompts.length,1);
    const key=prompts[0];
    assert.equal(key.userVerification,"required");
    assert.equal(key.rpId,new URL(site).hostname);
    assert.deepEqual([...key.challenge],[0,1]);
    if(button==="phone")assert.deepEqual([...key.hints],["hybrid"]);
    if(button==="ceo" && saved) assert.deepEqual([...key.allowCredentials[0].id],[10]);
    else assert.equal(key.allowCredentials.length,0);
    assert.deepEqual(requests.map(r=>r.url),[verifier,verifier,endpoint]);
    assert.deepEqual(requests.map(r=>r.init.credentials),["omit","omit","same-origin"]);
    assert.deepEqual(requests.map(r=>r.data),[{action:"options"},
      {action:"assert",challenge:"AAE",id:"Cg",auth:"Cw",sig:"DA",client:"DQ"},{ticket}]);
    assert.deepEqual(navigations,[path]);
  }
});

test("Unsupported, cancelled or declined sign-in stays on the fallback screen",async ()=>{
  const unavailable=browser({supported:false});
  assert.ok(unavailable.ui.ceo.disabled && unavailable.ui.phone.disabled);
  for(const options of [{cancel:true},{reject:true}]) {
    const {ui,requests,navigations}=browser(options);
    await ui.ceo.click();
    assert.equal(requests.length,options.cancel?1:3);
    assert.equal(navigations.length,0);
    assert.ok(!ui.ceo.disabled && !ui.phone.disabled);
    assert.match(ui.feedback.textContent,/did not finish|registered/);
  }
});
