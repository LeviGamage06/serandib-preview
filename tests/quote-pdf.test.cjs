// Run the real Desk scripts against a temporary, offline copy with fictional inputs.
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
test('Desk allows both current scripts under its hash policy',()=>{
  // Parse the document, then compare the actual inline script text to the CSP.
  const parsed = spawnSync('python3',['-c',`
from html.parser import HTMLParser
import json,sys
class InlineScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []
        self.inline = False
    def handle_starttag(self, tag, attrs):
        self.inline = tag == "script" and "src" not in dict(attrs)
        if self.inline:
            self.scripts.append("")
    def handle_endtag(self, tag):
        if tag == "script":
            self.inline = False
    def handle_data(self, text):
        if self.inline:
            self.scripts[-1] += text
parser = InlineScripts()
parser.feed(sys.stdin.read())
parser.close()
print(json.dumps(parser.scripts))
`],{input:html,encoding:'utf8'})
  assert.equal(parsed.status,0,parsed.stderr)
  const scripts = JSON.parse(parsed.stdout)
  assert.equal(scripts.length,2)
  for(const s of scripts) assert.ok(html.split('script-src ')[1].split(';')[0].includes(hash(s)))
})
function exercise(){
  const check = (ok,name)=>{if(!ok)throw Error(name)}
  try{
    const form = document.getElementById('quote')
    const el = id=>document.getElementById(id)
    const field = k=>form.elements.namedItem(k)
    const enter = (k,v)=>{field(k).value=v;field(k).dispatchEvent(new Event('input',{bubbles:true}))}
    const submit = ()=>el('downloadQuote').click()
    const invalid = k=>check(field(k).getAttribute('aria-invalid')==='true'&&!el('quoteFile').hasAttribute('href'),'validation '+k)
    el('login').hidden=true;el('work').hidden=false;document.body.classList.add('inside')
    el('nav').querySelectorAll('button')[1].click()
    check(form.offsetWidth>0,'pricing tab')
    const standard='Full payment is required before we begin work. Please confirm any changes in writing.'
    check(field('terms').value===standard,'full payment before work')
    enter('terms','Custom terms')
    form.reset()
    check(field('terms').value===standard,'restore full payment on reset')
    let file,clicked=0,printed=0
    const create = URL.createObjectURL.bind(URL)
    URL.createObjectURL = f=>{file=f;return create(f)}
    el('quoteFile').addEventListener('click',e=>{e.preventDefault();clicked++})
    window.print=()=>{printed++}
    const painted=[],paint=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(...args){painted.push(args[0]);return paint.apply(this,args)}
    for(const [k,v] of Object.entries({id:'SAMPLE-01',valid:'2027-12-31',i:76000,b:300000,d:10,p:175562,g:2000,scope:'Wedding services',terms:standard}))enter(k,v)
    submit();invalid('o')
    el('zeroCosts').click()
    check(field('p').value==='175562'&&field('o').value==='0','explicit blank costs')
    submit();invalid('ok')
    field('ok').click()
    enter('b','');submit();invalid('b')
    enter('b',300000);enter('o',200000);submit();invalid('p')
    enter('d',100);submit();invalid('d')
    enter('o',12436);enter('d',10);submit()
    check(file?.type==='application/pdf'&&file.size>30000&&clicked===1,'download '+el('quoteNotice').textContent)
    check(el('quoteFile').download==='Serandib-Quote-SAMPLE-01.pdf'&&el('openQuote').href.startsWith('blob:'),'mobile links')
    check(painted.join(' ').includes(standard),'full payment visible in quotation')
    check(painted.includes('LKR  346,000.00')&&!/175,562|12,436|Contribution|Partner cost|2,000\.00/.test(painted.join(' ')),'client totals')
    check(document.documentElement.scrollWidth<=innerWidth+1,'page overflow at '+innerWidth)
    for(const b of form.querySelectorAll('button,a,textarea'))if(b.offsetWidth)check(b.getBoundingClientRect().right<=innerWidth+1,'control overflow '+b.id)
    enter('terms','Wedding details '.repeat(300)+'END-OF-TERMS')
    check(el('quoteReady').hidden&&!el('openQuote').hasAttribute('href'),'obsolete link')
    el('printQuote').click()
    check(printed===1&&el('quotePages').childElementCount>1&&painted.some(t=>t.endsWith('END-OF-TERMS')),'long print')
    form.reset()
    check(!el('quotePages').childElementCount,'reset')
    parent.document.body.textContent='QUOTE_TEST_OK '+innerWidth
  }catch(e){parent.document.body.textContent='QUOTE_TEST_ERROR '+e.message+' '+e.stack}
}
const chrome = process.env.CHROME_BIN||['/usr/bin/google-chrome','/usr/lib/chromium/chromium'].find(p=>fs.existsSync(p))
for(const width of [390,1440])test('Quote PDF, privacy, validation and print at '+width+'px',{skip:!chrome},()=>{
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
    const result=r.stdout.match(/<body>(QUOTE_TEST_(?:OK|ERROR) [^<]*)/)?.[1]
    assert.equal(result,'QUOTE_TEST_OK '+width,(result||r.stderr).slice(-800))
  }finally{fs.rmSync(tmp,{recursive:true,force:true})}
})
