from playwright.sync_api import sync_playwright
from pathlib import Path
import json
from collections import defaultdict
issues=defaultdict(list)
sizes=0
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 errors=[]
 for page,role in [('desk','CEO'),('team','Editor'),('team','Viewer'),('desk#signed-demo','CEO')]:
  p=b.new_page(accept_downloads=True)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:errors.append(m.text[:220]) if m.type=='error' else None)
  calls=[]
  p.on('dialog',lambda d:d.accept())
  if page=='desk':
   p.add_init_script('''{
    const rawId=new Uint8Array(32).fill(8).buffer
    const make=()=>({rawId,getClientExtensionResults:()=>({prf:{enabled:true,results:{first:rawId}}}),response:{getPublicKey:()=>rawId,authenticatorData:rawId,signature:rawId,clientDataJSON:rawId}})
    window.builtin=true
    PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable=async()=>window.builtin
    Object.defineProperty(navigator,'credentials',{value:{
     create:async({publicKey:k})=>{window.selection=k.authenticatorSelection;return make()},
     get:async({publicKey:k})=>{if(window.cancelApproval)throw new DOMException('Cancelled','NotAllowedError');window.selectionGet=k.allowCredentials[0];window.userVerify=k.userVerification;return make()}
    }})
   }''')
  def route(r):
   if r.request.resource_type=='document':
    return r.fulfill(path='_site/'+page.split('#')[0]+'.html',content_type='text/html',headers={'Content-Security-Policy':"frame-ancestors 'none'"})
   if r.request.resource_type=='stylesheet':
    return r.fulfill(path='_site/'+r.request.url.split('/')[-1],content_type='text/css')
   if r.request.method=='POST':
    q=json.loads(r.request.post_data)
    if 'action' in q:
     assert 'code' not in q
     if q['action']=='assert':return r.fulfill(json={'ticket':'t'*43},headers={'Access-Control-Allow-Origin':'*'})
     return r.fulfill(json={'challenge':'A'*43,'part':'B'*43,'ok':True,'removed':True},headers={'Access-Control-Allow-Origin':'*'})
    calls.append(q['op'])
    if q['op']=='travel':
     assert q['ticket']=='t'*43 and 'code' not in q
     return r.fulfill(json={'token':'TR-'+'d'*64},headers={'Access-Control-Allow-Origin':'*'})
    resp={'role':role,'id':role,'rows':[{'x':{'id':'DEMO1','stage':'New','service':'Signature Wedding Planning and Digital Invitations','value':'12345678.90','paid':'100','due':''},'details':{'Phone':'077 123 4567','Name':'විවාහ උත්සවය • Samantha Wijesinghe'},'trash':False,'v':1}]} if q['code'].startswith(('Y','TR-')) else {'error':'Access denied'}
    if q['op']=='pairDevice':resp={'grant':'1'*64}
    if q['op']=='pendingLinks':resp={'items':[{'key':'a'*64,'ref':'TEST','client':'Sample','issued':'QA'}]}
    if q['op']=='stopSigning':resp={'revoked':q['secret']=='Y'*24}
    if 'rows' in resp:
     resp['rows'] += [dict(x=dict(id='CASE'+str(i),stage='Booked',value='1100000',paid='100',cost='20000',service='QA'),v=1,trash=False) for i in range(1)]
    return r.fulfill(json=resp,headers={'Access-Control-Allow-Origin':'*'})
   r.fulfill(status=200,body='',content_type='text/css')
  p.route('**/*',route)
  p.set_default_timeout(6000)
  p.goto('https://www.serandibweddingplanning.web.lk/'+page)
  print(page,role,errors)
  def inspect(name):
   global sizes
   for w,h in [(320,568),(360,800),(390,844),(430,932),(568,320),(700,900),(701,900),(760,1024),(768,1024),(820,1180),(900,700),(960,680),(961,680),(1024,768),(1119,768),(1120,768),(1280,800),(1440,900),(1920,1080)]:
    p.set_viewport_size(dict(width=w,height=h))
    bugs=p.evaluate("""() => {
     const fail=[]
     if(document.documentElement.scrollWidth>innerWidth) fail.push('PAGE:'+document.documentElement.scrollWidth)
     for(const el of document.querySelectorAll('body *:not(svg *)')){
      if(!el.clientWidth || el.closest('svg, #unveil')) continue
      let r=el.getBoundingClientRect(),tag=(el.id||el.className||el.tagName)+' '+el.textContent.trim().slice(0,12),style=getComputedStyle(el)
      if(r.right>innerWidth+2 || r.left<-2) fail.push('bounds '+tag)
      if(el.scrollWidth>el.clientWidth+2 && !el.matches('input,textarea,.vista'))fail.push('overflow '+tag+' '+el.scrollWidth+'/'+el.clientWidth)
      if(el.matches('button,select,input:not([type=checkbox],[type=range])')&&r.height<41)fail.push('short '+tag+' '+r.height)
      if(el.matches('button')&&el.scrollHeight>el.clientHeight+2)fail.push('cut '+tag)
      if(el.matches('input,select,textarea')&&parseFloat(style.fontSize)<16 && wMobile())fail.push('small '+tag)
     }
     function wMobile(){return innerWidth<850}
     return [...new Set(fail)]
    }""")
    sizes+=1
    for bug in bugs:issues[(role,name,bug.split(' ')[0],bug.split(' ')[1].split(':')[0] if ' ' in bug else '-')].append(w)
    if w in [320,390,768,1120,1440] and role in ('CEO','Editor') and '#' not in page:
     p.evaluate("window.scrollTo(0,0)")
     p.screenshot(path=f'pics/{role}-{name}-{w}.png',full_page=True)
  inspect('signed-entry' if '#' in page else 'login')
  p.fill('#code','Y'*24);p.press('#code','Enter');p.wait_for_selector('#work',state='visible')
  if '#' in page:
   p.locator('#againSigned[href^=blob]').wait_for(state='attached')
   inspect('signed');p.close();continue
  inspect('cases')
  if page=='desk':
   p.click('#openSecurity');inspect('security');p.click('#closeSecurity')
   for i in range(1,7):
    p.locator('#nav button').nth(i).click();inspect('tab'+str(i))
   p.locator('#nav button').nth(5).click()
   p.select_option('#swmode','receipt')
   inspect('receipt')
   p.locator('#nav button').first.click()
  p.locator('#records button').first.click();inspect('edit')
  assert not errors,errors
  p.close()

print('Screen combinations',sizes)
for key,widths in issues.items():print('Layout',*key,sorted(set(widths)))
