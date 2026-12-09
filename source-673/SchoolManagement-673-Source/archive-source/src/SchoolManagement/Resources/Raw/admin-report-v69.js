(function(w,d){'use strict';
if(w.AdminReportV69)return;let queued=false;
function run(){d.querySelectorAll('[data-v68-settings-home],.v69-report-ledger,.v70-report-ledger').forEach(x=>x.remove());d.querySelectorAll('.v55-report-result table,.v1393t-report-card table').forEach(t=>t.classList.add('v69-report-table'));}
function schedule(){if(queued)return;queued=true;setTimeout(()=>{queued=false;run();},100);}
function install(){run();new MutationObserver(schedule).observe(d.getElementById('content')||d.body,{childList:true,subtree:true});}
w.AdminReportV69={run};if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',install,{once:true});else install();
})(window,document);