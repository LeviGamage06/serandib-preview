from playwright.sync_api import sync_playwright
import os
import json
from collections import defaultdict
issues=defaultdict(list)
sizes=0
with sync_playwright() as pw:
 engine=os.getenv('ENGINE','chrome')
 b=getattr(pw,engine).launch() if engine!='chrome' else pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 errors=[]
 for page,role in [('desk','CEO'),('team','Editor'),('team','Viewer'),('desk#signed-demo','CEO')]:
  p=b.new_page(accept_downloads=True,has_touch=True,reduced_motion='reduce')
  p.on('pageerror',lambda e:errors.append(str(e)))

  calls=[]
  p.on('dialog',lambda d:d.accept())
  def route(r):
   if r.request.resource_type=='document':
    return r.fulfill(path='_site/'+page.split('#')[0]+'.html',content_type='text/html',headers={'Content-Security-Policy':"frame-ancestors 'none'"})
   if r.request.resource_type=='stylesheet':
    return r.fulfill(path='_site/'+r.request.url.split('/')[-1],content_type='text/css')
   if r.request.method=='POST':
    q=json.loads(r.request.post_data)
    calls.append(q['op'])
    resp={'role':role,'id':role,'rows':[{'x':{'id':'DEMO1','stage':'New','service':'Signature Wedding Planning and Digital Invitations','value':'12345678.90','paid':'100','due':''},'details':{'Phone':'077 123 4567','Name':'විවාහ උත්සවය • Samantha Wijesinghe'},'trash':False,'v':1}]} if q['code'].startswith(('Y','TR-')) else {'error':'Access denied'}
    if 'rows' in resp:
     resp['rows'] += [dict(x=dict(id='CASE'+str(i),stage='Booked',value='1100000',paid='100',cost='20000',service='QA'),v=1,trash=False) for i in range(1)]
    return r.fulfill(json=resp,headers={'Access-Control-Allow-Origin':'*'})
   r.fulfill(status=200,body='',content_type='text/css')
  p.route('**/*',route)
  p.set_default_timeout(10000)
  p.goto('https://www.serandibweddingplanning.web.lk/'+page)
  print(engine,page,role,errors,flush=True)
  def inspect(name):
   global sizes
   for w,h in [(320,568),(360,800),(390,844),(430,932),(568,320),(700,900),(701,900),(760,1024),(768,1024),(820,1180),(900,700),(960,680),(961,680),(1024,768),(1119,768),(1120,768),(1280,800),(1440,900),(1920,1080)]:
    p.set_viewport_size(dict(width=w,height=h))
    bugs=p.evaluate("""() => {
     const fail=[]
     if(document.documentElement.scrollWidth>innerWidth) fail.push('PAGE:'+document.documentElement.scrollWidth)
     for(const el of document.querySelectorAll('body *:not(svg *)')){
      if(!el.clientWidth || el.closest('svg, #unveil') || (innerWidth<=960 && el.closest('#financePanel thead'))) continue
      let r=el.getBoundingClientRect(),tag=(el.id||el.className||el.tagName)+' '+el.textContent.trim().slice(0,12),style=getComputedStyle(el)
      if(r.right>innerWidth+2 || r.left<-2) fail.push('bounds '+tag)
      if(el.scrollWidth>el.clientWidth+2 && !el.matches('input,textarea,.vista'))fail.push('overflow '+tag+' '+el.scrollWidth+'/'+el.clientWidth)
      if(el.matches('button,select,input:not([type=checkbox],[type=range])')&&r.height<41)fail.push('short '+tag+' '+r.height)
      if(el.matches('button')&&el.scrollHeight>el.clientHeight+2)fail.push('cut '+tag)
      if(el.matches('#records button,#records .stage,#records td:nth-child(5),#score,.tile strong') && el.textContent.trim()){
       const range=document.createRange()
       range.selectNodeContents(el)
       const rects=Array.from(range.getClientRects())
       if(rects.length>1 && rects.at(-1).top>rects[0].top+6)fail.push('split '+tag)
      }
      if(el.matches('input:not([type=checkbox],[type=range]),select,textarea')&&parseFloat(style.fontSize)<16 && wMobile())fail.push('small '+tag)
     }
     function wMobile(){return innerWidth<850}
     return [...new Set(fail)]
    }""")
    sizes+=1
    for bug in bugs:issues[(role,name,bug.split(' ')[0],bug.split(' ')[1].split(':')[0] if ' ' in bug else '-')].append(w)
    if engine=='chrome' and w in [320,390,768,1120,1440] and role in ('CEO','Editor') and '#' not in page:
     p.evaluate("window.scrollTo(0,0)")
     p.screenshot(animations='disabled',path=f'pics/{role}-{name}-{w}.png',full_page=True)
  inspect('signed-entry' if '#' in page else 'login')
  p.fill('#code','Y'*24);p.press('#code','Enter');p.wait_for_selector('#work',state='visible')
  if '#' in page:
   p.locator('#againSigned[href^=blob]').wait_for(state='attached')
   inspect('signed');assert not errors, errors
   p.close();continue
  inspect('cases')
  if page=='desk':
   assert 'NaN' not in p.locator('#stats').text_content()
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
