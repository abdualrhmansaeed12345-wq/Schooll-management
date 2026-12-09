(function(w,d){
'use strict';
const printCss=`body table:not([role="presentation"]){width:100%!important;min-width:0!important;table-layout:auto!important;border-collapse:collapse!important;border-spacing:0!important;border:1px solid #687b8d!important;font-variant-numeric:tabular-nums}body table:not([role="presentation"]) th,body table:not([role="presentation"]) td{width:auto!important;min-width:0!important;max-width:none!important;border:1px solid #687b8d!important;padding:4px 5px!important;white-space:normal!important;overflow-wrap:break-word;word-break:normal;line-height:1.5;vertical-align:middle}body table col,body table colgroup{width:auto!important}body table thead{display:table-header-group}body table tfoot{display:table-footer-group}body table tr{break-inside:avoid}body table th{background:#e9eff4!important;color:#163b57!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.sg-scroll,.table-wrap,.sw-table,.sp-table-wrap,.v12-table-wrap,.v1393t-table-wrap{overflow:visible!important;max-height:none!important;max-width:none!important;width:auto!important;border-radius:0!important}.sw-card,.sp-card,.sw-directory-body{break-inside:auto!important;overflow:visible!important;box-shadow:none!important}[data-sg-control],[hidden]{display:none!important}.sg-secondary{display:block;font-size:.9em;color:#526477}.sg-number{direction:ltr;text-align:center}.sg-name{text-align:right}.sg-print-value{white-space:pre-wrap;overflow-wrap:break-word}`;
function enhance(table){
 if(table.getAttribute('role')==='presentation'||table.closest('[data-table-layout="presentation"],[data-certificate-sheet]'))return;
 table.classList.add('sg-table');
 // Result viewers already have a page-wide scroll/zoom surface.
 if(table.closest('.sv10-official-paper'))return;
 let parent=table.parentElement;if(!parent)return;
 if(!parent.classList.contains('sg-scroll')){
  if(parent.children.length===1&&parent.matches('.table-wrap,.sw-table,.sp-table-wrap,.v12-table-wrap,.v1393t-table-wrap,.sv6-permission-table'))parent.classList.add('sg-scroll');
  else{const wrap=d.createElement('div');wrap.className='sg-scroll';parent.insertBefore(wrap,table);wrap.appendChild(table);parent=wrap;}
 }
 parent.tabIndex=0;parent.setAttribute('role','region');parent.setAttribute('aria-label',table.getAttribute('aria-label')||table.caption?.textContent||'جدول البيانات؛ مرّر أفقياً لعرض بقية الأعمدة');
}
function refresh(root=d){if(root.nodeType===1&&root.matches('table'))enhance(root);root.querySelectorAll?.('table').forEach(enhance);}
function forPrint(html){if(/<body[^>]*\bdata-ct-document(?:\s|=|>)/i.test(String(html)))return html;const style='<style id="schoolTablePrint">'+printCss+'</style>';if(String(html).includes('id="schoolTablePrint"'))return html;return /<\/head\s*>/i.test(html)?String(html).replace(/<\/head\s*>/i,style+'</head>'):style+html;}
function printableClone(source){
 const clone=source.cloneNode(true),live=source.querySelectorAll('input,select,textarea'),copied=clone.querySelectorAll('input,select,textarea');
 const filterGroups=[...clone.querySelectorAll('.sw-grid,.form-grid,.field')].filter(el=>el.querySelector('input,select,textarea')&&!el.querySelector('table')&&!el.closest('table'));
 copied.forEach((field,i)=>{const original=live[i];if(!field.closest('table')||field.closest('[data-sg-control]')||['password','hidden','button','submit'].includes(field.type)){field.remove();return;}const value=field.tagName==='SELECT'?original.selectedOptions[0]?.textContent||'':field.type==='checkbox'||field.type==='radio'?(original.checked?'✓':'—'):original.value;const text=d.createElement('span');text.className='sg-print-value';text.textContent=value;field.replaceWith(text);});
 filterGroups.forEach(el=>el.remove());
 // Empty action headings belong to on-screen operations, not a printed data column.
 clone.querySelectorAll('table').forEach(table=>{const rows=[...table.rows];if(!rows.length||rows.some(r=>r.cells.length!==rows[0].cells.length||[...r.cells].some(c=>c.colSpan!==1||c.rowSpan!==1)))return;for(let i=rows[0].cells.length-1;i>=0;i--){if(rows[0].cells[i].textContent.trim())continue;const cells=rows.slice(1).map(r=>r.cells[i]);if(cells.some(c=>c.querySelector('button'))&&cells.every(c=>{const copy=c.cloneNode(true);copy.querySelectorAll('button').forEach(b=>b.remove());return !copy.textContent.trim();}))rows.forEach(r=>r.cells[i].remove());}});
 clone.querySelectorAll('[data-sg-control],[hidden]').forEach(el=>el.remove());return clone;
}
function start(){refresh();const observer=new MutationObserver(changes=>{const roots=new Set();for(const change of changes)for(const node of change.addedNodes)if(node.nodeType===1&&node.isConnected)roots.add(node);for(const node of roots){let parent=node.parentElement,covered=false;while(parent){if(roots.has(parent)){covered=true;break;}parent=parent.parentElement;}if(!covered)refresh(node);}});const content=d.getElementById('content');if(content)observer.observe(content,{childList:true});observer.observe(d.body,{childList:true});}
w.SchoolTables={refresh,forPrint,printableClone,printCss};
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
w.addEventListener('beforeprint',()=>refresh());
})(window,document);
