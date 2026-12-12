'use strict';
// A later or earlier release is a compatibility comparison, never proof of the absent archive.
// Original inputs always take precedence. The alternatives require explicit, hash-pinned opt-in.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const hashes={
 ledger442:'c4fdf12357a7c0b7d0a4de21121cd83a5a031c8d1331acf3531eb878986aa405',
 batch442:'bb592a89bda02cc42dd7ebb77bd2d14c4e647f07519224748f74f3d1b4e9f82f',
 publication503:'2c0427512e494e52b3fef85df49d02a29c7778cc8759b68d55ebdbfdb0d84f20',
};
function reference(original,key){
 if(fs.existsSync(original)||!process.env.SCHOOL_COMPAT_REFS764)return original;
 assert(Object.hasOwn(hashes,key));
 const file=path.resolve(process.env.SCHOOL_COMPAT_REFS764,key+'.js');
 assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),hashes[key],key+' checksum');
 console.info('Compatibility comparison '+key+' instead of missing '+path.basename(original));
 return file;
}
module.exports={reference};
