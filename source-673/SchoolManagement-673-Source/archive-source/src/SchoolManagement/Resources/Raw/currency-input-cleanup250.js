/* Hide redundant base-currency text from monetary input labels only; records and reports retain currency. */
(function(w,d){'use strict';if(w.SchoolCurrencyInputCleanup250)return;let queued=false;
function names(){const db=w.db||{},code=String(db.settings?.baseCurrency||'YER').toUpperCase(),c=(db.currencies||[]).find(x=>String(x.id||x.code).toUpperCase()===code);return [...new Set([code,c?.symbol,c?.name,db.settings?.currencyName,db.settings?.currency].filter(x=>String(x||'').trim()).map(String))].sort((a,b)=>b.length-a.length);}
function regexEscape(s){return String(s).replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');}
function cleanLabel(label){const input=label.querySelector(':scope>input,:scope>.school-money-entry>input');if(!input||!w.SchoolMoneyUI?.isMoneyInput?.(input)||label.closest('table,.v56-statement,[data-print-paper],.ct-paper,.sl-page'))return;const units=names();for(const n of [...label.childNodes]){if(n.nodeType!==3)continue;let text=n.data;for(const unit of units){const e=regexEscape(unit);text=text.replace(new RegExp('\\s*(?:بـ|بالعملة|عملة)\\s*'+e+'\\s*','gi'),' ').replace(new RegExp('\\s*\\('+e+'\\)\\s*','gi'),' ');}n.data=text.replace(/\\s{2,}/g,' ').trimEnd();}}
function refresh(){queued=false;d.querySelectorAll('label').forEach(cleanLabel);}
function schedule(){if(!queued){queued=true;setTimeout(refresh,100);}}
function install(){refresh();new MutationObserver(schedule).observe(d.body,{childList:true,subtree:true});d.addEventListener('school:session',schedule);}
w.SchoolCurrencyInputCleanup250={refresh};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);
