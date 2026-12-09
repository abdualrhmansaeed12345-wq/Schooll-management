'use strict';
module.exports=async function(h){
 await h.restartBackend({NativeApi__HostedRegistration489Enabled:'true'});
 const hosted=await require('./hosted-lifecyclerelease503.cjs')(h);h.check(hosted.ok,'Hosted invitation and workspace lifecycle passed');
 const attendance=await require('./absence-http.cjs')(h);
 const reopen=await require('./reopen-http.cjs')(h);
 const monthly=await require('./monthly-http.cjs')(h);
 return {...attendance,scenarios:[{name:'hosted-workspace-registration-and-retry',ok:hosted.ok},...attendance.scenarios,...reopen.scenarios,...monthly.scenarios],coverage:['hosted workspace creation and authorization','one-use invitation and safe replay',...attendance.coverage,...reopen.coverage,...monthly.coverage]};
};
