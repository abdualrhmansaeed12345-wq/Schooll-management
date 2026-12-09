/* One scroll target for wheel and the custom rail. No simulated touch drag. */
(function(w,d){'use strict';let last=null,drag=null;
const modalSelector='dialog[open],.sw-dialog,.v12-modal,.v56-modal,.tw-modal,.repair-modal,[role="dialog"][aria-modal="true"]';
const visible=e=>!!e&&e.isConnected&&!e.hidden&&w.getComputedStyle(e).display!=='none'&&w.getComputedStyle(e).visibility!=='hidden';
function scrollable(e){if(!visible(e)||e.scrollHeight<=e.clientHeight+2)return false;return e===d.scrollingElement||/auto|scroll|overlay/.test(w.getComputedStyle(e).overflowY)||e.matches('#content,#shellView,.sw-dialog,[role="dialog"]');}
function topModal(){return [...d.querySelectorAll(modalSelector)].filter(visible).at(-1)||null;}
function nearest(start,modal){for(let e=start?.nodeType===1?start:start?.parentElement;e;e=e.parentElement){if(scrollable(e)&&(!modal||modal.contains(e)||e.contains(modal)))return e;if(e===modal)break;}return null;}
function target(start){const modal=topModal();if(start?.closest?.('#v60ScrollRail'))start=null;
 if(start&&(!modal||modal.contains(start))){const found=nearest(start,modal);if(found)return found;}
 if(modal){if(last&&visible(last)&&modal.contains(last)&&scrollable(last))return last;return [...modal.querySelectorAll('.dap635-results,.im292-modal-body,section,.sg-scroll,.table-wrap,.sw-table,form')].find(scrollable)||nearest(modal,modal)||modal;}
 if(last&&scrollable(last))return last;return nearest(d.activeElement,null)||d.getElementById('content')&&scrollable(d.getElementById('content'))&&d.getElementById('content')||d.scrollingElement||d.documentElement;
}
function move(e,amount){if(!e||!Number.isFinite(amount))return;const max=Math.max(0,e.scrollHeight-e.clientHeight);e.scrollTop=Math.max(0,Math.min(max,e.scrollTop+amount));last=e;}
function percent(value){const e=drag&&visible(drag)?drag:target(null),max=Math.max(0,e.scrollHeight-e.clientHeight);e.scrollTop=max*Math.min(100,Math.max(0,Number(value)||0))/100;last=e;return e;}
function step(direction){const e=target(null);move(e,Math.max(80,Math.min(500,e.clientHeight*.75))*(direction==='top'?-1:1));}
d.addEventListener('pointerdown',e=>{if(e.target.closest?.('#v60ScrollRail')){drag=target(null);return;}last=target(e.target);},{capture:true,passive:true});
w.addEventListener('pointerup',()=>{drag=null;},{passive:true});
d.addEventListener('wheel',e=>{if(!(w.__schoolDesktopHost||w.innerWidth>=900)||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY))return;const node=target(e.target),delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?node.clientHeight:1);if(!delta)return;if(scrollable(node)||topModal()){e.preventDefault();move(node,delta);}},{capture:true,passive:false});
d.addEventListener('scroll',e=>{if(e.target?.nodeType===1&&scrollable(e.target)&&!e.target.closest('#v60ScrollRail'))last=e.target;},{capture:true,passive:true});
w.SchoolActiveScroll415={target,percent,step,move,topModal};
})(window,document);
