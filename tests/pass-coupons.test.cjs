// Run both ordinary forms against in-memory responses. No account, network or real registration.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {spawnSync}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const chrome=process.env.CHROME_BIN||["/usr/bin/google-chrome","/usr/lib/chromium/chromium"].find(p=>fs.existsSync(p));
const read=name=>fs.readFileSync(path.join(__dirname,"..",name),"utf8");

function fixture(){
 window.Serandib={readShared:()=>null};
 window.sent=[];
 window.open=()=>{throw Error("Unexpected automatic navigation")};
 window.campaign={active:true,full:false};
 window.fetch=async(url,init)=>{
   if(url==="/GoldenPass?api=status&summary=1")return Response.json(window.campaign);
   if(url==="/GoldenPass?api=validate"){
     const {coupon,phone}=JSON.parse(init.body);
     if(phone==="0771111111")return new Promise(resolve=>window.delayed=()=>resolve(Response.json({member:"SWP-F999"})));
     if(phone==="0771234567"&&coupon==="F100-1234-ABCD-1234-ABCD")return Response.json({member:"SWP-F003"});
     return Response.json({error:"Check your code and registered WhatsApp number."},{status:400});
   }
   window.sent.push({url,body:init.body});
   return Response.json({ticket:"ENQ-12345678ABCD"},{status:201});
 };
 document.head.append=script=>{
   const name=script.src.split('responseHandler:')[1];
   const rows=[['EXAMPLE','ON','Bridal dressing','Bridal dressing'],['FUTURE','ON','Custom digital invitation','Custom digital invitation']];
   queueMicrotask(()=>window[name]({status:'ok',table:{cols:[{},{},{label:'Applies to'},{label:'Service name'}],
     rows:rows.map(r=>({c:r.map(v=>({v}))}))}}));
 };
}

