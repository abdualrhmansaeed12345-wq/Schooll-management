from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
source=(Path(__file__).resolve().parents[2]/'Resources/Raw/workspace.js').read_text()
store=source[source.index('async function deviceCodeStore687'):source.index('function schoolForCode687')]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=which('google-chrome') or which('chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    page.route('https://school.test/**',lambda route:route.fulfill(content_type='text/html',body='<html></html>'))
    page.goto('https://school.test/admin')
    page.add_init_script('window.deviceCodeStore687=(()=>{const w=window;'+store+';return deviceCodeStore687;})();')
    page.reload()
    digest=page.evaluate("""async()=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('code-687'))),x=>x.toString(16).padStart(2,'0')).join('')""")
    assert page.evaluate("hash=>deviceCodeStore687('SCHOOL-A',hash,'code-687')",digest)=='code-687'
    page.reload()
    assert page.evaluate("hash=>deviceCodeStore687('SCHOOL-A',hash)",digest)=='code-687'
    assert page.evaluate("hash=>deviceCodeStore687('SCHOOL-B',hash)",digest)==''
    assert page.evaluate("hash=>deviceCodeStore687('SCHOOL-A',hash,'wrong').then(()=>false,()=>true)",digest)
    browser.close()
print('Encrypted first-device code survives page reload, is scoped to school and verifies legacy input')
