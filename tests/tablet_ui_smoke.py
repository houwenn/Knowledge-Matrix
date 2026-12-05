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
  assert '59' in page.locator('#page').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.evaluate("startPractice('', '全部', 'Z012')")
  page.locator('[data-action=choose][data-value="1"]').click()
  page.locator('[data-action=submit]').click()
  page.get_by_text('答题记录已保存',exact=True).wait_for(timeout=15000)
  assert page.locator('.option.right').count()==1
  page.locator('#nav [data-value=sources]').click()
  page.locator('[data-action=read-resource][data-value=bk20]').click()
  page.locator('.reader-body').wait_for()
  assert len(page.locator('.reader-body').inner_text())>30000
  page.set_viewport_size({'width':800,'height':1200})
  assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
  page.locator('#nav [data-value=home]').click()
  assert page.locator('h1').inner_text()=='学习总览'
  assert '1 / 59' in page.locator('#page').inner_text()
  page.reload()
  page.locator('h1').filter(has_text='学习总览').wait_for()
  assert '1 / 59' in page.locator('#page').inner_text()
  assert not errors,errors
  browser.close()
  print('PASS tablet-layout 1200×800 + 800×1200: bridge, answer, full textbook reading, reload persistence, no horizontal overflow')
 server.shutdown()
