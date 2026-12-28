const test = require("node:test");
const assert = require("node:assert/strict");
const {Script} = require("node:vm");
const site = "https://www.serandibweddingplanning.web.lk";
const studio = "/GoldenPassStudio";

// Local-only test double. No real owner session, email, registration or write.
function fixture(active=false) {
  return {
    prepare(sql) {
      return {
        bind(){ return this; },
        async first(){
          if (sql.includes("founding_access")) return active ? {expires:Date.now()+250000} : null;
          if (sql.includes("founding_settings")) return {n:0,a:1,terms:"",version:1};
          throw Error("Unexpected query");
        }
      };
    },
    async batch(items){ return items.map(()=>({results:[]})); }
  };
}
async function visit(path, {method="GET",session,origin=site}={}) {
  const file = path.startsWith(studio) ? "GoldenPassStudio" : path.startsWith("/founding-100") ? "founding-100" : "GoldenPass";
  const {onRequest} = await import("../functions/"+file+".js");
  const headers={accept:"text/html"};
  if(session)headers.cookie="__Host-serandib100="+"a".repeat(64);
  return onRequest({request:new Request(origin+path,{method,headers}),env:{FOUNDING_DB:fixture(session==="active")}});
}

test("studio bookmarks go straight to one private path without affecting public links", async ()=>{
  for(const path of ["/GoldenPass?studio","/GoldenPass/?studio","/founding-100?studio","/founding-100/?studio",studio+"/",studio+"?studio"]){
    for(const method of ["GET","HEAD"]){
      const response=await visit(path,{method});
      assert.equal(response.status,308,path);
      assert.equal(response.headers.get("location"),site+studio);
      assert.equal(response.headers.get("cache-control"),"private, no-store");
    }
  }
  const extra=await visit("/GoldenPass?from=ig&studio&ref=a%26b");
  assert.equal(extra.headers.get("location"),site+studio+"?from=ig&ref=a%26b");
  const publicPage=await visit("/GoldenPass?enquiry=1&via=whatsapp");
  assert.equal(publicPage.status,308);
  assert.equal(publicPage.headers.get("location"),site+"/consultation?via=whatsapp");
  assert.doesNotMatch(await publicPage.text(),/Owner dashboard|GoldenPassStudio/);
});

test("only the authenticated Studio serves the dashboard, with no indexing or caching",async()=>{
  for (const session of [undefined,"expired"]) {
    const response=await visit(studio,{session});
    assert.equal(response.status,403);
    assert.equal(response.headers.get("x-robots-tag"),"noindex,nofollow");
    const html=await response.text();
    assert.match(html,/Sign in with ChatGPT/);
    assert.doesNotMatch(html,/Owner dashboard|Member register/);
    assert.match(html,/Use CEO passkey/);
    assert.match(html,/Use a nearby phone/);
    const scripts=[...html.matchAll(/<script nonce="([^"]+)" src="([^"]+)"/g)];
    assert.equal(scripts.length,1);
    assert.match(scripts[0][2],/^\/golden-pass-login\.js\?v=/);
    assert.ok(response.headers.get("content-security-policy").includes("'nonce-"+scripts[0][1]+"'"));
    const api=await visit(studio+"?api=members",{session});
    assert.equal(api.status,403);
    assert.match(api.headers.get("content-type"),/application\/json/);
  }
  const response=await visit(studio,{session:"active"});
  assert.equal(response.status,200);
  assert.equal(response.headers.get("cache-control"),"private, no-store");
  assert.equal(response.headers.get("x-robots-tag"),"noindex,nofollow");
  const html=await response.text();
  assert.match(html,/<title>Golden Pass Studio/);
  assert.match(html,/Owner dashboard/);
  assert.match(html,/href="\/GoldenPass"/);
  assert.doesNotMatch(html,/\/GoldenPass\?studio/);
  new Script(html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1]);
  const members=await visit(studio+"?api=members",{session:"active"});
  assert.equal(members.status,200);
  const data=await members.json();
  for (const name of ["members","requests","history"])assert.deepEqual(data[name],[]);
  assert.equal((await visit(studio,{session:"active",method:"HEAD"})).status,200);
});

test("studio API calls and login POSTs stay on their original handlers", async()=>{
  for (const endpoint of ["/founding-100","/GoldenPass",studio,studio+"/"]){
    const r=await visit(endpoint+"?api=login",{method:"POST"});
    assert.equal(r.status,403);
    assert.equal(r.headers.has("location"),false);
    assert.equal((await visit(endpoint+"?api=art")).headers.get("content-type"),"image/webp");
  }
  assert.equal((await visit(studio,{origin:"https://example.test"})).status,404);
});

