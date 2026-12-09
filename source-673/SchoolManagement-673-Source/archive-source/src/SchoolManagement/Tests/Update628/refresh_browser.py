from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
 for fallback in [False,True]:
  p=b.new_page()
  p.set_content('<button id="tab">Tab</button><input id="editor">')
  p.evaluate("""fallback=>{if(fallback)window.requestIdleCallback=undefined;window.currentUser={};window.events=[];window.schoolGradeRefresh372=()=>{events.push('grade');document.querySelector('input').focus()};window.SchoolDashboardDataRefresh=()=>events.push('dashboard');document.querySelector('button').onclick=()=>events.push('tab')}""",fallback)
  p.add_script_tag(path='Resources/Raw/synced-view-refresh-248.js')
  p.evaluate("()=>{for(let i=0;i<100;i++)document.dispatchEvent(new Event('school-data-saved'))}")
  p.wait_for_function("events.includes('grade')")
  p.wait_for_timeout(350)
  assert p.evaluate("events.join(',')")=='grade'
  p.click('#tab')
  p.wait_for_function("!SchoolSyncedViewRefresh.pending()")
  assert p.evaluate("events.join(',')")=='grade,tab,dashboard'
  print('PASS Chromium editor and tab during refresh, timer fallback:',fallback)
  p.close()
 b.close()