async function run(via){
 const check=(ok,why)=>{if(!ok)throw Error(why)};
 const tick=()=>new Promise(resolve=>setTimeout(resolve,25));
 const change=(node,value)=>{node.value=value;node.dispatchEvent(new Event("input",{bubbles:true}))};
 const form=document.getElementById('consultation-form'),f=form.elements;
 const root=Array.from(form.querySelectorAll('div')).find(el=>el.shadowRoot).shadowRoot;
 const web=q=>root.querySelector(q);
 const bar=document.getElementById('founding-entry');
 check(!bar.hidden&&bar.querySelectorAll('a').length===1,"one registration link");
 window.campaign={active:false,full:true};
 document.dispatchEvent(new Event('visibilitychange'));await tick();
 check(bar.hidden&&getComputedStyle(bar).display==='none',"closed campaign hidden");
 f.names.value='Example';f.consent.checked=true;
 web('.choices input').click();
 const code=web('#discount'),note=web('#discount-info');
 change(code,'EXAMPLE');web('button').click();
 check(note.classList.contains('ok')&&note.textContent.includes('Bridal dressing only'),'ordinary coupon');
 change(code,'FUTURE');web('button').click();
 check(!note.classList.contains('ok'),'custom service restriction');
 web('.choices label:last-child input').click();
 check(note.classList.contains('ok'),'future coupon');
 const coupon='F100-1234-ABCD-1234-ABCD';
 change(f.phone,'0771111111');change(code,coupon);web('button').click();
 change(f.phone,'0770000001');web('button').click();await tick();
 window.delayed();await tick();
 check(!note.classList.contains('ok')&&!note.textContent.includes('999'),'late check ignored');
 change(f.phone,'0771234567');web('button').click();await tick();
 check(note.textContent.includes('Congratulations! Golden Pass SWP-F003')&&getComputedStyle(note).color==='rgb(11, 96, 72)','green pass match '+note.textContent);
 check(f.date.type==='date'&&f.date.required&&f.location.required,'wedding details');
 f.date.value='2099-01-01';f.location.value='Colombo';f.vision.value='Hello';
 const send=via?document.getElementById('whatsapp-draft'):form.querySelector('[type=submit]');
 send.click();await tick();check(!window.sent.length,'consent before applying');
 web('#pass-confirm').click();web('#planning').click();check(!web('#pass-confirm').checked,'service change resets confirmation');
 web('#pass-confirm').click();
 send.click();send.click();await tick();
 check(window.sent.length===1&&window.sent[0].url==='/GoldenPass?api=enquire','single private submission '+document.getElementById('consultation-status')?.textContent);
 const b=JSON.parse(window.sent[0].body);
 check(b.coupon===coupon&&b.services.length===3&&b.channel===(via?'WhatsApp':'Website')&&b.message.includes('Hello'),'website pass payload');
 check(form.textContent.includes('ENQ-12345678ABCD'),'receipt');
 const chat=document.getElementById('serandib-wa').shadowRoot;
 const wa=q=>chat.querySelector(q),next=wa('#next');
 wa('#toggle').click();
 change(wa('input'),'Example');next.click();
 change(wa('input[type=tel]'),'0771234567');next.click();
 change(wa('textarea'),'Please send details');
 const inner=q=>wa('#services').shadowRoot.querySelector(q);
 inner('.choices input').click();
 change(inner('#discount'),coupon);inner('button').click();await tick();
 check(inner('.note').classList.contains('ok'),'WhatsApp validation');
 check(inner('.promo').scrollWidth<=inner('.promo').clientWidth+1,'no coupon overflow');
 inner('#pass-day').value='2099-01-05';inner('#pass-city').value='Kandy';inner('#pass-confirm').click();
 next.click();next.click();await tick();
 check(window.sent.length===2&&window.sent[1].url==='/GoldenPass?api=enquire','WhatsApp saved once');
 const data=JSON.parse(window.sent[1].body);
 check(data.channel==='WhatsApp'&&data.area==='Kandy'&&data.message.includes('Please send details'),'WhatsApp details');
 check(wa('#panel a').href.startsWith('https://wa.me/')&&!wa('#panel a').href.includes(coupon),'WhatsApp link without coupon secret');
}
for(const width of [390,1440])test("Ordinary coupon and Golden Pass through website and WhatsApp at "+width+"px",{skip:!chrome},()=>{
 const source=read("maison.js");
 const scripts=[source.slice(0,source.indexOf("/* Progressive media")),source.slice(source.indexOf("// Both enquiry paths"),source.indexOf("// Invitation collection."))];
 const form=read("consultation.html").match(/<form\s+id="consultation-form"[\s\S]*?<\/form>/)[0];
 const controller=read("consultation.js").replace("['http:', 'https:']","['http:', 'https:', 'file:']");
 const html=`<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'"><body>
 ${form}<script>(${fixture.toString()})();</script><script>${controller}</script>
 <script>${scripts.join('\n')}</script><script>
 document.addEventListener("DOMContentLoaded",()=>setTimeout(()=>(${run.toString()})(${width===1440})
   .then(()=>document.body.textContent="COUPON_OK").catch(e=>document.body.textContent="COUPON_ERROR "+e.message),60));
 </script></body>`;
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"pass-coupon-"));
 try{
   const file=path.join(tmp,"form.html");fs.writeFileSync(file,html);
   const result=spawnSync(chrome,["--headless","--disable-background-networking","--disable-gpu","--user-data-dir="+tmp,
     "--window-size="+width+",900","--virtual-time-budget=4000","--dump-dom",pathToFileURL(file).href],
     {encoding:"utf8",timeout:30000,maxBuffer:5000000});
   assert.equal(result.status,0,String(result.error||result.stderr).slice(-400));
   const output=result.stdout.match(/<body>(COUPON_(?:OK|ERROR)[^<]*)/)?.[1];
   assert.equal(output,"COUPON_OK",output||result.stderr.slice(-400));
 }finally{fs.rmSync(tmp,{force:true,recursive:true})}
});
