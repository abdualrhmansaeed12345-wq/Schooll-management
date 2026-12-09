'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'../..');
const js=fs.readFileSync(path.join(root,'Resources/Raw/entry-workspace.js'),'utf8');
function harness(){
 let now=0,id=0,phase='',pending=new Map();
 const w={__workspaceEpoch:'641'},d={getElementById:()=>({textContent:phase})},cover={textContent:''};
 const box={w,d,Date:{now:()=>now},setTimeout:fn=>{pending.set(++id,fn);return id;},clearTimeout:key=>pending.delete(key)};
 const start=js.indexOf('function handoffProgress641('),end=js.indexOf('function install(){protectServer();',start);
 assert(start>=0&&end>start);vm.runInNewContext(js.slice(start,end),box);
 const stop=box.handoffProgress641(cover,'641');
 return {w,cover,stop,setPhase:s=>phase=s,advance:ms=>{now+=ms;const next=[...pending.values()];pending.clear();next.forEach(fn=>fn());},count:()=>pending.size};
}
test('handoff shows real login phase and explains slow verification without granting entry',()=>{
 const h=harness();assert.match(h.cover.textContent,/فتح حسابك/);h.setPhase('جارٍ التحقق من حساب المدرسة');h.advance(1000);assert.match(h.cover.textContent,/التحقق من حساب المدرسة/);
 h.advance(15000);assert.match(h.cover.textContent,/لم يكتمل الدخول بعد/);assert.equal(h.count(),1);h.stop();assert.equal(h.count(),0);
});
test('stale workspace timer cannot update a new account',()=>{
 const h=harness(),before=h.cover.textContent;h.w.__workspaceEpoch='new';h.setPhase('other');h.advance(16000);assert.equal(h.cover.textContent,before);assert.equal(h.count(),0);
});
test('native preparation frame is visible until readiness is accepted, then removed before input',()=>{
 const cs=fs.readFileSync(path.join(root,'MainPage.cs'),'utf8');
 const loadStart=cs.indexOf('private async Task LoadApplicationHtmlAsync()');
 const entry=cs.indexOf('private Task MarkLocalDocumentLoadedAsync()');
 const probe=cs.indexOf('private async Task ProbeDocumentReady719Async(');
 const end=cs.indexOf('private async void OnNavigated',probe);
 assert(loadStart>=0 && entry>loadStart && probe>entry && end>probe);
 const load=cs.slice(loadStart,entry);
 assert.match(load,/ClearStartupRecovery250\(\);\s*_webView\.Opacity = 1;\s*_webView\.InputTransparent = true;\s*ShowLoading641\(/);
 assert.match(cs.slice(entry,probe),/return _readinessProbe719 = ProbeDocumentReady719Async\(_webView, generation\);/);
 const ready=cs.slice(probe,end);
 const accepted=ready.indexOf('_documentReadiness313.Accept');
 const uncovered=ready.indexOf('_loading.IsVisible = false;');
 const interactive=ready.indexOf('_webView.InputTransparent = false;');
 assert(accepted>=0 && uncovered>accepted && interactive>uncovered);
 assert.match(cs,/private void ShowLoading641\(string message\)[\s\S]*?_loading\.ZIndex = 3;\s*_loading\.IsVisible = true;/);
});
