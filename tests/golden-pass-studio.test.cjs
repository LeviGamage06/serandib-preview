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
          if (sql.includes("founding_access")) return active ? {ok:1} : null;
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
  assert.equal(publicPage.status,200);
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
