import {register,localTime} from "../lib/pass-register.js";
/* Serandib Wedding Planning | Golden Pass. Pages Function for /GoldenPass.
 * FOUNDING_DB is a dedicated D1 binding. Only a public verification key lives here.
 * No settings row means CLOSED. Neither a browser flag nor a client count authorises enrolment.
 */
const site="https://www.serandibweddingplanning.web.lk";
const studio="https://serandib-founding-100.floralbugle1024.chatgpt.site";
const studioPath="/GoldenPassStudio";
const studioTitle="Golden Pass Studio · Serandib Wedding Planning";
// Keep these first-party Desk integrations in sync with desk.html.
const passkeyService="https://serandib-desk-auth.levi-quidedge.workers.dev/v1";
const deskService="https://script.google.com/macros/s/AKfycbzmj3xd_1U4jNjoQJ-EGJIIfpQO0nNmJKPpONEXjiyfvEcV033CLgcdVDEK5oeR9YGLuA/exec";
const verifyingKey={"kty":"EC","x":"kH7GEamzBbJjoosqK-mMrVbS8dF_t9iU2YE1tMLwtww","y":"eekt_s0s7RqaR_vUWLq-XJvhyLh1ZwnR32SIsFvlvog","crv":"P-256"};
const services=["Digital invitations","Bridal dressing","Wedding planning"];
const maxMembers=100;
const common={"cache-control":"private, no-store","referrer-policy":"no-referrer","x-robots-tag":"noindex,nofollow","x-content-type-options":"nosniff","x-frame-options":"DENY"};
const reply=(data,status=200,headers={})=>Response.json(data,{status,headers:{...common,...headers}});
const fail=(error,status=400)=>reply({error},status);
const random=()=>crypto.randomUUID().replaceAll("-","");
async function digest(s) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s))),n=>n.toString(16).padStart(2,"0")).join("");
}
function normalisePhone(s){
  if(typeof s!=="string"||!/^[+() 0-9-]{7,26}$/.test(s))return "";
  let p=s.replace(/[() -]/g,"").replace(/^00/,"+");
  if(/^07\d{8}$/.test(p))p="+94"+p.slice(1);
  if(/^7\d{8}$/.test(p))p="+94"+p;
  if(/^947\d{8}$/.test(p))p="+"+p;
  if(p.startsWith("+94")&&!/^\+947\d{8}$/.test(p))return "";
  return /^\+[1-9]\d{7,14}$/.test(p)?p:"";
}
const clean=(s,n)=>typeof s==="string"&&s.trim().length<=n&&!/[\u0000-\u001F\u007F<>]/.test(s)?s.trim():"";
const loginCookie="__Host-serandib100";
function getCookie(req){return (req.headers.get("cookie")||"").split(/;\s*/).find(x=>x.startsWith(loginCookie+"="))?.slice(loginCookie.length+1)||""}
async function login(req,db,now){
  if(req.headers.get("origin")!==studio)return fail("Use the private studio link.",403);
  const ticket=(await req.formData()).get("ticket");
  if(typeof ticket!=="string"||ticket.length>260)return fail("Invalid request.",403);
  const [purpose,issued,nonce,signature,...etc]=ticket.split(".");
  if(etc.length||purpose!=="serandib-f100"||!/^\d{13}$/.test(issued)||Math.abs(now-Number(issued))>90000||!/^[-a-f0-9]{36}$/.test(nonce)||!signature)return fail("This link expired. Reopen the private studio.",403);
  const key=await crypto.subtle.importKey("jwk",verifyingKey,{name:"ECDSA",namedCurve:"P-256"},false,["verify"]);
  let valid=false;
  try{valid=await crypto.subtle.verify({name:"ECDSA",hash:"SHA-256"},key,Uint8Array.from(atob(signature),x=>x.charCodeAt(0)),new TextEncoder().encode([purpose,issued,nonce].join(".")))}catch{}
  if(!valid)return fail("Open the dashboard from your private studio.",403);
  return issueOwnerSession(db,nonce,now,false);
}

async function issueOwnerSession(db,nonce,now,passkey){
  const token=random()+random();
  const res=await db.batch([db.prepare("DELETE FROM founding_access WHERE expires<?").bind(now),db.prepare("INSERT OR IGNORE INTO founding_access(nonce,session,expires) VALUES(?,?,?)").bind(nonce,await digest(token),now+3600000)]);
  if(!res[1].meta.changes)return fail("This sign-in link has already been used.",403);
  const headers={...common,"set-cookie":loginCookie+"="+token+"; Path=/; Max-Age=3600; HttpOnly; Secure; SameSite=Lax"};
  if(passkey)return reply({ok:true},200,headers);
  return new Response(null,{status:303,headers:{...headers,location:site+studioPath}});
}

async function deskRequest(payload) {
  // The Apps Script Content Service serves its result via a single-use URL.
  // Never forward the POST body or any cookies to a redirect destination.
  const init={redirect:"manual",signal:AbortSignal.timeout(15000)};
  let r=await fetch(deskService,{...init,method:"POST",headers:{"content-type":"text/plain;charset=UTF-8"},
    body:JSON.stringify({...payload,portal:"owner"})});
  if(r.status===302 || r.status===303){
    const result=new URL(r.headers.get("location"));
    if(result.origin!=="https://script.googleusercontent.com" || result.username || result.password)throw Error("Desk unavailable");
    r=await fetch(result.href,init);
  }
  if(!r.ok)throw Error("Desk unavailable");
  return r.json();
}

