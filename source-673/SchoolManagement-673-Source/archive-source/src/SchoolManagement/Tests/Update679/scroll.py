from pathlib import Path
from playwright.sync_api import sync_playwright
from shutil import which
import os

raw = Path(__file__).resolve().parents[2] / 'Resources/Raw'
with sync_playwright() as p:
    browser = p.chromium.launch(channel='msedge' if os.name == 'nt' else None,
                                executable_path=None if os.name == 'nt' else which('google-chrome'))
    page = browser.new_page(viewport={'width': 1280, 'height': 720})
    page.set_content('''<!doctype html><html dir="rtl" class="entry-design desktop250">
        <body style="margin:0"><section id="shellView"><header>الرئيسية</header>
        <aside id="drawer" style="position:fixed;right:0;width:160px;height:60vh;overflow:auto;scrollbar-gutter:stable"><nav style="height:160vh">القائمة</nav></aside>
        <main id="content"><article style="height:300vh">الطلاب</article></main></section></body></html>''')
    for css in ['touch-compact-248.css', 'desktop-usability250.css']:
        page.add_style_tag(path=str(raw / css))
    page.add_script_tag(path=str(raw / 'active-scroll415.js'))
    for width in [1280, 680]:
        page.set_viewport_size({'width':width,'height':720})
        assert page.evaluate('document.body.clientLeft > 0'), 'content scrollbar must occupy the left gutter'
        assert page.evaluate('drawer.clientLeft === 0 && drawer.offsetWidth > drawer.clientWidth'), 'drawer scrollbar must occupy the right gutter'
        page.mouse.move(100,300)
        page.mouse.wheel(0,140)
        page.wait_for_function('document.body.scrollTop > 0 && drawer.scrollTop === 0')
        page.evaluate('drawer.scrollTop=100')
        assert page.evaluate('drawer.scrollTop > 0 && document.body.scrollTop > 0')
        page.evaluate('drawer.scrollTop=0;document.body.scrollTop=0')
    print('Left page gutter, right menu gutter, and independent scrolling verified')
    browser.close()
