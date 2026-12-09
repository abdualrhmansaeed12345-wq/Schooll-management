(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolScopedDelta349=api;})(typeof window==='undefined'?globalThis:window,function(){'use strict';
const copy=value=>JSON.parse(JSON.stringify(value));
function request(state,context){return{scopedDelta349:1,viewHash349:state.context===context?state.hash||'':''};}
function accept(state,context,response,actorId,schoolId,D){
 const fail=()=>{state.context='';state.hash='';state.database=null;throw Error('لم تطابق تحديثات الحساب نسخته المحلية؛ أعد المزامنة.');};
 if(response.schoolId&&response.schoolId!==schoolId)return fail();
 if(response.user&&String(response.user.id)!==String(actorId))return fail();
 let database=response.database||response.data;
 const mode=response.viewMode349;
 if(mode==='delta'||mode==='unchanged'){
  if(state.context!==context||!state.database||state.hash!==response.viewFrom349)return fail();
  if(mode==='unchanged'&&response.viewHash349!==state.hash)return fail();
  if(mode==='unchanged')return null;
  if(!Array.isArray(response.changes349)||!D?.apply)return fail();
  try{database=D.apply(state.database,response.changes349);}catch(error){state.context='';state.hash='';state.database=null;throw error;}
 }
 if(database&&mode){
  if(!/^[a-f0-9]{64}$/.test(response.viewHash349||'')||!Array.isArray(database.users)||!database.users.some(u=>String(u.id)===String(actorId)))return fail();
  state.context=context;state.hash=response.viewHash349;state.database=copy(database);
 }
 return database;
}
return{request,accept};
});