async function passkeyLogin(req,db,ctx){
  if(req.method!=="POST" || req.headers.get("origin")!==site ||
     req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json"){
    return fail("Open Golden Pass Studio to sign in.",403);
  }
  const raw=await req.text();
  if(raw.length>200)return fail("Invalid sign-in request.",400);
  let body;
  try{body=JSON.parse(raw)}catch{return fail("Invalid sign-in request.",400)}
  if(typeof body?.ticket!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(body.ticket) || Object.keys(body).length!==1)
    return fail("Invalid sign-in request.",400);
  const denied=()=>fail("Use a registered Serandib CEO passkey and try again.",403);
  let temporary;
  try{
    // The existing Desk redeems the verifier's one-time ticket. The browser
    // never supplies a role, CEO code or Desk session to this endpoint.
    const grant=await deskRequest({op:"travel",ticket:body.ticket});
    if(grant.error || typeof grant.token!=="string" || !/^TR-[a-f0-9]{64}$/.test(grant.token))return denied();
    temporary=grant.token;
    // Older Desk versions report the role only on the owner list operation.
    // Do not cache, log or return any of the register contents.
    const owner=grant.role===undefined ? await deskRequest({op:"list",code:temporary}) : grant;
    if(owner.error || owner.role!=="CEO")return denied();
    const nonce="desk-"+(await digest(body.ticket)).slice(0,31);
    return await issueOwnerSession(db,nonce,Date.now(),true);
  }catch{
    return fail("CEO verification is temporarily unavailable. Please try again.",503);
  }finally{
    if(temporary){
      const close=deskRequest({op:"signOut",code:temporary}).catch(()=>{});
      if(ctx.waitUntil)ctx.waitUntil(close);else await close;
    }
  }
}
async function snapshot(db){
  const x=await db.prepare("SELECT (SELECT COUNT(*) FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL) n, (SELECT active FROM founding_settings WHERE id=1) a, (SELECT terms FROM founding_settings WHERE id=1) terms, (SELECT changed FROM founding_settings WHERE id=1) version").first();
  return {n:x.n,active:!!x.a&&x.n<maxMembers,full:x.n>=maxMembers,terms:termsForPass(x.terms||""),version:x.version||0};
}
// The public reference is independent of the sequential member number.
function couponFor(ref){
  return "F100-"+ref.slice(-16).toUpperCase().match(/.{4}/g).join("-");
}
function currentDay(now){
  return new Date(now+19800000).toISOString().slice(0,10);
}
function followDate(value,now){
 if(!value)return "";
 if(typeof value!=="string"||!/^\d{4}-\d\d-\d\d$/.test(value)||value<"2004-01-01"||value>currentDay(now)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)return null;
 return value;
}
function publicCard(m){
  return {id:m.id,name:m.name,joined:m.joined,coupon:couponFor(m.ref)};
}
// One durable request owns the entire pass. Notification failures never unlock it.
const passText={"en":[["Who can join","The Golden Pass is free. No payment or purchase is required. It is for the first 100 eligible Serandib followers who register. Applications close automatically at 100 registrations."],["Your two profiles","Follow Serandib Wedding Planning on Facebook and Instagram using your own accounts. Submit the profile links for those same two accounts and keep following from both."],["How we check","With every enquiry we compare both accounts, the dates you followed and how long you have followed us with our internal records. We clarify any missing details before confirming eligibility, to treat everyone fairly."],["Valid until your wedding","There is no fixed expiry date. Use your pass for your wedding, whenever it takes place. Registration does not reserve a date. Services are subject to availability."],["Your 40% saving","Choose one, several or all three services. Get 40% off the genuine standard Serandib fee for each selected service or package. Travel and external supplier fees are excluded. This offer cannot be combined with other offers."],["One enquiry only","Enter your code and registered WhatsApp number on the Golden Pass enquiry page. Select all services together, then submit via the website or choose WhatsApp. A successful submission uses the code once, even before you send the chat message. Keep your reference for changes."]],"si":[["සාමාජිකත්වය ලැබෙන්නේ කාටද?","Golden Pass එක නොමිලේ. මුදල් ගෙවීමක් හෝ සේවාවක් මිලදී ගැනීමක් අවශ්‍ය නැහැ. ලියාපදිංචි වන සුදුසුකම් ඇති මුල්ම Serandib අනුගාමිකයන් 100 දෙනාට මෙය හිමි වෙනවා. 100 දෙනා සම්පූර්ණ වුණාම අයදුම්පත් භාරගැනීම ස්වයංක්‍රීයව නවතිනවා."],["ඔබේම ගිණුම් දෙක","ඔබේම Facebook සහ Instagram ගිණුම්වලින් Serandib Wedding Planning පිටු දෙකම අනුගමනය කරන්න. අයදුම්පතට එම ගිණුම් දෙකේම ප්‍රොෆයිල් සබැඳි ඇතුළත් කරන්න. එම ගිණුම්වලින්ම දිගටම අපව අනුගමනය කරන්න."],["තොරතුරු පරීක්ෂා කරන ආකාරය","සෑම විමසීමකදීම ගිණුම් දෙක, අපව අනුගමනය කළ දිනයන් සහ අනුගමනය කළ කාලය අපගේ අභ්‍යන්තර වාර්තා සමඟ සසඳනවා. සැමට සාධාරණව සැලකීමට, අපැහැදිලි තොරතුරු තිබුණොත් සුදුසුකම තහවුරු කිරීමට පෙර ඒවා පැහැදිලි කරගන්නවා."],["විවාහ දිනය තෙක් වලංගුයි","නිශ්චිත කල් ඉකුත් වීමේ දිනයක් නැහැ. ඔබේ විවාහය කවදා පැවැත්වුණත් එතෙක් මෙය භාවිත කළ හැකියි. ලියාපදිංචියෙන් දිනය වෙන් වෙන්නේ නැහැ. සේවා ලබාදීම අදාළ දිනයේ ඇති ඉඩකඩ අනුවයි."],["ඔබට ලැබෙන 40% වට්ටම","සේවා එකක්, කිහිපයක් හෝ තුනම තෝරන්න. තෝරන සෑම සේවාවකම හෝ පැකේජයකම සැබෑ සාමාන්‍ය Serandib ගාස්තුවෙන් 40%ක් අඩු කරනවා. බාහිර සැපයුම්කරුවන්ගේ ගාස්තු හා ගමන් වියදම් අදාළ නැහැ. වෙනත් දීමනා සමඟ එකතු කළ නොහැකියි."],["එක් විමසීමකට පමණයි","Golden Pass විමසීම් පිටුවේ කේතය හා ලියාපදිංචි WhatsApp අංකය ඇතුළත් කරන්න. අවශ්‍ය සේවා සියල්ල එකවර තෝරා වෙබ් අඩවියෙන් හෝ WhatsApp විකල්පයෙන් යොමු කරන්න. විමසීම සාර්ථකව සටහන් වූ විට කේතය භාවිත වී අවසන්. WhatsApp පණිවිඩය යවන්නේ ඉන් පසුවයි. වෙනස්කම් සඳහා යොමු අංකය තබාගන්න."]]};
const bilingualTerms=["si","en"].map(lang=>passText[lang].map(([title,text],n)=>(n+1)+". "+title+"\n"+text).join("\n\n")).join("\n\n");
function termsForPass(t){return bilingualTerms}
function isWebPass(r){return (r.channel||JSON.parse(r.review||'{}').channel)==="Website"}
function profileLink(raw,ig){
 const text=clean(raw,350);
 if(!text||/\s/.test(text))return "";
 try{
  const u=new URL(text),domain=ig?"instagram.com":"facebook.com";
  if(!["https:","http:"].includes(u.protocol)||u.username||u.password||u.port||![domain,"www."+domain,"m."+domain].includes(u.hostname))return "";
  const path=u.pathname.replace(/\/$/,"");
  if(!ig&&path==="/profile.php"&&/^\d{3,24}$/.test(u.searchParams.get("id")||""))return "https://www.facebook.com/profile.php?id="+u.searchParams.get("id");
  if(!ig&&/^\/share\/[a-z0-9_-]{4,100}$/i.test(path))return "https://www.facebook.com"+path+"/";
  if(!(ig?/^\/[a-z0-9_.]{1,30}$/i:/^\/[a-z0-9._-]{1,100}$/i).test(path)||/^\/(p|reels?|accounts|explore|stories|watch|groups|events|share|pages|profile\.php|login|l\.php|marketplace|help|photo\.php|settings|direct|sharer\.php)$/i.test(path))return "";
  return "https://www."+domain+path+"/";
 }catch{return ""}
}
function passBody(m,r){
 const p=JSON.parse(m.source);
 const payload=JSON.parse(r.review||"{}"),web=isWebPass(r),pkg=r.packages||payload.packages||"";
 const protect=s=>/^[=+@-]/.test(s)?"'"+s:s;
 const code=m.id?couponFor(m.ref):"F100-DEMO-DEMO-DEMO-DEMO";
 const lines=["GOLDEN PASS | "+r.ticket,"Member | "+(m.id?"SWP-F"+String(m.id).padStart(3,"0"):"TEST ONLY"),
 "Registered | "+currentDay(m.joined),"Home | "+m.district,"Age | "+(p.age||"—"),"Facebook | "+(p.fb||"—"),"Instagram | "+(p.ig||"—"),
 "Wedding | "+r.event_date,"Venue | "+r.area,"Note | "+(r.message||"—"),"Channel | "+(web?"Website":"WhatsApp"),"Packages | "+(pkg||"—")];
 if(web)return new URLSearchParams({
  "entry.1204836107":protect(m.name),"entry.236080911":"","entry.1969684539":m.phone,
  "entry.99424861":r.service,"entry.1179713667":code,"entry.1766454496":r.event_date,
  "entry.1495782867":protect(r.area),"entry.2093234247":"","entry.1874064472":lines.join("\n"),
  "entry.427814898":protect(pkg),"entry.227290243":"","entry.531066937":""
 });
 return new URLSearchParams({
  "entry.1989784498":/^[=+\-@]/.test(m.name)?"'"+m.name:m.name,
  "entry.1359640738":m.phone,"entry.1681446491":lines.join("\n"),
  "entry.1445007639":r.service,"entry.880652112":m.id?couponFor(m.ref):"F100-DEMO-DEMO-DEMO-DEMO",
  "entry.1183698198":protect(pkg),"entry.929804791":"","entry.504174933":""
 });
}
async function notifyPass(m,r){
 return submitForm(isWebPass(r),passBody(m,r));
}
async function submitForm(web,fields){
 try{
  const result=await fetch(web?"https://docs.google.com/forms/d/e/1FAIpQLSewRLq8Vox6QqEsX6zylSP2rvhYmKbMeVgSbBtefBeamG0CVg/formResponse?hl=en":"https://docs.google.com/forms/d/e/1FAIpQLScB0bx8WstvHxcuMTEOqIjZMXTIpu-Q0Z9X3ZwimqzxJJQc1Q/formResponse?hl=en",{
   method:"POST",body:fields.toString(),redirect:"manual",signal:AbortSignal.timeout(9000),
   headers:{"Content-Type":"application/x-www-form-urlencoded","Accept-Language":"en"}});
  return result.ok&&/>\s*Your response has been recorded\.\s*</i.test(await result.text());
 }catch{return false}
}
// Keep the original ID for enquiries, financial history and Excel. A tombstone
// frees the unique phone slot without ever reassigning the old pass or its ID.
async function deleteMember(db,b,now,retry){
 if(!Number.isSafeInteger(b.member)||b.member<1||b.confirm!==true)return fail("Confirm this action.");
 let row;
 if(retry){
   row=await db.prepare(`UPDATE founding_members SET source=json_set(source,'$.deletionAlert','pending','$.attemptAt',?)
     WHERE id=? AND json_extract(source,'$.deletedAt') IS NOT NULL
       AND json_extract(source,'$.deletionAlert') IN ('pending','check')
       AND json_extract(source,'$.attemptAt')<=? RETURNING id,source`).bind(now,b.member,now-30000).first();
 }else{
   if(typeof b.ref!=="string"||!b.ref)return fail("Select a member.");
   row=await db.prepare(`UPDATE founding_members SET
     source=json_set(source,'$.deletedPhone',phone,'$.deletedAt',?,'$.deletionAlert','pending','$.attemptAt',?),
     phone='deleted:'||id
     WHERE id=? AND ref=? AND json_extract(source,'$.deletedAt') IS NULL RETURNING id,source`)
     .bind(now,now,b.member,b.ref).first();
 }
 if(!row)return fail(retry?"Check the Sheet and wait 30 seconds before retrying.":"Membership changed. Refresh the register.",409);
 const member="SWP-F"+String(row.id).padStart(3,"0");
 const when=localTime(JSON.parse(row.source).deletedAt);
 // Audit event only. Never send a customer name, contact details or coupon.
 const submitted=await submitForm(false,new URLSearchParams({
   "entry.1989784498":"Golden Pass · Deleted from system",
   "entry.1359640738":member,
   "entry.1681446491":"Deleted from system | "+member+" | "+when+" Sri Lanka | Owner action · No enquiry",
   "entry.1445007639":"Golden Pass · Deletion record"
 }));
 try{
   await db.prepare(`UPDATE founding_members SET source=json_set(source,'$.deletionAlert',?)
     WHERE id=? AND json_extract(source,'$.attemptAt')=?`).bind(submitted?"submitted":"check",row.id,now).run();
 }catch{ /* Pending records remain visible for reconciliation. */ }
 return reply({done:true,submitted});
}
async function sendPass(db,m,r){
 const result=await notifyPass(m,r);
 try{await db.prepare("UPDATE founding_requests SET review=json_set(COALESCE(NULLIF(review,''),'{}'),'$.alert',?) WHERE ticket=?").bind(result?"submitted":"check",r.ticket).run()}catch{}
 return result;
}
async function retryPass(db,b,now){
 const ticket=clean(b.ticket,20);
 const r=await db.prepare("UPDATE founding_requests SET review=json_set(COALESCE(NULLIF(review,''),'{}'),'$.alert','pending','$.attempt',?) WHERE member IN (SELECT id FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL) AND ticket=? AND COALESCE(json_extract(NULLIF(review,''),'$.alert'),'') IN ('check','pending') AND COALESCE(json_extract(NULLIF(review,''),'$.attempt'),received)<? RETURNING *").bind(now,ticket,now-30000).first();
 if(!r)return fail("Wait 30 seconds and check the inbox before retrying.",409);
 const m=await db.prepare("SELECT id,phone,name,district,joined,source,ref FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL AND id=?").bind(r.member).first();
 if(!m)return fail("Membership no longer available.",409);
 return reply({submitted:await sendPass(db,m,r)});
}
async function samplePass(now,b){
 const channel=b.channel==="Website"?"Website":"WhatsApp";
 const m={id:0,name:"SERANDIB QA · [TEST] Golden Pass · "+channel,phone:channel==="Website"?"+12025550101":"+12025550102",district:"Colombo",joined:now,source:JSON.stringify({age:"26",fb:"Sample profile",ig:"Sample profile"})};
 const r={channel,packages:"Sample · Essential",ticket:"ENQ-"+random().slice(-12).toUpperCase(),event_date:currentDay(now+86400000*170),area:"Galle · Sample venue",message:"Sample email only. No customer, membership or booking was created.",service:services.join(", ")};
 return reply({submitted:await notifyPass(m,r),ticket:r.ticket});
}
async function requestService(db,b,now){
  const code=clean(b.coupon,40).replace(/[\s-]/g,"").toUpperCase(),phone=normalisePhone(b.phone);
  const channel=b.channel==="WhatsApp"?"WhatsApp":"Website",packages=clean(b.packages,120);
  if(!["WhatsApp","Website"].includes(b.channel)||b.packages&&!packages&&String(b.packages).trim())return fail("Select a channel and check package details. Refresh if needed.");
  const picks=Array.isArray(b.services)?b.services:[];
  if(!picks.length||picks.length>3||picks.some(s=>!services.includes(s))||new Set(picks).size!==picks.length||b.singleUse!==true)return fail("Select all your services and confirm that this is your only enquiry. Refresh the form if needed.");
  const service=services.filter(s=>picks.includes(s)).join(", "),event=clean(b.event,10),area=clean(b.area,80),message=clean((typeof b.message==="string"?b.message:"").replace(/[\r\n\t]+/g," "),600);
  if(b.agree!==true||b.website||!area||!/^\d{4}-\d{2}-\d{2}$/.test(event)||!Number.isFinite(Date.parse(event))||new Date(event).toISOString().slice(0,10)!==event||event<currentDay(now))return fail("Check your wedding date, location and contact permission.");
  if(b.message&&typeof b.message!=="string"||b.message?.trim()&&!message)return fail("Use up to 600 characters and omit angle brackets.");
  const mismatch=()=>fail("Check the coupon and registered WhatsApp number. Contact Serandib if you need help.");
  if(!phone||!/^F100[A-F0-9]{16}$/.test(code))return mismatch();
  const m=await db.prepare("SELECT id,phone,name,district,ref,joined,source FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL AND phone=? AND substr(ref,-16)=?").bind(phone,code.slice(4).toLowerCase()).first();
  if(!m)return mismatch();

  const ticket="ENQ-"+random().slice(-12).toUpperCase();
  const created=await db.prepare(`INSERT OR IGNORE INTO founding_requests(member,service,ticket,event_date,area,message,received,review)
    SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM founding_members WHERE id=? AND json_extract(source,'$.deletedAt') IS NULL) AND NOT EXISTS (SELECT 1 FROM founding_requests WHERE member=?)
    AND NOT EXISTS (SELECT 1 FROM founding_history WHERE member=?)`).bind(m.id,service,ticket,event,area,message,now,JSON.stringify({alert:"pending",channel,packages}),m.id,m.id,m.id).run();
  if(!created.meta.changes){
    const prior=await db.prepare("SELECT ticket FROM founding_requests WHERE member=? LIMIT 1").bind(m.id).first();
    return fail("This Golden Pass has already been used. No new enquiry was sent. Contact Serandib to make changes"+(prior?" to "+prior.ticket:"")+".",409);
  }
  await sendPass(db,m,{ticket,service,event_date:event,area,message,channel,packages});
  return reply({ticket},201);
}

async function reviewRequest(db,b,now){
  const ticket=clean(b.ticket,20);
  if(!/^ENQ-[A-F0-9]{12}$/.test(ticket))return fail("Invalid enquiry.");
  let change;
  if(b.action==="review"){
    const fb=followDate(b.fbObserved,now),ig=followDate(b.igObserved,now);
    const outcome=clean(b.outcome,40),note=clean(b.note,300);
    if(fb===null||ig===null||!["Checked","Needs clarification","No history available"].includes(outcome)||b.matched!==true||(!note&&b.note))return fail("Check the details and the review note.");
    const checked=b.followChecks===true;
    if(outcome==="Checked"&&(!checked||((!fb||!ig)&&!note)))return fail("Confirm both accounts. Record both dates or explain which records support your check.");
    const rec=await db.prepare("SELECT m.joined FROM founding_members m JOIN founding_requests r ON m.id=r.member WHERE r.ticket=?").bind(ticket).first();
    if(!rec||outcome==="Checked"&&[fb,ig].some(day=>day&&day>currentDay(rec.joined)))return fail("The accounts must have followed by the application date. Check the dates or use Needs clarification.");
    change=await db.prepare("UPDATE founding_requests SET review=json_patch(COALESCE(NULLIF(review,''),'{}'),?),reviewed=? WHERE member IN (SELECT id FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL) AND ticket=?").bind(JSON.stringify({outcome,note,fb,ig,checked}),now,ticket).run();
  }else if(b.action==="contacted"){
    change=await db.prepare("UPDATE founding_requests SET contacted=? WHERE member IN (SELECT id FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL) AND ticket=? AND contacted IS NULL").bind(now,ticket).run();
  }else return fail("Unknown action.");
  return change.meta.changes?reply({done:true}):fail("Refresh and check the enquiry.",409);
}

async function enroll(db,req,b,now){
  const state=await snapshot(db);
  if(!state.active)return fail("Registration is closed.",409);
  if(b.version!==state.version||b.following!==true||b.conditions!=="gp-wedding-v2")return fail("Terms changed. Refresh the page and review the new terms.",409);
  const name=clean(b.name,64),phone=normalisePhone(b.phone),district=clean(b.district,56),wedding="",service="Still deciding";
  const age=clean(b.age,3),fb=profileLink(b.fb,false),ig=profileLink(b.ig,true);
  if(b.website||b.agree!==true||name.length<2||!phone||district.length<2||!/^\d{2,3}$/.test(age)||+age<18||+age>120)return fail("Check your name, WhatsApp number, home area, age (18+) and consent.");
  if(!fb||!ig)return fail("Paste both full profile links from Facebook and Instagram. Use your profile, not a post or Reel.");
  const source=JSON.stringify({age,fb,ig,following:true,conditions:b.conditions,from:["fb","ig"].includes(b.from)?b.from:"direct"});
  const device=await digest([req.headers.get("cf-connecting-ip")||"private",Math.floor(now/86400000),"founding100"].join("|"));
  const ref=random().slice(-16);
  const row=await db.prepare(`INSERT OR IGNORE INTO founding_members (id,name,phone,district,wedding,service,source,consent,joined,terms,ref,device)
    SELECT (SELECT COALESCE(MAX(id),0)+1 FROM founding_members),?,?,?,?,?,?,?,?,?,?,?
    FROM founding_settings WHERE id=1 AND active=1 AND changed=?
    AND (SELECT COUNT(*) FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL)<100
    AND NOT EXISTS(SELECT 1 FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL AND (lower(json_extract(source,'$.fb'))=lower(?) OR lower(json_extract(source,'$.ig'))=lower(?)))
    AND (SELECT COUNT(*) FROM founding_members WHERE device=? AND joined>?)<5
    RETURNING id,name,ref,joined`).bind(name,phone,district,wedding,service,source,0,now,state.terms,ref,device,state.version,fb,ig,device,now-600000).first();
  if(!row)return fail("We could not register this entry. One membership per number and profile. Check availability or contact Serandib for help.",409);
  return reply({member:publicCard(row)},201);
}
// Render exactly the same sign-in options on first visit and when the dashboard locks.
const accessStyle='<link rel="stylesheet" href="/golden-pass-access.css?v=1">';
const accessScript=nonce=>`<script nonce="${nonce}" src="/golden-pass-login.js?v=2" data-verifier="${passkeyService}"></script>`;
function accessPanel(expired){
  return `<main class="studio-access" aria-labelledby="studioTitle">
  <div class="studio-frame">
    <div class="studio-art" aria-hidden="true"><img src="/GoldenPass?api=art" alt="" width="680" height="850"></div>
    <div class="studio-entry">
    <img class="wordmark" src="/assets/brand/serandib-wordmark-navy.svg" width="300" height="100" alt="Serandib Wedding Planning">
    <div class="access-label" id="accessState">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
        <rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>
      </svg>${expired?"Session ended":"Owner access"}
    </div>
    <h1 id="studioTitle" tabindex="-1" aria-describedby="accessState accessIntro">Golden Pass <em>Studio</em></h1>
    <p class="access-copy" id="accessIntro">${expired?"Sign in again to view your members and enquiries.":"Use your Serandib CEO passkey and confirm with your fingerprint, face or device PIN."}</p>
    <div class="studio-options">
      <button id="ceo" type="button" class="primary" disabled>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
          <path d="M5 5a10 10 0 0 1 14 0M2 12a10 10 0 0 1 .65-3.5M22 12a10 10 0 0 0-.65-3.5M4 18c1-2 1-4 1-6a7 7 0 0 1 14 0c0 2 .15 4 1 6M7 20c1-2 1.4-5.4 1.4-8a3.6 3.6 0 0 1 7.2 0c0 4 .5 6.4 1.6 8.3M12 12c0 3.5-.6 7-1.8 10M13.8 19l.8 3"/>
        </svg>Use CEO passkey
      </button>
      <button id="phone" type="button" disabled>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
          <rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 5h4m-3 14h2"/>
        </svg>Use a nearby phone
      </button>
    </div>
    <div id="feedback" role="status" aria-live="polite"></div>
    <noscript>Enable JavaScript to use your CEO passkey.</noscript>
    <details><summary>Using another device? · <span lang="si">වෙනත් උපාංගයකින්</span></summary>
      <p>Turn on Bluetooth on both devices. Choose a phone in the browser prompt, then scan its QR code with the phone that holds your CEO passkey and approve there.</p>
      <p lang="si">උපාංග දෙකේම Bluetooth සක්‍රිය කරන්න. ඔබේ CEO passkey එක ඇති දුරකථනයෙන් තිරයේ QR කේතය scan කර, දුරකථනයෙන් තහවුරු කරන්න.</p>
      <p>New passkeys are managed in <a href="/desk">CEO Desk</a>.</p>
    </details>
    <div class="studio-links"><a href="${studio}/" rel="noreferrer">Sign in with ChatGPT</a><a href="/GoldenPass">Back to Golden Pass</a></div>
    </div>
  </div></main>`;
}
function ownerSignIn(req,expired,pageVisit){
  if(!pageVisit || !req.headers.get("accept")?.includes("text/html")){
    return reply({code:"STUDIO_SIGN_IN_REQUIRED",error:expired?"Your session ended. Sign in again.":"Owner sign-in required."},403);
  }
  const nonce=random();
  const markup=`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#092f40">
    <title>${studioTitle}</title><link rel="stylesheet" href="/maison-fonts.css">${accessStyle}</head>
    <body style="margin:0">${accessPanel(expired)}${accessScript(nonce)}</body></html>`;
  return new Response(req.method==="HEAD"?null:markup,{status:403,headers:{...common,
    "content-type":"text/html; charset=utf-8",
    "permissions-policy":"publickey-credentials-get=(self)",
    "content-security-policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; connect-src 'self' "+passkeyService+"; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"}});
}

