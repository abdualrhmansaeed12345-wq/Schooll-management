'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../../NativeWorkspaceResource725.cs'),'utf8');
const script=source.split('internal const string BridgeScript = """')[1]?.split('""";')[0];
assert.ok(script);
function host(origin='https://school.local',pathname='/index.html',frame=false){
 const calls=[],messages=[];
 class XHR{open(method,url,async){this.entry={method,url,async,headers:{}};}setRequestHeader(k,v){this.entry.headers[k]=v;}send(body){this.entry.body=body;calls.push(this.entry);this.status=200;this.responseText='verified-response';}}
 const context={URL,XMLHttpRequest:XHR,location:{origin,pathname},chrome:{webview:{postMessage:value=>messages.push(value)}}};
 context.window=context;context.top=frame?{}:context;vm.runInNewContext(script,context);return {context,calls,messages};
}
test('actual desktop facade reads the exact local generation and native digest routes',()=>{
 const {context,calls,messages}=host(),generation='a'.repeat(32),sha='b'.repeat(64),api=context.SchoolAppHost;
 assert.equal(api.readPage725(generation,sha),'verified-response');
 assert.equal(api.readBlob723(generation,sha),'verified-response');
 assert.equal(api.textProofBatch724(generation,0,2),'verified-response');
 assert.equal(api.hashJson723(generation,'{"compact":true}'),'verified-response');
 api.postMessage('app://command');assert.deepEqual(messages,['app://command']);
 assert.deepEqual(calls.map(x=>new URL(x.url).pathname),['/__school_page725','/__school_blob723','/__school_blob_signatures723','/__school_hash723']);
 assert.ok(calls.every(x=>new URL(x.url).origin==='https://school.local'&&new URL(x.url).searchParams.get('generation')===generation&&x.async===false));
 assert.equal(calls[3].method,'POST');assert.equal(calls[3].body,'{"compact":true}');assert.equal(calls[0].body,null);
 assert.equal(Object.isFrozen(api),true);assert.equal(Object.getOwnPropertyDescriptor(context,'SchoolAppHost').writable,false);
 assert.throws(()=>api.readPage725('other',sha));assert.equal(calls.length,4);
});
test('desktop facade is absent outside the packaged top-level document',()=>{
 for(const args of [['https://external.invalid'],['https://school.local','/other'],['https://school.local','/index.html',true]])
  assert.equal(host(...args).context.SchoolAppHost,undefined);
});
test('desktop canonical commands use the bounded generation-scoped local GET route',()=>{
 const {context,calls}=host(),generation='c'.repeat(32),command=JSON.stringify({action:'begin',characters:12345});
 assert.equal(context.SchoolAppHost.canonicalArray725(generation,command),'verified-response');
 const address=new URL(calls[0].url);
 assert.equal(address.origin,'https://school.local');assert.equal(address.pathname,'/__school_canonical725');
 assert.equal(address.searchParams.get('generation'),generation);assert.equal(address.searchParams.get('request'),command);
 assert.equal(calls[0].method,'GET');assert.equal(calls[0].body,null);assert.equal(calls[0].async,false);
 assert.throws(()=>context.SchoolAppHost.canonicalArray725('wrong-generation',command));assert.equal(calls.length,1);
});

// The isolated WebView fixture enables record projection explicitly. These
// checks cover the production composition root as well, so a passing fixture
// cannot hide an APK/desktop build which still uses the old full-record path.
function platformSource(file,platform){
 const input=fs.readFileSync(path.join(__dirname,'../..',file),'utf8'),stack=[];let active=true;
 const condition=text=>{
  assert.match(text,/^[\w\s!&|()]+$/);
  return Function('return '+text.replace(/\b[A-Za-z_]\w*\b/g,key=>String(key===platform)))();
 };
 return input.split('\n').filter(line=>{
  const directive=line.match(/^\s*#(if|elif|else|endif)\b\s*(.*)$/);if(!directive)return active;
  const [,kind,expression]=directive;
  if(kind==='if'){const take=condition(expression);stack.push({parent:active,taken:take});active=active&&take;}
  else if(kind==='elif'){const state=stack.at(-1),take=!state.taken&&condition(expression);state.taken||=take;active=state.parent&&take;}
  else if(kind==='else'){const state=stack.at(-1);active=state.parent&&!state.taken;state.taken=true;}
  else active=stack.pop().parent;
  return false;
 }).join('\n');
}
for(const platform of ['ANDROID','WINDOWS'])test(`${platform} production startup and first download enable the verified record workspace`,()=>{
 const main=platformSource('MainPage.cs',platform),stage=platformSource('MainPage.Bootstrap724.cs',platform),mount=platformSource('WorkspaceHost.MultiSchool489.cs',platform);
 assert.match(main,/TryReadForUi447\(sqlitePath,[\s\S]{0,500}projectBlobs723:\s*true[\s\S]{0,500}projectArrays725:\s*true/,'cold startup must project record pages in the production build');
 assert.match(main,/InitializeBootstrap724\(documentGeneration313\)/);
 assert.match(stage,/new NativeBootstrapStage724\([^;]+projectRecords725:\s*true\)/,'first download must enable the same record projection');
 assert.match(main,/LazyBlobs723\.Prepare\(documentGeneration313/);
 assert.match(main,/window\.__schoolNativeBootstrap724=true/);
 assert.match(main,/window\.__schoolLazyRecords725=true/);
 assert.match(main,/window\.__schoolLazyCanonical725=true/);
 assert.match(stage,/BootstrapCanonical725\s*=/);
 assert.match(main,/NativeBootstrapWireBody724\(body\)/,'local capabilities stay out of server requests');
 assert.match(main,/IsNativeBootstrapRequest724\(body\)\) throw;/,'failed staged validation cannot fall through to a full JSON response');
 assert.match(main,/_bootstrapStage724\.RewriteResponse\(text, receipt724\)/);
 assert.match(main,/CancelNativeBootstrap724\(url\)/);
 assert.match(mount,/value\.TryGetProperty\("stagedToken724", out _\)[\s\S]{0,200}MountNativeBootstrap724Async\(value, view, Current\)/,'mount must consume the verified native stage');
});
