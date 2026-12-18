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
  def route(r):
   if r.request.resource_type=='document':
    return r.fulfill(path='_site/'+page.split('#')[0]+'.html',content_type='text/html',headers={'Content-Security-Policy':"frame-ancestors 'none'"})
   if r.request.method=='POST':
    q=json.loads(r.request.post_data);calls.append(q['op'])
    resp={'role':role,'id':role,'rows':[{'x':{'id':'DEMO1','stage':'New','service':'QA','value':'1250','paid':'100','due':''},'details':{'Phone':'077 123 4567','Name':'Test A'},'trash':False,'v':1}]} if q['code'].startswith('Y') else {'error':'Access denied'}
    return r.fulfill(json=resp,headers={'Access-Control-Allow-Origin':'*'})
   r.abort()
  p.route('**/*',route)
  p.set_default_timeout(2200)
  p.goto('https://qa.invalid/'+page)
  print(page,role,errors)
  for width in [320,375,430,768,900,1280,1440]:
   p.set_viewport_size(dict(width=width,height=800))
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
   if page.startswith('desk'):assert p.locator('#signedLogin').is_visible()==('#' in page)
   if width>900:assert p.locator('#code').bounding_box()['y']<p.locator('.vista').bounding_box()['y']+p.locator('.vista').bounding_box()['height']
  p.fill('#code','N'*24);p.click('#reveal');assert p.locator('#code').get_attribute('type')=='text'
  p.press('#code','Enter');p.wait_for_function("document.querySelector('#msg').textContent.includes('denied')")
  p.fill('#code','Y'*24);p.press('#code','Enter');p.wait_for_selector('#work',state='visible')
  print(calls,errors,p.locator('#msg').text_content(),p.locator('#work').is_visible())
  assert p.locator('#work').is_visible()
  assert p.input_value('#code')==''
  if '#' in page:
   p.wait_for_function("document.querySelector('#againSigned').href.startsWith('blob:')");print(p.locator('#signedNote').text_content());assert p.locator('#againSigned').get_attribute('href').startswith('blob:')
  else:
   p.evaluate("document.querySelector('#search').value='0771234';show(false)")
   assert 'DEMO1' in p.locator('#records').text_content()
   if role=='CEO':assert '1150.00' in p.locator('#records').text_content()
   p.evaluate("document.querySelector('#search').value='other';show(false)")
   assert 'DEMO1' not in p.locator('#records').text_content()
  assert not errors,errors
  p.close()
