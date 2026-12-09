/* Display formatting only. This module never reads or writes a database. */
(function(root){
 'use strict';
 const western='0123456789',arabic='٠١٢٣٤٥٦٧٨٩',persian='۰۱۲۳۴۵۶۷۸۹';
 function normalized(value){
  return Array.from(String(value == null ? '' : value)).map(function(c){
   let i=arabic.indexOf(c);if(i>=0)return western[i];
   i=persian.indexOf(c);if(i>=0)return western[i];
   if(c==='٬')return ',';
   if(c==='٫')return '.';
   if(c==='−')return '-';
   if(c==='\u061c'||c==='\u200e'||c==='\u200f')return '';
   return c;
  }).join('');
 }
 function group(value){
  const s=normalized(value).trim();
  if(!s||!/^[-+]?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return String(value == null ? '' : value);
  const parts=s.replace(/,/g,'').split('.');
  const integer=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');
  return integer+(parts.length===2?'.'+parts[1]:'');
 }
 const api={group:group,normalized:normalized};
 if(typeof module==='object'&&module.exports)module.exports=api;
 else root.SchoolMoneyDisplay=api;
})(typeof window==='undefined'?globalThis:window);
