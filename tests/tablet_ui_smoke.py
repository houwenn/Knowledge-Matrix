"""Development tablet-layout test with the real Java knowledge engine over a bridge test harness.
Not a replacement for an on-device Android WebView test."""
import os, functools, http.server, pathlib, shutil, subprocess, tempfile, threading, json, sys
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
web=root/'app/src/main/assets/web'
deps=pathlib.Path(sys.argv[1]).resolve()
cp=':'.join(map(str,[root/'build/classes',root/'build/testclasses',deps/'*']))
with tempfile.TemporaryDirectory() as d:
 db=pathlib.Path(d)/'db.sqlite'
 shutil.copy(root/'app/src/main/assets/seed.sqlite',db)
 class Handler(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*args): pass
  def do_POST(self):
   r=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
   data=subprocess.check_output(['java','-cp',cp,'com.houwenn.knowledgematrix.BridgeHarness',str(db),r['route']],input=r['input'].encode(),stderr=subprocess.DEVNULL)
   self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',len(data));self.end_headers();self.wfile.write(data)
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(web)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1200,'height':800},device_scale_factor=2,has_touch=True)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.add_init_script("""window.AndroidKnowledge={invoke(route,input){let x=new XMLHttpRequest();x.open('POST','/bridge',false);x.send(JSON.stringify({route,input}));return x.responseText;}}""")
  page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
  page.locator('h1').filter(has_text='学习总览').wait_for()
  assert '91' in page.locator('#page').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.evaluate("startPractice('', '全部', 'Z012')")
  assert page.locator('.shell').evaluate("(el)=>el.classList.contains('nav-collapsed')")
  assert page.locator('.focused-card').bounding_box()['width'] > 950
  assert not page.locator('.sidebar').is_visible()
  assert not page.locator('.topbar').is_visible()
  assert page.locator('.compact-toolbar').bounding_box()['height'] <= 50
  assert page.locator('.question-body').bounding_box()['height'] >= 660
  page.locator('[data-action=toggle-focus]').click()
  assert page.locator('.sidebar').is_visible()
  page.locator('[data-action=toggle-focus]').click()
  assert not page.locator('.sidebar').is_visible()
  page.set_viewport_size({'width':1024,'height':640})
  assert page.locator('.training-actions').bounding_box()['y']+page.locator('.training-actions').bounding_box()['height'] <= 640
  assert page.locator('.question-body').bounding_box()['y'] < 60
  assert page.locator('.question-body').bounding_box()['height'] >= 500
  page.screenshot(path=str(root/'build/v12-tablet-single.png'))
  page.evaluate("startPractice('', '全部', state.questions.find(q=>q.kind==='case').id)")
  assert page.locator('#case-response').is_visible()
  page.locator('#case-response').fill('测试案例草稿')
  page.locator('[data-action=toggle-focus]').click()
  assert page.locator('#case-response').input_value()=='测试案例草稿'
  page.locator('[data-action=toggle-focus]').click()
  assert page.locator('[data-action=case-reference]').bounding_box()['y'] < 640
  page.screenshot(path=str(root/'build/v12-tablet-case.png'))
  page.evaluate("startPractice('', '全部', 'Z012')")
  page.set_viewport_size({'width':1200,'height':800})
  page.locator('[data-action=open-filter]').click()
  assert page.locator('#draft-source').is_visible()
  page.locator('#draft-source').select_option('original')
  page.locator('[data-action=apply-filter]').click()
  assert page.locator('.scope-text').inner_text().endswith('原题')
  page.evaluate("startPractice('', '全部', 'Z012')")
  page.locator('[data-action=choose][data-value="1"]').click()
  page.locator('[data-action=submit]').click()
  page.get_by_text('答题记录已保存',exact=True).wait_for(timeout=15000)
  assert page.locator('.option.right').count()==1
  page.locator('[data-action=open-card]').click()
  assert page.locator('.drawer .q-chip').count()==91
  page.locator('.drawer-close').click()
  page.locator('[data-action=toggle-focus]').click()
  page.locator('#nav [data-value=papers]').click()
  assert page.locator('.year-card').count()==7
  assert page.locator('.year-card a').count()==0
  assert '0 / 14 科次完整' in page.locator('.paper-toolbar').inner_text()
  page.locator('[data-action=papers-tab][data-value=practice]').click()
  page.locator('[data-action=paper-start][data-value=book-core]').click()
  page.locator('[data-action=paper-choice][data-value="0"]').click()
  assert '已作答 1 / 20' in page.locator('.training-summary').inner_text()
  assert page.locator('.feedback').count()==0
  page.locator('[data-action=paper-step][data-value="1"]').click()
  assert '02 / 20' in page.locator('.question-progress').inner_text()
  page.locator('[data-action=paper-exit]').click()
  page.reload()
  page.locator('#nav [data-value=papers]').click()
  page.locator('[data-action=papers-tab][data-value=practice]').click()
  assert '继续练习' in page.locator('[data-action=paper-start][data-value=book-core]').inner_text()
  page.locator('[data-action=paper-start][data-value=book-core]').click()
  assert '02 / 20' in page.locator('.question-progress').inner_text()
  page.locator('[data-action=open-submit]').click()
  page.locator('[data-action=submit-paper]').click()
  assert '已交卷' in page.locator('.paper-result-strip').inner_text()
  assert page.locator('.feedback').count()==1
  page.locator('[data-action=paper-exit]').click()
  page.locator('#nav [data-value=sources]').click()
  assert page.locator('.textbook-row').count()==6
  page.locator('#source-chapter').select_option('12')
  assert page.locator('.textbook-row').count()==4
  page.locator('[data-action=read-resource][data-value="textbook12-12.2"]').click()
  assert '印刷页 455–466' in page.locator('.reader').inner_text()
  assert '冲突' in page.locator('.reader-body').inner_text()
  page.locator('[data-action=study-section]').click()
  assert '12.2' in page.locator('.scope-text').inner_text()
  assert page.locator('.focused-card').is_visible()
  page.locator('[data-action=toggle-focus]').click()
  page.locator('#nav [data-value=sources]').click()
  page.locator('[data-action=source-tab][data-value=open]').click()
  page.locator('[data-action=read-resource][data-value=bk20]').click()
  page.locator('.reader-body').wait_for()
  assert len(page.locator('.reader-body').inner_text())>30000
  page.set_viewport_size({'width':800,'height':1200})
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('#nav [data-value=practice]').click()
  assert page.locator('.focused-card').bounding_box()['width']>=660
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('[data-action=toggle-focus]').click()
  page.locator('#nav [data-value=home]').click()
  assert page.locator('h1').inner_text()=='学习总览'
  assert not errors,errors
  browser.close()
  print('PASS v1.2 tablet UI: focus/collapse, filter, answer card, original-only paper centre, persistent whole-paper draft & submit, textbook reading, portrait & landscape')
 server.shutdown()
