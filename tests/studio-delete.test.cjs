// Real handler, isolated SQLite and a simulated Google Forms receipt only.
const {test}=require("node:test");
const assert=require("node:assert/strict");
const {DatabaseSync}=require("node:sqlite");
const site="https://www.serandibweddingplanning.web.lk";
function fixture(t){
 const db=new DatabaseSync(":memory:");
 t.after(()=>db.close());
 db.exec(`
 CREATE TABLE founding_members(id INTEGER PRIMARY KEY,name,phone TEXT UNIQUE,district,wedding,service,source,consent,joined,terms,ref UNIQUE,device);
 CREATE TABLE founding_settings(id INTEGER PRIMARY KEY,active,terms,changed);
 INSERT INTO founding_settings VALUES(1,1,'terms',1);
 CREATE TABLE founding_requests(member,service,ticket,event_date,area,message,received,review,reviewed,contacted);
 CREATE TABLE founding_history(member,service,base,saved,redeemed);
 CREATE TABLE founding_access(session,expires);
 `);
 const cookie="a".repeat(64);
 db.prepare("INSERT INTO founding_access VALUES(?,?)").run(require("node:crypto").createHash("sha256").update(cookie).digest("hex"),Date.now()+3600000);
 const storage={
   prepare(sql){
     const q=db.prepare(sql);
     return {args:[],bind(...v){this.args=v;return this},first(){return q.get(...this.args)},all(){return {results:q.all(...this.args)}},run(){return {meta:q.run(...this.args)}}};
   },
   batch:queries=>queries.map(q=>q.all())
 };
 const forms=[];
 t.mock.method(globalThis,"fetch",async (url,options)=>{
   forms.push(new URLSearchParams(options.body));
   return new Response("<div>Your response has been recorded.</div>");
 });
 const call=async (api,data,auth=true,origin=site)=>{
   const {onRequest}=await import("../functions/GoldenPass.js");
   const url=site+(['join','enquire'].includes(api)?'/GoldenPass':'/GoldenPassStudio')+'?api='+api;
   const request=new Request(url,{method:data?"POST":"GET",body:JSON.stringify(data),
    headers:{origin,"content-type":"application/json",cookie:auth?"__Host-serandib100="+cookie:""}});
   return onRequest({request,env:{FOUNDING_DB:storage}});
 };
 return {call,db,forms,storage};
}
const entry={name:"=Test & Sample",district:"Galle",age:"25",phone:"+12025550101",version:1,following:true,
 conditions:"gp-wedding-v2",agree:true,fb:"https://facebook.com/fixture",ig:"https://instagram.com/fixture"};
