'use strict';
const fs=require('node:fs'),path=require('node:path'),Q=require('../Update534/fixture.cjs');
const out=process.argv[2],raw=path.resolve(__dirname,'../../Resources/Raw'),db=Q.fixture();db.financialAccounts[0].openingBalance=150000;
const names=['financial-year326-core','finance-core','accounting-v56-core','ledger250-core','finance250-ui'];
fs.mkdirSync(out,{recursive:true});
for(const name of names)fs.copyFileSync(path.join(raw,name+'.js'),path.join(out,name+'.js'));
fs.writeFileSync(path.join(out,'data.json'),JSON.stringify(db));
fs.copyFileSync(path.join(__dirname,'screen.js'),path.join(out,'screen.js'));
fs.writeFileSync(path.join(out,'index.html'),'<!doctype html><meta charset=utf-8><main id="content"></main>'+names.concat('screen').map(x=>'<script src="'+x+'.js"></script>').join(''));
