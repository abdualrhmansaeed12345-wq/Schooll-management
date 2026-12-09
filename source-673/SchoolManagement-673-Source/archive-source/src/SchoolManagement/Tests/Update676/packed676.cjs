const fs = require('node:fs');
const crypto = require('node:crypto');
const baseline = require('../../Resources/Raw/local-baseline428.js');
const db = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const mib = Number(process.argv[3]);
db.studentDocuments = Array.from({ length: mib }, (_, i) => {
  if(process.argv[4])return {id:'DOC-'+i,studentId:'ST-461',fileData:(i%2===0?'data:image/png;base64,':'data:application/pdf;base64,')+fs.readFileSync(require('node:path').join(process.argv[4],String(i)),'ascii')};
  const seed = crypto.createHash('sha256').update(String(i)).digest('base64');
  return { id: 'DOC-' + i, fileData: seed.repeat(Math.ceil(1048576 / seed.length)).slice(0, 1048576) };
});
const current = baseline.view(db);
const previous = { ...current, invoices: current.invoices.map(row => ({ ...row, paid: 20 })) };
const patch = ['o', [['invoices', ['a', previous.invoices.length, [['0', ['o', [['paid', ['v', 20]]], []]]]]]], []];
process.stdout.write(JSON.stringify({version:1,current:baseline.fingerprint(current),base:baseline.fingerprint(previous),patch}));
