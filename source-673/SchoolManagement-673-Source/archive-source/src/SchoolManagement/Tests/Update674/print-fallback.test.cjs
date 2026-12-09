'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const s=fs.readFileSync(path.resolve(__dirname,'../../Platforms/Windows/SchoolPdfService.cs'),'utf8');
test('explicit printer list is independent of native print dialog failure',()=>{
 assert.match(s,/commands\.Children\.Add\(listPrinters674\)/);
 assert.match(s,/listPrinters674\.Click \+= async \(_, _\) => await RunPreviewCommand671\(ShowInstalledPrinters674\)/);
 const start=s.indexOf('async Task ShowInstalledPrinters674()'),end=s.indexOf('async Task OpenPrinter()',start),body=s.slice(start,end);
 assert.equal((body.match(/await CheckSession\(\)/g)||[]).length,2);
 assert.match(body,/Task\.Run\(InstalledPrinters671\)/);
 assert.match(body,/printerList\.SelectedIndex = -1/);
});
test('keyboard and PDF paths remain present and session guarded',()=>{
 assert.match(s,/await RequestPrinter640\("keyboard"\)/);
 assert.match(s,/pdf\.Click \+= async \(_, _\) => await RunPreviewCommand671/);
 assert.match(s,/SchoolPrintLayout\.VerifyPdf\(temporary\)/);
 assert.match(s,/settings\.IsScriptEnabled = false/);
});
