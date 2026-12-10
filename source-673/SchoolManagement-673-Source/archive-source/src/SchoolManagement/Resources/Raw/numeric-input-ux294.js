/* Make zero-valued numeric fields immediately ready for typing on desktop and mobile. */
(function(w,d){'use strict';
function numeric(input){return input instanceof HTMLInputElement&&!input.disabled&&!input.readOnly&&(input.type==='number'||['numeric','decimal'].includes(input.inputMode));}
function prepare(input){if(!numeric(input)||input.dataset.keepZero==='1')return;if(/^[-+]?0(?:[.,]0+)?$/.test(String(input.value).trim())){input.dataset.zeroCleared294='1';input.value='';if(!input.placeholder)input.placeholder='0';}}
d.addEventListener('focusin',event=>prepare(event.target),true);
d.addEventListener('pointerdown',event=>prepare(event.target),true);
d.addEventListener('input',event=>{if(numeric(event.target))delete event.target.dataset.zeroCleared294;},true);
w.SchoolNumericInputUx294={prepare};
})(window,document);
