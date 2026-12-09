(function(w,d){
 'use strict';
 if(w.__schoolLoginInputTouchFix)return;
 w.__schoolLoginInputTouchFix=true;
 const ids=['spLoginUsername','spLoginPassword'];
 const input=id=>d.getElementById(id);
 function repair(){
  ids.forEach(id=>{
   const field=input(id);if(!field)return;
   // The login fields must never inherit a disabled or read-only state from a visual layer.
   field.disabled=false;field.readOnly=false;
   field.style.pointerEvents='auto';field.style.userSelect='text';field.style.webkitUserSelect='text';
   if(id==='spLoginUsername'){field.autocomplete='username';field.autocapitalize='none';field.spellcheck=false;}
   else{field.type=field.type==='text'?'text':'password';field.autocomplete='current-password';}
   if(field.dataset.touchFocusReady)return;
   field.dataset.touchFocusReady='1';
   const focus=()=>{if(!field.disabled&&!field.readOnly)setTimeout(()=>{try{field.focus({preventScroll:true});}catch(_){field.focus();}},0);};
   field.addEventListener('pointerdown',focus,{passive:true});field.addEventListener('touchstart',focus,{passive:true});field.addEventListener('click',focus);
  });
 }
 d.addEventListener('pointerdown',event=>{const field=event.target?.closest?.('#spLoginUsername,#spLoginPassword');if(field)setTimeout(()=>{try{field.focus({preventScroll:true});}catch(_){field.focus();}},0);},true);
 function start(){repair();}
 if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',start,{once:true});else start();
})(window,document);
