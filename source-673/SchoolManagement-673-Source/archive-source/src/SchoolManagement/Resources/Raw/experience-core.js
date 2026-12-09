/* Pure, dependency-free helpers for the shared desktop/Android UI. */
(function(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SchoolExperienceCore = api;
})(typeof window !== 'undefined' ? window : globalThis, function() {
  'use strict';
  const rows = (d,k) => Array.isArray(d && d[k]) ? d[k] : [];
  const same = (a,b) => a != null && b != null && String(a) === String(b);
  const active = s => s && s.active !== false && !s.deletedAt &&
    !/^(withdrawn|graduated|historical|excluded|transferred|deleted|منسحب|متخرج|تاريخي|منقول|محذوف)$/i.test(s.status || '');
  function norm(v) {
    return String(v == null ? '' : v).normalize('NFKC')
      .replace(/[\u064b-\u065f\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g,'ي')
      .replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-0x660))
      .replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-0x6f0))
      .replace(/\s+/g,' ').trim().toLowerCase();
  }
  function gender(v) {
    const s=norm(v);
    if (['female','f','انثي','انثى','اناث','طالبة','بنت','فتاة'].includes(s)) return 'female';
    if (['male','m','ذكر','ذكور','طالب','ولد'].includes(s)) return 'male';
    return '';
  }
  function stage(c) {
    c=c||{};
    const t=norm(c.stage||c.stageName||c.level||''), n=Number(c.gradeOrder||c.order||c.grade);
    if (/ثانوي|ثانوية|secondary|high/.test(t)) return 'secondary';
    if (/اعدادي|اعدادية|متوسط|preparatory|middle/.test(t)) return 'preparatory';
    if (/ابتدا|primary|elementary/.test(t)) return 'primary';
    if(n>=10&&n<=12)return 'secondary';
    if(n>=7&&n<=9)return 'preparatory';
    const name=norm(c.name);
    if(/عاشر|الحادي عشر|الثاني عشر|ثانوي/.test(name))return 'secondary';
    if(/سابع|ثامن|تاسع/.test(name))return 'preparatory';
    return 'primary';
  }
  function studentChoices(db,query='',wantedGender='',limit=30) {
    db=db||{};const y=db.settings?.academicYearId;
    const enrollments=rows(db,'enrollments').filter(e=>same(e.yearId,y)&&
      !['excluded','notCopied','غير منسوخ','withdrawn'].includes(e.status));
    const classes=new Map(enrollments.map(e=>[String(e.studentId),e.classId]));
    const strict=!!(db.settings?.academicBoundariesVersion||db.settings?.strictAcademicBoundaries||enrollments.length);
    const q=norm(query), tokens=q.split(' ').filter(Boolean), sex=gender(wantedGender);
    const result=[];
    for (const s of rows(db,'students')) {
      if(!active(s)||(strict&&!classes.has(String(s.id))))continue;
      if(sex&&gender(s.gender||s.sex)!==sex)continue;
      const name=s.fullName||s.name||s.studentName||'';
      const number=s.studentNo||s.studentNumber||s.academicNumber||s.code||String(s.id);
      const search=norm([name,number,s.id].join(' '));
      if(tokens.some(t=>!search.includes(t)))continue;
      result.push({...s,name,number,classId:classes.get(String(s.id))||s.classId});
    }
    result.sort((a,b)=>a.name.localeCompare(b.name,'ar')||String(a.id).localeCompare(String(b.id)));
    const take=Number.isFinite(Number(limit))?Math.max(1,Math.min(100,Math.floor(Number(limit)))):30;
    return {total:result.length,items:result.slice(0,take)};
  }
  // Suggest only from this class's explicit metadata, assignments, or a matching
  // grade-level curriculum. Never invent a national syllabus or assign all subjects.
  function subjectSuggestions(db,cid) {
    const c=rows(db,'classes').find(c=>same(c.id,cid));if(!c)return [];
    const y=db.settings?.academicYearId, map=new Map();
    const add=(id,quota,source)=>{
      if(!rows(db,'subjects').some(s=>same(s.id,id)&&s.active!==false))return;
      if(!map.has(String(id)))map.set(String(id),{subjectId:id,weeklyPeriods:Math.max(1,Math.min(60,Number(quota)||4)),source});
    };
    for(const x of rows(db,'classCurricula'))
      if(same(x.classId,cid)&&same(x.yearId,y)&&x.active!==false)add(x.subjectId,x.weeklyPeriods,'current');
    for(const x of rows(db,'classSubjects'))
      if(same(x.classId,cid)&&(!x.yearId||same(x.yearId,y))&&x.active!==false)add(x.subjectId,x.weeklyPeriods,'assignment');
    for(const id of Array.isArray(c.subjectIds)?c.subjectIds:[])add(id,4,'class');
    for(const s of rows(db,'subjects')) {
      const ids=Array.isArray(s.classIds)?s.classIds:[];
      if(same(s.classId,cid)||ids.some(x=>same(x,cid)))add(s.id,s.weeklyPeriods,'subject');
    }
    if(!map.size) {
      const grade=c.gradeOrder||c.grade||c.level;
      if(grade)for(const peer of rows(db,'classes').filter(p=>!same(p.id,cid)&&stage(p)===stage(c)&&same(p.gradeOrder||p.grade||p.level,grade)))
        for(const x of rows(db,'classCurricula'))
          if(same(x.classId,peer.id)&&same(x.yearId,y)&&x.active!==false)add(x.subjectId,x.weeklyPeriods,'same-grade');
    }
    return Array.from(map.values());
  }
  function canEditHomework(db,u,h) {
    if(!u||u.active===false||!h||h.deletedAt)return false;
    const r=norm(u.role||u.userRole).replace(/[\s_-]/g,'');
    if(!['teacher','معلم','مدرس','المعلم'].includes(r))return false;
    if(!same(h.staffId,u.staffId||u.teacherId))return false;
    const y=db.settings?.academicYearId;
    if(h.yearId&&!same(h.yearId,y))return false;
    return rows(db,'classSubjects').some(a=>a.active!==false&&(!a.yearId||same(a.yearId,y))&&
      same(a.staffId||a.teacherId,u.staffId||u.teacherId)&&same(a.classId,h.classId)&&same(a.subjectId,h.subjectId));
  }
  function homeworkChange(db,u,id,patch,deleting=false) {
    const h=rows(db,'homeworks').find(h=>same(h.id,id));
    if(!canEditHomework(db,u,h))throw Error('هذا الواجب خارج تكليفك أو تم حذفه.');
    const expected={title:String(h.title||''),dueDate:String(h.dueDate||'')};
    const payload={homeworkId:h.id,yearId:h.yearId||db.settings?.academicYearId,expected};
    if(!deleting) {
      const title=String(patch?.title||'').trim(),date=String(patch?.dueDate||'');
      const dt=new Date(date+'T12:00:00Z');
      if(!title||new TextEncoder().encode(title).length>8000)throw Error('اكتب نص الواجب بما لا يتجاوز ٨٠٠٠ بايت.');
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==date)
        throw Error('موعد التسليم غير صالح.');
      Object.assign(payload,{title,dueDate:date});
    }
    return {type:deleting?'homework_delete':'homework_edit',payload};
  }
  return {norm,gender,stage,studentChoices,subjectSuggestions,canEditHomework,homeworkChange};
});
