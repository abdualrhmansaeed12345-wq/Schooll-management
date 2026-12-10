'use strict';
// Source-level delivery regression. The production APK still requires the real
// fresh-login, native-save, Worker and process-cold-reopen acceptance gates.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const app=process.env.SCHOOL_STARTUP737_SOURCE||path.resolve(__dirname,'../..');
const read=name=>fs.readFileSync(path.join(app,name),'utf8').replace(/^\uFEFF/,'');
const main=read('MainPage.cs');
const template=main.slice(main.indexOf('private static Task<string> ApplicationTemplate715Async()'),main.indexOf('private readonly Grid _root'));
const index=read('Resources/Raw/index.html');
function pattern(name){
 const match=template.match(new RegExp('const string '+name+' = @"((?:""|[^"])*)";'));
 assert(match,'Read the actual native template pattern: '+name);
 return match[1].replace(/""/g,'"');
}
const markup=()=>new RegExp('(?:'+pattern('stylePattern')+')|(?:'+pattern('scriptPattern')+')','g');
const originalMatches=[...index.matchAll(markup())];
const assetName=match=>match[1]===undefined?match[2]:match[1];
const names=[...new Set(originalMatches.map(assetName))];
const scriptTags=text=>[...text.matchAll(/<script\b[^>]*\bsrc="[^"]+"[^>]*><\/script>/g)].map(m=>m[0]);

// Execute the small production replacement callback for each compile-time
// branch. Unsupported new C# syntax fails this fixture instead of silently
// substituting a hand-written delivery rule.
function callback(android){
 const found=template.match(/var document = markup\.Replace\(text, match =>\s*\{([\s\S]*?)\n\s*\}\);/);
 assert(found,'Production must expose the native markup replacement callback');
 let enabled=true;
 const code=found[1].split('\n').filter(line=>{
  if(line.trim()==='#if ANDROID'){enabled=android;return false;}
  if(line.trim()==='#endif'){enabled=true;return false;}
  assert(!line.trim().startsWith('#'),'Review a new native delivery branch');
  return enabled;
 }).join('\n').replace(/match\.Groups\[(\d+)\]\.Success/g,'(match[$1] !== undefined)')
   .replace(/match\.Value/g,'match[0]');
 return new Function('match','assets','AssetName',code);
}
function render(android,assets,text=index){
 const replace=callback(android);
 return text.replace(markup(),(...args)=>replace(args.slice(0,3),assets,assetName));
}
function assets(load=name=>read('Resources/Raw/'+name)){
 const result=Object.create(null);
 for(const name of names){
  const code=load(name);
  if(name.endsWith('.css')){
   const embedded=code.replace(/url\(["']?(fonts\/[A-Za-z0-9_.-]+\.ttf)["']?\)/g,(_,font)=>{
    const bytes=fs.readFileSync(path.join(app,'Resources/Raw',font));
    assert(bytes.length>=4&&bytes.length<=500000,'Same packaged-font size contract');
    return 'url("data:font/ttf;base64,'+bytes.toString('base64')+'")';
   });
   result[name]='<style>'+embedded+'</style>';
  }else result[name]='<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>';
 }
 return result;
}
const loaded=assets();
function validate(document,available){
 const found=template.match(/if \((!document\.Contains\("SCHOOL_V139_UNIFIED"[\s\S]*?)\)\s*throw new InvalidDataException\("The unified login assets are missing\."\);/);
 assert(found,'Retain the real unified-login preflight');
 let condition=found[1].replace(/\.Contains\(/g,'.includes(').replace(/, StringComparison\.Ordinal/g,'');
 condition=condition.replace(/assets\.TryGetValue\("portal-login\.js", out var portalLogin737\)/g,
  '((portalLogin737=assets["portal-login.js"]) !== undefined)');
 return new Function('document','assets','let portalLogin737;if('+condition+')throw new Error("missing unified login");return true;')(document,available);
}
const android=render(true,loaded);
const windows=render(false,loaded);

test('Android preserves every original packaged script tag and parser position; Windows still inlines',()=>{
 assert.deepEqual(scriptTags(android),scriptTags(index));
 assert.equal(scriptTags(android).length,originalMatches.filter(m=>m[2]!==undefined).length);
 assert.equal(scriptTags(windows).length,0);
 const fixture='<script src="first.js"></script><link rel="stylesheet" href="screen.css"><script src="second.js"></script><script defer src="later.js"></script>';
 const values={'first.js':'<script>first()</script>','screen.css':'<style>body{}</style>','second.js':'<script>second()</script>'};
 assert.equal(render(true,values,fixture),fixture.replace('<link rel="stylesheet" href="screen.css">',values['screen.css']));
 assert.equal(render(false,values,fixture),'<script>first()</script><style>body{}</style><script>second()</script><script defer src="later.js"></script>');
});

test('all referenced scripts exist and parse, and Android packaging retains their exact asset paths',()=>{
 const project=read('SchoolManagement.Mobile.csproj');
 assert.match(project,/<MauiAsset Include="Resources\\Raw\\\*\*"[^>]*LogicalName="%\(RecursiveDir\)%\(Filename\)%\(Extension\)"/);
 const removals=[...project.matchAll(/<ItemGroup(?:\s+Condition="([^"]+)")?>([\s\S]*?)<\/ItemGroup>/g)]
  .filter(group=>/<MauiAsset Remove="Resources\\Raw\\\*\*\*?\\?\*?\.js/.test(group[2])||group[2].includes('<MauiAsset Remove="Resources\\Raw\\**\\*.js'));
 assert(removals.length>0,'Review desktop resource embedding explicitly');
 for(const group of removals)assert.match(group[1]||'',/SchoolDesktop.*== 'true'/);
 for(const name of names.filter(name=>name.endsWith('.js'))){
  new vm.Script(read('Resources/Raw/'+name),{filename:name});
  assert.equal(new URL(name,'file:///android_asset/').pathname,'/android_asset/'+name);
 }
});

test('missing required assets and missing or corrupt portal controller fail before a document is accepted',()=>{
 assert.match(template,/await Parallel\.ForEachAsync\(names[\s\S]*await EmbeddedUiAssets\.OpenAsync\(name\)/);
 assert.throws(()=>assets(name=>{if(name==='finance-core.js')throw new Error('missing required asset');return read('Resources/Raw/'+name);}),/missing required asset/);
 assert.equal(validate(android,loaded),true);
 const missing={...loaded};delete missing['portal-login.js'];
 assert.throws(()=>validate(android,missing),/missing unified login/);
 assert.throws(()=>validate(android,{...loaded,'portal-login.js':'<script>/* incomplete controller */</script>'}),/missing unified login/);
 assert.throws(()=>validate(android.replace('id="spLoginPanel"','id="missingPanel"'),loaded),/missing unified login/);
});

test('worker sources remain complete, parser ordered and separate from the original application script tags',()=>{
 const list=template.match(/string\[\] workerAssets = \{([^}]+)\};/);
 assert(list);
 const workers=JSON.parse('['+list[1]+']');
 assert(workers.length>0);
 for(const name of workers)assert(names.includes(name),'Worker source remains a required package asset: '+name);
 assert.match(template,/if \(workerAssets\.Contains\(name, StringComparer\.Ordinal\)\) workerSources349\[name\] = code;/);
 assert.match(template,/string\.Join\("\\n", workerAssets\.Select\(name => workerSources349\[name\]\)\)/);
 assert.match(template,/UiDocumentScripts356\.InsertAtHead\(document,[^\n]*__schoolBackgroundWorkerSource349=/);
 assert.match(main,/UiDocumentScripts356\.InsertStartupAtHead\(template, hostBootstrap, startupPayload403, bootstrap\)/);
 assert.match(main,/_webView\.Source = new HtmlWebViewSource \{ Html = html, BaseUrl = AppNavigationPolicy\.DocumentBaseUrl \}/);
});

test('current packaged-script document has a conservative margin below the actual Chromium data-URL limit',()=>{
 const workers=JSON.parse('['+template.match(/string\[\] workerAssets = \{([^}]+)\};/)[1]+']');
 // Six ASCII bytes per UTF-16 code unit bounds every JSON escape, including
 // Arabic, surrogate pairs and HTML-sensitive characters, without guessing
 // System.Text.Json encoder output. Reserve an additional128KiB for native
 // wrapper/settings; large school payloads keep their existing chunk channel.
 const maximumWorkerBytes=workers.map(name=>read('Resources/Raw/'+name)).join('\n').length*6;
 const upperBytes=Buffer.byteLength(android,'utf8')+maximumWorkerBytes+128*1024;
 const canonicalBytes=bytes=>{const b64=4*Math.ceil(bytes/3);return 36+b64+3*Math.ceil(b64/76);};
 const chromiumLimit=20*1024*1024;
 assert(canonicalBytes(upperBytes)<chromiumLimit,'Packaged source growth must not reintroduce an oversized initial document');
 assert(Buffer.byteLength(windows)>Buffer.byteLength(android)+8*1024*1024,'The actual application scripts stay out of the Android data URL');
 // Verified run48459998819 observed this exact assigned UTF-8 length and a
 // completed39-character empty DOM. DEFAULT Base64 LF becomes%0A in GURL.
 assert.equal(canonicalBytes(15348579),21272630);
 assert(canonicalBytes(15348579)>chromiumLimit);
});

test('packaged script delivery preserves the existing Android file origin and inline font styles',()=>{
 assert.match(read('AppNavigationPolicy.cs'),/#else\s+public const string DocumentBaseUrl = "file:\/\/\/android_asset\/";/);
 assert(android.includes('@font-face'));
 for(const name of names.filter(name=>name.endsWith('.css'))){
  assert(android.includes(loaded[name]));
  assert(windows.includes(loaded[name]));
 }
 assert.equal((android.match(/data:font\/ttf;base64,/g)||[]).length,(windows.match(/data:font\/ttf;base64,/g)||[]).length);
 assert.equal(validate(windows,loaded),true);
});

test('cold entry overlaps packaged UI preparation with the native WebView and preserves Android worker sources',()=>{
 const start=main.slice(main.indexOf('internal void InitializeMainPage666()'));
 assert(start.indexOf('_firstUiTemplate746 = ApplicationTemplate715Async();')<start.indexOf('CreateWebView();'));
 assert(main.includes('Interlocked.Exchange(ref _firstUiTemplate746, null) ?? ApplicationTemplate715Async()'));
 const skip=template.indexOf('!workerAssets.Contains(name, StringComparer.Ordinal)) return;');
 assert(skip>template.indexOf('EmbeddedUiAssets.OpenAsync(name)')&&skip<template.indexOf('var code = await reader.ReadToEndAsync'));
 assert(template.indexOf('workerSources349[name] = code')<template.indexOf('if (name != "portal-login.js") return;'));
});
