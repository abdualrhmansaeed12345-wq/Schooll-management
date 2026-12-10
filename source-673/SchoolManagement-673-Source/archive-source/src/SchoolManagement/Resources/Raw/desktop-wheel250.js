/* Windows/WebView2 wheel routing for long screens and nested tables. */
(function(w,d){'use strict';if(w.SchoolDesktopWheel250)return;
function desktop(){return d.documentElement.classList.contains('desktop250')||w.__schoolDesktopHost===true;}
function pixels(e){return e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?w.innerHeight:1);}
function canScroll(el,dy){if(!el)return false;const max=el.scrollHeight-el.clientHeight;if(max<=2)return false;return dy<0?el.scrollTop>1:el.scrollTop<max-1;}
function owner(start,dy){for(let el=start?.nodeType===1?start:start?.parentElement;el;el=el.parentElement){if(el===d.documentElement)break;const css=w.getComputedStyle(el);if(!/(auto|scroll|overlay)/.test(css.overflowY))continue;if(canScroll(el,dy))return el;}return null;}
function wheel(e){if(!desktop()||e.defaultPrevented||e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;const dy=pixels(e)*1.6;if(!Number.isFinite(dy)||Math.abs(dy)<.1)return;const el=owner(e.target,dy);if(el){el.scrollTop+=dy;e.preventDefault();return;}if(e.target?.closest?.('#desktopAccountPicker635,#cardDesigner554,#swDialog,#erpDialog,#role253Modal')){e.preventDefault();return;}const root=d.scrollingElement||d.documentElement;if(canScroll(root,dy)){root.scrollTop+=dy;e.preventDefault();}}
// Windows account forms: use a bounded searchable in-app picker instead
// of depending on the OS/WebView native dropdown height or overlay scrollbar.
const accountChoices635=['ofStaff','ofRole','swRole','swCreateRole','swCredentialGroup465','swCreateBranch','sdReportClass','sdReportYear'];
let activePicker635=null;
function choice635(target){
 const report=target?.closest?.('select[data-r292-field="category"],select[data-r292-field="selectedReportId"],select#sdReportKind');
 if(report&&!report.disabled&&report.isConnected&&!report.multiple&&report.size<=1)return report;
 // Native long single-selects use the same bounded picker. Leave existing custom widgets and listboxes alone.
 const direct=target?.closest?.('select');
 if(direct&&!direct.disabled&&direct.isConnected&&!direct.multiple&&direct.size<=1&&!direct.__v11ComboButton&&direct.options.length>=16)return direct;
 const choices=d.querySelectorAll(accountChoices635.map(id=>'select#'+id).join(',')+',select[data-r292-field="category"],select[data-r292-field="selectedReportId"]');
 for(const select of choices){if(!select||select.tagName!=='SELECT'||select.disabled||select.multiple||select.size>1||!select.isConnected)continue;
  if(target===select||select.contains(target)||select.__v11ComboButton?.contains?.(target))return select;
 }
 return null;
}
function openChoice635(select){
 if(!desktop()||!select||select.disabled||!select.isConnected||!w.currentUser)return false;
 if(activePicker635?.select===select&&activePicker635.dialog.isConnected)return true;
 activePicker635?.close();
 const actor=w.currentUser,school=w.db,epoch=w.__workspaceEpoch,previous=d.activeElement;
 const dialog=d.createElement('dialog');dialog.id='desktopAccountPicker635';dialog.dir='rtl';dialog.setAttribute('aria-label','اختيار من القائمة');
 dialog.innerHTML='<section class="dap635-box"><header><strong>اختيار من القائمة</strong><button type="button" data-dap635-close>إغلاق</button></header><input type="search" aria-label="بحث في القائمة" placeholder="ابحث بالاسم أو الدور"><div class="dap635-results" role="listbox" tabindex="0" aria-label="نتائج الاختيار"></div><small class="dap635-count" aria-live="polite"></small></section>';
 const search=dialog.querySelector('input'),list=dialog.querySelector('.dap635-results'),count=dialog.querySelector('.dap635-count'),optionSnapshots=new Map();
 // Size the top-layer modal independently of application zoom and legacy
 // global dialog styles, including when WebView2 scales the Windows display.
 const box=dialog.querySelector('.dap635-box'),header=dialog.querySelector('header');
 const force=(el,rules)=>{for(const [key,value] of Object.entries(rules))el.style.setProperty(key,value,'important');};
 force(dialog,{position:'fixed',inset:'0',width:'100%',height:'100%','max-width':'none','max-height':'100dvh',margin:'0',padding:'8px','box-sizing':'border-box',display:'flex','align-items':'center','justify-content':'center',overflow:'hidden',zoom:'1'});
 force(box,{width:'min(660px,100%)',height:'auto','max-height':'calc(100dvh - 16px)','min-height':'0',display:'flex','flex-direction':'column','box-sizing':'border-box',overflow:'hidden',gap:'8px'});
 force(header,{flex:'0 0 auto',display:'flex','justify-content':'space-between','align-items':'center'});
 force(search,{flex:'0 0 auto','min-height':'40px',width:'100%'});
 force(list,{flex:'1 1 auto','min-height':'0','max-height':'min(56dvh, 440px)','overflow-y':'scroll','overflow-x':'hidden','scrollbar-width':'auto','scrollbar-gutter':'stable','overscroll-behavior':'contain'});
 force(count,{flex:'0 0 auto'});

 const live=()=>select.isConnected&&!select.disabled&&w.currentUser===actor&&w.db===school&&w.__workspaceEpoch===epoch;
 function close(){if(activePicker635?.dialog===dialog)activePicker635=null;try{if(dialog.open&&typeof dialog.close==='function')dialog.close();}catch(_){}dialog.remove();if(previous?.isConnected&&live())previous.focus?.({preventScroll:true});}
 function render(){
  if(!live()){close();return;}
  const q=search.value.trim().toLocaleLowerCase(),options=Array.from(select.options),fragment=d.createDocumentFragment();let n=0;optionSnapshots.clear();
  for(const [i,option] of options.entries()){if(option.hidden||!(option.text+' '+option.label).toLocaleLowerCase().includes(q))continue;
   const button=d.createElement('button');button.type='button';button.dataset.dap635Index=String(i);button.textContent=option.label;button.setAttribute('translate','no');button.setAttribute('role','option');button.setAttribute('aria-selected',String(i===select.selectedIndex));button.disabled=option.disabled||option.parentElement?.tagName==='OPTGROUP'&&option.parentElement.disabled;
   optionSnapshots.set(i,{node:option,value:option.value});fragment.append(button);n++;
  }
  list.replaceChildren(fragment);count.textContent=n+' نتيجة';list.scrollTop=0;
 }
 dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
 dialog.addEventListener('click',e=>{if(e.target.closest('[data-dap635-close]'))return close();const item=e.target.closest('[data-dap635-index]');if(!item||item.disabled)return;
  if(!live())return close();
  const index=Number(item.dataset.dap635Index),option=select.options[index],snapshot=optionSnapshots.get(index);
  if(!option||!snapshot||snapshot.node!==option||snapshot.value!==option.value||option.disabled||option.hidden||option.label!==item.textContent||option.parentElement?.tagName==='OPTGROUP'&&option.parentElement.disabled){render();return;}
  const changed=select.selectedIndex!==index;select.selectedIndex=index;
  close();
  if(changed){select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));}
 });
 search.addEventListener('input',render);
 dialog.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.preventDefault();close();return;}
  const buttons=Array.from(list.querySelectorAll('button:not(:disabled)'));
  if(e.target===search){if(e.key==='ArrowDown'&&buttons.length){e.preventDefault();buttons[0].focus();}return;}
  if(e.target!==list&&!list.contains(e.target))return;
  const i=buttons.indexOf(d.activeElement);let next;
  if(e.key==='ArrowDown')next=buttons[Math.min(i+1,buttons.length-1)];
  else if(e.key==='ArrowUp'){if(i<=0){e.preventDefault();search.focus();return;}next=buttons[i-1];}
  else if(e.key==='Home')next=buttons[0];else if(e.key==='End')next=buttons[buttons.length-1];
  if(next){e.preventDefault();next.focus();next.scrollIntoView({block:'nearest'});}
 });
 d.body.append(dialog);
 activePicker635={select,dialog,close};
 try{dialog.showModal();}catch(_){dialog.setAttribute('open','');}
 render();search.focus();
 return true;
}
function interceptChoice635(e){
 if(!desktop()||!w.currentUser)return;
 const select=choice635(e.target);if(!select)return;
 if(e.type==='keydown'&&!['Enter',' ','F4'].includes(e.key))return;
 if((e.type==='pointerdown'||e.type==='mousedown')&&e.button!==0)return;
 if(openChoice635(select)){e.preventDefault();e.stopImmediatePropagation();}
}
d.addEventListener('school:session',()=>activePicker635?.close());
for(const type of ['pointerdown','mousedown','click','keydown'])w.addEventListener(type,interceptChoice635,true);
d.addEventListener('wheel',wheel,{capture:true,passive:false});w.SchoolDesktopWheel250={owner,desktop,openChoice635};
})(window,document);
