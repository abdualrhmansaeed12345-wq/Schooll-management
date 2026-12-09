const fs=require('fs'),p='D:/SchoolManagement_435_Full_Source/Resources/Raw/sync-ack317.js';let s=fs.readFileSync(p,'utf8');for(const [a,b]of [
["  if(!changed)throw repairError461('REPAIR_DATA_UNCHANGED'","  if(!changed&&!plan.profileReview450)throw repairError461('REPAIR_DATA_UNCHANGED'"],
[" if(mode!=='correct'||groups.length!==1||groups[0].transactionId)return false;"," if(mode!=='correct'||!groups.length||groups.some(g=>g.transactionId))return false;"],
[" if(!selected.includes(groups[0]))return fail();"," if(groups.some(group=>!selected.includes(group)))return fail();"],
[" const profileReview450=!recoveredRequest&&repairProfileGroups450(j,groups,mode);"," const profileReview450=repairProfileGroups450(j,groups,mode);"]
]){if(s.split(a).length!==2)throw Error('anchor '+a);s=s.replace(a,b);}fs.writeFileSync(p,s);