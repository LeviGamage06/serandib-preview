from playwright.sync_api import sync_playwright
from pathlib import Path
import json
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
    resp={'role':role,'id':role,'rows':[{'x':{'id':'DEMO1','stage':'New','service':'QA','value':'1250','paid':'100','due':''},'details':{'Phone':'077 123 4567','Name':'Test A'},'trash':False,'v':1}]} if q['code'].startswith(('Y','TR-')) else {'error':'Access denied'}
    if q['op']=='pairDevice':resp={'grant':'1'*64}
    if q['op']=='pendingLinks':resp={'items':[{'key':'a'*64,'ref':'TEST','client':'Sample','issued':'QA'}]}
    if q['op']=='stopSigning':resp={'revoked':q['secret']=='Y'*24}
    if 'rows' in resp:
     resp['rows'] += [dict(x=dict(id='CASE'+str(i),stage='Quoted',value='100',paid='100',service='QA'),v=1,trash=False) for i in range(500)]
    return r.fulfill(json=resp,headers={'Access-Control-Allow-Origin':'*'})
   r.fulfill(status=200,body='',content_type='text/css')
  p.route('**/*',route)
  p.set_default_timeout(2200)
  p.goto('https://www.serandibweddingplanning.web.lk/'+page)
  print(page,role,errors)
  for width in [320,375,430,768,900,1280,1440]:
   p.set_viewport_size(dict(width=width,height=800))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
   if page.startswith('desk'):assert p.locator('#signedLogin').is_visible()==('#' in page)
   if width>900:assert p.locator('#code').bounding_box()['y']<p.locator('.vista').bounding_box()['y']+p.locator('.vista').bounding_box()['height']
  if page=='desk':
   assert p.locator('#travelLogin').is_visible() and not p.locator('#deviceLogin').is_visible()
   p.evaluate('window.cancelApproval=true')
   p.click('#travelLogin')
   p.get_by_text('No passkey selected',exact=False).wait_for()
   assert not calls
   p.evaluate('window.cancelApproval=false')
   p.click('#travelLogin')
   p.wait_for_selector('#work',state='visible')
   assert p.evaluate('window.selectionGet===undefined && window.userVerify==="required"')
   assert p.evaluate('localStorage.length===0')
   assert calls==['travel','list']
   p.click('#openSecurity')
   p.check('#permitChanges')
   p.click('#devicePair')
   p.wait_for_selector('#stepUp')
   p.click('#verifyCancel')
   p.get_by_text('Confirmation cancelled.',exact=True).wait_for()
   assert not p.evaluate('localStorage.length')
   p.click('#closeSecurity')
   p.click('#exit')
   p.wait_for_selector('#travelLogin')
   assert 'signOut' in calls
  p.fill('#code','N'*24);p.click('#reveal');assert p.locator('#code').get_attribute('type')=='text'
  p.press('#code','Enter');p.get_by_text('Access denied',exact=True).wait_for()
  p.fill('#code','Y'*24);p.press('#code','Enter');p.wait_for_selector('#work',state='visible')
  print(calls,errors,p.locator('#msg').text_content(),p.locator('#work').is_visible())
  assert p.locator('#work').is_visible()
  assert p.input_value('#code')==''
  if '#' in page:
   p.locator('#againSigned[href^=blob]').wait_for(state='attached');print(p.locator('#signedNote').text_content());assert p.locator('#againSigned').get_attribute('href').startswith('blob:')
  else:
   assert p.locator('#records tr').count()==61
   p.locator('#moreCases').click()
   assert p.locator('#records tr').count()==121
   p.select_option('#caseFilter','due')
   assert p.locator('#records tr').count()==2
   p.select_option('#caseFilter','paid')
   assert 'DEMO1' not in p.locator('#records').text_content()
   p.select_option('#caseFilter','stage:New')
   assert p.locator('#records tr').count()==2
   p.select_option('#caseFilter','')
   p.fill('#search','CASE499')
   p.get_by_text('CASE499',exact=True).first.wait_for()
   p.fill('#search','0771234')
   p.get_by_text('Test A',exact=True).first.wait_for()
   assert 'DEMO1' in p.locator('#records').text_content()
   if role=='CEO':assert '1150.00' in p.locator('#records').text_content()
   p.evaluate("document.querySelector('#search').value='other';show(false)")
   assert 'DEMO1' not in p.locator('#records').text_content()
  if page=='desk':
   assert not p.locator('.caseOptions #devicePair,.caseOptions #localPair').count()
   assert not p.locator('#securitySettings').is_visible()
   assert not p.locator('#devicePair').is_visible()
   operations=len(calls)
   for width in [320,390,768,1440]:
    p.set_viewport_size(dict(width=width,height=800))
    p.click('#openSecurity')
    assert p.locator('#securitySettings').is_visible()
    assert p.locator('#devicePair').is_disabled() and p.locator('#localPair').is_disabled()
    assert p.locator('#securitySettings').evaluate('(el)=>el.scrollWidth<=el.clientWidth')
    p.check('#permitChanges')
    assert p.locator('#devicePair').is_enabled()
    p.keyboard.press('Escape')
    assert not p.locator('#securitySettings').is_visible()
   assert len(calls)==operations
   p.click('#openSecurity')
   assert not p.is_checked('#permitChanges')
   p.check('#permitChanges')
   p.click('#devicePair')
   p.get_by_text('Passkey ready',exact=False).wait_for()
   assert 'Y'*24 not in p.evaluate('JSON.stringify(localStorage)')
   assert not p.is_checked('#permitChanges')
   assert p.locator('#devicePair').is_disabled()
   p.evaluate("window.builtin=false")
   p.check('#permitChanges')
   p.click('#localPair')
   p.get_by_text('No built-in authenticator',exact=False).wait_for()
   assert not p.evaluate('localStorage.getItem("serandib.platform.v1")')
   p.evaluate("window.builtin=true")
   p.check('#permitChanges')
   p.click('#localPair')
   p.get_by_text('Passkey ready',exact=False).wait_for()
   assert p.evaluate('window.selection.authenticatorAttachment')=='platform'
   assert p.evaluate('window.selection.userVerification')=='required'
   assert 'Y'*24 not in p.evaluate('JSON.stringify(localStorage)')
   p.reload()
   assert p.locator('#deviceLogin').is_visible() and p.locator('#localLogin').is_visible()
   p.click('#localLogin')
   p.wait_for_selector('#work',state='visible')
   assert p.evaluate('window.selectionGet.transports')==['internal']
   p.click('#openSecurity')
   p.check('#permitChanges')
   p.evaluate("window.cancelApproval=true")
   p.click('#localPair')
   p.get_by_text('Cancelled. Your passkey is unchanged.',exact=True).wait_for()
   assert p.evaluate('!!localStorage.getItem("serandib.platform.v1")')
   assert p.locator('#localPair').is_disabled()
   p.evaluate("window.cancelApproval=false")
   p.check('#permitChanges')
   p.click('#localPair')
   p.get_by_text('Quick sign-in removed',exact=False).wait_for()
   assert not p.evaluate('localStorage.getItem("serandib.platform.v1")')
   p.reload()
   assert not p.locator('#localLogin').is_visible()
   p.click('#deviceLogin')
   p.wait_for_selector('#work',state='visible')
   p.click('#openSecurity')
   p.check('#permitChanges')
   p.click('#devicePair')
   p.get_by_text('Quick sign-in removed',exact=False).wait_for()
   assert not p.evaluate('localStorage.getItem("serandib.device.v1")')
   p.click('#closeSecurity')
   assert not p.locator('#securitySettings').is_visible()
   p.evaluate('goTab(5)')
   p.select_option('#swdays','30')
   p.click('#pendingDesk summary')
   p.click('#pendingRows button');p.click('#stopCancel')
   assert 'stopSigning' not in calls
   p.click('#pendingRows button');p.fill('#stopSecret','Y'*24);p.click('#stopYes')
   p.get_by_text('Signing stopped',exact=False).wait_for()
   assert p.input_value('#stopSecret')=='' and calls.count('stopSigning')==1
  assert not errors,errors
  p.close()
