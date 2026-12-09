from playwright.sync_api import sync_playwright
from pathlib import Path
from shutil import which
r=Path(__file__).resolve().parents[2]/'Resources/Raw'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=which('google-chrome'),args=['--no-sandbox'])
 page=b.new_page(viewport={'width':360,'height':640})
 page.set_content('<body class="school-themed"><form id="spLoginForm"><input id="spLoginUsername"><input id="spLoginPassword"><input id="spLoginSchoolCode"><button id="spLoginSubmit"></button><button id="spTogglePassword"></button><button id="spBiometricLogin"></button><button id="spForgot"></button><p id="spLoginError"></p></form><div id="content"><div class="yr292-tabs"><button>طلاب</button><button>فواتير</button></div></div></body>')
 page.add_style_tag(path=str(r/'ui-density308.css'))
 page.evaluate("window.db={settings:{schoolCode:'SCH-TEST'}};window.SchoolServer={config:v=>v,recovery678:async b=>{(window.calls??=[]).push(b);return b.challengeId?{ok:true}:{ok:true,challengeId:'test'}}}")
 page.add_script_tag(path=str(r/'portal-login.js'))
 page.fill('#spLoginUsername','test-user');page.fill('#spLoginSchoolCode','SCH-TEST');page.click('#spMailRecovery678')
 page.fill('[name=email]','user@example.invalid');page.click('#spRecoveryDialog678 [type=submit]');page.fill('[name=otp]','123456');page.fill('[name=next]','Test123456');page.click('#spRecoveryDialog678 [type=submit]')
 assert page.evaluate('calls.map(x=>x.action)')==['recovery_begin678','recovery_finish678']
 page.locator('#spRecoveryDialog678').wait_for(state='detached')
 for width in [360,1280]:
  page.set_viewport_size({'width':width,'height':720})
  assert page.locator('.yr292-tabs').evaluate("e=>getComputedStyle(e).gap")=='2px'
  assert page.evaluate('document.body.scrollWidth<=innerWidth')
 print('Chromium recovery dialog submits and closes, 360 and 1280 px spacing verified')
