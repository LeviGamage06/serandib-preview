// Validate Trash and CEO confirmation against a temporary, offline copy with fictional inputs.
// No server, account, external requests or test rows in the live workbook.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const {pathToFileURL} = require('node:url')
const {createHash} = require('node:crypto')
const {spawnSync} = require('node:child_process')
const html = fs.readFileSync(path.resolve(__dirname,'../desk.html'),'utf8')
const hash = s => "'sha256-"+createHash('sha256').update(s).digest('base64')+"'"
async function exercise(){
  const check=(ok,label)=>{if(!ok)throw Error(label)}
  try{
    const el=id=>document.getElementById(id)
    el('login').hidden=true;el('work').hidden=false;document.body.classList.add('inside')
    const ref='SAMPLE-CASE',rec={x:{id:ref,stage:'New',service:'Sample'},v:4,trash:true}
    rows=[rec];trash=true;role='Editor';show(false)
    check(!el('records').querySelector('button.danger'),'staff cannot purge')
    role='CEO';auth='fixture';show(false)
    let requests=[],proofs=[]
    caseAuth={allowed:()=>true,render(){},async verify(remote){proofs.push(remote);return {actionTicket:'synthetic-proof'}}}
    api=async body=>{requests.push(body);return {cleared:ref}}
    load=async()=>{}
    el('records').querySelector('button.danger').click()
    check(el('confirmBox').open && !el('clearWarning').hidden,'confirmation')
    check(!el('secret').offsetWidth && !el('approve').offsetWidth,'no code alternative')
    check(el('passConfirm').offsetWidth && el('confirmBox').scrollWidth<=el('confirmBox').clientWidth+1,'passkey layout')
    el('confirmId').value='incorrect'
    await confirmCase(true)
    check(!proofs.length&&!requests.length,'wrong reference')
    el('confirmId').value=ref;el('confirmId').dispatchEvent(new Event('input'))
    await confirmCase(false)
    check(!requests.length,'code rejected')
    await confirmCase(true)
    check(proofs.length===1&&proofs[0]===true,'fresh verification')
    const p=requests[0]
    check(requests.length===1&&p.op==='purgeCase'&&p.actionTicket==='synthetic-proof'&&p.id===ref&&p.confirm===ref&&p.v===4&&!p.secret,'verified request')
    check(!rows.length&&!el('confirmBox').open,'purged case removed')
    ask(rec)
    check(!el('secret').parentElement.hidden&&!el('approve').hidden&&el('clearWarning').hidden,'ordinary restore still available')
    parent.document.body.textContent='TRASH_TEST_OK '+innerWidth
  }catch(e){parent.document.body.textContent='TRASH_TEST_ERROR '+e.message+' '+e.stack}
}
const chrome = process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/lib/chromium/chromium'].find(p=>fs.existsSync(p))
for(const width of [390,1440])test('CEO deletion and restore controls at '+width+'px',{skip:!chrome},()=>{
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'desk-quote-'))
  try{
    const run='('+exercise.toString()+')()'
    const fixture=html.replace('script-src ',"script-src "+hash(run)+" ").replace(/connect-src [^;]+;/,"connect-src 'none';").replace('</body>',()=>'<script>'+run+'</script></body>')
    const source=path.join(tmp,'desk.html')
    // Use a fixed-width frame because some headless Chrome versions impose a minimum window size.
    const safe=fixture.replaceAll('&','&amp;').replaceAll('"','&quot;')
    fs.writeFileSync(source,'<!doctype html><iframe style="border:0" width="'+width+'" height="850" srcdoc="'+safe+'"></iframe>')
    const r=spawnSync(chrome,['--headless','--disable-gpu','--disable-background-networking','--user-data-dir='+tmp,'--window-size=1600,950','--dump-dom',pathToFileURL(source).href],{encoding:'utf8',timeout:30000,maxBuffer:2000000})
    assert.equal(r.status,0,String(r.error||r.stderr).slice(-800))
    const result=r.stdout.match(/<body>(TRASH_TEST_(?:OK|ERROR) [^<]*)/)?.[1]
    assert.equal(result,'TRASH_TEST_OK '+width,(result||r.stderr).slice(-800))
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})
