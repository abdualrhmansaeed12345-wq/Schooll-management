from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
assets=Path(__file__).resolve().parents[2]/'Resources/Raw'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('google-chrome') or which('chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    page.set_content('<form id="spLoginForm"><input id="spLoginUsername"><input id="spLoginPassword"><input id="spLoginSchoolCode"><button id="spLoginSubmit"></button><button id="spTogglePassword"></button><button id="spBiometricLogin"></button><button id="spForgot"></button><p id="spLoginError"></p></form>')
    page.evaluate("""window.db={settings:{schoolCode:'SCH-TEST685'}};window.calls=[];
    window.SchoolServer={config:v=>v,recovery678:async b=>{calls.push(b);return b.grant?{ok:true,schoolKeyReset:true,schoolId:b.schoolId}:b.code?{ok:true,resetGrant:'a'.repeat(64)}:{ok:true,challengeId:'c'.repeat(64)}}}""")
    page.add_script_tag(path=str(assets/'portal-login.js'))
    page.fill('#spLoginUsername','manager');page.fill('#spLoginSchoolCode','SCH-TEST685');page.click('#spLoginHelp687 summary');page.click('#spMailRecovery678');page.select_option('[name=purpose]','school-key-reset')
    assert not page.locator('[name=email]').is_visible()
    page.fill('[name=current]','test685');page.click('dialog [type=submit]')
    page.fill('[name=otp]','123456');page.click('dialog [type=submit]')
    page.fill('[name=newKey]','SchoolKey685');page.fill('[name=confirmKey]','Different685')
    page.click('dialog [type=submit]');assert page.evaluate('calls.length')==2
    page.fill('[name=confirmKey]','SchoolKey685');page.click('dialog [type=submit]')
    page.locator('dialog').wait_for(state='detached')
    assert page.evaluate("calls.every(b=>!('email' in b)&&b.purpose==='school-key-reset') && !('code' in calls[2]) && calls[2].newToken==='SchoolKey685'")
    page.add_script_tag(path=str(assets/'admin-school-link.js'))
    page.evaluate("""()=>{let sent=0;window.startDevice=()=>SchoolAdminSchoolLink.login('https://school.invalid/api/sync',{schoolId:'SCH-TEST685',username:'staff',passwordOnlyLogin461Version:1},async packet=>{if(!packet.deviceKey680)throw Object.assign(Error('Key required'),{code:'PERSONAL_DEVICE_KEY_REQUIRED'});if(packet.deviceKey680!=='test-device')throw Error('Incorrect');sent++;return {ok:true,schoolId:packet.schoolId,scoped:true,user:{username:'staff'},database:{}}},{schoolId:'SCH-TEST685'}).then(r=>window.deviceResult=r.scoped&&sent===1);void startDevice()}""")
    page.fill('dialog input','test-device');page.click('dialog [type=submit]');page.wait_for_function('window.deviceResult===true')
    page.set_content('<style>body{height:3000px}#scroll{height:200px;overflow:auto}</style><header id="headerTitle"></header><div id="scroll"><div id="content"></div></div>')
    page.evaluate("""window.currentUser={id:'admin'};window.setContent=(title,html)=>{document.querySelector('#content').innerHTML=html;window.scrollTo(0,0);document.querySelector('#scroll').scrollTop=0}""")
    page.add_script_tag(path=str(assets/'breadcrumb277.js'))
    page.evaluate("""()=>{const html='<section style="height:2000px">test</section>';setContent('مركز المزامنة',html);window.scrollTo(0,560);document.querySelector('#scroll').scrollTop=130;setContent('مركز المزامنة',html)}""")
    assert page.evaluate("window.scrollY===560 && document.querySelector('#scroll').scrollTop===130")
    page.evaluate("setContent('الطلاب','<p>test</p>')")
    assert page.evaluate('window.scrollY===0')
    browser.close()
print('Recovery, first-device confirmation and scroll restoration passed in Chromium')

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('google-chrome') or which('chromium'),args=['--no-sandbox'])
    page=browser.new_page()
    page.set_content('<div id="content"></div>')
    page.evaluate("""()=>{window.currentUser={id:'M',role:'manager',active:true,isFullAdmin:true,mainBranchAdmin680:true,branchId:'A',dataScope:'school'};
    window.SchoolWorkspaceCore={admin:u=>u.isFullAdmin};
    window.db={settings:{schoolCode:'SCH-TEST685',currentBranchId:'A'},v12:{branches250:[{id:'A',name:'North'},{id:'B',name:'South'}]},students:[{id:'S1',name:'Student North',branchId:'A'},{id:'S2',name:'Student South',branchId:'B'}]};
    window.toast=s=>{throw Error(s)};}""")
    for script in ['student-management292-core.js','query326.js','student-management292.js']:
        page.add_script_tag(path=str(assets/script))
    page.evaluate('SchoolStudentManagement292.show()')
    assert page.locator('[data-sm292-branch]').count()==3
    results=page.locator('#sm292Results')
    assert 'Student North' in results.inner_text() and 'Student South' in results.inner_text()
    page.click('[data-sm292-branch="B"]')
    assert 'Student South' in results.inner_text() and 'Student North' not in results.inner_text()
    page.click('[data-sm292-branch=""]')
    assert 'Student North' in results.inner_text() and 'Student South' in results.inner_text()
    page.evaluate('db.settings.branchScoped=true;SchoolStudentManagement292.show()')
    assert page.locator('[data-sm292-branch]').count()==0
    browser.close()
print('Primary branch manager can switch between branches and all students, scoped workspace hides cross-branch navigation')
