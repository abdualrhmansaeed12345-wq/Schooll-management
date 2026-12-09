'use strict';
// An explicit administrator action on the PC. Never installs anything on a
// phone, reads VPN credentials, resets Serve, or changes another service.
const fs=require('node:fs'),path=require('node:path');
const {execFile}=require('node:child_process'),{promisify}=require('node:util');
const run=promisify(execFile),R=require('./public-route469.cjs'),{stateIdentity}=require('./vpn-route450.cjs');
function fail(code){const e=new Error(code);e.code=code;throw e;}
async function prepare(root,school,cli,options={}){
 const command=options.command||(async args=>(await run(cli,args,{windowsHide:true,timeout:20000,maxBuffer:1024*1024,encoding:'utf8'})).stdout);
 const state=stateIdentity(JSON.parse(await command(['status','--json','--peers=false'])));
 const dns=state.dnsName.replace(/\.$/,'').toLowerCase();
 if(!/^[a-z0-9][a-z0-9-]*\.[a-z0-9-]+\.ts\.net$/.test(dns))fail('FUNNEL_DNS_NOT_READY');
 const serve=JSON.parse(await command(['serve','status','--json']));
 const pending=path.resolve(root,'artifacts/LocalHost435',school,'bridge/public-route469.pending.json');
 const prior=fs.existsSync(pending)?JSON.parse(fs.readFileSync(pending,'utf8')):null;
 const plan=await R.plan(root,school,'https://'+dns,prior?.schoolId===school?prior.publicListen?.split(':')[1]:undefined);
 const host=dns+':443',web=serve.Web||{},tcp=serve.TCP||{},allow=serve.AllowFunnel||{};
 if(Object.keys(serve).some(k=>!['TCP','Web','AllowFunnel','Foreground','Services','ETag'].includes(k))||
    Object.keys(web).some(k=>k!==host)||Object.keys(tcp).some(k=>k!=='443')||Object.keys(allow).some(k=>k!==host)||
    Object.keys(serve.Foreground||{}).length||Object.keys(serve.Services||{}).length)fail('FUNNEL_EXISTING_SERVICE_CONFLICT');
 const existing=web[host];
 if(existing&&(Object.keys(existing.Handlers||{}).length!==1||existing.Handlers?.['/']?.Proxy!==plan.tunnelService))fail('FUNNEL_EXISTING_SERVICE_CONFLICT');
 if(Object.keys(tcp).length&&!existing)fail('FUNNEL_EXISTING_SERVICE_CONFLICT');
 await command(['funnel','--bg','--https=443',plan.tunnelService]);
 // A successful CLI is setup only; public-route469.enable performs HTTPS proof
 // before the existing school publisher is allowed to advertise this route.
 return{...plan,stage:'FunnelConfiguredOnPc',ready:false,next:'Enable and verify the public route, then publish its existing school code. Phones require no VPN.'};
}
module.exports={prepare};
if(require.main===module){const[root,school,cli]=process.argv.slice(2);if(!root||!school||!cli){console.error('FUNNEL_ARGUMENTS_INVALID');process.exitCode=1;}else prepare(root,school,cli).then(x=>console.log(JSON.stringify(x))).catch(e=>{console.error(e.code||'FUNNEL_SETUP_NOT_CONFIRMED');process.exitCode=1;});}
