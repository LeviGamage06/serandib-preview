// Exercise the actual dashboard in isolated frames with no account or network.
// As in the Desk layout tests, use srcdoc for widths below Chrome's window minimum.
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const os=require("node:os");
const {spawnSync}=require("node:child_process");
const {pathToFileURL}=require("node:url");
const chrome=process.env.CHROME_BIN||["/usr/bin/google-chrome","/usr/lib/chromium/chromium"].find(p=>fs.existsSync(p));
const read=(name,format="utf8")=>fs.readFileSync(path.resolve(__dirname,"..",name),format);

function exercise(){
  const check=(ok,why)=>{if(!ok)throw Error(why)};
  const result=s=>parent.document.body.textContent=s;
  (async()=>{
    const el=id=>document.getElementById(id);
    check(el("root")&&el("sessionGate")&&!el("ceo"),"only the dashboard is visible before expiry");
    el("dialog").textContent="DEMO MEMBER";
    el("dialog").showModal();
    tell("DEMO TOAST");
    // Initial load is held by a fake fetch. Expire while a member dialog is open.
    window.expireFixture();
    await window.gateMounted;
    await document.fonts.ready;
    check(!el("root")&&!el("dialog")&&!el("toast"),"old UI removed");
    check(!document.body.innerText.includes("DEMO")&&!document.body.innerText.includes("Owner sign-in required"),"no stale text");
    check(el("accessState").innerText.toLowerCase().includes("session ended"),"expiry state");
    check(document.querySelectorAll("main.studio-access").length===1,"single gate");
    check(el("ceo").offsetHeight>=44&&el("phone").offsetHeight>=44,"touch targets");
    check(el("feedback").textContent.includes("passkey support"),"fallback for offline file hostname");
    check(document.querySelector(".studio-links a").textContent==="Sign in with ChatGPT","alternate access");
    check(getComputedStyle(el("accessIntro")).paddingTop==="0px","no campaign styles");
    for(const open of [false,true]){
      document.querySelector("details").open=open;
      check(document.documentElement.scrollWidth<=innerWidth+1,"page width "+document.documentElement.scrollWidth);
      for(const item of document.querySelectorAll("button,summary,a,h1")){
        const box=item.getBoundingClientRect();
        if(box.width)check(box.left>=-1&&box.right<=innerWidth+1,"overflow "+item.tagName);
      }
    }
    await refresh(true);
    check(window.attempts===1,"no polling after expiry");
    result("GATE_OK "+innerWidth);
  })().catch(e=>result("GATE_ERROR "+e.message));
}
const fake=`
  window.attempts=0;
  window.gateMounted=new Promise(resolve=>document.addEventListener("studio-locked",()=>resolve(),{once:true}));
  window.fetch=()=>new Promise(resolve=>{
    window.attempts++;
    window.expireFixture=()=>resolve({status:403,ok:false,json:async()=>({error:"Owner sign-in required.",code:"STUDIO_SIGN_IN_REQUIRED"})});
  });
`;
for(const width of [320,390,768,1440,1920])test("Studio session ends cleanly at "+width+"px",{skip:!chrome},async()=>{
  const {onRequest}=await import("../functions/GoldenPassStudio.js");
  const request=new Request("https://www.serandibweddingplanning.web.lk/GoldenPassStudio",{
    headers:{cookie:"__Host-serandib100="+"a".repeat(64),accept:"text/html"}});
  const response=await onRequest({request,env:{FOUNDING_DB:{
    prepare:()=>({bind:()=>({first:()=>({expires:Date.now()+60000})})})
  }}});
  const fonts=read("maison-fonts.css").replace(/url\(([^)]+)\)/g,(_,name)=>
    "url(data:font/woff2;base64,"+read(name,"base64")+")");
  const html=(await response.text())
    .replace("<head>",'<head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; font-src data:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">')
    .replace(/<link rel="stylesheet" href="\/([^"?]+)[^"]*">/g,(_,file)=>"<style>"+(file==="maison-fonts.css"?fonts:read(file))+"</style>")
    .replace(/<script nonce="[^"]+" src="\/golden-pass-login[^>]+><\/script>/,()=>
      '<script data-verifier="fixture">'+read("golden-pass-login.js")+'</script><script>'+fake+'</script>')
    .replace("</body>",()=>'<script>('+exercise.toString()+')()</script></body>');
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),"studio-lock-"));
  try{
    const file=path.join(tmp,"frame.html");
    fs.writeFileSync(file,'<!doctype html><body><iframe width="'+width+'" height="850" style="border:none" srcdoc="'+html.replaceAll("&","&amp;").replaceAll('"',"&quot;")+'"></iframe></body>');
    const r=spawnSync(chrome,["--headless","--disable-background-networking","--disable-gpu","--user-data-dir="+tmp,
      "--window-size=2100,1000","--virtual-time-budget=4000","--dump-dom",pathToFileURL(file).href],
      {encoding:"utf8",timeout:30000,maxBuffer:6000000});
    assert.equal(r.status,0,String(r.error||r.stderr).slice(-600));
    const outcome=r.stdout.match(/<body>(GATE_(?:OK|ERROR) [^<]+)/)?.[1];
    assert.equal(outcome,"GATE_OK "+width,outcome||r.stderr.slice(-500));
  }finally{fs.rmSync(tmp,{force:true,recursive:true})}
});