test("Owner deletion releases the slot and profiles, cancels the old pass and removes the entire Excel row",async t=>{
 const {call,db,forms}=fixture(t);
 assert.equal((await call("register.xlsx",undefined,false)).status,403);
 const {member}=await (await call("join",entry,false)).json();
 assert.equal(member.id,1);
 assert.equal((await call("join",entry,false)).status,409);
 const del={member:1,confirm:true,ref:db.prepare("SELECT ref FROM founding_members").get().ref};
 assert.equal((await call("delete-member",del,false)).status,403);
 assert.equal((await call("delete-member",del,true,"https://example.test")).status,403);
 assert.equal((await call("delete-member",{...del,confirm:false})).status,400);
 assert.equal((await call("delete-member",{...del,ref:"outdated"})).status,409);
 assert.equal(forms.length,0);
 assert.deepEqual(await (await call("delete-member",del)).json(),{done:true});
 assert.equal((await call("delete-member",del)).status,409);
 assert.equal(forms.length,0);
 const empty=await (await call("register.xlsx")).text();
 assert.doesNotMatch(empty,/SWP-F001|Deleted from system|deleted:1|2025550101|Sample|Deleted \(Sri Lanka\)/);
 const state=await (await call("members")).json();
 assert.equal(state.n,0);
 assert.ok(!state.deleted);
 assert.deepEqual(state.members,[]);
 const second=await (await call("join",entry,false)).json();
 assert.equal(second.member.id,2);
 assert.notEqual(second.member.coupon,member.coupon);
 const enquiry={coupon:member.coupon,phone:entry.phone,area:"Test",event:"2099-01-01",channel:"Website",services:["Bridal dressing"],singleUse:true,agree:true};
 assert.equal((await call("enquire",enquiry,false)).status,400);
 assert.equal(forms.length,0);
 const file=await call("register.xlsx");
 assert.equal(file.status,200);
 assert.match(file.headers.get("content-type"),/spreadsheetml/);
 const text=await file.text();
 assert.match(text,/^PK/);
 assert.doesNotMatch(text,/SWP-F001|Deleted from system/);
 assert.match(text,/SWP-F002/);
 assert.match(text,/inlineStr.*=Test &amp; Sample/);
 assert.doesNotMatch(text,/deleted:1|<f>/);
});
test("Legacy retries cannot send deletion notices and private history stays intact",async t=>{
 const {call,db,forms}=fixture(t);
 await call("join",entry);
 db.exec("INSERT INTO founding_history VALUES(1,'Bridal dressing',100,40,123); INSERT INTO founding_requests(member,ticket) VALUES(1,'ENQ-123456789ABC')");
 const del={member:1,confirm:true,ref:db.prepare("SELECT ref FROM founding_members").get().ref};
 globalThis.fetch.mock.mockImplementationOnce(async()=>new Response("offline",{status:503}));
 assert.deepEqual(await (await call("delete-member",del)).json(),{done:true});
 const state=await (await call("members")).json();
 assert.deepEqual(state.members,[]);
 assert.equal(state.history.length,1);
 assert.equal(state.requests.length,0);
 assert.equal(db.prepare("SELECT COUNT(*) n FROM founding_requests").get().n,1);
 assert.equal((await call("retry-deletion",del)).status,404);
 assert.equal(forms.length,0);
});
test("Historical tombstones with archived phone numbers never reach Excel",async()=>{
 const {register}=await import("../lib/pass-register.js");
 const file=await register([{id:1,name:"Past member",phone:"deleted:1",joined:1,source:JSON.stringify({deletedPhone:entry.phone,deletedAt:2,deletionAlert:"submitted"})}]).text();
 assert.doesNotMatch(file,/SWP-F001|2025550101|Past member|deleted:1|Deleted from system|submitted/);
});
test("The private sheet cannot be read with a browser session or anonymous request",async t=>{
 const {call}=fixture(t);
 for(const auth of [true,false]){
   assert.equal((await call("pass-sync",{action:"read"},auth)).status,403);
   assert.equal((await call("pass-sync",undefined,auth)).status,403);
   assert.equal((await call("pass-sync",{action:"ack",tickets:["ENQ-123456789ABC"]},auth)).status,403);
 }
});

for(const channel of ["WhatsApp","Website"])test(channel+" Golden Pass uses only the private register, including retry, test and removal",async t=>{
 const {call,db,forms,storage}=fixture(t);
 const {applySync}=await import("../lib/pass-sync.js");
 const sync=async body=>(await applySync(body,storage,Date.now(),()=>"fixture-coupon")).json();
 const {member}=await (await call("join",entry,false)).json();
 const first=await sync({action:"read"});
 assert.equal(first.rows.length,1);
 assert.equal(first.rows[0].cells[4],"SWP-F001");
 assert.equal(first.rows[0].notify,false);
 assert.ok((await sync({action:"read",revision:first.revision})).unchanged);
 const enquiry={coupon:member.coupon,phone:entry.phone,area:"Test",event:"2099-01-01",channel,services:["Bridal dressing"],singleUse:true,agree:true,message:"Test note"};
 const result=await call("enquire",enquiry,false);
 assert.equal(result.status,201);
 const {ticket}=await result.json();
 const changed=await sync({action:"read",revision:first.revision});
 assert.equal(changed.rows.length,1);
 const [{cells,notify}]=changed.rows;
 assert.equal(cells.length,19);
 assert.deepEqual([cells[1],cells[2],cells[6],cells[17],notify],[ticket,channel,entry.name,enquiry.message,true]);
 assert.equal((await call("enquire",enquiry,false)).status,409);
 assert.equal((await call("retry-pass",{ticket})).status,409);
 assert.equal((await sync({action:"ack",tickets:[ticket]})).ok,true);
 assert.equal((await sync({action:"read"})).rows[0].notify,false);
 const sample=await (await call("test-pass",{channel,confirm:true})).json();
 assert.ok(sample.queued);
 const data=await sync({action:"read"});
 assert.equal(data.rows.length,1);
 assert.equal(data.samples[0].channel,channel);
 await sync({action:"ack",tickets:[sample.ticket]});
 const del={member:member.id,confirm:true,ref:db.prepare("SELECT ref FROM founding_members").get().ref};
 assert.equal((await call("delete-member",del)).status,200);
 const after=await sync({action:"read"});
 assert.deepEqual(after.removed,["SWP-F001"]);
 assert.deepEqual(after.rows,[]);
 assert.deepEqual(after.samples,[]);
 assert.doesNotMatch(JSON.stringify(after),/Sample|2025550101|fixture-coupon|Test note/);
 assert.equal(forms.length,0);
});
