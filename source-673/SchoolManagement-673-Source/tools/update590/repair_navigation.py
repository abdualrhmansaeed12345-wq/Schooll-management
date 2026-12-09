from pathlib import Path
p=Path('archive-source/src/SchoolManagement/Resources/Raw/index.html')
s=p.read_bytes()
def once(old,new):
 global s
 old,new=old.encode(),new.encode()
 assert s.count(old)==1, (old[:160],s.count(old))
 s=s.replace(old,new,1)
# The old menu's initialization/route hooks are display-only. Account state is
# owned by the audited account-management service, not the navigation layer.
once("db.users.forEach(u=>{if(isAdmin(u)){u.active=true;u.isFullAdmin=true;u.role='مدير';if(u.permissions&&typeof u.permissions==='object')Object.keys(u.permissions).forEach(k=>u.permissions[k]=true);}});if(db.settings){db.settings.dataModeChosen=true;}","/* 590: account records are authoritative; rendering never normalizes them. */")
once("if(user&&isAdmin(user)){user.active=true;user.isFullAdmin=true;user.role='مدير';if(user.permissions&&typeof user.permissions==='object')Object.keys(user.permissions).forEach(k=>user.permissions[k]=true);}","/* 590: preserve the authenticated account, including its stored role. */")
once("try{if(typeof currentUser!=='undefined'&&isAdmin(currentUser)){currentUser.active=true;currentUser.isFullAdmin=true;currentUser.role='مدير';if(currentUser.permissions&&typeof currentUser.permissions==='object')Object.keys(currentUser.permissions).forEach(k=>currentUser.permissions[k]=true);}}catch(_){}return base.apply(this,arguments);","return base.apply(this,arguments);")
# Compatibility must not rewrite a real account even temporarily: a nested
# save can capture that transient role. Modern permission guards accept aliases.
once("const role=u.role;u.role='مدير';","/* 590: use existing authorization guards without mutating the account. */")
once("try{return fn.apply(ctx,args);}finally{u.role='مدير';}","return fn.apply(ctx,args);")
# V8's old normalization may only run before a local session exists, and
# already excludes registered/scoped school images.
once("( (db.v12?.tenant?.registered===true||Number(db.v12?.tenant?.revision||0)>0||db.v12?.scopedBootstrap===true||db.settings?.isScopedDevice===true||db.settings?.portalScoped===true) ? [] : (db.users||[])).forEach(function(user){","( (currentUser||db.settings?.workspaceOfficialAuthenticated||db.v12?.tenant?.registered===true||Number(db.v12?.tenant?.revision||0)>0||db.v12?.scopedBootstrap===true||db.settings?.isScopedDevice===true||db.settings?.portalScoped===true) ? [] : (db.users||[])).forEach(function(user){")
p.write_bytes(s)