test("A direct expiry and a live dashboard timeout share the same sign-in panel",async()=>{
  const initial=await (await visit(studio)).text();
  const expired=await (await visit(studio,{session:"expired"})).text();
  const dashboard=await visit(studio,{session:"active"});
  const html=await dashboard.text();
  const panel=html.match(/<template id="sessionGate">([\s\S]*?)<\/template>/)[1];
  assert.ok(expired.includes(panel));
  assert.match(initial,/Owner access/);
  assert.doesNotMatch(initial,/Session ended/);
  assert.match(panel,/Session ended/);
  assert.match(panel,/Sign in again/);
  assert.doesNotMatch(panel,/Owner sign-in required|href=""|Member register/);
  for(const choice of ["Use CEO passkey","Use a nearby phone","Sign in with ChatGPT","Back to Golden Pass"])
    assert.ok(panel.includes(choice));
  const ms=Number(html.match(/const studioLifetime=(\d+);/)[1]);
  assert.ok(ms>240000 && ms<=250000);
  assert.ok(html.includes('golden-pass-access.css'));
  assert.ok(dashboard.headers.get("content-security-policy").includes('connect-src \'self\' '+html.match(/data-verifier="([^"]+)"/)[1]));
  for(const [api,method] of [["members","GET"],["register.xlsx","GET"],["settings","POST"],["delete-member","POST"]]){
    const res=await visit(studio+"?api="+api,{session:"expired",method});
    assert.equal(res.status,403);
    assert.equal((await res.json()).code,"STUDIO_SIGN_IN_REQUIRED");
    assert.equal(res.headers.get("cache-control"),"private, no-store");
  }
  const customer=await (await visit("/GoldenPass")).text();
  assert.doesNotMatch(customer,/sessionGate|golden-pass-access|golden-pass-login|Use CEO passkey/);
});

async function mountedStudio(){
  const html=await (await visit(studio,{session:"active"})).text();
  const code=html.match(/<script nonce="[^"]+">([\s\S]*?)<\/script>/)[1];
  const registry={}, timers=new Map(),requests=[], listeners=new Map();
  const state={mounted:0,focus:0};
  const gate={};
  const node=id=>registry[id]??={value:"",innerHTML:"",textContent:"",
    replaceChildren(){this.innerHTML="";this.textContent="";},
    addEventListener(name,fn){this[name]=fn;},
    focus(){state.focus++},close(){this.open=false},toggleAttribute(){}};
  node("sessionGate").content=gate;
  const doc={
    hidden:true,currentScript:{dataset:{verifier:"https://example.test"}},
    getElementById(id){
      if(["ceo","phone","feedback","studioTitle"].includes(id)&&!state.mounted)return null;
      return node(id);
    },
    querySelectorAll:()=>[],
    body:{replaceChildren(payload){assert.equal(payload,gate);state.mounted++}},
    addEventListener:(name,fn)=>listeners.set(name,fn),
    removeEventListener:name=>listeners.delete(name),
    dispatchEvent:event=>listeners.get(event.type)?.()
  };
  const clock=(fn,delay)=>{timers.set(fn,delay);return fn};
  const context=require("node:vm").createContext({
    location:new URL(site+studio),document:doc,
    window:{isSecureContext:true,PublicKeyCredential:true,addEventListener(){},removeEventListener(){},scrollTo(){}},
    navigator:{credentials:{get(){}}},Event,
    setTimeout:clock,setInterval:clock,clearTimeout:t=>timers.delete(t),clearInterval:t=>timers.delete(t),
    fetch:async url=>{requests.push(url);return state.reply()}
  });
  const run=source=>new Script(source).runInContext(context);
  run(require("node:fs").readFileSync(require("node:path").join(__dirname,"../golden-pass-login.js"),"utf8"));
  run(code);
  doc.hidden=false;
  node("root").innerHTML="PRIVATE MEMBER";
  node("dialog").open=true;
  node("dialog").innerHTML="PRIVATE ENQUIRY";
  run('data={members:[{name:"Test"}]};tell("previous toast")');
  return {node,state,run,timers,requests,listeners};
}
test("When polling expires, discard private data, stop polling and mount passkey options once",async()=>{
  const {node,state,run,timers,requests,listeners}=await mountedStudio();
  state.reply=()=>Response.json({error:"Owner sign-in required."},{status:403});
  await run("refresh(true)");
  assert.equal(state.mounted,1);
  assert.equal(state.focus,1);
  assert.equal(node("dialog").open,false);
  assert.equal(node("dialog").innerHTML,"");
  assert.equal(node("root").innerHTML,"");
  assert.equal(run("data"),null);
  assert.equal(timers.size,0);
  assert.equal(listeners.has("visibilitychange"),false);
  for(const id of ["ceo","phone"]){
    assert.equal(node(id).disabled,false);
    assert.equal(typeof node(id).click,"function");
  }
  await run("refresh(true);resumeStudio();endStudioSession();");
  assert.equal(requests.length,1);
  assert.equal(state.mounted,1);
});
test("A failed connection is retryable, an expired Excel request opens the same gate",async()=>{
  const {state,run,timers,requests}=await mountedStudio();
  state.reply=()=>Response.json({error:"Service unavailable"},{status:503});
  await run("refresh(true)");
  assert.equal(state.mounted,0);
  assert.ok([...timers.values()].includes(20000));
  state.reply=()=>Response.json({error:"Sign in.",code:"STUDIO_SIGN_IN_REQUIRED"},{status:403});
  await assert.rejects(run('api("register.xlsx")'),/Session ended/);
  assert.equal(state.mounted,1);
  assert.equal(requests.length,2);
});
test("A session ends in preview and late responses cannot restore private content",async()=>{
  const {state,run,timers,requests}=await mountedStudio();
  let finish;
  state.reply=()=>new Promise(resolve=>{finish=resolve});
  const pending=run("refresh(true)");
  run("previewMode=true");
  const expire=[...timers.entries()].find(([_,ms])=>ms>240000)[0];
  expire();
  assert.equal(state.mounted,1);
  finish(Response.json({members:[{name:"Test"}],history:[],requests:[],deleted:[]}));
  await pending;
  assert.equal(run("data"),null);
  assert.equal(timers.size,0);
  assert.equal(requests.length,1);
});
