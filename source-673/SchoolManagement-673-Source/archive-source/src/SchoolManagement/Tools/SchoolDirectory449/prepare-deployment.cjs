'use strict';
// PREPARATION ONLY. Never connects to a server/DB, changes ACLs, starts services,
// generates keys, or installs nginx configuration.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const args=process.argv.slice(2),options={};
for(let i=0;i<args.length;i+=2){if(!['--publish','--out','--port'].includes(args[i])||!args[i+1]||options[args[i]])throw Error('Use --publish <linux-publish-folder> --out <new-stage-folder> [--port 5092]');options[args[i]]=args[i+1];}
if(!options['--publish']||!options['--out'])throw Error('Both --publish and --out are required');
const source=path.resolve(options['--publish']),out=path.resolve(options['--out']),port=Number(options['--port']||5092);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid loopback port');
if(fs.existsSync(out)||out===source||out.startsWith(source+path.sep))throw Error('Choose a new staging directory outside the publish directory');
const runtime='SchoolDirectory449.Publisher',fingerprint='e9d5411b43d2e90f87f0a4fce9d5380549df8952745a709bf7d532ef7796eb13';
for(const name of [runtime+'.dll',runtime+'.deps.json',runtime+'.runtimeconfig.json','Npgsql.dll'])if(!fs.statSync(path.join(source,name)).isFile())throw Error('Incomplete publisher build');
const rc=JSON.parse(fs.readFileSync(path.join(source,runtime+'.runtimeconfig.json'),'utf8'));
if(!Array.isArray(rc.runtimeOptions?.frameworks)||!rc.runtimeOptions.frameworks.some(f=>f.name==='Microsoft.AspNetCore.App'&&f.version.startsWith('10.')))throw Error('Expected framework-dependent .NET10 publisher');
const accepted=[];
for(const ent of fs.readdirSync(source,{withFileTypes:true})){
 if(!ent.isFile()||ent.isSymbolicLink())throw Error('Unexpected directory or link in build output');
 const name=ent.name;
 if(!(/\.(dll|pdb|so|dat)$/.test(name)||name===runtime||name===runtime+'.deps.json'||name===runtime+'.runtimeconfig.json'||name===runtime+'.staticwebassets.endpoints.json'))throw Error('Unexpected build file: '+name);
 accepted.push(name);
}
fs.mkdirSync(path.join(out,'app'),{recursive:true});
for(const name of accepted)fs.copyFileSync(path.join(source,name),path.join(out,'app',name),fs.constants.COPYFILE_EXCL);
const write=(name,text)=>fs.writeFileSync(path.join(out,name),text,{flag:'wx'});
fs.copyFileSync(path.join(__dirname,'001-publisher-directory.sql'),path.join(out,'001-publisher-directory.sql'),fs.constants.COPYFILE_EXCL);
fs.copyFileSync(path.join(__dirname,'002-existing-school503.sql'),path.join(out,'002-existing-school503.sql'),fs.constants.COPYFILE_EXCL);
write('school-directory449.service',`[Unit]
Description=School publisher directory 449
After=network.target postgresql.service

[Service]
Type=simple
User=schooldirectory449
Group=schooldirectory449
WorkingDirectory=/opt/school-directory449/current/app
ExecStart=/usr/bin/dotnet /opt/school-directory449/current/app/SchoolDirectory449.Publisher.dll
Environment=ASPNETCORE_URLS=http://127.0.0.1:${port}
Environment=DOTNET_ENVIRONMENT=Production
Environment=SchoolDirectory__Enabled=true
Environment=SchoolDirectory__TrustLoopbackRealIp=true
Environment=SchoolDirectory__SigningPublicKeySha256=${fingerprint}
Environment=SCHOOL_DIRECTORY_DB_CONNECTION_FILE=%d/directory-database
Environment=SchoolDirectory__SigningKeyFile=%d/routing-key
LoadCredential=directory-database:/etc/school-directory449/database.connection
LoadCredential=routing-key:/etc/school-directory449/routing-key.pk8.pem
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
RestrictSUIDSGID=true
RestrictAddressFamilies=AF_UNIX AF_INET AF_INET6
LimitNOFILE=4096
Restart=on-failure
RestartSec=5
TimeoutStartSec=30
TimeoutStopSec=30
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
`);
write('nginx-location.conf',`# Include only inside the existing schools.alhumairischoolmanagement.com HTTPS server.
# Preserve the existing /api/sync location/default upstream and certificate settings.
location ^~ /api/school-directory/v1/ {
    client_max_body_size 16k;
    proxy_pass http://127.0.0.1:${port};
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For "";
    proxy_connect_timeout 3s;
    proxy_send_timeout 15s;
    proxy_read_timeout 15s;
}
`);
write('003-service-grants.sql',`-- Run only on the dedicated school_directory449 database after migrations001 and002.
-- Provision the OS user and matching LOGIN role schooldirectory449 separately.
-- This role must not own schema/tables and must not receive customer DB privileges.
BEGIN;
GRANT CONNECT ON DATABASE school_directory449 TO schooldirectory449;
GRANT USAGE ON SCHEMA school_directory449 TO schooldirectory449;
GRANT SELECT ON school_directory449.schema_version TO schooldirectory449;
GRANT SELECT, INSERT, UPDATE ON school_directory449.schools TO schooldirectory449;
GRANT SELECT, INSERT ON school_directory449.receipts TO schooldirectory449;
COMMIT;
`);
write('database.connection.example','Host=/var/run/postgresql;Port=5432;Database=school_directory449;Username=schooldirectory449;Pooling=true;Maximum Pool Size=8;Timeout=8;Command Timeout=10;Include Error Detail=false\n');
write('PREPARED_ONLY.txt',`This is a reviewable staging package, not a deployment receipt.
No service/database/schema/nginx/private key has been installed by this helper.
The database example requires verified local Unix-socket peer auth for the service user.
The key must be the pre-existing publisher routing key with public SHA256 ${fingerprint}.
Never generate or replace a routing/Play key to make deployment pass.
Validate localhost:${port} availability, .NET10 path, systemd credential support, and nginx syntax before activation.
Health is private: GET http://127.0.0.1:${port}/health. It verifies issuer, DB, and schema1.
Apply 002-existing-school503.sql to this publisher DB after001; readiness must report existingSchoolClaims503=true.
This registers existing local school codes only after the original host proves its publisher-issued ownership grant.
SchoolSetup continues to create local identities offline; publication never replaces them.
Existing school-api.service and /api/sync must remain active and unchanged.
The staged app, migration, service and routing cutover require root review before production changes.
`);
const hashes={};function collect(dir,relative=''){for(const ent of fs.readdirSync(dir,{withFileTypes:true})){const rel=relative+ent.name,file=path.join(dir,ent.name);if(ent.isDirectory())collect(file,rel+'/');else hashes[rel]=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');}}collect(out);
write('MANIFEST449.json',JSON.stringify({protocol:1,preparedOnly:true,deployed:false,port,service:'school-directory449.service',runtime:'net10.0/linux-x64/framework-dependent',issuerPublicSha256:fingerprint,createdUtc:new Date().toISOString(),files:hashes},null,2));
console.log(JSON.stringify({prepared:true,deployed:false,output:out,files:Object.keys(hashes).length,port}));
