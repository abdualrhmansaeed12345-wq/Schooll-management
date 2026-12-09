/* Defer background decoration while an editor is receiving text; form handlers stay synchronous. */
(function(w,d){'use strict';let last=0,lastInteraction=0,composing=false;
const editable=el=>!!el?.matches?.('input:not([type=button]):not([type=submit]):not([type=checkbox]):not([type=radio]),textarea,[contenteditable=true]');
d.addEventListener('input',e=>{if(editable(e.target))last=Date.now();},true);
d.addEventListener('compositionstart',e=>{if(editable(e.target)){composing=true;last=Date.now();}},true);
d.addEventListener('compositionend',()=>{composing=false;last=Date.now();},true);
// Navigation and scrolling need the same priority as text entry. This defers
// background sync computation only; local saves and their ACKs keep running.
const interaction=()=>{lastInteraction=Date.now();};
for(const event of ['pointerdown','touchstart','keydown','wheel','scroll'])d.addEventListener(event,interaction,{capture:true,passive:true});
w.SchoolInputActivity302={typing:()=>editable(d.activeElement)&&(composing||Date.now()-last<600),busy:()=>composing||lastInteraction>0&&Date.now()-lastInteraction<600};
})(window,document);
