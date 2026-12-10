'use strict';
const https=require('node:https'),net=require('node:net');
function publicV4(value){if(net.isIP(value)!==4)return false;const[a,b,c]=value.split('.').map(Number);return !(a===0||a===10||a===127||a>=224||a===100&&b>=64&&b<=127||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&b===168||a===192&&b===0&&(c===0||c===2)||a===198&&(b===18||b===19)||a===198&&b===51&&c===100||a===203&&b===0&&c===113);}
function answers(value){if(value?.Status!==0||value.TC===true||!Array.isArray(value.Answer))throw Error('PUBLIC_DNS_NOT_READY');const ips=[...new Set(value.Answer.filter(x=>x.type===1&&typeof x.data==='string').map(x=>x.data))];if(!ips.length||ips.some(x=>!publicV4(x)))throw Error('PUBLIC_DNS_NOT_PUBLIC');return ips;}
const problem=code=>Object.assign(new Error(code),{code});
function budget(value,maximum){if(value===undefined)return maximum;if(!Number.isSafeInteger(value)||value<1||value>maximum)throw problem('PUBLIC_TIMEOUT_INVALID');return value;}
// The timer covers DNS, TLS, headers and the complete body, including a server
// that keeps its socket alive by sending an occasional byte. No redirect or TLS
// override is accepted. Abort closes the one request and its response stream.
function requestJson(url,options={}){
 return new Promise((resolve,reject)=>{
  const timeout=budget(options.timeout,12000),prefix=options.prefix||'PUBLIC_DNS',limit=options.limit||32768;
  let request,response,timer,settled=false;
  const aborted=()=>finish(options.signal?.reason instanceof Error?options.signal.reason:problem(prefix+'_CANCELLED'));
  function finish(error,value){if(settled)return;settled=true;clearTimeout(timer);options.signal?.removeEventListener('abort',aborted);if(error){response?.destroy();request?.destroy();reject(error);}else resolve(value);}
  if(options.signal?.aborted){aborted();return;}
  options.signal?.addEventListener('abort',aborted,{once:true});
  timer=setTimeout(()=>finish(problem(prefix+'_TIMEOUT')),timeout);
  try{
   request=https.get(url,{agent:false,...(options.lookup?{family:4,lookup:options.lookup}:{}),headers:{Accept:options.accept||'application/dns-json'}},s=>{
    response=s;if(settled){s.destroy();return;}
    if(s.statusCode!==200||options.jsonType&&!/^application\/json(?:\s*;|$)/i.test(String(s.headers['content-type']||''))){finish(problem(prefix+'_UNAVAILABLE'));return;}
    let size=0;const chunks=[];
    s.on('data',b=>{if(settled)return;size+=b.length;if(size>limit)finish(problem(options.limitCode||prefix+'_RESPONSE_LIMIT'));else chunks.push(b);});
    s.once('error',e=>finish(e));s.once('aborted',()=>finish(problem(prefix+'_INCOMPLETE')));
    s.once('end',()=>{if(settled)return;let value;try{value=JSON.parse(Buffer.concat(chunks));}catch{finish(problem(prefix+'_INVALID_JSON'));return;}finish(null,value);});
   });
   request.setTimeout(timeout,()=>finish(problem(prefix+'_TIMEOUT')));request.once('error',e=>finish(e));
   if(settled)request.destroy();
  }catch(error){finish(error);}
 });
}
async function resolvePublic(host,options={}){
 if(typeof host!=='string'||host.length>253||!/^[a-z0-9.-]+$/i.test(host))throw Error('PUBLIC_DNS_NAME_INVALID');
 // Public verification must not silently use Tailscale MagicDNS/private IPs.
 // Only the public hostname is sent to the resolver, never account credentials.
 const url='https://cloudflare-dns.com/dns-query?name='+encodeURIComponent(host)+'&type=A';
 return answers(await requestJson(url,{timeout:budget(options.timeout,8000),signal:options.signal,prefix:'PUBLIC_DNS'}));
}
function lookup(ips){if(!Array.isArray(ips)||!ips.length||ips.some(x=>!publicV4(x)))throw Error('PUBLIC_DNS_NOT_PUBLIC');return(_host,options,callback)=>{if(options?.all)callback(null,ips.map(address=>({address,family:4})));else callback(null,ips[0],4);};}
module.exports={publicV4,answers,resolvePublic,lookup,requestJson,budget};
