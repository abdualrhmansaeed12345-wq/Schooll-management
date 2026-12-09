'use strict';
// Narrow, auditable excerpts from the production account editor. The complete
// historical index is intentionally not an input to public CI.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),root=path.resolve(__dirname,'../..');
function extract(source){source=source.replace(/\r\n/g,'\n');return [
 ['API.toggleClassHeadFields =','API.refreshClassHeadTargets ='],
 ['API.editAccount = function (id) {','API.saveAccount ='],
 ['API.saveAccount =','\n    API.']
].map(([start,end])=>{const a=source.indexOf(start),b=source.indexOf(end,a+start.length);if(a<0||b<0)throw Error('Missing exact production account fragment: '+start);return source.slice(a,b).trim();}).join('\n');}
const digest=source=>crypto.createHash('sha256').update(source).digest('hex');
function readVerified(){const fixture=JSON.parse(fs.readFileSync(path.join(__dirname,'account-ui.fixture.json'),'utf8'));if(fixture.format!=='production-account-ui509'||digest(fixture.source)!==fixture.sha256)throw Error('Account UI fixture hash differs');const index=path.join(root,'Resources/Raw/index.html');if(fs.existsSync(index)&&extract(fs.readFileSync(index,'utf8'))!==fixture.source)throw Error('Production account editor differs from the reviewed safe fixture');return fixture.source;}
if(require.main===module){const source=extract(fs.readFileSync(path.join(root,'Resources/Raw/index.html'),'utf8'));fs.writeFileSync(path.join(__dirname,'account-ui.fixture.json'),JSON.stringify({format:'production-account-ui509',origin:'Resources/Raw/index.html',sha256:digest(source),source},null,2)+'\n');}
module.exports={extract,digest,readVerified};
