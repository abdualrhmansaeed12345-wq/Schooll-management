'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../..'),area=path.join(root,'artifacts','Upgrade478');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const old=fs.readFileSync(path.join(area,'BeforeNative','MainPage.cs')),current=fs.readFileSync(path.join(root,'MainPage.cs'));
const manifest=JSON.parse(fs.readFileSync(path.join(area,'NATIVE478_SOURCE_MANIFEST.json'),'utf8'));
assert.equal(hash(old),manifest.baseline.sourceSha256);assert.equal(hash(current),manifest.candidate.sourceSha256);
function span(text,a,b){const from=text.indexOf(a),to=text.indexOf(b,from);assert(from>=0&&to>from);return text.slice(from,to);}
function mask(text){for(const [a,b] of [['    private async Task HandleNativeSyncAsync(string requestId)','    private bool _manualBackupBusy406;'],['    private async Task<string> ReadJavaScriptStringInChunksAsync(','    private static string NormalizeJavaScriptString(']])text=text.replace(span(text,a,b),'\n[verified native478 method]\n');return text;}
assert.equal(mask(old.toString('utf8')),mask(current.toString('utf8')),'No other MainPage behavior may change');
const critical=[
 ['durable-ack-before-callback','            if(ok && !_demoWorkspace && SameWorkspace403())','            if(ok && !_demoWorkspace && Current403())'],
 ['windows-device-admission','            // Admission precedes all account/bootstrap/transfer traffic.','#endif'],
 ['immutable-wire-body','            // text/plain avoids many free-hosting WAF/CORS rules while PHP still reads php://input.','            var result = await PostAsync(plain);']
].map(([name,a,b])=>{const before=span(old.toString('utf8'),a,b),after=span(current.toString('utf8'),a,b);assert.equal(before,after,name);return{name,unchanged:true,sha256:hash(before)};});
for(const row of manifest.unchangedSources)assert.equal(hash(fs.readFileSync(path.join(root,row.file))),row.sha256);
// A real unified line diff, generated without depending on git being installed.
const a=old.toString('utf8').replace(/\r\n/g,'\n').split('\n'),b=current.toString('utf8').replace(/\r\n/g,'\n').split('\n');
const width=b.length+1,table=new Uint16Array((a.length+1)*width);
for(let i=a.length-1;i>=0;i--)for(let j=b.length-1;j>=0;j--)table[i*width+j]=a[i]===b[j]?table[(i+1)*width+j+1]+1:Math.max(table[(i+1)*width+j],table[i*width+j+1]);
const ops=[];let i=0,j=0;
while(i<a.length||j<b.length){if(i<a.length&&j<b.length&&a[i]===b[j])ops.push({kind:' ',text:a[i++],old:i,new:++j});else if(j<b.length&&(i===a.length||table[i*width+j+1]>=table[(i+1)*width+j]))ops.push({kind:'+',text:b[j++],old:i+1,new:j});else ops.push({kind:'-',text:a[i++],old:i,new:j+1});}
const groups=[];for(let at=0;at<ops.length;at++)if(ops[at].kind!==' '){const start=Math.max(0,at-3),end=Math.min(ops.length,at+4),last=groups.at(-1);if(last&&start<=last.end)last.end=Math.max(last.end,end);else groups.push({start,end});}
const diff=['--- BeforeNative/MainPage.cs','+++ MainPage.cs'];
for(const g of groups){const rows=ops.slice(g.start,g.end);diff.push(`@@ -${rows[0].old},${rows.filter(x=>x.kind!=='+').length} +${rows[0].new},${rows.filter(x=>x.kind!=='-').length} @@`);diff.push(...rows.map(x=>x.kind+x.text));}
fs.writeFileSync(path.join(area,'MAINPAGE_NATIVE478.diff'),diff.join('\n')+'\n');
const receiptPath=path.join(area,'NativeQA-R1','NATIVE_RELIABILITY478.json'),receipt=JSON.parse(fs.readFileSync(receiptPath,'utf8'));
assert.equal(receipt.ok,true);assert.equal(receipt.baselineOnly,false);assert.equal(receipt.fastOnly,false);assert(receipt.checks.every(x=>x.ok));
const tests=fs.readdirSync(__dirname).filter(file=>/\.(?:cs|csproj|cjs)$/.test(file)).map(file=>({file:'Tests/NativeReliability478/'+file,sha256:hash(fs.readFileSync(path.join(__dirname,file)))}));
const verified={ok:true,verifiedAt:new Date().toISOString(),runtimeFiles:[{file:'MainPage.cs',beforeSha256:hash(old),afterSha256:hash(current),methods:['HandleNativeSyncAsync','ReadJavaScriptStringInChunksAsync'],otherCodeIdentical:true}],unchanged:manifest.unchangedSources,critical,tests,receipt:{path:receiptPath,sha256:hash(fs.readFileSync(receiptPath)),checks:receipt.checks.length},diff:{path:path.join(area,'MAINPAGE_NATIVE478.diff'),sha256:hash(fs.readFileSync(path.join(area,'MAINPAGE_NATIVE478.diff')))},limits:receipt.limits,notes:['No HTTP retry or queue release introduced; transport is awaited through actual cancellation settlement.','SQLite durable confirmation remains before delivery; a lost callback does not create or replace an operation.','Original save chunk15s deadline remains unchanged when the new optional cancellation token is omitted.','Monotonic native85s total budget; shorter HTTP action deadlines preserved. The extra Date.now callback check is advisory; pending/document guards and the page100s watchdog remain necessary.']};
fs.writeFileSync(path.join(area,'NATIVE478_VERIFIED.json'),JSON.stringify(verified,null,2));console.log(JSON.stringify(verified,null,2));
