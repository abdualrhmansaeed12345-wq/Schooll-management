'use strict';
const fs=require('node:fs'),path=require('node:path'),{fixture}=require('../Inventory495/harness.cjs');
const output=process.argv[2],src=path.resolve(__dirname,'../../Resources/Raw'),{db}=fixture();
fs.mkdirSync(output,{recursive:true});
const names=['operation-delta250','erp-core','financial-year326-core','finance-core','role-permissions292-core','inventory-management292-core','uniform-production-estimate669'];
for(const name of names)fs.copyFileSync(path.join(src,name+'.js'),path.join(output,name+'.js'));
fs.writeFileSync(path.join(output,'data.json'),JSON.stringify(db));
fs.copyFileSync(path.join(__dirname,'screen.js'),path.join(output,'screen.js'));
fs.writeFileSync(path.join(output,'index.html'),'<!doctype html><meta charset=utf-8>'+names.concat('screen').map(n=>'<script src="'+n+'.js"></script>').join(''));
