/* Collapsible settings and compact controls; moves existing nodes without copying handlers. */
(function(w,d){'use strict';if(w.SchoolCompactUI)return;
const text=n=>String(n?.textContent||'').trim(),normalize=s=>String(s||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().trim();
function shell(title){const el=d.createElement('details');el.className='settings-fold compact-group';const head=d.createElement('summary'),name=d.createElement('span'),hint=d.createElement('small');name.textContent=title;hint.textContent='اضغط للفتح أو الطي';head.append(name,hint);const body=d.createElement('div');body.className='settings-fold-body';el.append(head,body);return{el,body};}
function wrap(node,title){if(!node||node.dataset.compactWrapped)return;const box=shell(title);node.before(box.el);box.body.append(node);node.dataset.compactWrapped='1';return box.el;}
const headingNode=n=>n?.matches?.('h2,h3,h4,h5,h6')?n:n?.matches?.('.sw-toolbar')?n.querySelector(':scope > h2,:scope > h3,:scope > h4'):null;
const isHeading=n=>!!headingNode(n),headingLevel=n=>Number(headingNode(n)?.tagName.slice(1)||6);
function boundary(n,level){return isHeading(n)?headingLevel(n)<=level:n?.matches?.('details.settings-fold,.sr-layout-section,.cfg-section-error,#apError,button[type="submit"],button:not([type]),footer')||n?.querySelector?.(':scope > button[type="submit"]');}
function foldHeadings(parent){
 if(!parent)return;
 for(const heading of [...parent.children].filter(isHeading)){
  if(heading.parentElement!==parent)continue;
  const node=headingNode(heading),title=text(node),level=headingLevel(heading);if(!title)continue;
  const content=[];let next=heading.nextElementSibling;
  while(next&&!boundary(next,level)){content.push(next);next=next.nextElementSibling;}
  if(!content.length)continue;
  const box=shell(title);box.el.dataset.compactLevel=String(level);heading.before(box.el);
  if(heading===node)heading.remove();else{node.remove();box.body.append(heading);}
  content.forEach(n=>box.body.append(n));
  // Lower-level headings stay inside their parent and gain their own disclosure.
  foldHeadings(box.body);
 }
 for(const body of [...parent.querySelectorAll(':scope > details.settings-fold > .settings-fold-body')])foldHeadings(body);
}
function layout(){const form=d.getElementById('apLayout');if(!form||!form.dataset.srAugmented)return;
 if(!form.dataset.compactLayout){form.dataset.compactLayout='1';const section=form.querySelector('.sr-layout-section'),cards=[...form.children].find(n=>n.matches('.sw-toolbar')&&n.querySelector('h3'));if(section&&cards)form.insertBefore(section,cards);
 const sizing=form.querySelector(':scope > .cfg-grid');if(sizing)wrap(sizing,'حجم تبويبات الرئيسية');
 for(const [selector,title] of [['.sr-home-row-settings','عدد صفوف التبويبات عند فتح الإدارة'],['.sr-bottom-visibility','إظهار أو إخفاء الشريط السفلي']]){const node=section?.querySelector(':scope > '+selector);if(node){node.querySelector('h3')?.classList.add('compact-redundant-title');wrap(node,title);}}
 foldHeadings(section);foldHeadings(form);
 }desktopSearch();
}
function desktopSearch(){const list=d.getElementById('srDesktopBottom');if(!list)return;let search=d.getElementById('compactDesktopTabSearch');if(!search){const label=d.createElement('label');label.className='compact-tabs-search';label.innerHTML='<span>بحث في تبويبات الكمبيوتر السفلية</span><input id="compactDesktopTabSearch" type="search" autocomplete="off" placeholder="اكتب اسم التبويب…" aria-controls="srDesktopBottom"><small id="compactDesktopTabCount" role="status" aria-live="polite"></small>';list.before(label);search=label.querySelector('input');search.addEventListener('input',filterDesktop);}
 filterDesktop();
}
function filterDesktop(){const list=d.getElementById('srDesktopBottom'),input=d.getElementById('compactDesktopTabSearch');if(!list||!input)return;const q=normalize(input.value),terms=q.split(/\s+/).filter(Boolean),labels=[...list.querySelectorAll(':scope > label')];let visible=0;for(const label of labels){const name=normalize(text(label)),show=terms.every(term=>name.includes(term));if(label.classList.contains('compact-search-hidden')===show)label.classList.toggle('compact-search-hidden',!show);if(show)visible++;}const counter=d.getElementById('compactDesktopTabCount'),message=visible?'عرض '+visible+' من '+labels.length+' تبويب — الاختيارات محفوظة أثناء البحث':'لا توجد تبويبات تطابق البحث';if(counter&&counter.textContent!==message)counter.textContent=message;}
function settings(){
 const scope='#cfgPage,#compactSystemSettings,#schoolSettingsDepartments326';
 d.querySelectorAll('#cfgPage [data-cfg-form],#schoolSettingsDepartments326 [data-cfg-form],#compactSystemSettings .v60-form,#schoolSettingsDepartments326 .v60-form').forEach(foldHeadings);
 for(const host of d.querySelectorAll(scope))for(const node of host.querySelectorAll('fieldset')){
  const legend=node.querySelector(':scope > legend');
  if(!legend||node.dataset.compactWrapped||node.closest('.compact-skip')||node.querySelectorAll('input,select,textarea').length<2)continue;
  const title=text(legend);if(title){wrap(node,title);legend.classList.add('compact-redundant-title');}
 }
}
function fieldKey(el){return normalize([el.id,el.name,el.dataset.v55Field,el.dataset.filter,el.getAttribute('aria-label')].filter(Boolean).join(' '));}
function compactFields(){
 const hosts=d.querySelectorAll('#content,#schoolPortal,.sw-dialog,.v56-modal,.tdp-modal');
 for(const host of hosts)for(const el of host.querySelectorAll('input[type="date"],input[type="time"],input[type="number"],select')){
  if(el.multiple||el.closest('.compact-skip'))continue;const label=el.closest('label');if(!label)continue;
  // A checkbox/radio plus its value field is one composite row, not a scalar
  // label. Shrinking the entire row to the numeric control width hides its name.
  if(label.querySelector('input[type="checkbox"],input[type="radio"]')){
   label.classList.remove('compact-sized-field');label.style.removeProperty('--compact-field-width');el.classList.remove('compact-sized-control');continue;
  }
  if(label.querySelectorAll('input,select,textarea').length!==1)continue;
  const key=fieldKey(el),isGender=/gender|الجنس/.test(key)||[...el.options||[]].some(o=>/^(ذكر|أنثى|انثى|male|female)$/i.test(o.value));let width='';
  if(el.type==='date')width='9.2rem';else if(el.type==='time')width='8.2rem';else if(isGender)width='7.2rem';
  else if(el.type==='number'&&!/amount|price|cost|salary|المبلغ|السعر/.test(key))width='8.2rem';
  else if(el.tagName==='SELECT'&&el.options.length<=6&&[...el.options].every(o=>text(o).length<=18))width='10.5rem';
  if(width&&!label.classList.contains('compact-sized-field')){label.classList.add('compact-sized-field');label.style.setProperty('--compact-field-width',width);el.classList.add('compact-sized-control');}
 }
 d.querySelectorAll('.v1393t-report-filters,.v55-primary-filters,.v56-staff-toolbar,.tw-report-page .tw-form-grid').forEach(el=>el.classList.add('compact-filter-flow'));
 d.querySelectorAll('.compact-filter-flow,.sw-filters,.v60-grid,.cfg-grid,.tw-form-grid').forEach(parent=>{
  if(parent.closest('#apLayout'))return;const labels=[...parent.children].filter(n=>n.matches('label')&&n.querySelector('input[type="date"]'));
  const identify=n=>normalize([...n.childNodes].filter(x=>x.nodeType===3||x.nodeType===1&&!x.matches('input,select')).map(x=>x.textContent).join(' '));
  const from=labels.find(n=>/من تاريخ|^من$|from/i.test(identify(n)+' '+fieldKey(n.querySelector('input')))),to=labels.find(n=>/الى تاريخ|^الى$|\bto\b/i.test(identify(n)+' '+fieldKey(n.querySelector('input'))));
  if(from&&to&&from!==to&&from.parentElement===to.parentElement){const pair=d.createElement('div');pair.className='compact-date-pair';pair.setAttribute('role','group');pair.setAttribute('aria-label','الفترة من تاريخ إلى تاريخ');from.before(pair);pair.append(from,to);}
 });
}
let scheduled=false;function refresh(){scheduled=false;settings();layout();compactFields();}
function schedule(){if(scheduled)return;scheduled=true;setTimeout(refresh,60);}
// Toggle is captured because it does not bubble. Close siblings at this level
// only; never remove their form nodes or reset unsaved values.
d.addEventListener('toggle',e=>{
 const opened=e.target;if(opened.tagName!=='DETAILS'||!opened.closest('#schoolSettingsDepartments326,#cfgPage,#compactSystemSettings'))return;
 if(!opened.open){for(const child of opened.querySelectorAll('details[open]'))child.open=false;return;}
 const owner=node=>{for(let x=node.parentElement;x;x=x.parentElement)if(x.tagName==='DETAILS')return x;return null;},parent=owner(opened),host=parent||opened.closest('#schoolSettingsDepartments326,#cfgPage,#compactSystemSettings');
 for(const sibling of host.querySelectorAll('details'))if(sibling!==opened&&owner(sibling)===parent)sibling.open=false;
},true);
d.addEventListener('invalid',e=>{if(!e.target.closest('#cfgPage,#compactSystemSettings,#schoolSettingsDepartments326,#apLayout'))return;for(let n=e.target.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;},true);
function install(){const content=d.getElementById('content');new MutationObserver(schedule).observe(content||d.body,{childList:true,subtree:true});if(content)new MutationObserver(schedule).observe(d.body,{childList:true});const portal=d.getElementById('schoolPortal');if(portal)new MutationObserver(schedule).observe(portal,{childList:true,subtree:true});refresh();}
w.SchoolCompactUI={refresh,filterDesktop};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
