// Only the SHA-256 verifier lives in source. The independent, randomly generated
// credential stays in the business account's private Apps Script user properties.
import {localTime} from "./pass-register.js";
const verifier="ecfabdc63cadd2f996c96eb29314dca993b14bee4dfb1d3b812ad4df6b89a40e";
const idOf=id=>"SWP-F"+String(id).padStart(3,"0");
const ticketPattern=/^ENQ-[A-F0-9]{12}$/;
const response=(body,status=200)=>Response.json(body,{status,headers:{
 "cache-control":"private, no-store","x-robots-tag":"noindex,nofollow","x-content-type-options":"nosniff"
}});
async function digest(value){
 const bytes=new TextEncoder().encode(value);
 return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
}

const ensureQueue=db=>db.prepare(`CREATE TABLE IF NOT EXISTS founding_pass_samples (
  ticket TEXT PRIMARY KEY, channel TEXT NOT NULL, created INTEGER NOT NULL
)`).run();

export async function queueSample(db,channel,ticket,now){
 await ensureQueue(db);
 await db.prepare("INSERT INTO founding_pass_samples(ticket,channel,created) VALUES(?,?,?)").bind(ticket,channel,now).run();
}

export async function syncRegister(req,db,now,couponFor){
 const key=req.headers.get("x-serandib-sync")||"";
 if(req.method!=="POST"||!/^[0-9a-f]{96}$/.test(key)||await digest(key)!==verifier)
   return response({error:"Not authorized."},403);
 const input=await req.json().catch(()=>null);
 return applySync(input,db,now,couponFor);
}

// Internal operation after the private sync credential has been verified.
export async function applySync(input,db,now,couponFor){
 if(!input || !["read","ack"].includes(input.action))return response({error:"Invalid sync request."},400);
 if(input.action==="ack"){
   if(!Array.isArray(input.tickets)||!input.tickets.length||input.tickets.length>20||
     !input.tickets.every(t=>typeof t==="string"&&ticketPattern.test(t)))return response({error:"Invalid receipt."},400);
   const args=input.tickets,params=args.map(()=>"?").join(",");
   await db.batch([
     db.prepare(`UPDATE founding_requests SET review=json_set(review,'$.alert','emailed')
       WHERE ticket IN (${params}) AND json_extract(review,'$.alert')='queued'
       AND member IN (SELECT id FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL)`).bind(...args),
     db.prepare(`DELETE FROM founding_pass_samples WHERE ticket IN (${params})`).bind(...args)
   ]);
   return response({ok:true});
 }
 await ensureQueue(db);
 // Never export a deleted member's details. An ID alone lets the sync remove
 // an existing row, even after a missed trigger or a failed connection.
 const [active,removed,samples]=await db.batch([
   db.prepare(`SELECT m.id,m.name,m.phone,m.district,m.source,m.joined,m.ref,
     EXISTS(SELECT 1 FROM founding_history WHERE member=m.id) AS redeemed,
     r.ticket,r.service,r.event_date,r.area,r.message,r.received,r.review
     FROM founding_members m LEFT JOIN founding_requests r ON r.member=m.id
     WHERE json_extract(m.source,'$.deletedAt') IS NULL ORDER BY m.id`),
   db.prepare("SELECT id FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NOT NULL ORDER BY id"),
   db.prepare("SELECT ticket,channel,created FROM founding_pass_samples WHERE created>? ORDER BY created LIMIT 10").bind(now-86400000)
 ]);
 const rows=active.results.map(m=>{
   const p=JSON.parse(m.source), review=JSON.parse(m.review||"{}"), member=idOf(m.id);
   const cells=["GP-"+member,m.ticket||"",m.ticket?review.channel||"WhatsApp":"",m.ticket?localTime(m.received):"",
     member,localTime(m.joined),m.name,m.phone,m.district,p.age,p.fb,p.ig,m.service,review.packages,
     m.event_date,m.area,couponFor(m.ref),m.message,m.ticket?review.outcome||"Awaiting review":"Pass available"];
   return {used:!!(m.ticket||m.redeemed),cells:cells.map(x=>String(x??"")),notify:!!m.ticket&&review.alert==="queued"};
 });
 const register={rows,removed:removed.results.map(x=>idOf(x.id)),samples:samples.results};
 const revision=await digest(JSON.stringify(register));
 if(input.revision===revision&&!register.samples.length&&!rows.some(row=>row.notify))
   return response({ok:true,unchanged:true,revision});
 return response({ok:true,version:1,revision,...register});
}
