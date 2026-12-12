'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8'),project=read('SchoolManagement.Mobile.csproj');
const build=Number(project.match(/<ApplicationVersion>(\d+)<\/ApplicationVersion>/)[1]);
const version=project.match(/<ApplicationDisplayVersion>([^<]+)<\/ApplicationDisplayVersion>/)[1];
test('release metadata and actual client identity match the published application',()=>{
 assert(project.includes('<ApplicationId>com.alhumairi.schoolmanagement</ApplicationId>'));
 assert(build>=764);assert.equal(version,'13.10.'+(build-192));
 assert(project.includes('<AssemblyMetadata Include="SchoolClientBuild" Value="$(ApplicationVersion)" />'));
 assert(project.includes('<AssemblyMetadata Include="SchoolClientVersion" Value="$(ApplicationDisplayVersion)" />'));
 assert(!/EmbeddedResource\s+Include="[^"]*\.(sqlite|db|smedb)"/i.test(project));
 const native=read('MainPage.cs');
 for(const part of ['a.Key == "SchoolClientVersion"','a.Key == "SchoolClientBuild"','window.__schoolClientVersion=','window.__schoolClientBuild='])assert(native.includes(part));
});
test('notice fallback follows package version without changing historical settings',()=>{
 const w={db:{settings:{appVersion:'13.10.40'},v12:{}},currentUser:null};
 vm.runInNewContext(read('Resources/Raw/update-notice250.js'),{window:w,document:{readyState:'loading',addEventListener(){}}});
 assert.equal(w.SchoolUpdateNotice250.BUILD,build);assert.equal(w.SchoolUpdateNotice250.VERSION,version);
 assert.equal(w.db.settings.appVersion,'13.10.40');
});