async function handle(ctx){
  const {request:req,env}=ctx;
  const url=new URL(req.url),api=url.searchParams.get("api"),now=Date.now(),db=env.FOUNDING_DB;
  if(url.origin!==site)return new Response("Use the official Serandib membership page.",{status:404,headers:common});
  const legacyStudio=url.searchParams.has("studio");
  const ownerPage=url.pathname===studioPath || url.pathname===studioPath+"/" || legacyStudio;
  const pageVisit=(req.method==="GET" || req.method==="HEAD") && !url.searchParams.has("api");
  const destination=ownerPage ? studioPath : "/GoldenPass";
  // Normalize all known aliases in one hop. Never redirect POSTs or relative API calls.
  if (pageVisit && (url.pathname!==destination || legacyStudio)) {
    url.pathname=destination;
    if(legacyStudio)url.searchParams.delete("studio");
    return new Response(null, {status:308,headers:{...common,location:url.href}});
  }
  if(req.method==="GET"&&api==="art")return new Response(Uint8Array.from(atob(photo),c=>c.charCodeAt(0)),{headers:{"content-type":"image/webp","cache-control":"public, max-age=86400"}});
  if(!db)return fail("Membership registration is closed.",503);
  if(req.method==="POST"&&Number(req.headers.get("content-length")||0)>8192)return fail("Request too large.",413);
  if(api==="ceo-passkey" && url.pathname===studioPath)return passkeyLogin(req,db,ctx);
  if(api==="login"&&req.method==="POST")return login(req,db,now);
  const admin=ownerPage||!["status","join","enquire",null].includes(api);
  let sid="",expires=0;
  if(admin){
    const cookie=getCookie(req);
    if(!/^[a-f0-9]{64}$/.test(cookie))return ownerSignIn(req,false,pageVisit && ownerPage);
    sid=await digest(cookie);
    const access=await db.prepare("SELECT expires FROM founding_access WHERE session=? AND expires>?").bind(sid,now).first();
    if(!access)return ownerSignIn(req,true,pageVisit && ownerPage);
    expires=Number(access.expires);
  }
  if(req.method==="GET" || pageVisit){
    if(api==="status"){
      const s=await snapshot(db);
      return reply({active:s.active,full:s.full,paused:!!s.version&&!s.active&&s.n>0,terms:s.active?s.terms:"",version:s.active?s.version:0});
    }
    if(api==="register.xlsx"){
      const rows=await db.prepare("SELECT id,name,phone,joined,source FROM founding_members ORDER BY id DESC").all();
      return new Response(register(rows.results),{headers:{...common,
        "content-type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition":'attachment; filename="Golden-Pass-'+currentDay(now)+'.xlsx"'}});
    }
    if(api==="members"){
      const [list,hist,requests]=await db.batch([db.prepare("SELECT id,name,phone,district,wedding,service,source,consent,joined,terms,ref FROM founding_members ORDER BY id DESC"),db.prepare("SELECT * FROM founding_history ORDER BY redeemed DESC"),db.prepare("SELECT * FROM founding_requests ORDER BY received DESC")]);
      const members=[],deleted=[],removed=new Set();
      for(const m of list.results){
        const p=JSON.parse(m.source);
        if(p.deletedAt){
          removed.add(m.id);
          deleted.push({id:m.id,when:localTime(p.deletedAt),alert:p.deletionAlert});
        }else members.push({...m,...publicCard(m)});
      }
      return reply({...await snapshot(db),members,deleted,history:hist.results,requests:requests.results.filter(r=>!removed.has(r.member))});
    }
    if(api)return fail("Not found.",404);
    const nonce=random();
    return new Response(req.method==="HEAD"?null:page(ownerPage,nonce,expires-Date.now()),{headers:{...common,
      ...(ownerPage?{"permissions-policy":"publickey-credentials-get=(self)"}:{}),"content-type":"text/html; charset=utf-8","content-security-policy":"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'"+(ownerPage?" "+passkeyService:"")+"; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}});
  }
  if(req.method!=="POST"||req.headers.get("origin")!==site||!req.headers.get("content-type")?.startsWith("application/json"))return fail("Invalid request.",403);
  const raw=await req.text();if(raw.length>6000)return fail("Request too large.",413);
  let b;try{b=JSON.parse(raw)}catch{return fail("Invalid request.")}
  if(!b||Array.isArray(b)||typeof b!=="object")return fail("Invalid request.");
  if(api==="join")return enroll(db,req,b,now);
  if(api==="enquire")return requestService(db,b,now);
  if(!admin)return fail("Not found.",404);
  if(api==="logout"){
    await db.prepare("UPDATE founding_access SET session=? WHERE session=?").bind(random(),sid).run();
    return reply({done:true},200,{"set-cookie":loginCookie+"=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"});
  }
  if(api==="delete-member"||api==="retry-deletion")return deleteMember(db,b,now,api==="retry-deletion");
  if(api==="settings"){
    const state=await snapshot(db),terms=bilingualTerms;
    if(b.version!==state.version||state.full)return fail("Refresh the dashboard and check availability.",409);
    if(b.active!==true&&b.active!==false||b.active&&(b.confirm!=="OPEN 100"||terms.length<35||!terms.includes("40%")))return fail("Check the offer terms and confirmation.");
    const write=await db.prepare(`INSERT INTO founding_settings(id,active,terms,changed)
      SELECT 1,?,?,? WHERE COALESCE((SELECT changed FROM founding_settings WHERE id=1),0)=? AND (SELECT COUNT(*) FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL)<100
      ON CONFLICT(id) DO UPDATE SET active=excluded.active,terms=excluded.terms,changed=excluded.changed`).bind(b.active?1:0,terms,now,state.version).run();
    return write.meta.changes?reply({done:true}):fail("Settings changed. Please refresh.",409);
  }
  if(api==="test-pass"&&b.confirm===true)return samplePass(now,b);
  if(api==="retry-pass")return retryPass(db,b,now);
  if(api==="review")return reviewRequest(db,b,now);
  if(api==="redeem"){
    if(!Number.isInteger(b.member)||!services.includes(b.service)||!Number.isSafeInteger(b.base)||b.base<1||b.base>100000000||b.confirm!==true)return fail("Check the service and standard fee.");
    const member=await db.prepare("SELECT joined FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL AND id=? AND ref=?").bind(b.member,b.ref).first();
    if(!member)return fail("Invalid membership.",409);
    const r=await db.prepare("INSERT OR IGNORE INTO founding_history(member,service,base,saved,redeemed) SELECT id,?,?,?,? FROM founding_members WHERE json_extract(source,'$.deletedAt') IS NULL AND id=? AND ref=? AND EXISTS(SELECT 1 FROM founding_requests WHERE member=? AND instr(', ' || service || ', ', ', ' || ? || ', ')>0 AND reviewed IS NOT NULL AND contacted IS NOT NULL AND json_extract(review,'$.outcome')='Checked' AND json_extract(review,'$.checked')=1)").bind(b.service,b.base,Math.round(b.base*40)/100,now,b.member,b.ref,b.member,b.service).run();
    return r.meta.changes?reply({done:true}):fail("Check the enquiry review and contact status. A service can be redeemed only once.",409);
  }
  return fail("Not found.",404);
}
export async function onRequest(ctx){try{return await handle(ctx)}catch{return fail("The membership service is unavailable. Please try again later.",503)}}


const layout=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#073044"><title>Golden Pass · Serandib Wedding Planning</title><link rel="icon" href="/assets/brand/serandib-icon.svg"><link rel="stylesheet" href="/maison-fonts.css"><style>*{box-sizing:border-box}html{color-scheme:light;scroll-behavior:smooth}body{margin:0;color:#073044;background:#f7f5f0;font:16px/1.55 Inter,Arial,sans-serif;--ink:#073044;--paper:#f7f5f0;--gold:#78553e;--line:#d6d9d3;--serif:"Instrument Serif",Georgia,serif}p,h1,h2,h3{margin:0}h1,h2,h3,.number{font-family:var(--serif);font-weight:400;line-height:1.02}h1{font-size:clamp(52px,6.1vw,90px);letter-spacing:-.028em}h2{font-size:clamp(36px,3.8vw,54px)}h3{font-size:30px}p{color:#294b59}em{font-weight:400}a{color:inherit;text-underline-offset:4px}button,.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;font:500 15px/1.35 Inter,Arial;min-height:46px;border:1px solid var(--ink);border-radius:60px;color:var(--paper);background:var(--ink);padding:12px 22px;text-decoration:none}button:hover,.btn:hover{background:#275363;color:white}button:disabled{opacity:.55;cursor:wait}.line{color:var(--ink);background:transparent;border:1px solid #a3b3b5}.text{color:var(--ink);background:none;border:0;padding:0 6px;text-decoration:underline;text-underline-offset:5px}.text:hover{color:var(--gold);background:none}button:focus-visible,a:focus-visible,input:focus,select:focus,textarea:focus{outline:3px solid #b49062;outline-offset:3px}header,.row,.between,nav,footer{display:flex;align-items:center;flex-wrap:wrap;gap:14px}.between,header,footer{justify-content:space-between}header,footer{padding:18px 5.5vw;border-bottom:1px solid var(--line)}header img{width:165px;height:auto;display:block}nav{gap:26px;font-size:14px}nav a,footer a{text-decoration:none}nav a:hover,footer a:hover{text-decoration:underline}.eyebrow{font:500 12px/1.55 Inter,Arial;letter-spacing:.17em;text-transform:uppercase;color:var(--gold)}small,.small,footer{font:14px/1.55 Inter,Arial;color:#415c63}footer{border:0;border-top:1px solid var(--line);padding-block:24px}.hero{display:grid;grid-template-columns:1fr 1fr;min-height:min(750px,calc(100svh - 90px))}.photo{background:#09232b url("?api=art") center/cover;min-height:620px}.intro{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:23px;padding:6vw}.intro h1{font-size:clamp(69px,7.7vw,130px);line-height:.94}.intro h1 em{color:var(--gold)}.intro p{max-width:450px;font-size:17px}.intro .row{gap:10px}.status{display:inline-flex;gap:8px;align-items:center;font-size:14px;padding:5px 13px;border-radius:18px;background:#e9e6de;color:var(--gold)}.on{background:#ddeadf;color:#1b5037}.warm{color:var(--gold)}.links{display:flex;flex-wrap:wrap;align-items:center;gap:10px}.links a{font-size:15px;display:inline-flex;align-items:center;gap:8px}.links svg{width:19px;height:19px}.terms{white-space:pre-wrap;overflow-wrap:anywhere;font-size:15px}.inner{max-width:1240px;margin:0 auto;padding:42px 5vw 68px}.stack{display:grid;align-content:start;gap:20px}.section{margin-top:32px}.panel{padding:28px;border:1px solid var(--line);border-radius:14px;background:#fffefa}.band{background:#073044;color:var(--paper);padding:30px;border-radius:15px}.band .eyebrow,.band p,.band small{color:#e7ded0}.band button{color:var(--ink);background:var(--paper);border-color:var(--paper)}.band button:hover{background:#eee3d6}.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}.cols{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(292px,1fr);gap:24px;align-items:start}.forms{width:min(820px,92vw);margin:44px auto 64px}input,select,textarea{border-radius:8px;font:inherit;color:var(--ink);background:white;border:1px solid #a7b6b6;padding:12px;width:100%;min-width:0;margin-top:6px}label{font-size:15px;display:block}textarea{resize:vertical}summary{cursor:pointer}input[type=checkbox]{width:20px;height:20px;flex:none;margin:2px 0;accent-color:#073044}.check{display:flex;align-items:flex-start;gap:11px}.alert{color:#8e3222;white-space:pre-line}.card{max-width:580px;margin:auto}.card canvas,.art{width:100%;height:auto;display:block;border-radius:10px}#toast{position:fixed;bottom:22px;left:50%;transform:translateX(-50%);width:max-content;max-width:90vw;padding:16px 24px;color:white;background:#123544;box-shadow:0 10px 50px #0002;border-radius:10px;z-index:10}#toast:empty,[hidden]{display:none!important}.number{font-size:68px}.track{background:#ffffff30;height:5px;overflow:hidden;border-radius:3px}.track div{background:#f4dfba;height:100%}.members{display:grid}.member{width:100%;border:0;border-top:1px solid var(--line);background:none;color:var(--ink);text-align:left;justify-content:space-between;border-radius:0;padding:15px 3px;overflow-wrap:anywhere}.member:hover{background:#f3eee7;color:var(--ink)}.member span{max-width:100%}.tabs{display:flex;flex-wrap:wrap;gap:6px}.tabs button{font-size:14px}.tabs .line{border-color:transparent}.divider{border-top:1px solid var(--line);padding-top:18px}.art{max-height:520px;object-fit:contain}.artLayout{display:grid;grid-template-columns:1fr 1fr;gap:30px;align-items:start}.info{overflow-wrap:anywhere}dialog{padding:26px;color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:16px;width:min(600px,94vw);max-height:90svh}dialog::backdrop{background:#021723a8}input[type=search]{margin:0}.switch{display:flex;justify-content:space-between;align-items:center;gap:10px}.mid{text-align:center}.logo{display:block;height:62px;margin:auto}#live{font-variant-numeric:tabular-nums}.copy{white-space:pre-wrap;overflow-wrap:anywhere}.member small{display:block}.no{font-size:13px;letter-spacing:.05em;color:var(--gold)}@media(max-width:850px){.cols{grid-template-columns:1fr}.intro{gap:18px;padding:36px 5vw}.hero{min-height:0}.photo{min-height:540px}header img{width:138px}nav{gap:16px}.artLayout{grid-template-columns:1fr 1fr;gap:16px}}@media(max-width:690px){.hero,.grid,.artLayout{grid-template-columns:1fr}.photo{min-height:0;height:32svh;min-height:220px;background-position:center 55%}.intro{padding:34px 6vw 44px}.intro h1{font-size:66px}.intro h1 br{display:none}.intro p{font-size:16px}.panel,.band,dialog{padding:19px}.inner{padding-top:26px}nav .hideSmall{display:none}header,footer{padding:14px 5vw}header img{width:125px}header .eyebrow{font-size:11px;letter-spacing:.08em}nav{font-size:14px;gap:10px}.art{max-height:430px}.tabs{gap:2px}.tabs button{padding:10px 13px}.grid{gap:16px}.between{gap:12px}.stack{gap:16px}.member{flex-wrap:wrap}.forms{margin:24px auto}.number{font-size:54px}}@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
.voucher{background:#f3eee7;color:#073044;padding:16px 10px;border-radius:12px;display:grid;gap:6px;overflow-wrap:anywhere}.voucher strong{font-size:clamp(15px,3.1vw,22px);font-weight:500;letter-spacing:.018em}.card{min-width:0}button{white-space:normal}.small a{display:inline-block}input[type="month"],input[type="date"]{appearance:none;min-height:50px}.forms,.stack,.grid,.cols,.panel,.member{min-width:0}.forms .panel{overflow-wrap:anywhere}.member:focus-visible{outline-offset:0}#couponEntry{font-size:16px;min-height:44px;display:inline-flex;align-items:center}#enquiry h2{overflow-wrap:anywhere}@media(max-width:460px){.intro h1{font-size:58px}.links .btn{padding:11px 14px}.panel{padding:16px}.hero .photo{min-height:175px;height:26svh}} .intro{gap:18px;padding:5.3vw}.intro h1{font-size:clamp(68px,7.45vw,135px);line-height:1.04}.intro h3{max-width:425px;font-size:clamp(30px,2.65vw,44px);line-height:1.07}.intro .eyebrow{display:flex;align-items:center;gap:12px}.intro .eyebrow:before{content:"✦";font-size:21px;color:#ac7d36}.forms h2 em{color:#87612d}.hero .photo{background-position:center 54%}#registerLink,#joinBtn,#send{background:linear-gradient(105deg,#e4c487,#f9e8bc 56%,#dfb776);color:#073044;border:1px solid #bc9559;font-weight:600;min-height:52px}#registerLink:hover,#joinBtn:hover,#send:hover{box-shadow:0 4px 16px #78553e26;border-color:#8d6831}.intro .row{gap:20px}.terms{line-height:1.64}.terms#selection{padding:14px;background:#faf3e5}.picks{border:0;margin:0;padding:0;min-width:0}.picks legend{padding:0;font:30px/1.2 var(--serif);margin:5px 0 12px}.picks label{cursor:pointer;padding:14px;border-radius:10px;border:1px solid #d6d9d3;align-items:center;margin-bottom:8px}.picks label:has(input:checked){background:#fcf1d6;border-color:#b5985f}.picks b{margin-left:auto;color:#795631;font-size:14px;font-weight:500;white-space:nowrap}.voucher{background:linear-gradient(115deg,#eddaab,#fcf4e1,#efdbad)}.member small,.member span{overflow-wrap:anywhere}.links a{min-height:40px;padding:8px 16px}.alert:empty{display:none}.forms{scroll-margin-top:22px}#cardPanel:empty{display:none}#cardPanel .card{width:100%}#join label input{font-size:16px}.info .small{overflow-wrap:anywhere}.photo{position:relative}.photo:after{content:"";position:absolute;inset:20px;border:1px solid #fdf3dba8;pointer-events:none}@media(max-width:690px){.intro{padding:24px 6vw 30px;gap:14px}.intro h1{font-size:clamp(52px,15.2vw,77px)}.intro h3{font-size:30px}.intro .row{gap:14px}.intro .eyebrow{letter-spacing:.11em;font-size:11px;gap:6px}.photo:after{inset:10px}.hero .photo{height:26svh;min-height:165px}.grid>*{min-width:0}.picks label{font-size:14px;padding:12px 8px;gap:7px}.picks b{font-size:12px}.stack{min-width:0}.forms small{overflow-wrap:anywhere}#registerLink{padding-inline:16px}.links a{font-size:14px}.forms input{font-size:16px}}
[lang=si]{font-family:"Noto Serif Sinhala",sans-serif;line-height:1.9}#application{width:min(960px,92vw)}.termsHead{padding:24px 4px 8px}.termsHead h2{margin:10px 0 8px;font-size:clamp(38px,5vw,58px)}.termsHead p{color:#79562d;font-size:19px}.termsBody{display:grid;grid-template-columns:1fr 1fr;gap:30px}.passTerms{min-width:0}.passTerms h3{margin-bottom:14px;font-size:24px}.passTerms[lang=si] h3{font:20px/1.65 "Noto Serif Sinhala",serif}.passTerms>div{display:flex;gap:12px;padding:16px 0;border-top:1px solid #dfd5c3}.passTerms b{font-weight:600;color:var(--ink);font-size:16px}.passTerms p{margin-top:6px;font-size:15px;line-height:1.65}.passTerms[lang=si] p{line-height:1.98}.passTerms span{flex:none;font:italic 26px/1.05 var(--serif);color:#8d642b}.check>span{min-width:0}.check [lang=si],small[lang=si]{display:block;margin-top:6px;font-size:14px}.termsBox{border:1px solid #d9ceb6;border-radius:12px;padding:14px 20px}.pdfLink{font-weight:500;min-height:54px}.pdfLink:not([href]){opacity:.8}.card canvas,.card,.card>*{min-width:0;max-width:100%}#cardPanel .card{max-width:590px}.card,.panel,.forms,dialog,.stack{overflow-wrap:anywhere}.passLaunch{padding:13px;background:#f8f2e2;border-radius:12px}.passLaunch p{font-size:14px}.waChoice{display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:start}.waChoice input{margin:5px 0}.termsBody,.termsHead,.check,.info,.termsHead *{min-width:0}.forms .panel{padding:clamp(16px,3vw,32px)}.card .btn{white-space:normal}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}button,.btn,summary{overflow-wrap:anywhere}a[download]{width:100%}#application .links a{min-height:44px}.grid input{font-size:16px}#sheetTests{display:flex;flex-wrap:wrap;gap:8px}@media(max-width:760px){.termsBody,.grid{grid-template-columns:minmax(0,1fr)}.termsBody{gap:20px}.termsHead{padding:4px 0}.termsBox{padding:12px}.intro .eyebrow{font-size:10px}.picks legend{font-size:26px}.info{min-width:0}#application .links a{flex:1 1 auto}.passTerms>div{padding:12px 0;gap:10px}.passTerms p{font-size:15px}.forms{width:92vw}.intro{min-width:0}.intro h1{max-width:100%}.check{overflow-wrap:anywhere}.member,.between,.row,.tabs,.cols,.grid{min-width:0}.stack > *{min-width:0}}@media(max-width:370px){.intro h1{font-size:49px}.picks label{flex-wrap:wrap}.picks b{font-size:11px}.links{gap:5px}.intro .links a{padding:10px}.termsBody{min-width:0}.card button,.card .btn{padding:12px}.hero{grid-template-columns:minmax(0,1fr)}}

.termsBody{grid-template-columns:minmax(0,1fr);gap:8px}.passTerms summary{display:list-item;padding:14px 18px;background:#f6f0e6;border:1px solid #e5d5ba;border-radius:12px;color:#654724;font-weight:500;min-height:50px}.passTerms[open] summary{background:#073044;color:white;border-color:#073044;margin-bottom:8px}.passTerms[lang=si] summary{font-size:16px}.termsHead p.termBrief{font-size:15px;line-height:1.83;margin-top:8px;color:#234957}.termsHead .termBrief + .termBrief{margin-top:2px}.passTerms div>div{max-width:720px}.passLaunch input{width:20px;height:20px;flex:none;accent-color:#073044;margin:0}
</style><link rel="stylesheet" href="/golden-pass.css?v=edition-1"></head><body><div id="root"><main class="inner"><img class="logo" src="/assets/brand/serandib-wordmark-navy.svg" alt="Serandib"><p class="mid section">Golden Pass</p><noscript>Please enable JavaScript for membership updates.</noscript></main></div><div id="toast" role="status"></div><dialog id="dialog"></dialog>`;
const sharedCode=`"use strict";
const $=id=>document.getElementById(id), root=$("root"), modal=$("dialog"), socialURL=location.origin+"/GoldenPass", services=["Digital invitations","Bridal dressing","Wedding planning"], contact="https://wa.me/94707675485";
const val=s=>String(s??"").replace(/[&<>"]/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"})[s]);
const key=id=>"SWP-F"+String(id).padStart(3,"0"), date=t=>new Date(t).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Colombo"});
let toast,locked=false;
function tell(message){if(locked)return;$("toast").textContent=message;clearTimeout(toast);toast=setTimeout(()=>$("toast").textContent="",5000)}
function bind(id,click){if($(id))$(id).onclick=click}
async function api(path,body){
  if(locked)throw Error("Session ended");
  const r=await fetch("?api="+path,body?{method:"POST",referrerPolicy:"origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{cache:"no-store"});
  if(r.ok && path==="register.xlsx"){
    if(!r.headers.get("content-type")?.includes("spreadsheetml.sheet"))throw Error("Excel download unavailable.");
    const blob=await r.blob();
    if(locked)throw Error("Session ended");
    return blob;
  }
  const data=await r.json().catch(()=>({error:"Connection unavailable. Please refresh."}));
  if(r.status===403 && (path==="members" || data?.code==="STUDIO_SIGN_IN_REQUIRED") && typeof endStudioSession==="function")endStudioSession();
  if(locked)throw Error("Session ended");
  if(!r.ok||!data||data.error)throw Error(data?.error||"Try again later.");
  return data;
}
const header=owner=>'<header><a href="/"><img src="/assets/brand/serandib-wordmark-navy.svg" alt="Serandib Wedding Planning"></a>'+(owner?'<nav><a href="/GoldenPass" target="_blank" rel="noreferrer">Public page</a><button id="logout" class="text">Sign out</button></nav>':'<nav><a href="/invitations" class="hideSmall">Digital invitations</a><a href="/consultation" class="hideSmall">Bridal dressing</a><a class="concierge" href="'+contact+'" target="_blank" rel="noreferrer">Contact us'+jump+'</a></nav>')+'</header>';
const footer='<footer><span>Serandib Wedding Planning · Sri Lanka</span><a href="mailto:serandib.enquiries@gmail.com">serandib.enquiries@gmail.com</a></footer>';
const social='<div class="links"><a class="btn line" href="https://www.facebook.com/SerandibWeddingPlanning/" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 22v-9h3l.5-3H13V8q0-2 2-2h2V3h-3q-5 0-5 5v2H6v3h3v9z"/></svg>Facebook</a><a class="btn line" href="https://www.instagram.com/serandibweddingplanning/" target="_blank" rel="noreferrer"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".8"/></svg>Instagram</a></div>';
const picture=src=>new Promise((resolve,reject)=>{const p=new Image();p.onload=()=>resolve(p);p.onerror=()=>reject(Error("Could not load the artwork. Refresh and try again."));p.src=src});
const typefaces=()=>Promise.all(['80px "Instrument Serif"','italic 80px "Instrument Serif"','32px Inter'].map(s=>document.fonts.load(s)));
function write(c,str,y,style,color,width,x=c.canvas.width/2){
  c.textAlign="center";c.fillStyle=color;c.font=style;c.fillText(str,x,y,width||c.canvas.width-120);
}
function makePNG(canvas){return new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error("Image unavailable.")),"image/png"))}
async function download(canvas,name){const a=document.createElement("a");a.href=URL.createObjectURL(await makePNG(canvas));a.download=name+".png";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
const flower = '<svg class="blossom" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">'+
  [0,72,144,216,288].map(a=>'<g transform="rotate('+a+' 32 32)"><path d="M32 32C21 26 17 13 24 6C30 0 43 3 43 15C43 22 39 28 32 32Z" stroke-width="1.25"/><path d="M32 32C31 21 37 10 41 9M31 29C25 20 25 12 28 8M31 25C30 18 31 12 35 7" stroke-width=".75"/></g>').join('')+'</svg>';
const jump = '<svg class="jump" aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.35"><path d="M2 12h19m-7-7 7 7-7 7"/></svg>';
const lock = '<svg aria-hidden="true" width="17" height="19" viewBox="0 0 20 22" fill="none" stroke="currentColor" stroke-width="1.45"><rect x="3" y="9.5" width="14" height="10.5" rx="2"/><path d="M5.5 9V6a4.5 4.5 0 0 1 9 0v3M10 13.5v2.7"/></svg>';
function benefits(){
  const group=(lng,title)=>'<details lang="'+lng+'" class="passTerms"><summary>'+title+'</summary>'+passText[lng].map(([k,v],i)=>'<div><span aria-hidden="true">0'+(i+1)+'</span><div><b>'+val(k)+'</b><p>'+val(v)+'</p></div></div>').join("")+'</details>';
  return '<section id="membership-terms" aria-labelledby="terms-title"><div class="termsHead"><h2 id="terms-title">Membership terms</h2><p lang="si">සාමාජිකත්ව කොන්දේසි</p><p class="termBrief">Free to join · One enquiry · Valid until your wedding</p><p class="termBrief" lang="si">නොමිලේ · එක් විමසීමක් සඳහා පමණයි · විවාහ දිනය තෙක් වලංගුයි</p></div><div class="termsBody">'+group("si","සිංහලෙන් කියවන්න")+group("en","Read in English")+'</div></section>';
}
const goldenPath="https://www.serandibweddingplanning.web.lk/GoldenPass?enquiry=1";
function bookletPDF(images,code){
 // Each RGB page is typeset locally, including complex Sinhala shaping. Keep the coupon selectable.
 const bytes=x=>new TextEncoder().encode(x),arr=[],out=[],offset=[0];let total=0;
 function push(x){const p=typeof x==="string"?bytes(x):x;arr.push(p);total+=p.byteLength}
 function obj(n,contents){offset[n]=total;push(n+" 0 obj\\n");for(const x of contents)push(x);push("\\nendobj\\n")}
 push("%PDF-1.4\\n%Serandib\\n");
 obj(1,["<< /Type /Catalog /Pages 2 0 R /Lang (en) >>"]);
 obj(2,["<< /Type /Pages /Count 3 /Kids [3 0 R 6 0 R 9 0 R] >>"]);
 images.forEach((data,i)=>{
  const n=3+i*3,cmd="q 595 0 0 842 0 0 cm /Img Do Q\\nBT /F1 11 Tf 0.96 0.87 0.66 rg 1 0 0 1 211 31 Tm ("+code+") Tj ET\\n";
  obj(n,["<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Img "+(n+2)+" 0 R >> /Font << /F1 12 0 R >> >> /Contents "+(n+1)+" 0 R /Annots [13 0 R] >>"]);
  obj(n+1,["<< /Length "+bytes(cmd).length+" >>\\nstream\\n",cmd,"endstream"]);
  obj(n+2,["<< /Type /XObject /Subtype /Image /Width 1600 /Height 2264 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+data.byteLength+" >>\\nstream\\n",data,"\\nendstream"]);
 });
 obj(12,["<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>"]);
 obj(13,["<< /Type /Annot /Subtype /Link /Rect [0 0 595 55] /Border [0 0 0] /A << /S /URI /URI ("+goldenPath+") >> >>"]);
 const start=total;push("xref\\n0 14\\n0000000000 65535 f \\n");
 for(const at of offset.slice(1))push(String(at).padStart(10,"0")+" 00000 n \\n");
 push("trailer\\n<< /Size 14 /Root 1 0 R >>\\nstartxref\\n"+start+"\\n%%EOF\\n");
 return new Blob(arr,{type:"application/pdf"});
}
async function makeBooklet(card,m,demo){
 const code=demo?"F100-DEMO-DEMO-DEMO-DEMO":m.coupon;
 const pages=[],paper="#faf7ef",navy="#073044",gold="#b39355",brown="#79562d",serif='"Instrument Serif",Georgia,serif',si='"Noto Serif Sinhala",sans-serif',sans='Inter,Arial,sans-serif';
 const [mark]=await Promise.all([picture("/assets/brand/serandib-wordmark-navy.svg"),typefaces(),document.fonts.load('36px '+si,'සිංහල')]);
 const can=document.createElement('canvas');can.width=1600;can.height=2264;
 const c=can.getContext("2d");c.imageSmoothingQuality="high";
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function put(t,x,y,font,color=navy,width=1400){c.textAlign="left";c.fillStyle=color;c.font=font;c.fillText(t,x,y,width)}
 function line(y){rect(110,y,1380,2,"#d8c7a6")}
 function frame(i){
  rect(0,0,1600,2264,paper);rect(0,0,1600,14,gold);
  c.drawImage(mark,106,60,320,106);
  put("G O L D E N   P A S S     /     0"+i+"    —    0 3",1020,131,"25px "+sans,brown,470);line(208);
  rect(0,2116,1600,148,navy);put("S E R A N D I B    /    1 0 0",94,2183,"22px "+sans,"#fbefd8",390);
  put("Open enquiry    ↗",1212,2184,"30px "+sans,"#fbefd8",294);
  write(c,"www.serandibweddingplanning.web.lk/GoldenPass",2230,"22px "+sans,"#f7f5f0");
 }
 async function save(){
  const b=await new Promise((res,rej)=>can.toBlob(z=>z?res(z):rej(Error("Please try again.")),"image/jpeg",.956));
  pages.push(new Uint8Array(await b.arrayBuffer()));
 }
 frame(1);
 put("Your",110,394,"162px "+serif);
 put("Golden Pass",432,394,"italic 162px "+serif,brown,1060);
 put(demo?"PRIVATE PREVIEW    /    SAMPLE ONLY":key(m.id)+"     /     "+date(m.joined).toUpperCase(),115,485,"29px "+sans,brown);
 c.save();c.shadowColor="#6f512635";c.shadowBlur=47;c.shadowOffsetY=22;c.drawImage(card,125,560);c.restore();
 put("40% off each service you choose.",106,1570,"95px "+serif);
 put("Digital invitations   /   Bridal dressing   /   Wedding planning",112,1650,"36px "+sans);
 put("ඩිජිටල් ආරාධනාපත්   /   මනාලියන් හැඩගැන්වීම   /   විවාහ සැලසුම්කරණය",112,1722,"35px "+si,navy,1370);line(1804);
 put("One pass. One enquiry. Valid until your wedding.",110,1890,"40px "+sans,navy);
 put("එක් වරක් පමණයි. ඔබේ විවාහ දිනය තෙක් වලංගුයි.",110,1964,"40px "+si);
 put(demo?"SAMPLE ONLY":"Keep this code private. Select all services together.",110,2052,"29px "+sans,brown);
 await save();
 for(const lang of ["si","en"]){
  const local=lang==="si";frame(local?2:3);
  put(local?"සාමාජිකත්ව කොන්දේසි":"Membership terms",105,365,local?"88px "+si:"132px "+serif);
  put(local?"සිංහල    /    Golden Pass":"ENGLISH    /    GOLDEN PASS",115,444,local?"32px "+si:"26px "+sans,brown);
  function layout(size,draw){
   let y=515;
   for(const [idx,[head,body]] of passText[lang].entries()){
    const leading=Math.ceil(size*(local?1.67:1.47));
    if(draw){line(y-31);put("0"+(idx+1),112,y+32,"italic 55px "+serif,brown,82);put(head,231,y+31,local?(size+6)+"px "+si:"52px "+serif)}
    y+=36+leading;
    const font=size+"px "+(local?si:sans);c.font=font;
    let row="";
    for(const token of body.split(" ")){
     const next=row?row+" "+token:token;
     if(row&&c.measureText(next).width>1247){
      if(draw)put(row,231,y,font,"#234957",1247);
      y+=leading;row=token;
     }else row=next;
    }
    if(draw)put(row,231,y,font,"#234957",1247);
    y+=leading+37;
   }
   return y;
  }
  let size=local?36:38;
  while(layout(size,false)>2150&&size>21)size--;
  if(layout(size,true)>2150)throw Error("Long terms");
  await save();
 }
 can.width=1;can.height=1;
 return bookletPDF(pages,code);
}
function offerPDF(target,card,m,demo){
 let url="";
 const release=()=>{if(url)URL.revokeObjectURL(url);url=""};
 window.addEventListener("pagehide",event=>{if(!event.persisted)release()},{once:true});
 const watch=new MutationObserver(()=>{if(!target.isConnected){watch.disconnect();release();window.removeEventListener("pagehide",release)}});
 watch.observe(document.body,{subtree:true,childList:true});
 async function build(){
  target.textContent="Preparing your PDF…";target.removeAttribute("href");target.onclick=null;
  try{
   const file=await makeBooklet(card,m,demo);
   if(!target.isConnected)return;
   url=URL.createObjectURL(file);
   target.download="Serandib-Golden-Pass-"+(demo?"Preview":key(m.id))+".pdf";
   target.href=url;target.textContent="Download pass & terms · PDF";
  }catch{
   target.textContent="Retry PDF download";target.onclick=build;
  }
 }
 build();
}

async function drawCard(el,m,demo){
 el.width=1350;el.height=840;const c=el.getContext("2d");
 const [logo]=await Promise.all([picture("/assets/brand/serandib-wordmark-navy.svg"),typefaces(),document.fonts.load('40px "Noto Serif Sinhala"', "සිංහල")]);
 const gradient=c.createLinearGradient(0,0,1360,790);
 ["#bb9051","#f5e4b5","#fff4d2","#e4be7b","#f7dfa0","#ce9e55"].forEach((tone,i)=>gradient.addColorStop([0,.25,.4,.69,.82,1][i],tone));
 c.fillStyle=gradient;c.fillRect(0,0,1350,840);
 c.strokeStyle="#76521f55";c.lineWidth=2;c.strokeRect(30,30,1290,780);c.strokeRect(39,39,1272,762);
 c.strokeStyle="#80510e20";c.lineWidth=1.1;
 for(let i=0;i<55;i++){const rad=130+i*6;c.beginPath();c.arc(1320,35,rad,0,Math.PI*2);c.stroke();c.beginPath();c.arc(30,805,rad,0,Math.PI*2);c.stroke()}
 const ink="#073044";
 c.drawImage(logo,507,65,336,112);
 write(c,demo?"P R I V A T E   P R E V I E W":"S P E C I A L   1 0 0    /    "+String(m.id).padStart(3,"0"),235,"23px Inter","#714e2b");
 write(c,"Golden Pass",376,'italic 144px "Instrument Serif", Georgia, serif',ink);
 write(c,m.name,473,'68px "Instrument Serif", "Noto Serif Sinhala", Georgia, serif',ink,1050);
 c.fillStyle=ink;c.fillRect(233,534,884,91);
 write(c,demo?"F100-DEMO-DEMO-DEMO-DEMO":m.coupon,596,"43px Inter","#ffedc5",832);
 write(c,"40% off each chosen service   ·   One enquiry",687,"31px Inter",ink);
 write(c,demo?"Sample only":key(m.id)+"   /   Valid until your wedding   /   serandibweddingplanning.web.lk",751,"23px Inter",ink);
}

function colomboDay(){
 return new Date(Date.now()+19800000).toISOString().slice(0,10);
}
function couponPanel(m,demo){
 return '<div class="voucher"><small>'+(demo?'Sample coupon · preview only':'Your one-use Golden Pass code')+'</small><strong id="issued">'+val(demo?"F100-DEMO-DEMO-DEMO-DEMO":m.coupon)+'</strong><small>'+(demo?'No membership issued':'Valid until your wedding · විවාහ දිනය තෙක් වලංගුයි')+'</small></div>';
}
function enquiryPage(preview=false){
 root.className="gp gp-use";
 root.innerHTML=(preview?'<header><strong>Private preview · no enquiry sent</strong><button class="line" id="return">Back to dashboard</button></header>':header(false))+\`
  <main class="forms stack"><div class="kicker">Serandib Wedding Planning</div>
  <h1>Use your <em>Golden Pass</em></h1>
  <p>Enter the code on your membership card and the WhatsApp number you registered with. We'll check your details and contact you to discuss availability and your quote.</p>
  <form class="panel stack" id="enquiry">
    <div class="grid">
      <label>Coupon code<input id="memberCode" name="coupon" required maxlength="40" placeholder="F100-XXXX-XXXX-XXXX-XXXX" autocomplete="off" spellcheck="false" autocapitalize="characters"></label>
      <label>Registered WhatsApp number<input name="phone" autocomplete="tel" type="tel" required maxlength="26" placeholder="+94 7X XXX XXXX"></label>

      <label>Wedding date<input type="date" name="event" required min="\${colomboDay()}"></label>
    </div>
    <fieldset class="picks"><legend>Choose one, two or all three</legend>
    \${services.map(x=>'<label class="check"><input type="checkbox" name="services" value="'+x+'"><span>'+x+'</span><b>40% off</b></label>').join("")}</fieldset>
    <label>Wedding town or venue<input name="area" maxlength="80" required placeholder="Town or venue"></label>
    <label>Preferred packages (optional)<input maxlength="120" name="packages" placeholder="All packages, or list your choices"></label>
    <label>Anything we should know? (optional)<textarea name="message" rows="3" maxlength="600" placeholder="Preferred package, timing or a good time to call"></textarea></label>
    <input name="website" hidden autocomplete="off">
    <div class="small">Submit all your choices together. This pass can only be used once. Wedding planning is currently fully booked. You may request an availability check. We confirm availability and your quote separately.</div>
    <fieldset class="picks passLaunch"><legend>How would you like to enquire?</legend>
      <label class="check"><input type="radio" name="channel" value="Website" checked> Website enquiry</label>
      <label class="check"><input type="radio" name="channel" value="WhatsApp"> WhatsApp enquiry</label>
      <p>Both options record your enquiry and use your code. For WhatsApp, open the chat on the next screen and tap Send.</p>
      <p lang="si">විකල්ප දෙකෙන්ම විමසීම සටහන් වූ පසු කේතය නැවත භාවිත කළ නොහැකියි. WhatsApp තෝරාගත් විට ඊළඟ තිරයෙන් චැට් එක විවෘත කර Send ඔබන්න.</p>
    </fieldset>
    <p id="selection" class="terms" aria-live="polite">No services selected yet.</p>
    <label class="check"><input type="checkbox" name="singleUse" required> I have selected every service I want. This enquiry will use my pass and I can’t use the code again.</label>
    <label class="check"><input type="checkbox" name="agree" required> I agree to Serandib matching my membership, sending my details to the Serandib team via Google Forms, Sheets and email, and contacting me about this enquiry.</label>
    <small>We check both linked accounts and follow history against our records. We never ask for your account password.</small>
    <p class="alert" role="alert" id="enquiryError"></p><button id="send" type="submit">\${preview?"Preview confirmation":"Send enquiry & use my pass"}</button>
  </form>
  <details class="termsBox"><summary>Membership terms · සාමාජිකත්ව කොන්දේසි</summary>\${benefits()}</details>
  <p class="small">Lost your code or need to update an enquiry? <a href="\${contact}" target="_blank" rel="noreferrer">Contact Serandib on WhatsApp</a>.</p>
  \${preview?"":'<a href="/GoldenPass">Back to Golden Pass</a>'}
 </main>\${footer}\`;
 if(preview)bind("return",()=>{previewMode=false;nav()});
 const f=$("enquiry");
 const via=()=>{if(!preview)$("send").textContent=f.elements.channel.value==="WhatsApp"?"Record enquiry & continue to WhatsApp":"Send website enquiry & use my pass";f.elements.singleUse.checked=false};
 if(new URLSearchParams(location.search).get("via")==="whatsapp")f.elements.channel.value="WhatsApp";
 f.querySelectorAll('[name="channel"]').forEach(x=>x.onchange=via);via();
 const options=[...f.querySelectorAll('[name="services"]')];
 function sync(picks){
   if(Array.isArray(picks))options.forEach(x=>x.checked=picks.includes(x.value));
   const list=options.filter(x=>x.checked).map(x=>x.value);
   $("selection").textContent=list.length?"Your selection · "+list.join(" + "):"Select at least one service.";
   f.elements.singleUse.checked=false;
 }
 options.forEach(x=>x.onchange=sync);
 if(!preview)try{
   const c=sessionStorage.getItem('swp-members-transfer');
   sessionStorage.removeItem('swp-members-transfer');
   if(c){const v=JSON.parse(c);if(v.until>Date.now()){$("memberCode").value=v.code;sync(v.services||[v.service]);f.elements.packages.value=(v.packages||"").slice(0,120);if(v.phone)f.elements.phone.value=v.phone;if(v.message)f.elements.message.value=v.message.slice(0,600);if(v.area)f.elements.area.value=v.area.slice(0,80);if(v.date)f.elements.event.value=v.date}}
 }catch{}
 f.onsubmit=async e=>{
   e.preventDefault();const b=Object.fromEntries(new FormData(f));b.agree=!!b.agree;
   b.services=new FormData(f).getAll("services");b.singleUse=!!b.singleUse;
   if(!b.services.length){$("enquiryError").textContent="Choose at least one service.";options[0].focus();return}
   $("send").disabled=true;$("enquiryError").textContent="";
   try{
    const r=preview?{ticket:"ENQ-PREVIEW"}:await api("enquire",b);
    f.reset();
    f.innerHTML='<div class="eyebrow">'+val(r.ticket)+'</div><h2>'+(preview?'Preview only':'Enquiry received')+'</h2><p>'+val(b.services.join(" · "))+'</p><p>'+(preview?'No enquiry was submitted.':'Your pass has been used. Save this reference. We’ll contact you on your registered WhatsApp number.')+'</p><small>Your date is not reserved. To request changes, contact Serandib with your reference.</small>';
    if(b.channel==="WhatsApp"&&!preview){
      const message=["Hello Serandib, I submitted a Golden Pass enquiry.",r.ticket,b.services.join(", "),b.packages,b.event+" · "+b.area,b.message].filter(Boolean).join("\\n");
      const open=document.createElement("a");open.href=contact+"?text="+encodeURIComponent(message);open.className="btn";open.textContent="Open WhatsApp chat";open.rel="noreferrer";open.target="_blank";
      const guide=document.createElement("p");guide.textContent="Your enquiry is saved. Tap below and press Send in WhatsApp to share your message.";
      f.append(guide,open);
    }
    f.scrollIntoView({block:"center"});
   }catch(err){$("enquiryError").textContent=err.message;$("send").disabled=false}
 };
 window.scrollTo(0,0);
}

function showCard(m,demo){
  const pane=$("cardPanel");pane.innerHTML='<div class="stack card mid"><h2 tabindex="-1">'+(demo?'Membership preview':'Your Golden Pass is ready')+'</h2><canvas id="memberCard" aria-label="Membership card"></canvas><p>'+val(m.name)+' · '+(demo?'Preview only':key(m.id))+'</p>'+couponPanel(m,demo)+'<button id="copyCoupon" class="line">Copy coupon code</button><button id="saveCard" disabled>Save card · PNG</button><a class="btn line pdfLink" id="passPDF" role="button">Preparing PDF…</a><small lang="si">කේතය සහ කොන්දේසි සිංහලෙන් සහ ඉංග්‍රීසියෙන් PDF ලෙස ලබාගන්න.</small>'+(demo?'':'<small>Keep your coupon private. Save this card now. Use this code once with your registered WhatsApp number at www.serandibweddingplanning.web.lk/GoldenPass. Select every service you want in that enquiry. Your date is subject to availability.</small>')+'</div>';
  bind("copyCoupon",async()=>{try{await navigator.clipboard.writeText(pane.querySelector("#issued").textContent);tell("Coupon copied")}catch{tell("Select and copy the coupon above.")}});
  const cn=$("memberCard");drawCard(cn,m,demo).then(()=>{if(!cn.isConnected)return;offerPDF($("passPDF"),cn,m,demo);$("saveCard").disabled=false;bind("saveCard",()=>download(cn,demo?"Serandib-sample":key(m.id)))}).catch(e=>tell(e.message));
}


function formContent(s,preview){
 return \`<section id="application" aria-labelledby="issue-title" tabindex="-1">
  <div class="issue-layout">
   <div class="proof">
    <div class="kicker">\${preview?"Private preview · nothing saved":"Your complimentary pass"}</div>
    <h2 id="issue-title">Your name in <em>gold.</em></h2>
    <p>Enter your name to see it on your pass. You can register before you’ve chosen a wedding date.</p>
    <div class="proof-card" aria-hidden="true">
     <div class="foil">\${flower}</div>
     <div class="proof-head"><img src="/assets/brand/serandib-wordmark-ivory.svg" width="110" height="37" alt=""><span>Preview</span></div>
     <div class="proof-title">Golden <em>Pass</em></div>
     <div class="signature" id="signature" dir="auto">Your name</div>
    </div>
   </div>
   <form id="join">
    <section class="part" aria-labelledby="about-title">
     <h3 id="about-title"><i aria-hidden="true">01</i> Your details</h3>
     <div class="personal">
      <label>Full name<input required name="name" autocomplete="name" maxlength="64" minlength="2" placeholder="Name to print on your pass" enterkeyhint="next"></label>
      <label>WhatsApp number<input required type="tel" name="phone" maxlength="26" autocomplete="tel" placeholder="+94 7X XXX XXXX" enterkeyhint="next"></label>
      <label>Where you live<input required name="district" autocomplete="address-level2" minlength="2" maxlength="56" placeholder="Town or area" enterkeyhint="next"></label>
      <label>Age<input required type="number" inputmode="numeric" min="18" max="120" step="1" name="age" placeholder="18+" enterkeyhint="next"></label>
     </div>
    </section>
    <section class="part" aria-labelledby="social-title">
     <h3 id="social-title"><i aria-hidden="true">02</i> Your social profiles</h3>
     <p>Follow both Serandib pages, then paste the links to the profiles you used.</p>
     <p lang="si">ඔබේම ගිණුම්වලින් අපේ පිටු දෙකම අනුගමනය කර ඔබේ ප්‍රොෆයිල් දෙකේ සබැඳි පහතින් ඇතුළත් කරන්න.</p>
     \${social}
     <label>Facebook profile link<input required type="url" name="fb" inputmode="url" maxlength="350" placeholder="https://www.facebook.com/…" spellcheck="false" autocapitalize="none" autocomplete="off" aria-describedby="profile-hint" enterkeyhint="next"></label>
     <label>Instagram profile link<input required type="url" name="ig" inputmode="url" maxlength="350" placeholder="https://www.instagram.com/…" spellcheck="false" autocapitalize="none" autocomplete="off" aria-describedby="profile-hint"></label>
     <input name="website" hidden autocomplete="off">
     <small id="profile-hint">We check these profiles against our records when you enquire. Never send us a password.</small>
     <label class="check"><input type="checkbox" required name="following"><span>I follow both Serandib pages from the Facebook and Instagram accounts linked above. These are my own accounts.<small lang="si">ඉහත සඳහන් මගේම Facebook සහ Instagram ගිණුම්වලින් Serandib පිටු දෙකම අනුගමනය කරන බව තහවුරු කරනවා.</small></span></label>
    </section>
    <section class="part review">
     \${benefits()}
     <div class="privacy"><h3>\${lock} How we use your details</h3>
      <p>We use your details to create your pass, review your enquiry and contact you about it. Your registration stays in our private Serandib client database. When you enquire, our system automatically records everything and notifies us, so nothing ever gets missed or overlooked. For access, corrections or removal, contact <a href="mailto:serandib.enquiries@gmail.com">serandib.enquiries@gmail.com</a>.</p>
     </div>
     <label class="check"><input name="agree" type="checkbox" required><span>I accept these terms and agree to this use of my details.<small lang="si">මෙම කොන්දේසිවලට සහ ඉහත සඳහන් අරමුණු සඳහා මගේ තොරතුරු භාවිත කිරීමට එකඟ වෙමි.</small></span></label>
     <div id="joinError" role="alert" class="alert" tabindex="-1"></div>
     <button id="joinBtn" type="submit"><span>\${preview?"Preview my pass":"Get my Golden Pass"}</span>\${jump}</button>
    </section>
   </form>
  </div><div id="cardPanel"></div></section>\`
}

function bindRegistration(s,preview){
  const form=$("join");if(!form)return;
  const field=form.elements.namedItem("name"),signature=$("signature");
  function personalise(){
    const name=field.value.trim().replace(/\\s+/g," ");
    signature.textContent=name||"Your name";
    signature.classList.toggle("long",name.length>22);
    signature.classList.toggle("compact",name.length>40);
  }
  field.addEventListener("input",personalise);
  field.addEventListener("change",personalise);
  personalise();
  for(const id of ["fb","ig"])form.elements[id].addEventListener("blur",e=>{const t=e.target;t.value=t.value.trim().replace(/^(?=(?:www\\.|m\\.)?(?:facebook|instagram)\\.com\\/)/i,"https://")});
  form.onsubmit=async e=>{
    e.preventDefault();if($("joinBtn").disabled)return;const f=Object.fromEntries(new FormData(form));f.agree=!!f.agree;f.from=new URLSearchParams(location.search).get("from");f.version=s.version;f.following=!!f.following;f.conditions="gp-wedding-v2";
    $("joinError").textContent="";$("joinBtn").disabled=true;
    const submitLabel=$("joinBtn").querySelector("span"),ready=submitLabel.textContent;
    submitLabel.textContent="Preparing your pass…";form.setAttribute("aria-busy","true");
    try{
      const m=preview?{name:f.name}:(await api("join",f)).member;
      if(!preview){form.reset();$("application").removeAttribute("aria-labelledby");$("application").innerHTML='<div id="cardPanel"></div>'+benefits();$("registerLink")?.remove()}
      showCard(m,preview);
      if(!preview){
        const start=document.createElement("button");start.textContent="Enquire with my pass";start.className="line";
        start.onclick=()=>{enquiryPage();$("memberCode").value=m.coupon;$("enquiry").elements.phone.value=f.phone;};
        $("cardPanel").querySelector(".card").append(start);
      }
      $("cardPanel").querySelector("h2")?.focus({preventScroll:true});
      $("cardPanel").scrollIntoView({block:"start"});
    }catch(error){
      if($("joinError")){$("joinError").textContent=error.message;$("joinError").focus()}
      else tell(error.message);
    }finally{
      if(form.isConnected){submitLabel.textContent=ready;form.removeAttribute("aria-busy");$("joinBtn").disabled=false}
    }
  }
}
function landing(s,preview=false){
 const active=s.active;
 root.className="gp";
 const heading=s.full?"All 100 passes claimed":active?'Save <em>40%</em> on each service you choose.':s.paused?"Registration is paused":"Registration is closed";
 const body=s.full?"Thank you for being part of our first 100. Already have a pass? You can still use it here.":active?"Choose digital invitations, bridal dressing or wedding planning in one enquiry. Your free pass is valid until your wedding.":"Follow Serandib for registration updates. If you already have a pass, you can use it below.";
 root.innerHTML=(preview?'<header><b>Private preview · no places used</b><button id="back" class="line">Back to dashboard</button></header>':header(false))+\`
 <main>
  <section class="invitation" aria-labelledby="pass-title">
   <div class="still"><img src="?api=art" width="680" height="850" fetchpriority="high" alt="An ivory envelope sealed with a golden frangipani on a bed of dark silk"></div>
   <div class="letter">
    <div class="crest">\${flower}</div>
    <div class="kicker">For our first 100 couples</div>
    <h1 id="pass-title">Golden <em>Pass</em></h1>
    <h2>\${heading}</h2>
    <p>\${body}</p>
    <div class="pass-actions">
     \${active?'<a class="btn" id="registerLink" href="#application">Claim my free pass'+jump+'</a>':""}
     \${preview?'<button id="previewEnquiry" class="line">Preview coupon enquiry</button>':'<a id="couponEntry" href="/GoldenPass?enquiry=1">Use my pass'+jump+'</a>'}
    </div>
    \${active?'<small>No wedding date needed to join. <a href="#membership-terms">Offer terms</a> apply.</small>':social}
   </div>
  </section>
  \${active?formContent(s,preview):""}
 </main>\${footer}\`;
 if(active)bindRegistration(s,preview);
 if(preview)bind("previewEnquiry",()=>enquiryPage(true));
 if(!preview && active && ["#application","#membership-terms"].includes(location.hash)){
   requestAnimationFrame(()=>$(location.hash.slice(1))?.scrollIntoView({behavior:"instant"}));
 }
}

`;
const ownerCode=`const statusOf=r=>r.service.split(", ").every(s=>data.history.some(h=>h.member===r.member&&h.service===s))?"Redeemed":r.contacted?"Contacted":r.reviewed?"Reviewed":"New";
const toContact=()=>data.requests.filter(x=>!x.contacted&&statusOf(x)!=="Redeemed").length;
function drawInbox(){
 $("content").innerHTML='<section class="panel stack"><div class="between"><h2>Member enquiries</h2><button id="sync" class="line">Refresh</button></div><p>'+toContact()+' awaiting contact · '+data.requests.length+' total</p><input type="search" id="findRequest" placeholder="Name, coupon, service or reference" aria-label="Search enquiries"><div id="inbox"></div></section>';
 bind("sync",()=>refresh(true));
 function list(){
  const needle=$("findRequest").value.toLowerCase().trim();
  $("inbox").innerHTML=data.requests.map(r=>{
   const m=data.members.find(x=>x.id===r.member);
   if(!m||![m.name,m.phone,m.coupon,r.service,r.ticket,key(m.id)].join(" ").toLowerCase().includes(needle))return "";
   return '<button class="member" data-request="'+r.ticket+'"><span><small>'+val(r.ticket)+' · '+date(r.received)+'</small>'+val(m.name)+' · '+val(r.service)+'<small>'+val(r.event_date)+' · '+val(r.area)+'</small></span><span class="status">'+val(JSON.parse(r.review||'{}').channel||'WhatsApp')+' · '+statusOf(r)+'</span></button>'
  }).join("")||'<p>No matching enquiries.</p>';
  document.querySelectorAll("[data-request]").forEach(x=>x.onclick=()=>{const r=data.requests.find(i=>i.ticket===x.dataset.request);details(r.member,r.ticket)});
 }
 $("findRequest").oninput=list;list();
}
function profileData(m){
 const p=JSON.parse(m.source);
 return '<div class="divider small"><b>Registration record · '+date(m.joined)+'</b><br>Facebook · '+val(p.fb||"Not supplied")+'<br>Instagram · '+val(p.ig||"Not supplied")+'<br>Both follows declared · '+(p.following?'Yes':'No declaration')+'<br>Pass · '+(data.requests.some(x=>x.member===m.id)?"Used":"Not used")+'<br>Coupon · '+val(m.coupon)+'<br>Valid until the wedding</div>';
}
function followed(day,received){
 if(!day||day.length!==10)return "Date not recorded";
 const span=Math.floor((Date.parse(new Date(received+19800000).toISOString().slice(0,10))-Date.parse(day))/86400000);
 return val(day)+" · "+span+" days at enquiry";
}
function recordBlock(m,ticket){
 const queries=data.requests.filter(x=>x.member===m.id);
 if(!queries.length)return '<p>No coupon enquiries yet.</p>';
 return queries.map(r=>{
 const v=r.review?JSON.parse(r.review):{};
 return \`<details class="divider" \${ticket===r.ticket||queries.length===1?'open':''}><summary>\${val(r.service)} · \${statusOf(r)}</summary>
  <div class="stack section"><div><span class="eyebrow">\${r.ticket}</span><p>\${date(r.received)} · Wedding \${r.event_date}<br>\${val(r.area)}</p><p>\${val(r.message)}</p></div>
  <p>\${val(v.channel||"WhatsApp")} · \${val(v.packages||"Packages not specified")}</p>
  <small>Golden Pass · Used · \${v.alert==="submitted"?"Sent to Google Forms for email delivery":v.alert==="pending"?"Notification pending":"Check delivery in the inbox"}</small>
  \${["pending","check"].includes(v.alert)?'<button type="button" data-retry="'+r.ticket+'" class="line">Retry missing notification</button>':""}
  <small>Coupon and registration number matched. Compare these profiles with your own records. Do not infer dates you cannot confirm.</small>
  <div class="small">Facebook · \${followed(v.fb,r.received)}<br>Instagram · \${followed(v.ig,r.received)}</div>
  <form class="stack" data-review="\${r.ticket}">
    <label>Record review<select name="outcome">\${["Needs clarification","Checked","No history available"].map(a=>'<option '+(v.outcome===a?'selected':'')+'>'+a+'</option>').join("")}</select></label>
    <div class="grid"><label>Facebook since (if known)<input type="date" max="\${colomboDay()}" name="fbObserved" value="\${val(v.fb)}"></label><label>Instagram since (if known)<input type="date" max="\${colomboDay()}" name="igObserved" value="\${val(v.ig)}"></label></div>
    <label class="check"><input name="followChecks" type="checkbox" \${v.checked?"checked":""}>I checked both submitted accounts, the follow dates and duration against Serandib records. If a date is unknown, note the evidence.</label>
    <label>Record source or discrepancy<input maxlength="300" name="note" value="\${val(v.note)}"></label>
    <label class="check"><input type="checkbox" required name="matched">I reviewed the member and available records.</label>
    \${r.reviewed?'<small>Last reviewed '+date(r.reviewed)+'</small>':''}<button class="line">Save review</button>
  </form><a href="https://wa.me/\${m.phone.replace(/[^0-9]/g,'')}" class="btn" target="_blank" rel="noreferrer">Open WhatsApp chat</a>
  \${r.contacted?'<small>Contacted '+date(r.contacted)+'</small>':'<button class="line" data-contacted="'+r.ticket+'">Mark as contacted</button>'}
  </div></details>\`;
 }).join("");
}
function wireRecords(m){
 async function save(ticket,content){
  try{
   await api("review",{ticket,...content});
   const now=await api("members");data=now;modal.close();nav();details(m.id,ticket);
   $("reviewResult").textContent="Saved · "+ticket;
  }catch(e){if(locked||!$("reviewResult"))return;$("reviewResult").textContent=e.message;$("reviewResult").scrollIntoView({block:"center"})}
 }
 modal.querySelectorAll("[data-retry]").forEach(btn=>btn.onclick=async()=>{
   if(!confirm("Check the inbox first. Retry this notification only if it was not received."))return;
   btn.disabled=true;
   try{const r=await api("retry-pass",{ticket:btn.dataset.retry});btn.textContent=r.submitted?"Sent to Google Forms":"Check connection and retry";btn.disabled=!!r.submitted;await refresh(true)}
   catch(e){tell(e.message);btn.disabled=false}
 });
 modal.querySelectorAll("[data-review]").forEach(form=>form.onsubmit=e=>{e.preventDefault();save(form.dataset.review,{...Object.fromEntries(new FormData(form)),action:"review",matched:true,followChecks:form.elements.followChecks.checked})});
 modal.querySelectorAll("[data-contacted]").forEach(btn=>btn.onclick=()=>save(btn.dataset.contacted,{action:"contacted"}));
}

let postFormat="feed";
function caption(s){
 const text=s.full?"100 of 100 memberships claimed. Registration is now closed. Thank you for being part of our beginning.":s.active?(s.n?s.n+" of 100 memberships claimed. "+(100-s.n)+" remaining.":"100 personalised Golden Passes. One could have your name on it.")+"\\n\\nඔයා save කරපු wedding ideas දැන් plan කරමු. 🤍\\n\\nChoose digital invitations, bridal dressing or wedding planning. Save 40% on each Serandib service you select. One pass, one enquiry. Pick all your services together. Valid until your wedding. Follow both our Facebook and Instagram pages before registering with those same accounts. Availability and terms apply.\\n\\nRegister free at "+socialURL:s.n?"Registration is paused. "+s.n+" of 100 memberships claimed. Follow us for updates.":"Something special is on the way for our first 100 couples.\\n\\nFollow Serandib Wedding Planning on Facebook and Instagram for the opening announcement. Registration is not open yet.";
 return "Serandib Golden Pass\\n\\n"+text+"\\n\\n#SerandibWeddingPlanning #SriLankaWeddings #SerandibGoldenPass";
}
async function drawPost(cn,s,format){
 const [image,mark]=await Promise.all([picture("?api=art"),picture("/assets/brand/serandib-wordmark-navy.svg"),typefaces()]);
 const story=format==="story",h=story?1920:1350,w=1080,cut=story?890:590;
 cn.width=w;cn.height=h;const c=cn.getContext("2d"),navy="#073044",brown="#78553e",ivory="#f7f5f0";
 c.fillStyle=ivory;c.fillRect(0,0,w,h);
 let ih=image.height*w/image.width;
 c.save();c.beginPath();c.rect(0,0,w,cut);c.clip();c.drawImage(image,0,cut*.55-ih*.56,w,ih);c.restore();
 const offset=story?45:0;
 c.drawImage(mark,369,cut+38+offset,342,114);
 const top=cut+212+offset;
 write(c,"G O L D E N   P A S S    /    1 0 0",top,"26px Inter",brown);
 const value=s.full?"100 of 100":s.active&&!s.n?"40% off":s.active||s.n?s.n+" of 100":"Coming soon";
 write(c,value,top+176,'italic 182px "Instrument Serif",Georgia,serif',navy);
 const sub=s.full?"Registration is now closed.":s.active?(100-s.n)+" memberships remaining":s.n?"Registration is paused.":"An invitation for our first 100 couples.";
 write(c,sub,top+260,'55px "Instrument Serif",serif',navy);
 const line=s.full?"Thank you for being part of our beginning.":s.active?"40% off each selected service · One enquiry":"Follow Serandib for the opening announcement.";
 write(c,line,top+338,"31px Inter",navy);
 c.fillStyle="#b79e85";c.fillRect(450,top+391,180,2);
 write(c,s.active?"serandibweddingplanning.web.lk/GoldenPass":"@serandibweddingplanning",top+467,"28px Inter",brown);
}
function posts(){
 const version=++sequence;
 const s={n:data.n,full:data.full,active:data.active};
 $("content").innerHTML=\`<div class="panel artLayout"><canvas id="post" class="art" aria-label="Social graphic without member details"></canvas><div class="stack"><div class="eyebrow">Social posts · \${tag(s)}</div><h2>\${s.full?"Closing announcement":s.active?"Membership update":s.n?"Registration update":"Opening teaser"}</h2><p>Only the campaign status and aggregate count appear in the artwork. Your register stays private.</p><div class="tabs"><button id="feed" class="\${postFormat==="feed"?"":"line"}">Feed · 4:5</button><button id="story" class="\${postFormat==="story"?"":"line"}">Story · 9:16</button></div><div class="row"><button id="saveImage" disabled>Download PNG</button><button id="shareFile" class="line" disabled>Share</button></div>
 <label>Facebook & Instagram caption<textarea id="postText" rows="7" readonly>\${val(caption(s))}</textarea></label><div class="row"><button class="line" id="copy">Copy caption</button><button class="text" id="copyURL">Copy public link</button></div><small>On Instagram, use the public link in your bio or a Story link sticker. Check the latest count before publishing.</small></div></div>\`;
 bind("feed",()=>{postFormat="feed";posts()});bind("story",()=>{postFormat="story";posts()});
 async function copy(text){try{await navigator.clipboard.writeText(text);tell("Copied")}catch{$("postText").focus();$("postText").select();tell("Select and copy the text manually.")}}
 bind("copy",()=>copy(caption(s)));bind("copyURL",()=>copy(socialURL));
 const cn=$("post");drawPost(cn,s,postFormat).then(async()=>{
 const file=new File([await makePNG(cn)],"Serandib-Golden-Pass-"+postFormat+".png",{type:"image/png"});
 if(sequence!==version||cn!==$("post"))return;
 const payload={files:[file],text:caption(s)};
 $("saveImage").disabled=false;$("shareFile").hidden=!navigator.canShare?.(payload);$("shareFile").disabled=false;
 bind("saveImage",()=>download(cn,"Serandib-Golden-Pass-"+postFormat));
 bind("shareFile",async()=>{try{await navigator.share(payload)}catch(e){if(e.name!=="AbortError")tell("Download the PNG and use Copy caption instead.")}});
 }).catch(e=>tell(e.message));
}

const defaultTerms="";
let data,view="members",previewMode=false,refreshing=false,sequence=0;
const money=x=>"LKR "+Number(x).toLocaleString("en-US",{maximumFractionDigits:2});
const codeName=id=>key(id);
const tag=s=>s.full?"Fully claimed":s.active?"Open":s.n?"Paused":"Closed";
const stamp=()=>new Date().toLocaleTimeString("en-GB",{timeZone:"Asia/Colombo",hour:"2-digit",minute:"2-digit"});
function nav(){
 if(locked)return;
 root.className="";
 root.innerHTML=header(true)+\`<main class="inner"><div class="between"><div class="stack"><div class="eyebrow">Owner dashboard</div><h1>Golden <em>Pass</em></h1></div><div class="row"><button id="preview" class="line">Preview registration</button><div id="sheetTests"><button class="line" id="webTest">Test website alert</button><button class="line" id="waTest">Test WhatsApp alert</button></div></div></div><div class="between section"><div class="tabs">\${["Members","Enquiries ("+toContact()+")","Social posts","Campaign"].map((k,i)=>'<button id="tab'+i+'" class="'+(["members","requests","posts","settings"][i]===view?"":"line")+'">'+k+'</button>').join("")}</div><span id="live" class="small" aria-live="polite"></span></div><div id="content" class="section"></div></main>\`;
 ["members","requests","posts","settings"].forEach((k,i)=>bind("tab"+i,()=>{view=k;nav()}));
 bind("logout",async()=>{try{await api("logout",{});location.replace(socialURL)}catch(e){tell("Could not sign out. Please retry.")}});
 for(const [id,channel] of [["webTest","Website"],["waTest","WhatsApp"]])bind(id,async()=>{
  const btn=$(id);
  if(!btn.dataset.ready){btn.dataset.ready="yes";btn.textContent="Confirm "+channel+" test email";tell("One marked sample in your Google Sheet and inbox. No membership or chat message.");return}
  btn.disabled=true;
  try{const x=await api("test-pass",{confirm:true,channel});btn.textContent=channel+" · "+(x.submitted?"Sample sent · ":"Check inbox · ")+x.ticket}
  catch(e){tell(e.message);btn.disabled=false}
 });
 bind("preview",()=>{previewMode=true;landing({active:true,terms:$("terms")?.value||data.terms||defaultTerms},true);bind("back",()=>{previewMode=false;nav();window.scrollTo(0,0)});window.scrollTo(0,0)});
 render();updated()
}
function updated(){if($("live"))$("live").textContent="Updated "+stamp()+" · Sri Lanka"}
function render(){if(view==="members")members();else if(view==="requests")drawInbox();else if(view==="posts")posts();else settings()}
function members(){
 $("content").innerHTML=\`<div class="cols"><div class="stack"><section class="band stack"><div class="between"><div class="eyebrow">Memberships claimed</div><span class="status \${data.active?"on":""}">\${tag(data)}</span></div><div class="number" id="total">\${data.n} <em>/ 100</em></div><div class="track"><div style="width:\${data.n}%"></div></div><div class="between"><small>\${100-data.n} remaining · \${data.history.length} redemptions</small><button id="share">Create social post</button></div></section>
 <div class="panel stack"><div class="between"><h3>Member register</h3><button class="text" id="downloadRegister">Download Excel</button><button class="text" id="sync">Refresh</button></div>
 <input id="search" type="search" aria-label="Find members" placeholder="Search name, number, coupon or ID"><div id="list" class="members"></div>
 <details class="divider"><summary>Deleted from system (\${data.deleted.length})</summary>
 <p class="small">Sri Lanka time · Check the Google Sheet before retrying a submission.</p>
 \${data.deleted.map(d=>'<div class="divider"><strong>'+key(d.id)+'</strong> · '+val(d.when)+'<br>'+(d.alert==="submitted"?'Google Form submitted':'<button class="line" data-retry-delete="'+d.id+'">Check Sheet · Retry</button>')+'</div>').join("")}</details></div></div>
 <aside class="stack"><div class="panel stack"><h3>\${toContact()} awaiting contact</h3><button id="requestInbox" class="line">Member enquiries</button></div><div class="panel stack"><div class="eyebrow">Campaign status</div><h3>\${data.full?"100 of 100 claimed":data.active?"Registration is open":"Registration is closed"}</h3><p>\${data.full?"The last place has been claimed. No further entries are accepted.":data.active?"The registration page will close at 100 members.":"Visitors cannot register. Confirm your terms before opening."}</p><button class="line" id="manage">Review campaign</button></div>
 <div class="panel stack"><h3>Redemption history</h3><strong>\${money(data.history.reduce((n,r)=>n+r.saved,0))} saved</strong>
 \${data.history.length?data.history.map(h=>'<div class="divider"><small>'+date(h.redeemed)+' · '+key(h.member)+'</small><p>'+val(h.service)+' · '+money(h.saved)+'</p></div>').join(""):"<p>No discounts recorded yet.</p>"}</div></aside></div>\`;
 bind("downloadRegister",async()=>{
   const btn=$("downloadRegister");btn.disabled=true;
   try{
     const file=await api("register.xlsx");
     const a=document.createElement("a");
     a.download="Golden-Pass-"+new Date(Date.now()+19800000).toISOString().slice(0,10)+".xlsx";
     a.href=URL.createObjectURL(file);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
   }catch(e){tell(e.message)}finally{btn.disabled=false}
 });
 document.querySelectorAll("[data-retry-delete]").forEach(btn=>btn.onclick=async()=>{
   if(!confirm("Only retry if "+key(Number(btn.dataset.retryDelete))+" is missing from the Sheet. Send again?"))return;
   btn.disabled=true;
   try{const r=await api("retry-deletion",{member:Number(btn.dataset.retryDelete),confirm:true});
     await refresh(true);tell(r.submitted?"Google Form submitted.":"Submission unconfirmed. Check the Sheet.");
   }catch(e){btn.disabled=false;tell(e.message)}
 });
 bind("requestInbox",()=>{view="requests";nav()});bind("manage",()=>{view="settings";nav()});bind("share",()=>{view="posts";nav()});bind("sync",()=>refresh(true));$("search").oninput=filtered;filtered();
}
function filtered(){
 let term=$("search").value.trim().toLowerCase(),rows=data.members.filter(m=>[m.name,m.phone,key(m.id),m.coupon,m.coupon.replaceAll("-",""),m.phone.replace(/^\\+94/,"0")].join(" ").toLowerCase().includes(term));
 $("list").innerHTML=rows.length?rows.map(m=>'<button class="member" data-key="'+m.id+'"><span><span class="no">'+key(m.id)+'</span> · '+val(m.name)+'<small>'+val(m.phone)+' · '+val(m.service)+'</small></span><small>'+date(m.joined)+' · '+(data.requests.some(r=>r.member===m.id)?"Pass used":"Pass available")+'</small></button>').join(""):'<p class="small">'+(term?"No matching members.":"No registrations yet.")+'</p>';
 document.querySelectorAll("[data-key]").forEach(node=>node.onclick=()=>details(Number(node.dataset.key)));
}
function details(id,ticket){
 const m=data.members.find(x=>x.id===id),profile=JSON.parse(m.source),hist=data.history.filter(h=>h.member===id),options=services.filter(s=>!hist.some(h=>h.service===s)&&data.requests.some(r=>r.member===id&&r.service.split(", ").includes(s)&&r.contacted&&r.reviewed&&JSON.parse(r.review).outcome==="Checked"&&JSON.parse(r.review).checked===true));
 modal.innerHTML=\`<div class="stack info"><div class="between"><span class="eyebrow">\${key(id)}</span><button class="text" id="close">Close</button></div><h2>\${val(m.name)}</h2><div>\${val(m.phone)} · Not verified<br>\${val(m.district||"Area not given")} · \${val(m.wedding||"Date undecided")}<br>\${val(m.service)} · \${date(m.joined)}<br>WhatsApp offers · \${m.consent?"Opted in":"No consent"}<br>Source · \${val(profile.from)} · Age · \${val(profile.age||"—")}</div>\${profileData(m)}<div id="reviewResult" role="status"></div>\${recordBlock(m,ticket)}<details><summary>Agreed terms</summary><p class="terms">\${val(m.terms)}</p></details><div id="cardPanel"></div><div class="divider"><h3>Service savings</h3>\${hist.map(h=>'<p>'+val(h.service)+' · '+money(h.saved)+' saved · '+date(h.redeemed)+'</p>').join("")}</div>
 \${options.length?\`<form id="redeem" class="stack"><label>Service<select name="service">\${options.map(s=>'<option>'+s+'</option>').join("")}</select></label><label>Standard fee in LKR<input required name="base" type="number" step="1" min="1" max="100000000"></label><p id="price">Member discount · 40%</p><label class="check"><input type="checkbox" required>I checked the member, availability and terms. Record this redemption once.</label><div class="alert" role="alert" id="redeemErr"></div><button>Record redemption</button></form>\`:data.requests.some(r=>r.member===id)&&data.requests.filter(r=>r.member===id).every(r=>statusOf(r)==="Redeemed")?"All selected benefits recorded.":"Review the enquiry and mark it contacted before recording a redemption."}
 <div class="divider stack"><button class="line" style="color:#942d22" id="deleteMember">Delete membership</button>
 <div hidden id="confirmDelete"><strong>Delete \${key(id)} · \${val(m.name)}?</strong>
 <p>This cancels the pass and frees one place. The number and profiles can register again. Excel keeps the record and a deletion notice goes to Google Sheets. Past enquiries and savings stay on file.</p>
 <div class="row"><button id="cancelDelete" class="line">Cancel</button><button id="approveDelete" style="background:#862e25;color:white">Confirm deletion</button></div><p id="deleteError" role="alert"></p></div></div></div>\`;
 bind("deleteMember",()=>{$("confirmDelete").hidden=false;$("deleteMember").hidden=true;$("cancelDelete").focus()});
 bind("cancelDelete",()=>{$("confirmDelete").hidden=true;$("deleteMember").hidden=false;$("deleteMember").focus()});
 bind("approveDelete",async()=>{
   const btn=$("approveDelete"),error=$("deleteError");
   btn.disabled=$("cancelDelete").disabled=true;btn.textContent="Deleting…";
   try{
     const r=await api("delete-member",{member:id,ref:m.ref,confirm:true});
     if(btn.isConnected)modal.close();
     data.members=data.members.filter(x=>x.id!==id);
     data.requests=data.requests.filter(x=>x.member!==id);
     data.n=data.members.length;
     view="members";nav();await refresh(true);
     tell(r.submitted?"Membership deleted · Google Form submitted":"Membership deleted · Check Google Sheet in Deleted from system");
   }catch(e){error.textContent=e.message;btn.disabled=$("cancelDelete").disabled=false;btn.textContent="Confirm deletion"}
 });
 bind("close",()=>modal.close());if(!modal.open)modal.showModal();showCard(m,false);wireRecords(m);
 if($("redeem")){const f=$("redeem");f.oninput=()=>{$("price").textContent="Savings "+money(f.elements.base.value*.4)+" · Due "+money(f.elements.base.value*.6)};f.onsubmit=async e=>{e.preventDefault();const btn=f.querySelector("button");btn.disabled=true;try{await api("redeem",{member:id,ref:m.ref,service:f.elements.service.value,base:Number(f.elements.base.value),confirm:true});modal.close();await refresh(true);tell("Redemption recorded")}catch(err){if(locked||!$("redeemErr"))return;$("redeemErr").textContent=err.message;btn.disabled=false}}}
}
function settings(){
 $("content").innerHTML=\`<section class="cols"><div class="panel stack"><div class="eyebrow">\${data.active?"Published":"Private draft"}</div><h2>Membership terms</h2><p>Digital invitations, bridal dressing and wedding planning. One redemption per service. Confirm the actual prices, booking period and availability before opening.</p><label>Terms shown at registration<textarea id="terms" rows="9" readonly>\${val(data.terms||defaultTerms)}</textarea></label>
 <p class="small">Your public page only shows the 40% offer when registration is open. Each member keeps the terms they accepted.</p>
 \${!data.active&&!data.full?'<button id="save" class="line">Save draft and keep closed</button>':""}</div>
 <div class="panel stack"><div class="eyebrow">Registration · \${tag(data)}</div><h3>\${data.n} of 100 claimed</h3>
 \${data.full?"All places have been claimed.":data.active?'<p>Pause new entries and hide the offer from the public page.</p><button id="pause">Pause registration</button>':'<p>Opening publishes the benefit and accepts real registrations. The server closes at 100.</p><label class="check"><input type="checkbox" id="agreeOpen">I confirm a genuine 40% saving on all three service fees and approve the displayed terms.</label><label>Type OPEN 100 to open<input id="phrase" autocomplete="off"></label><button id="open">Open registration</button>'}
 <div role="alert" class="alert" id="settingError"></div></div></section>\`;
 async function update(active){
 const terms=$("terms").value.trim(),confirm=$("phrase")?.value;
 if(active&&(!$("agreeOpen").checked||confirm!=="OPEN 100")){$("settingError").textContent="Confirm the terms and type OPEN 100 to continue.";return}
 try{await api("settings",{active,confirm,version:data.version});await refresh(true);tell(active?"Registration is open":"Registration is closed")}catch(e){if(locked||!$("settingError"))return;$("settingError").textContent=e.message}
 }
 bind("open",()=>update(true));bind("save",()=>update(false));bind("pause",()=>update(false));
}
async function refresh(force=false){
 if(locked||refreshing||previewMode||(!force&&document.hidden))return;
 refreshing=true;
 try{const next=await api("members"),changed=!data||next.version!==data.version||next.n!==data.n||JSON.stringify(next.deleted)!==JSON.stringify(data.deleted)||next.history.length!==data.history.length||JSON.stringify(next.requests)!==JSON.stringify(data.requests);
 if(!data){data=next;nav()}else if(force||changed){if(view==="settings"&&!force){tell("Campaign changed. Refresh before saving.");return}const term=$("search")?.value;data=next;$("tab1").textContent="Enquiries ("+toContact()+")";render();if(term&&$("search")){$("search").value=term;filtered()}}
 updated();
 }catch(e){if($("live"))$("live").textContent="Update failed";tell(e.message)}finally{refreshing=false}
}
// The server still authorises every operation. Stop showing private data even
// when the tab is offline or displaying a registration preview at expiry.
const deadline=Date.now()+studioLifetime;
const pollTimer=setInterval(resumeStudio,20000);
const expiryTimer=setTimeout(endStudioSession,studioLifetime);
function endStudioSession(){
 if(locked)return;
 locked=true;
 clearInterval(pollTimer);clearTimeout(expiryTimer);clearTimeout(toast);
 document.removeEventListener("visibilitychange",resumeStudio);
 window.removeEventListener("pagehide",hideStudio);
 if(modal.open)modal.close();
 modal.replaceChildren();root.replaceChildren();data=null;
 const gate=$("sessionGate");
 document.body.replaceChildren(gate.content);
 document.dispatchEvent(new Event("studio-locked"));
 window.scrollTo({top:0,behavior:"instant"});
 $("studioTitle").focus({preventScroll:true});
}
function hideStudio(event){
 if(!event.persisted)return;
 // Do not restore a stale member list from back/forward cache. Recheck the
 // original session on return so a valid login can still resume.
 endStudioSession();
 window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()},{once:true});
}
function resumeStudio(){
 if(locked)return;
 if(Date.now()>=deadline)endStudioSession();
 else if(!document.hidden)refresh();
}
document.addEventListener("visibilitychange",resumeStudio);
window.addEventListener("pagehide",hideStudio);
resumeStudio();

`;
const visitorCode=`if(new URLSearchParams(location.search).has("enquiry"))enquiryPage();else api("status").then(s=>landing(s)).catch(()=>{landing({active:false});tell("Unable to check registration. Try again later.")});`;
function page(owner,nonce,remaining){
 const shell=owner?layout.replace("<title>Golden Pass · Serandib Wedding Planning</title>","<title>"+studioTitle+"</title>").replace("</head>",accessStyle+"</head>"):layout;
 const gate=owner?'<template id="sessionGate">'+accessPanel(true)+'</template>'+accessScript(nonce):"";
 const lifetime=Number.isFinite(remaining)?Math.max(0,Math.min(remaining,3600000)):0;
 const code=owner?"const studioLifetime="+lifetime+";"+ownerCode:visitorCode;
 return shell+gate+'<script nonce="'+nonce+'">'+("const passText="+JSON.stringify(passText)+";")+sharedCode+code+'</script></body></html>';
}

// Embedded campaign photograph, WebP.
const photo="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";
