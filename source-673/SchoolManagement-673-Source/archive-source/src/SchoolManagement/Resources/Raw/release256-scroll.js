(function(w,d){'use strict';
function canMove(el,delta){return el&&el.scrollHeight>el.clientHeight+5&&(delta>0?el.scrollTop<el.scrollHeight-el.clientHeight-2:el.scrollTop>2);}
function target(start,delta){for(let el=start;el&&el!==d;el=el.parentElement){if(el instanceof HTMLElement&&canMove(el,delta)){const css=w.getComputedStyle(el);if(/auto|scroll|overlay/.test(css.overflowY)||el.matches('#content,#shellView,.sw-dialog,.modal,#drawer,.sw-page,.sp-main'))return el;}}const root=d.scrollingElement||d.documentElement;if(canMove(root,delta))return root;for(const selector of ['#content','#shellView','.sw-dialog','#drawer']){const el=d.querySelector(selector);if(canMove(el,delta))return el;}return null;}
d.addEventListener('wheel',event=>{if(w.__schoolDesktopHost===true||d.documentElement.classList.contains('desktop250')||event.defaultPrevented||event.ctrlKey||event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY))return;const dy=event.deltaY*(event.deltaMode===1?16:event.deltaMode===2?w.innerHeight:1);if(!dy)return;const el=target(event.target,dy);if(!el)return;event.preventDefault();el.scrollTop+=dy*(event.deltaMode===0?1.8:1.35);},{capture:true,passive:false});
d.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)||!(w.__schoolDesktopHost||w.innerWidth>=900))return;
 if(event.target.closest?.('input,textarea,select,[contenteditable="true"],[role="combobox"]'))return;
 const vertical=event.key==='ArrowUp'||event.key==='ArrowDown',delta=event.key==='ArrowUp'||event.key==='ArrowLeft'?-90:90;
 if(vertical){const el=target(event.target,delta);if(el){event.preventDefault();el.scrollTop+=delta;}}
 else{for(let el=event.target;el&&el!==d;el=el.parentElement)if(el.scrollWidth>el.clientWidth+5&&/auto|scroll/.test(w.getComputedStyle(el).overflowX)){event.preventDefault();el.scrollLeft+=delta;break;}}
},{capture:true});
})(window,document);
