(function (w, d) {
  'use strict';
  const A = () => w.SchoolStudentAttachments292;
  const D = () => w.db || {};
  const U = () => w.currentUser || {};
  const $ = id => d.getElementById(id);
  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const legacy = w.SchoolStudentFiles || {};
  let request = null, requestContext = null, pendingMutation = null;
  const own = (value, key) => Object.prototype.hasOwnProperty.call(value || {}, key);
  function scope() {
    const db = D(), settings = db.settings || {}, user = U();
    return JSON.stringify([w.__schoolUiGeneration313 ?? null, settings.schoolCode ?? null, settings.fixedSchoolCode ?? null, settings.schoolId ?? null, db.v12?.tenant?.schoolId ?? null, settings.localWorkspace435?.schoolId ?? null, settings.academicYearId ?? null, !!settings.demoOffline, user.id ?? null, user.username ?? null, user.role ?? null, !!user.isFullAdmin, user.active !== false, user.accountStatus ?? null, user.deletedAt ?? null]);
  }
  function context() { return { db: D(), user: U(), scope: scope() }; }
  function current(value) { return !!value && D() === value.db && U() === value.user && scope() === value.scope; }
  function requireCurrent(value) { if (!current(value)) throw Error('تغيرت جلسة المدرسة أثناء حفظ المرفق؛ أعد فتح الملف من الحساب والسنة الحاليين.'); }
  function saveReady() {
    if (typeof w.saveDb !== 'function') throw Error('خدمة حفظ المرفقات غير جاهزة؛ أعد المحاولة.');
    if (w.__schoolNativeHost && typeof w.SchoolOfflineData?.committed !== 'function') throw Error('تأكيد الحفظ المحلي غير جاهز؛ لم يتغير المرفق.');
  }
  function activePending() {
    // A context change only abandons this view's retry handle. It never rolls
    // back or copies an earlier school's data into the current workspace.
    if (pendingMutation && !current(pendingMutation.context)) pendingMutation = null;
    return pendingMutation;
  }
  function failure(error, expected) {
    if (expected && !current(expected)) return;
    const node = $('att292Error') || d.querySelector('.cfg-section-error');
    if (!node) { w.toast && w.toast(error.message); return; }
    node.textContent = error.message;
    const pending = activePending();
    if (pending && pending.kind !== 'settings') {
      const retry = d.createElement('button'); retry.type = 'button'; retry.dataset.att292 = 'retry-save';
      retry.textContent = 'إعادة محاولة الحفظ المحلي'; node.appendChild(retry);
    }
  }

  // Unreleased files belong to this workspace's private checkpoint. The native
  // store externalizes their bodies into the same verified document directory.
  const drafts = db => db._localSyncV2?.attachmentDrafts748 || [];
  const manual = db => db.settings?.attachmentSettings292?.transferPolicy748 !== 'automatic';
  const mayManage = () => A().canManageTransfer748(U());
  // Object spread invokes the native getter of every old document. Keep
  // the host's generation and owner checks on each copy, including rollback.
  function copyFields(source, excluded, out = {}) {
    const media = w.SchoolLazyMedia723;
    for (const key of Object.keys(source || {})) {
      if (excluded?.has(key) || media?.copyField?.(out,source,key)) continue;
      Object.defineProperty(out,key,{value:source[key],configurable:true,enumerable:true,writable:true});
    }
    return out;
  }
  function draftBody(db,row) { return {...row,data:db._localSyncV2?.attachmentFiles748?.[row.id]}; }
  function setDrafts(db, items) {
    (db._localSyncV2 ||= {}).attachmentDrafts748 = items;
  }
  function attachmentView(db, replaceId, bulkItem) {
    const local = drafts(db);
    if (!local.length && !replaceId) return {...db, v12: {...db.v12, operationLedger: []}, studentAttachments292: [...(db.studentAttachments292 || [])]};
    const superseded = new Set(local.map(item => item.replaceId).filter(Boolean));
    const official = (db.studentAttachments292 || []).map(row => superseded.has(row.id) ? {...A().metadata(row), current:false} : row.id === replaceId ? A().metadata(row) : row);
    return {...db, v12:{...db.v12, operationLedger:[]}, studentAttachments292:official.concat(local.map(item=>bulkItem && String(bulkItem.studentId)===String(item.row.studentId) && bulkItem.typeId===item.row.typeId && item.row.current!==false && !item.row.deletedAt ? draftBody(db,item.row) : item.row))};
  }
  function saveFile(db, actor, input, file, replaceId, bulkItem, stage) {
    const write = target => bulkItem ? A().bulkCreate597(target,actor,bulkItem,file,input.administrationOnly700)
      : replaceId ? A().replace(target,actor,replaceId,input,file) : A().create(target,actor,input,file);
    if (!manual(db) && !drafts(db).length) return write(db);
    const scoped = attachmentView(db,replaceId,bulkItem);
    const row = write(scoped);
    if (!manual(db)) return write(db);
    if (drafts(db).some(item=>item.row.id===row.id)) throw Error('المرفق محفوظ على الجهاز بالفعل.');
    const meta=A().metadata(row);
    const local=db._localSyncV2 ||= {};
    const files=stage ? (stage.files ||= copyFields(local.attachmentFiles748)) : copyFields(local.attachmentFiles748);
    files[row.id]=row.data;
    local.attachmentFiles748=files;
    setDrafts(db,[...drafts(db),{row:meta,input:{...input},replaceId:replaceId||'',school:db.settings?.schoolCode||''}]);
    return row;
  }
  function importFile(db,user,item,prepared,visibility,stage) {
    return saveFile(db,user,{studentId:item.studentId,typeId:item.typeId,slot:item.slot,administrationOnly700:visibility},prepared,'',item,stage);
  }
  function privateRows(db,studentId) {
    const user=U();
    return drafts(db).filter(item=>item.school===(db.settings?.schoolCode||'') && String(item.row.studentId)===String(studentId) &&
      A().can(db,user,'view',item.row) && (mayManage() || A().can(db,user,'add',item.row) || A().can(db,user,'edit',item.row))).map(item=>item.row);
  }
  function readableFile(id) {
    const db=D(), item=drafts(db).find(entry=>entry.row.id===id);
    return A().find(db,id) || (item && privateRows(db,item.row.studentId).some(row=>row.id===id) && draftBody(db,item.row));
  }
  function matchesScope(db,item,classId,pupils) {
    if (!classId || item.school!==(db.settings?.schoolCode||'')) return false;
    const pupil=pupils ? pupils.get(String(item.row.studentId)) : (db.students||[]).find(p=>String(p.id)===String(item.row.studentId));
    return !!pupil && (classId==='*' || String(pupil.classId)===classId && String(item.row.classId)===classId);
  }
  function releaseFile(db,actor,item,classId) {
    if (!A().canManageTransfer748(actor) || !drafts(db).includes(item) || !matchesScope(db,item,classId)) throw Error('تغير الفصل أو صلاحية الإرسال.');
    const row=draftBody(db,item.row);
    if(String(row.yearId||'')!==String(db.settings?.academicYearId||''))throw Error('اختر السنة الدراسية الخاصة بالمرفق أولاً.');
    const input={...item.input,yearId:row.yearId,ownerId:row.ownerId,ownerType:row.ownerType};
    const file={name:row.originalName,mime:row.mime,size:row.size,data:row.data};
    return item.replaceId ? A().replace(db,actor,item.replaceId,input,file) : A().create(db,actor,input,file);
  }
  function transferSettings() {
    if(!mayManage())return '';
    const db=D(), options=(db.classes||[]).map(c=>'<option value="'+esc(c.id)+'">'+esc([c.name||c.label||c.id,c.section].filter(Boolean).join(' · '))+'</option>').join('');
    return '<h3>مزامنة مرفقات الطلاب</h3><div class="cfg-grid"><label>سياسة المدرسة للمرفقات الجديدة<select id="cfg_attTransfer748"><option value="manual">حفظ على الجهاز حتى يختار المدير الإرسال</option><option value="automatic" '+(!manual(db)?'selected':'')+'>إرسال مع المزامنة المعتادة</option></select></label><label>نطاق الإرسال من هذا الجهاز<select id="att748Class"><option value="">اختر الفصل</option>'+options+'<option value="*">جميع فصول المدرسة</option></select></label></div><button type="button" data-att292="release-files">إرسال المرفقات المحفوظة محليًا</button><p id="att748Result" role="status" aria-live="polite">مرفقات بانتظار اختيار الإرسال على هذا الجهاز: '+drafts(db).length+'</p>';
  }
  let releasing = null;
  async function releaseSelected(expected) {
    const classId=$('att748Class')?.value, output=$('att748Result');
    if(!mayManage() || !classId)throw Error('حدد الفصل أو جميع الفصول بحساب مدير المدرسة.');
    if(releasing===expected.db || activePending())throw Error('أكمل تأكيد حفظ المرفقات أولاً.');
    const db=expected.db,items=[];
    let completed=0, failed=0, problem='';
    const prepare=async batch=>{
      await new Promise(resolve=>setTimeout(resolve,0));
      requireCurrent(expected);
      if(activePending())throw Error('أكمل تأكيد حفظ المرفقات أولاً.');
      const ids=new Set(batch.map(item=>item.row.id));
      try {
        await commitMutation((database,actor)=>{
          const rows=batch.map(item=>releaseFile(database,actor,item,classId));
          database._localSyncV2.attachmentFiles748=copyFields(database._localSyncV2.attachmentFiles748,ids);
          setDrafts(database,drafts(database).filter(entry=>!batch.includes(entry)));
          return rows;
        },'إتاحة مرفق الطالب للمزامنة',{key:'release:'+JSON.stringify([...ids]),kind:'release',appendOnly:!batch[0].replaceId,authorize:mayManage,studentId:batch[0].row.studentId});
        completed+=batch.length;
      }catch(error){
        requireCurrent(expected);
        // Never split or retry a write awaiting durable confirmation.
        if(batch.length>1 && !activePending()){
          for(const item of batch){await prepare([item]);if(activePending())break;}
          return;
        }
        failed++; problem=error.message;
      }
      output.textContent='تم تجهيز '+completed+' من '+items.length+' للمزامنة.';
    };
    releasing=db;
    try {
      // Selection only. releaseFile checks current school, class, permission,
      // draft membership and year again before each synchronous mutation.
      const pupils=new Map(),students=db.students||[],local=drafts(db);
      if(!local.length){output.textContent='لا توجد مرفقات محلية لهذا الاختيار.';return;}
      const turn=async()=>{
        await new Promise(resolve=>setTimeout(resolve,0));requireCurrent(expected);
        if(!mayManage()||students!==db.students||local!==drafts(db))throw Error('تغيرت بيانات المرفقات. راجع الاختيار ثم أعد المحاولة.');
      };
      for(let i=0;i<students.length;i++){
        if(i&&i%256===0)await turn();
        const p=students[i];if(!pupils.has(String(p.id)))pupils.set(String(p.id),p);
      }
      for(let i=0;i<local.length;i++){
        if(i&&i%256===0)await turn();
        if(matchesScope(db,local[i],classId,pupils))items.push(local[i]);
      }
      pupils.clear();
      if(!items.length){output.textContent='لا توجد مرفقات محلية لهذا الاختيار.';return;}
      for(let i=0;i<items.length;){
        const batch=[items[i++]];
        let size=Number(batch[0].row.size);
        while(!batch[0].replaceId && batch.length<4 && i<items.length && !items[i].replaceId &&
              size+Number(items[i].row.size)<=768*1024){
          size+=Number(items[i].row.size);batch.push(items[i++]);
        }
        await prepare(batch);
        if(activePending())break;
      }
      requireCurrent(expected);
      output.textContent='دخل طابور المزامنة: '+completed+'، وبقي على الجهاز: '+drafts(db).length+(failed?'، تعذر إكمال الإرسال: '+problem:'');
    } finally { if(releasing===db)releasing=null; }
    if(!completed||activePending()||typeof w.SchoolAutoSync?.run!=='function')return;
    // The form owns local confirmation only. The sync coordinator keeps its
    // journal, server receipt checks, retry policy and error indicator.
    const cfg=w.SchoolSyncProfileCore?.config?.(db);
    if((cfg&&!cfg.endpoint)||db.settings?.localRestoreAwaitingSyncSetup)return;
    void Promise.resolve().then(()=>{
      if(!current(expected)||!mayManage()||activePending())return;
      return w.SchoolAutoSync.run(true);
    }).catch(()=>{
      if(current(expected)&&output===$('att748Result'))
        output.textContent+=' تعذر بدء المزامنة. المرفقات محفوظة محليًا، راجع مركز المزامنة.';
    });
  }

  function snapshotMutation(db = D()) {
    return {
      db, hadAttachments: own(db, 'studentAttachments292'), attachmentValue: db.studentAttachments292,
      hadV12: own(db, 'v12'), v12Value: db.v12, hadLedger: own(db.v12, 'operationLedger'), ledgerValue: db.v12?.operationLedger,
      hadSettings: own(db, 'settings'), settingsValue: db.settings, hadAttachmentSettings: own(db.settings, 'attachmentSettings292'),
      attachmentSettings: JSON.parse(JSON.stringify(db.settings?.attachmentSettings292 ?? null)),
      attachments: (Array.isArray(db.studentAttachments292) ? db.studentAttachments292 : []).map(row => copyFields(row)),
      ledger: (db.v12 && Array.isArray(db.v12.operationLedger) ? db.v12.operationLedger : []).slice()
    };
  }
  function restoreMutation(before) {
    const db = before.db;
    if (before.hadAttachments) db.studentAttachments292 = Array.isArray(before.attachmentValue) ? before.attachments : before.attachmentValue; else delete db.studentAttachments292;
    if (!before.hadV12) delete db.v12;
    else {
      db.v12 = before.v12Value;
      if (db.v12 && typeof db.v12 === 'object') {
        if (before.hadLedger) db.v12.operationLedger = Array.isArray(before.ledgerValue) ? before.ledger : before.ledgerValue;
        else delete db.v12.operationLedger;
      }
    }
    if (!before.hadSettings) delete db.settings;
    else {
      db.settings = before.settingsValue;
      if (db.settings && typeof db.settings === 'object') {
        if (before.hadAttachmentSettings) db.settings.attachmentSettings292 = before.attachmentSettings;
        else delete db.settings.attachmentSettings292;
      }
    }
  }
  async function persistPending(pending) {
    requireCurrent(pending.context); saveReady();
    if (pending.saving) throw Error('انتظر حتى يكتمل تأكيد حفظ المرفق.');
    if (pending.authorize && !pending.authorize()) throw Error('تغيرت صلاحية المرفق؛ لم تُرسل محاولة حفظ جديدة.');
    pending.saving = true;
    try {
      pending.dispatch = 'not-dispatched';
      const saved = w.saveDb(pending.label);
      if (saved === false) throw Error('لم يبدأ حفظ تعديل المرفق على الجهاز؛ أعد محاولة الحفظ.');
      pending.dispatch = 'awaiting-confirmation';
      if (await saved === false) { pending.dispatch = 'not-dispatched'; throw Error('تعذر حفظ تعديل المرفق على الجهاز؛ أعد محاولة الحفظ.'); }
      requireCurrent(pending.context);
      if (w.__schoolNativeHost && await w.SchoolOfflineData.committed() === false) throw Error('لم يتأكد الحفظ المحلي للمرفق؛ أعد محاولة الحفظ.');
      requireCurrent(pending.context);
      pending.dispatch = 'confirmed';
      if (pendingMutation === pending) pendingMutation = null;
      return pending.result;
    } catch (error) {
      // A rejected local transition has already restored the authoritative
      // preimage. Do not retain a retry handle for a mutation that no longer exists.
      if (pending.dispatch === 'not-dispatched' && w.SchoolLocalValidation512?.ownsRollback529?.(error, pending.context.db) && pendingMutation === pending) { pending.restorePrivate?.(); pendingMutation = null; }
      throw error;
    } finally { pending.saving = false; }
  }
  function prepareRollback(db, options) {
    // Bulk creation only appends rows. Review changes the selected rows in place.
    // For older, uninitialized workspaces retain the full structural rollback.
    if ((options.kind === 'bulk' || options.kind === 'bulk-review' || options.appendOnly) &&
        db.settings && Array.isArray(db.studentAttachments292) && Array.isArray(db.v12?.operationLedger)) {
      const attachments = db.studentAttachments292, ledger = db.v12.operationLedger;
      const count = attachments.length, auditCount = ledger.length;
      const originalRows = new Map();
      if (options.kind === 'bulk-review') {
        const lookup = A().reviewLookup645(db, options.reviewIds);
        for (const id of options.reviewIds) {
          const row = lookup(id);
          if (row) originalRows.set(row, copyFields(row));
        }
      }
      return () => {
        attachments.length = count;
        ledger.length = auditCount;
        for (const [row, original] of originalRows) {
          for (const field of Object.keys(row)) if (!own(original, field)) delete row[field];
          copyFields(original,null,row);
        }
      };
    }
    const before = snapshotMutation(db);
    return () => restoreMutation(before);
  }
  async function commitMutation(change, label, options) {
    const pending = activePending();
    if (pending) {
      if (pending.key !== options.key) throw Error('يوجد تعديل مرفق لم يتأكد حفظه؛ أكمل إعادة محاولة الحفظ أولاً.');
      return persistPending(pending);
    }
    saveReady();
    const expected = context(), rollback = prepareRollback(expected.db, options);
    const local=expected.db._localSyncV2, priorDrafts=local?.attachmentDrafts748, priorFiles=local?.attachmentFiles748;
    const restorePrivate=()=>{
      const state=expected.db._localSyncV2;
      if (!state) return;
      if(priorDrafts===undefined)delete state.attachmentDrafts748;else state.attachmentDrafts748=priorDrafts;
      if(priorFiles===undefined)delete state.attachmentFiles748;else state.attachmentFiles748=priorFiles;
    };
    let result;
    try { result = change(expected.db, expected.user); }
    catch (error) { rollback(); restorePrivate(); throw error; }
    if (options.skipEmpty && !result) { rollback(); return result; }
    pendingMutation = { ...options, context: expected, result, label, restorePrivate, saving: false, dispatch: 'not-dispatched' };
    // Once dispatched, a native rejection or lost confirmation must not undo
    // an immutable captured operation. Retrying saves the same row/audit IDs.
    return persistPending(pendingMutation);
  }

  function pupil(id) {
    const row = (D().students || []).find(student => String(student.id) === String(id));
    if (!row || !A().can(D(), U(), 'view', { studentId: id })) throw Error('ملف الطالب غير متاح لهذا الحساب.');
    return row;
  }
  function statusClass(status) { return status === 'approved' ? 'success' : status === 'rejected' || status === 'expired' ? 'warn' : 'info'; }
  function statusLabel(row) { const key = A().effectiveStatus(row); return A().STATUS_LABELS[key] || key; }
  function typeOptions(selected) {
    return A().settings(D()).types.filter(type => type.active !== false).map(type => '<option value="' + esc(type.id) + '" ' + (type.id === selected ? 'selected' : '') + '>' + esc(type.label) + (type.required ? ' — إلزامي' : '') + '</option>').join('');
  }
  async function migrate(studentId) {
    const expected = context();
    if (!A().can(D(), U(), 'edit', { studentId })) throw Error('إدراج المرفقات السابقة يحتاج صلاحية تعديل ملف الطالب.');
    const count = await commitMutation((db, user) => A().migrate(db, user, undefined, studentId), 'إدراج مرفقات الطالب السابقة في السجل الموحد', { key: 'migrate:' + studentId, kind: 'migration', studentId, skipEmpty: true, authorize: () => A().can(D(), U(), 'edit', { studentId }) });
    requireCurrent(expected); refresh(studentId); return count;
  }
  function currentAndHistory(studentId) {
    const db = D(), read = { ...db, settings: db.settings || {}, v12: db.v12 || {}, studentAttachments292: Array.isArray(db.studentAttachments292) ? db.studentAttachments292 : [] };
    return A().visible(read, U(), studentId, { includeHistory: A().can(db, U(), 'edit', { studentId }) });
  }
  let bulk597=null;
  const bulkLive597=()=>bulk597&&current(bulk597.expected)&&$('att597Panel')===bulk597.panel;
  function bulkHtml597(){
    return '<details class="settings-fold" id="att597Panel"><summary><span>استيراد مرفقات الطلاب جماعيًا</span><small>ربط برقم الطالب وضغط الصور</small></summary><div class="settings-fold-body"><p>اختر نوع المرفق، وسمِّ كل ملف برقم الطالب مثل ST00001.jpg أو ST00001__1.pdf. يمكن اختيار حتى 1000 ملف؛ تُقرأ الملفات واحدًا واحدًا وتُحفظ في مجموعات صغيرة. لا يُستبدل أي مرفق سابق تلقائيًا.</p><label>من يستطيع رؤية المرفقات؟<select id="att700Private"><option value="internal">للإدارة فقط</option><option value="family">للطالب وولي أمره بعد اعتماد المرفق</option></select></label><label>نوع المرفق<select id="att597Type">'+typeOptions('birthCertificate')+'</select></label><div class="toolbar"><button type="button" data-att292="bulk-pick">اختيار ملفات متعددة</button><button type="button" data-att292="bulk-run" id="att597Run" disabled>اعتماد الملفات المطابقة</button><button type="button" data-att292="bulk-stop">إيقاف مؤقت</button><button type="button" data-att292="bulk-cancel">إنهاء الاختيار</button><input type="file" multiple id="att597Files" hidden accept="'+esc(A().settings(D()).allowedMimes.join(','))+'"></div><p id="att597Status" role="status"></p><div class="table-wrap"><table class="table compact"><thead><tr><th>الملف</th><th>الطالب / المطابقة</th><th>الحالة</th></tr></thead><tbody id="att597Rows"></tbody></table></div><small>تضغط الصور الشخصية إلى 256 ك.ب كحد أعلى والصور الوثائقية إلى 1 م.ب أو الحد الأصغر في إعدادات المدرسة. تحفظ PDF وWord دون تغيير البايتات؛ الملف الذي يتعذر ضغطه ضمن الحد يُترك للمراجعة. لا تترك الشاشة أثناء الحفظ.</small></div></details>';
  }
  function bulkClear597(){
    const b=bulk597;if(!b)return;
    if($('att700Private'))$('att700Private').disabled=false;
    b.stopped=true;b.controller?.abort();b.resolve?.({error:'تم إيقاف الدفعة.'});bulk597=null;if($('att597Type'))$('att597Type').disabled=false;
    if(b.nativePicker)w.schoolAppNavigate('schoolapp://attachment-bulk-clear597?id='+encodeURIComponent(b.id));
  }
  function bulkStatus597(text){if(bulkLive597())$('att597Status').textContent=text;}
  function bulkPreview597(id,files,error){
    if(!bulkLive597()||bulk597.id!==id)return;
    const b=bulk597;if(error){bulkStatus597(error);return;}
    if(!Array.isArray(files)||files.length>1000){bulkStatus597('اختر 1000 ملف أو أقل.');return;}
    if(b.running||b.previewing||b.completed)return;
    if(A().bulkPreviewSteps768&&(files.length>=32||(D().students?.length||0)+(D().studentAttachments292?.length||0)>=512)){
      b.previewing=true;
      $('att597Run').disabled=true;
      bulkStatus597('جارٍ مطابقة الملفات مع الطلاب…');
      previewSlices768(b,files).catch(error=>{
        if(bulkLive597()&&bulk597===b)bulkStatus597(error.message||'تعذر تجهيز المعاينة. أعد اختيار الملفات.');
      }).finally(()=>{b.previewing=false;});
      return;
    }
    showPlan768(b,files,A().bulkPlan597(drafts(D()).length?attachmentView(D()):D(),U(),files,b.typeId));
  }
  async function previewSlices768(b,files){
    const db=D(),students=db.students,attachments=db.studentAttachments292,local=db._localSyncV2?.attachmentDrafts748;
    const stamp=db.settings?.lastLocalChangeAt,year=db.settings?.academicYearId;
    let steps,turns=0;
    for(;;){
      if(turns++%4&&w.scheduler?.yield)await w.scheduler.yield();else await new Promise(resolve=>setTimeout(resolve,0));
      if(!bulkLive597()||bulk597!==b||b.stopped)return;
      if(students!==db.students||attachments!==db.studentAttachments292||local!==db._localSyncV2?.attachmentDrafts748||
        stamp!==db.settings?.lastLocalChangeAt||year!==db.settings?.academicYearId)throw Error('تغيرت بيانات المدرسة أثناء المطابقة. أعد اختيار الملفات.');
      steps ||= A().bulkPreviewSteps768(drafts(db).length?attachmentView(db):db,U(),files,b.typeId);
      const start=Date.now();
      for(let n=0;n<8;n++){
        const step=steps.next();
        if(step.done){showPlan768(b,files,step.value);return;}
        if(Date.now()-start>=5)break;
      }
    }
  }
  function showPlan768(b,files,items){
    b.files=files;b.items=items;b.completed=new Set();b.totals={saved:0,failed:0,original:0,stored:0};
    b.validCount=items.reduce((count,item)=>count+(!item.error?1:0),0);
    $('att597Rows').innerHTML=b.items.map(i=>'<tr><td>'+esc(i.name)+'</td><td>'+esc(i.studentName||i.number)+'</td><td id="att597Row'+i.index+'">'+esc(i.error||'جاهز للمراجعة')+'</td></tr>').join('');
    $('att597Run').disabled=!b.validCount;bulkStatus597('مطابق: '+b.validCount+' / '+files.length+' — راجع الأسماء قبل الاعتماد.');
  }
  function bulkBegin597(){
    if(activePending()||request||bulk597?.running)throw Error('أكمل حفظ المرفق السابق أولاً.');
    bulkClear597();
    const typeId=$('att597Type').value,id='BULK597-'+Date.now()+'-'+Math.random().toString(36).slice(2);
    bulk597={id,typeId,nativePicker:!!w.__schoolNativeHost&&w.__schoolDesktopHost!==true,expected:context(),panel:$('att597Panel'),items:[],files:[],running:false};
    $('att597Run').disabled=true;$('att597Rows').innerHTML='';
    if(bulk597.nativePicker){w.__schoolBulk597={id};w.schoolAppNavigate('schoolapp://attachment-bulk-pick597?id='+encodeURIComponent(id));}else $('att597Files').click();
  }
  function bulkRead597(b,item){
    if(!b.nativePicker)return Promise.resolve({file:b.files[item.index]});
    return new Promise(resolve=>{
      let timer=setTimeout(()=>{b.resolve=null;resolve({error:'انتهت مهلة قراءة الملف.'});},65000);
      b.resolve=out=>{clearTimeout(timer);b.resolve=null;resolve(out);};
      b.readIndex=item.index;w.schoolAppNavigate('schoolapp://attachment-bulk-read597?id='+encodeURIComponent(b.id)+'&index='+item.index);
    });
  }
  // Only a durable confirmation advances the import ledger. Keep the retry
  // receipt small: it carries indices and sizes, never a second file body.
  function bulkReceipt657(b,batch){
    return {session:b,items:batch.map(({item,prepared})=>({index:item.index,original:prepared.originalSize||prepared.size,stored:prepared.size}))};
  }
  function bulkMark657(b,index,message){
    if(bulkLive597()&&bulk597===b){const row=$('att597Row'+index);if(row)row.textContent=message;}
  }
  function bulkConfirm657(receipt){
    const b=receipt.session;
    for(const item of receipt.items){
      if(b.completed.has(item.index))continue;
      b.completed.add(item.index);b.totals.saved++;b.totals.original+=item.original;b.totals.stored+=item.stored;
      bulkMark657(b,item.index,'تم الحفظ محليًا — '+Math.ceil(item.stored/1024)+' ك.ب');
    }
  }
  function bulkProgress657(b){
    if(!bulkLive597()||bulk597!==b)return;
    const total=b.validCount,done=b.completed.size,remaining=total-done,pct=total?Math.floor(done*100/total):0;
    const {saved,failed,stored}=b.totals;
    bulkStatus597('تم '+pct+'% — محفوظ '+saved+'، تعذر '+failed+'، متبقٍ '+remaining+'، بعد الضغط '+Math.ceil(stored/1024)+' ك.ب');
    if(b.running)return;
    const pending=activePending();
    $('att597Run').disabled=!remaining||!!pending;
    $('att597Run').textContent=remaining?'استكمال الملفات المتبقية':'اكتملت مراجعة الدفعة';
    $('att597Type').disabled=remaining>0;
    if(!remaining&&!b.released657){b.released657=true;b.files=[];if(b.nativePicker)w.schoolAppNavigate('schoolapp://attachment-bulk-clear597?id='+encodeURIComponent(b.id));}
    else if(pending)bulkStatus597('لم يتأكد الحفظ المحلي — محفوظ '+saved+'، متبقٍ '+remaining+'؛ أعد محاولة الحفظ ثم استكمل.');
    else if(b.pauseRequested)bulkStatus597('توقف مؤقتًا بعد تأكيد الحفظ المحلي؛ محفوظ '+saved+'، متبقٍ '+remaining+' — اضغط استكمال.');
  }
  async function bulkRun597(){
    if(!bulkLive597()||bulk597.previewing||!bulk597.completed||bulk597.running||activePending())throw Error('أكمل الحفظ السابق أو أعد اختيار الملفات.');
    const b=bulk597;if(b.administrationOnly700===undefined)b.administrationOnly700=$('att700Private')?.value!=='family';if($('att700Private'))$('att700Private').disabled=true;b.running=true;b.pauseRequested=false;b.controller=new AbortController();$('att597Run').disabled=true;$('att597Type').disabled=true;
    let group=[],groupChars=0;
    const eligible=b.items.filter(i=>!i.error);
    const progress=()=>bulkProgress657(b);
    const mark=(i,text)=>bulkMark657(b,i.index,text);
    const flush601=async()=>{
      if(!group.length)return;
      const batch=group;group=[];groupChars=0;
      if(b.stopped||!bulkLive597()||bulk597!==b)return;
      const authorize=()=>batch.every(({item})=>A().can(D(),U(),'add',{studentId:item.studentId}));
      const bulkReceipt=bulkReceipt657(b,batch);
      try{
        await commitMutation((db,user)=>{
          // Share one copy of the private file index for this synchronous
          // write only. The prior map remains intact for rollback.
          const stage={};
          return batch.map(({item,prepared})=>importFile(db,user,item,prepared,b.administrationOnly700,stage));
        },
          'استيراد مرفقات الطلاب جماعيًا',{key:b.id+':batch:'+batch.map(({item})=>item.index).join(','),kind:'bulk',studentId:batch[0].item.studentId,authorize,bulkReceipt657:bulkReceipt});
        bulkConfirm657(bulkReceipt);
      }catch(error){
        for(const {item} of batch)mark(item,error.message);
        if(activePending())throw error;
        // All pre-dispatch validation failures rolled back the batch. Preserve
        // the old one-file path for independent files rather than dropping good rows.
        for(const {item,prepared} of batch){
          if(b.stopped||!bulkLive597()||bulk597!==b)break;
          const singleReceipt=bulkReceipt657(b,[{item,prepared}]);
          try{
            await commitMutation((db,user)=>importFile(db,user,item,prepared,b.administrationOnly700),'استيراد مرفق الطالب جماعيًا',
              {key:b.id+':'+item.index,kind:'bulk',studentId:item.studentId,authorize:()=>A().can(D(),U(),'add',{studentId:item.studentId}),bulkReceipt657:singleReceipt});
            bulkConfirm657(singleReceipt);
          }catch(single){mark(item,single.message);if(activePending())throw single;if(!b.completed.has(item.index)){b.completed.add(item.index);b.totals.failed++;}}
        }
      }
    };
    try{
      for(const item of eligible){
        if(b.completed.has(item.index))continue;
        if(b.pauseRequested||b.stopped||bulk597!==b||!bulkLive597())break;
        try{
          if(!A().can(D(),U(),'add',{studentId:item.studentId}))throw Error('تغيرت صلاحية الطالب.');
          // bulkCreate597 repeats the identity and slot check inside the
          // commit, after compression and while the current draft is owned.
          mark(item,'جارٍ التجهيز');const out=await bulkRead597(b,item);
          if(!bulkLive597()||bulk597!==b||b.stopped)break;if(out.error)throw Error(out.error);
          const cfg=A().settings(D()),photo=b.typeId==='studentPhoto',mime=String(out.mime||out.file?.type||'');
          const image=/^image\/(jpeg|png|webp)$/.test(mime)||/\.(jpg|jpeg|png|webp)$/i.test(item.name);
          const limit=image?Math.min(cfg.maxFileBytes,photo?256*1024:1024*1024):cfg.maxFileBytes;
          const prepared=await compressImage(out,{...cfg,maxFileBytes:limit,compressImages:true,maxDimension:photo?800:1600,quality:photo ? .76 : .86,preferredMime:photo?'image/jpeg':undefined,signal:b.controller.signal});
          if(!bulkLive597()||bulk597!==b||b.stopped)break;
          // Bound the actual data URI characters retained in memory. Each
          // file keeps its independent audit, while up to four small files
          // share one durable local commit. Large files keep the old single path.
          const chars=String(prepared.data||'').length;
          if(group.length&&(group.length>=4||groupChars+chars>1024*1024))await flush601();
          if(b.stopped||!bulkLive597()||bulk597!==b)break;
          group.push({item,prepared});groupChars+=chars;mark(item,'جاهز للحفظ');
          if(group.length>=4||groupChars>=1024*1024)await flush601();
        }catch(error){mark(item,error.message);if(activePending()){bulkStatus597('توقف الاستيراد: لم يتأكد الحفظ المحلي. أعد محاولة الحفظ من ملف الطالب قبل متابعة الدفعة.');failure(error,b.expected);return;}if(!b.completed.has(item.index)){b.completed.add(item.index);b.totals.failed++;}}
        progress();
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(!b.stopped&&bulkLive597())await flush601();
      progress();
    }catch(error){bulkStatus597('توقف الاستيراد: '+error.message);failure(error,b.expected);}
    finally{if(bulk597===b){b.running=false;progress();}}
  }
  function bulkNativeAllowed597(id,index){return !!bulkLive597()&&bulk597.id===id&&!bulk597.stopped&&(index==null?!bulk597.running:bulk597.running&&bulk597.readIndex===index&&!!bulk597.resolve);}
  function form(studentId) {
    if (!A().can(D(), U(), 'add', { studentId })) return '';
    const setting = A().settings(D());
    return '<details class="settings-fold att292-upload"><summary><span>إضافة مرفق موثق</span><small>النوع والربط والحالة تحفظ مع الملف</small></summary><div class="settings-fold-body"><div class="cfg-grid"><label>نوع المرفق<select id="att292Type">' + typeOptions('birthCertificate') + '</select></label><label>تاريخ الانتهاء عند الحاجة<input id="att292Expiry" type="date"></label><label>ربط إضافي<select id="att292RelatedType"><option value="">مرتبط بالطالب فقط</option><option value="registration">طلب تسجيل</option><option value="dataRequest">طلب تعديل بيانات</option><option value="payment">دفعة بنكية</option><option value="invoice">فاتورة</option></select></label><label>معرف السجل المرتبط<input id="att292RelatedId" maxlength="80" placeholder="يطلب عند اختيار ربط إضافي"></label></div><div class="sw-toolbar"><button type="button" class="sw-primary" data-att292="pick" data-student="' + esc(studentId) + '">اختيار صورة أو PDF</button><input id="att292File" type="file" accept="' + esc(setting.allowedMimes.join(',')) + '" hidden></div><small>حد الملف ' + Math.round(setting.maxFileBytes / 1048576 * 10) / 10 + ' م.ب، وإجمالي الطالب ' + Math.round(setting.maxStudentBytes / 1048576 * 10) / 10 + ' م.ب. يفحص النظام الاسم والامتداد وMIME والتوقيع الفعلي، ويحفظ النسخ السابقة عند الاستبدال.</small></div></details>';
  }
  function rowActions(row, management) {
    let html = '<button type="button" data-att292="view" data-id="' + esc(row.id) + '">عرض</button>';
    if (management && row.current !== false) html += '<button type="button" data-att292="replace" data-id="' + esc(row.id) + '">استبدال مع حفظ السابق</button>';
    if (A().can(D(), U(), 'approve', row) && row.current !== false && !['approved', 'expired'].includes(A().effectiveStatus(row))) html += '<button type="button" data-att292="approve" data-id="' + esc(row.id) + '">اعتماد</button>';
    if (A().can(D(), U(), 'reject', row) && row.current !== false) html += '<button type="button" data-att292="needs_update" data-id="' + esc(row.id) + '">طلب تحديث</button><button type="button" data-att292="reject" data-id="' + esc(row.id) + '">رفض</button>';
    if (A().can(D(), U(), 'delete', row) && row.current !== false) html += '<button type="button" data-att292="delete" data-id="' + esc(row.id) + '">حذف بسبب</button>';
    return html;
  }
  const reviewPageSize = 50;
  let reviewSession = null;
  function reviewRows() {
    const db = D(), user = U(), year = db.settings?.academicYearId;
    const students = new Map((db.students || []).map(s => [String(s.id), s]));
    const classes = new Map((db.classes || []).map(c => [String(c.id), c]));
    return (db.studentAttachments292 || []).flatMap(row => {
      const student = students.get(String(row.studentId)), classroom = classes.get(String(row.classId || student?.classId));
      if (!student || row.deletedAt || row.active === false || row.current === false ||
          (year && row.yearId && String(row.yearId) !== String(year)) || !A().can(db, user, 'view', row)) return [];
      const approve = A().can(db, user, 'approve', row), reject = A().can(db, user, 'reject', row);
      if (!approve && !reject) return [];
      const status = A().effectiveStatus(row);
      return [{row, student, classroom, status, approve: approve && status !== 'approved' && !A().approvalExpired(row, new Date().toISOString()), reject: reject && status !== 'rejected',
        branch: String(classroom?.branchId || student.branchId || ''), grade: String(classroom?.gradeLevelId || classroom?.gradeOrder || ''), section: String(classroom?.id || '')}];
    });
  }
  function filteredReviews(rows, filters) {
    return rows.filter(item => Object.entries(filters).every(([key, value]) =>
      !value || String(key === 'type' ? item.row.typeId : item[key]) === value));
  }
  function renderReview(filtersChanged = false) {
    const panel = $('att292ReviewPanel'), session = reviewSession;
    if (!panel || !session || !current(session.context)) return;
    if (filtersChanged) { session.selected.clear(); session.page = 0; }
    const rows = reviewRows(), filtered = filteredReviews(rows, session.filters);
    session.page = Math.max(0, Math.min(session.page, Math.ceil(filtered.length / reviewPageSize) - 1));
    const visible = filtered.slice(session.page * reviewPageSize, (session.page + 1) * reviewPageSize);
    const branches = new Map([...(D().branches || []), ...(D().v12?.branches250 || [])].map(x => [String(x.id), x]));
    const grades = new Map((D().gradeLevels292 || []).map(x => [String(x.id), x]));
    const select = (key, caption, getValue, getLabel) => {
      const options = new Map(rows.map(item => [String(getValue(item) || ''), getLabel(item)]));
      return '<label>' + caption + '<select data-att292-filter="' + key + '"><option value="">الكل</option>' +
        [...options].filter(([id]) => id).map(([id, label]) => '<option value="' + esc(id) + '"' +
          (session.filters[key] === id ? ' selected' : '') + '>' + esc(label || id) + '</option>').join('') + '</select></label>';
    };
    const selected = filtered.filter(item => session.selected.has(String(item.row.id))).length;
    // Count only the rendered filter scope. A checkbox changes presentation,
    // not authorization; reviewBatch still resolves and authorizes live rows.
    session.filteredIds645 = new Set(filtered.map(item => String(item.row.id)));
    session.selectedCount645 = selected;
    panel.innerHTML = '<div class="cfg-grid">' +
      select('branch', 'الفرع', x => x.branch, x => branches.get(x.branch)?.name) +
      select('grade', 'الصف', x => x.grade, x => grades.get(x.grade)?.name || x.classroom?.gradeName) +
      select('section', 'الشعبة', x => x.section, x => x.classroom?.section || x.classroom?.name) +
      select('type', 'نوع الوثيقة', x => x.row.typeId, x => x.row.typeLabel) +
      select('status', 'الحالة', x => x.status, x => statusLabel(x.row)) +
      '</div><div class="toolbar"><button type="button" data-att292="review-select">تحديد كل النتائج</button>' +
      '<button type="button" data-att292="review-clear">مسح التحديد</button>' +
      '<button type="button" data-att292="review-approve">اعتماد المحدد</button>' +
      '<button type="button" data-att292="review-approve-all">اعتماد كل المؤهل ضمن التصفية</button>' +
      '<button type="button" data-att292="review-reject">رفض المحدد</button></div>' +
      '<p>النتائج: ' + filtered.length + ' · المحدد: <span id="att292SelectedCount645">' + selected + '</span></p>' +
      '<p id="att292ReviewStatus" role="status">' + esc(session.message || '') + '</p>' +
      (activePending() ? '<button type="button" data-att292="retry-save">إعادة محاولة الحفظ المحلي</button>' : '') +
      '<div class="table-wrap"><table class="table compact"><thead><tr><th>تحديد</th><th>الطالب</th><th>الوثيقة</th><th>الحالة</th><th>المعاينة</th></tr></thead><tbody>' +
      (visible.map(({row, student}) => '<tr><td><input type="checkbox" aria-label="تحديد الوثيقة" data-att292-select="' + esc(row.id) +
        '"' + (session.selected.has(String(row.id)) ? ' checked' : '') + '></td><td>' + esc(student.fullName || student.name) +
        '</td><td>' + esc(row.typeLabel || row.typeId) + '</td><td>' + esc(statusLabel(row)) +
        '</td><td><button type="button" data-att292="view" data-id="' + esc(row.id) + '">معاينة</button></td></tr>').join('') ||
        '<tr><td colspan="5">لا توجد وثائق مطابقة.</td></tr>') + '</tbody></table></div>' +
      '<div class="toolbar"><button type="button" data-att292="review-prev"' + (session.page === 0 ? ' disabled' : '') + '>السابق</button>' +
      '<button type="button" data-att292="review-next"' + ((session.page + 1) * reviewPageSize >= filtered.length ? ' disabled' : '') + '>التالي</button></div>';
  }
  async function reviewBatch(action) {
    const session = reviewSession;
    if (!session) throw Error('أعد فتح تبويب اعتماد الوثائق.');
    const expected = session.context;
    requireCurrent(expected);
    if (session.running || activePending() || bulk597?.running) throw Error('أكمل الحفظ الجاري أولًا.');
    const approve = action !== 'review-reject', all = action === 'review-approve-all';
    const decision = approve ? 'approved' : 'rejected', key = approve ? 'approve' : 'reject';
    const selection = filteredReviews(reviewRows(), session.filters).filter(x => all || session.selected.has(String(x.row.id)));
    const ids = [...new Set(selection.filter(x => x[key]).map(x => String(x.row.id)))];
    if (!ids.length) throw Error('لا توجد وثائق مؤهلة للعملية ضمن التحديد الحالي.');
    const reason = approve ? '' : String(w.prompt?.('اكتب سبب رفض الوثائق المحددة', '') || '').trim();
    if (!approve && (reason.length < 5 || reason.length > 2000)) throw Error('اكتب سببًا من 5 إلى 2000 حرف.');
    if (!w.confirm?.((approve ? 'اعتماد ' : 'رفض ') + ids.length + ' وثيقة مؤهلة؟')) return;
    session.running = true;
    let saved = 0;
    try {
      // Review transactions carry existing files through server replay. Limit
      // by both count and actual stored body length, not just document count.
      const reviewBodyBudget = 1024 * 1024;
      for (let start = 0; start < ids.length;) {
        requireCurrent(expected);
        const group = [];
        let bodyChars = 0;
        const lookup = A().reviewLookup645(D(), ids.slice(start, start + 15));
        while (start < ids.length && group.length < 15) {
          const row = lookup(ids[start]);
          const size = Math.max(String(row?.data || '').length, String(row?.dataUrl || '').length, Math.ceil(Number(row?.size || 0) / 3) * 4);
          if (group.length && bodyChars + size > reviewBodyBudget) break;
          group.push(ids[start++]);
          bodyChars += size;
          if (bodyChars >= reviewBodyBudget) break;
        }
        const authorize = () => {
          const data = D(), user = U(), live = A().reviewLookup645(data, group);
          return group.every(id => {
            const row = live(id);
            return row && !row.deletedAt && row.active !== false && row.current !== false &&
              A().can(data, user, 'view', row) && A().can(data, user, key, row);
          });
        };
        if (!authorize()) throw Error('تغيرت صلاحية إحدى الوثائق؛ راجع النتائج قبل المتابعة.');
        // Give native hosts a rendering opportunity before the synchronous local
        // validation, rather than appearing frozen while a batch is checked.
        if (w.__schoolDesktopHost === true || w.__schoolNativeHost === true) {
          session.message = 'جارٍ التحقق والحفظ المحلي — تم حفظ ' + saved + ' من ' + ids.length + ' وثيقة.';
          const progress = $('att292ReviewStatus'); if (progress) progress.textContent = session.message;
          await new Promise(resolve => setTimeout(resolve, 0));
          requireCurrent(expected);
          if (session !== reviewSession || !authorize()) throw Error('تغيرت جلسة المراجعة أو صلاحية الوثائق؛ أعد فتح التحديد.');
        }
        await commitMutation((db, user) => A().reviewMany645(db, user, group, decision, reason),
          'مراجعة جماعية لوثائق الطلاب', {key: JSON.stringify([decision, reason, group]), kind: 'bulk-review', reviewIds: group, authorize});
        requireCurrent(expected);
        for (const id of group) session.selected.delete(id);
        saved += group.length;
        session.message = 'تم تأكيد حفظ ' + saved + ' من ' + ids.length + ' وثيقة.';
        const status = $('att292ReviewStatus');
        if (status) status.textContent = session.message;
      }
    } catch (error) {
      session.message = 'تم تأكيد ' + saved + ' من ' + ids.length + ' وثيقة. توقف الحفظ: ' + String(error.message || error);
      throw error;
    } finally {
      session.running = false;
      if (current(expected) && session === reviewSession) renderReview();
    }
  }

  function renderTab(studentId) {
    const student = pupil(studentId), management = A().can(D(), U(), 'edit', { studentId }), list = currentAndHistory(studentId), missing = A().missingRequired(D(), studentId);
    const legacyCount = management ? A().stateRecords(D(), studentId).filter(row => String(row.id).startsWith('student:')).length : 0;
    const legacyImport = legacyCount ? '<div class="alert info">توجد ' + legacyCount + ' وثيقة سابقة يمكن إدراجها في سجل المرفقات مع الاحتفاظ بأصلها. <button type="button" data-att292="migrate" data-student="' + esc(studentId) + '">إدراج المرفقات السابقة</button></div>' : '';
    const pending = activePending(), pendingNotice = pending && pending.kind !== 'settings' ? '<div class="alert warn">يوجد تعديل مرفق لم يتأكد حفظه محليًا. <button type="button" data-att292="retry-save">إعادة محاولة الحفظ المحلي</button></div>' : '';
    const privateList=privateRows(D(),studentId);
    const localRows=privateList.map(row=>'<tr><td>'+esc(row.originalName)+'</td><td>محفوظ على هذا الجهاز</td><td>'+esc(row.version)+'</td><td>'+esc(row.uploadedAt.slice(0,10))+'</td><td>'+esc(row.uploadedByName)+'</td><td>'+esc(row.expirationDate||'—')+'</td><td><button type="button" data-att292="view" data-id="'+esc(row.id)+'">عرض</button></td></tr>').join('');
    const rows = localRows + list.map(row => '<tr data-att292-row="' + esc(row.id) + '"><td><b>' + esc(row.typeLabel || row.typeId) + '</b><small style="display:block">' + esc(row.originalName || row.fileName) + '</small>' + (row.current === false ? '<small class="muted" style="display:block">نسخة سابقة</small>' : '') + '</td><td><span class="badge ' + statusClass(A().effectiveStatus(row)) + '">' + esc(statusLabel(row)) + '</span>' + (row.reviewReason ? '<small style="display:block">' + esc(row.reviewReason) + '</small>' : '') + '</td><td>' + esc(row.version || 1) + '</td><td class="ltr">' + esc(String(row.uploadedAt || '').replace('T', ' ').slice(0, 16) || '—') + '</td><td>' + esc(row.uploadedByName || row.uploadedBy || '—') + '</td><td class="ltr">' + esc(row.expirationDate || '—') + '</td><td><div class="toolbar">' + rowActions(row, management) + '</div></td></tr>').join('');
    return '<div class="v11-profile-section" id="att292Root" data-student="' + esc(studentId) + '"><h3>المرفقات والوثائق — ' + esc(student.fullName || student.name) + '</h3>' + (['approve', 'reject'].some(action => A().can(D(), U(), action, {studentId})) ? '<nav class="toolbar" aria-label="أقسام المرفقات"><button type="button" data-att292="review-back">مرفقات الطالب</button><button type="button" data-att292="review-open">اعتماد الوثائق</button></nav>' : '') + '<section id="att292ReviewPanel" hidden></section><div id="att292StudentPanel"><p class="muted">المرفقات خاصة ولا تفتح إلا بعد التحقق من الحساب والصلاحية. الاستبدال لا يمسح النسخة السابقة.</p>' + (missing.length ? '<div class="alert warn">مرفقات مطلوبة غير مكتملة: ' + missing.map(type => esc(type.label)).join('، ') + '</div>' : '<div class="alert success">المرفقات الإلزامية موجودة أو قيد المراجعة.</div>') + legacyImport + pendingNotice + form(studentId) + (A().can(D(), U(), 'add', {studentId}) ? bulkHtml597() : '') + '<div class="table-wrap"><table class="table compact"><thead><tr><th>المرفق</th><th>الحالة</th><th>الإصدار</th><th>تاريخ الرفع</th><th>رفعه</th><th>الانتهاء</th><th>الإجراءات</th></tr></thead><tbody>' + (rows || '<tr><td colspan="7"><div class="empty">لا توجد مرفقات محفوظة.</div></td></tr>') + '</tbody></table></div></div><p id="att292Error" role="alert"></p></div>';
  }
  function refresh(studentId) { if (typeof w.v11OpenStudentProfile === 'function') w.v11OpenStudentProfile(studentId, 'documents'); else show(studentId); }
  function requestInput(studentId, replaceId) {
    const old = replaceId ? A().find(D(), replaceId) : null;
    return {
      studentId,
      typeId: old && old.typeId || $('att292Type') && $('att292Type').value || '',
      ownerType: old && old.ownerType || '', ownerId: old && old.ownerId || '',
      relatedType: old && old.relatedType || $('att292RelatedType') && $('att292RelatedType').value || '',
      relatedId: old && old.relatedId || $('att292RelatedId') && $('att292RelatedId').value.trim() || '',
      expirationDate: $('att292Expiry') && $('att292Expiry').value || old && old.expirationDate || '',
      reason: replaceId ? String(w.prompt && w.prompt('اكتب سبب استبدال المرفق مع حفظ النسخة السابقة:', '') || '').trim() : ''
    };
  }
  function begin(studentId, replaceId) {
    if (activePending()||bulk597?.running) throw Error('أكمل إعادة محاولة حفظ تعديل المرفق السابق أولاً.');
    if (request && !current(requestContext)) { request = null; requestContext = null; w.__schoolAttachmentRequest = null; }
    if (request) throw Error('جارٍ اختيار أو تجهيز مرفق. أكمل العملية الحالية أو ألغها أولاً.');
    const input = requestInput(studentId, replaceId);
    if (replaceId && input.reason.length < 5) throw Error('سبب الاستبدال مطلوب ويكون واضحًا.');
    const action = replaceId ? 'edit' : 'add', record = replaceId ? A().find(D(), replaceId) : { studentId };
    if (!A().can(D(), U(), action, record)) throw Error('ليست لديك صلاحية رفع أو استبدال المرفق.');
    const attachmentSettings = A().settings(D());
    requestContext = context();
    request = { id: 'ATT-PICK-' + Date.now(), studentId: String(studentId), replaceId: replaceId || '', userId: U().id, input, maxFileBytes: attachmentSettings.maxFileBytes, allowedMimes: attachmentSettings.allowedMimes, compressImages: attachmentSettings.compressImages };
    if (w.__schoolNativeHost) { w.__schoolAttachmentRequest = request; w.schoolAppNavigate('schoolapp://attachment-pick'); }
    else $('att292File').click();
  }
  async function compressImage(out, options) {
    const prepare = w.SchoolAttachmentCompression326;
    if (!prepare) throw Error('تعذر تجهيز خدمة ضغط المرفقات. أعد فتح الواجهة.');
    return out.file ? prepare.prepareFile(out.file, options) : prepare.prepareData(out, options);
  }
  async function picked(out) {
    if(String(out?.requestId||'').startsWith('BULK597-')){if(bulkNativeAllowed597(out.requestId,out.index))bulk597.resolve(out);return;}
    if (!request) return String(out?.requestId || '').startsWith('ATT-PICK-') ? undefined : legacy.picked?.(out);
    if (!current(requestContext) || out.requestId !== request.id || String(U().id) !== String(request.userId) || String(request.studentId) !== String(request.input.studentId)) return;
    const selection = request, expected = requestContext, database = D();
    if (selection.processing) return;
    selection.processing = true;
    try {
      if (out.error) throw Error(out.error); if (out.cancelled) return;
      out = await compressImage(out, { ...A().settings(database), onProgress: text => { if (request === selection && current(expected)) { const node = $('att292Error'); if (node) node.textContent = text; } } });
      requireCurrent(expected);
      if (request !== selection) throw Error('تغير طلب المرفق؛ اختر الملف من الحساب الحالي.');
      await commitMutation((db, user) => saveFile(db,user,selection.input,out,selection.replaceId), (selection.replaceId ? 'استبدال' : 'إضافة') + ' مرفق الطالب', { key: 'pick:' + selection.id, kind: 'file', appendOnly: !selection.replaceId, studentId: selection.studentId, authorize: () => A().can(D(), U(), selection.replaceId ? 'edit' : 'add', selection.replaceId ? A().find(D(), selection.replaceId) : { studentId: selection.studentId }) });
      requireCurrent(expected);
      w.toast && w.toast(selection.replaceId ? 'حُفظ الإصدار الجديد وبقيت النسخة السابقة.' : 'تم حفظ المرفق وحالته.'); refresh(selection.studentId);
    } catch (error) { failure(error, expected); }
    finally { if (request === selection) { request = null; requestContext = null; w.__schoolAttachmentRequest = null; } }
  }
  let fetchedFile701=null;
  async function view(id) {
    const row = readableFile(id); if (!row || row.deletedAt || !A().can(D(), U(), 'view', row)) throw Error('المرفق غير متاح لهذا الحساب.');
    let data=row.data||row.dataUrl;
    if(!data&&row.familyShared701===true){
      const session=context();data=await w.SchoolPortal.readFamilyFile701(row);requireCurrent(session);
      if(A().find(D(),id)!==row||!A().can(D(),U(),'view',row))throw Error('تغيرت صلاحية المرفق. حدّث صفحة الطالب.');
      fetchedFile701={row,data,session};
    }else fetchedFile701=null;
    if (!/^data:(image\/(png|jpeg|webp)|application\/pdf|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,[A-Za-z0-9+/=]+$/.test(data || '')) throw Error('بيانات المرفق غير صالحة.');
    if (w.__schoolNativeHost) { w.__schoolAttachmentOpen = { attachmentId: row.id, studentId: row.studentId, userId: U().id, name: row.fileName, mime: row.mime, data, maxFileBytes: Math.max(A().settings(D()).maxFileBytes, Number(row.size || 0)) }; w.schoolAppNavigate('schoolapp://attachment-open'); return; }
    const bytes = Uint8Array.from(atob(data.split(',')[1]), char => char.charCodeAt(0)), url = URL.createObjectURL(new Blob([bytes], { type: row.mime })); w.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function decide(id, decision) {
    const expected = context(), reason = decision === 'approved' ? '' : String(w.prompt && w.prompt(decision === 'rejected' ? 'اكتب سبب رفض المرفق:' : 'اكتب ما المطلوب تحديثه:', '') || '').trim();
    const row = await commitMutation((db, user) => A().review(db, user, id, decision, reason), 'مراجعة مرفق الطالب — ' + (A().STATUS_LABELS[decision] || decision), { key: JSON.stringify(['review', id, decision, reason]), kind: 'review', studentId: A().find(D(), id)?.studentId, authorize: () => A().can(D(), U(), decision === 'approved' ? 'approve' : 'reject', A().find(D(), id)) });
    requireCurrent(expected); refresh(row.studentId);
  }
  async function remove(id) {
    const expected = context(), reason = String(w.prompt && w.prompt('اكتب سبب الحذف. سيبقى أثر العملية في سجل التدقيق:', '') || '').trim();
    const row = await commitMutation((db, user) => A().remove(db, user, id, reason), 'حذف منطقي لمرفق الطالب بسبب موثق', { key: JSON.stringify(['delete', id, reason]), kind: 'delete', studentId: A().find(D(), id)?.studentId, authorize: () => A().can(D(), U(), 'delete', A().find(D(), id)) });
    requireCurrent(expected); refresh(row.studentId);
  }
  async function retrySave() {
    const pending = activePending(); if (!pending) throw Error('أعد فتح الملف؛ لا يوجد تعديل مرفق معلق لهذه الجلسة.');
    const expected = pending.context, studentId = pending.studentId;
    await persistPending(pending); requireCurrent(expected);
    w.toast && w.toast('تم تأكيد الحفظ المحلي للمرفق.');
    if(pending.bulkReceipt657){const b=pending.bulkReceipt657.session;bulkConfirm657(pending.bulkReceipt657);if(bulkLive597()&&bulk597===b){bulkProgress657(b);return;}}
    if (studentId) refresh(studentId);
    else if (pending.kind === 'bulk-review') renderReview();
  }
  function show(id) { const student = pupil(id); w.SchoolBack && w.SchoolBack.enter('studentFiles', id); w.setContent('الملف الطبي والمرفقات', '<section class="sw-page"><header class="sw-hero"><h2>' + esc(student.fullName || student.name) + '</h2></header><section class="sw-card"><h3>الملف الطبي</h3><p>الحساسية: ' + esc(student.allergies || 'غير مسجل') + '</p><p>أمراض مزمنة: ' + esc(student.chronicDiseases || 'غير مسجل') + '</p><p>' + esc(student.medicalNotes || '') + '</p></section><section class="sw-card">' + renderTab(id) + '</section></section>'); }

  function settingsHtml() {
    const config = A().settings(D()), mimeLabels = { 'image/jpeg': 'JPEG', 'image/png': 'PNG', 'image/webp': 'WebP', 'application/pdf': 'PDF', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'Word DOCX' };
    const typeRows = config.types.map(type => typeRow(type)).join('');
    return transferSettings()+'<h3>حماية وتخزين المرفقات</h3><div class="cfg-grid"><label>الحد الأقصى للملف (م.ب)<input id="cfg_attMaxFile" type="number" min="0.25" max="10" step="0.25" value="' + esc(config.maxFileBytes / 1048576) + '"></label><label>إجمالي مرفقات الطالب (م.ب)<input id="cfg_attMaxStudent" type="number" min="1" max="100" step="1" value="' + esc(config.maxStudentBytes / 1048576) + '"></label></div><fieldset><legend>أنواع الملفات المسموحة</legend>' + Object.entries(mimeLabels).map(([mime, label]) => '<label class="cfg-check"><input type="checkbox" data-att292-mime="' + esc(mime) + '" ' + (config.allowedMimes.includes(mime) ? 'checked' : '') + '> ' + label + '</label>').join('') + '</fieldset><label class="cfg-check"><input id="cfg_attCompress" type="checkbox" ' + (config.compressImages ? 'checked' : '') + '> ضغط الصور الكبيرة قبل الحفظ</label><p class="sw-muted">في التطبيق المثبت تُحفظ الملفات في مجلد مرفقات بجوار قاعدة المدرسة، وتُربط بسجلات الطلاب دون تكرار الملف المطابق. تشملها النسخة الاحتياطية الرسمية، وتبقى النسخ السابقة محفوظة عند الاستبدال.</p><h3>أنواع المرفقات ومتطلباتها</h3><div class="table-wrap"><table class="table compact"><thead><tr><th>الرمز</th><th>الاسم</th><th>المالك</th><th>إلزامي</th><th>انتهاء</th><th>مراجعة</th><th>مهم</th><th>متعدد</th><th>فعال</th></tr></thead><tbody id="att292TypeSettings">' + typeRows + '</tbody></table></div><button type="button" data-att292="add-type">إضافة نوع مرفق</button>';
  }
  function typeRow(type) {
    return '<tr data-att292-type><td><input data-att292-field="id" maxlength="50" value="' + esc(type.id) + '"></td><td><input data-att292-field="label" maxlength="80" value="' + esc(type.label) + '"></td><td><select data-att292-field="ownerType"><option value="student" ' + (type.ownerType !== 'guardian' ? 'selected' : '') + '>الطالب</option><option value="guardian" ' + (type.ownerType === 'guardian' ? 'selected' : '') + '>ولي الأمر</option></select></td>' + ['required', 'expires', 'requiresReview', 'critical', 'multiple', 'active'].map(field => '<td><input type="checkbox" data-att292-field="' + field + '" ' + (type[field] !== false && (field === 'active' || type[field] === true) ? 'checked' : '') + '></td>').join('') + '</tr>';
  }
  async function saveSettings() {
    const expected = context();
    const input = { maxFileBytes: Math.round(Number($('cfg_attMaxFile').value) * 1048576), maxStudentBytes: Math.round(Number($('cfg_attMaxStudent').value) * 1048576), compressImages: $('cfg_attCompress').checked, allowedMimes: Array.from(d.querySelectorAll('[data-att292-mime]:checked'), node => node.dataset.att292Mime), types: Array.from(d.querySelectorAll('[data-att292-type]'), row => { const value = field => row.querySelector('[data-att292-field="' + field + '"]'); return { id: value('id').value.trim(), label: value('label').value.trim(), ownerType: value('ownerType').value, required: value('required').checked, expires: value('expires').checked, requiresReview: value('requiresReview').checked, critical: value('critical').checked, multiple: value('multiple').checked, active: value('active').checked }; }) };
    if($('cfg_attTransfer748'))input.transferPolicy748=$('cfg_attTransfer748').value;
    const key = 'settings:' + JSON.stringify(input), pending = activePending();
    if (pending && pending.kind === 'settings' && pending.key !== key) {
      await persistPending(pending); requireCurrent(expected);
    }
    await commitMutation((db, user) => A().saveSettings(db, user, input), 'حفظ إعدادات المرفقات والملفات', { key, kind: 'settings' });
    requireCurrent(expected); return true;
  }

  d.addEventListener('change', event => {
    const target = event.target;
    if (target.dataset?.att292Filter || target.dataset?.att292Select) {
      const session = reviewSession;
      if (!session || session.running || !current(session.context)) return;
      if (target.dataset.att292Filter) {
        session.filters[target.dataset.att292Filter] = target.value;
        renderReview(true);
      } else {
        const id = String(target.dataset.att292Select);
        if (!session.filteredIds645?.has(id)) return;
        const was = session.selected.has(id);
        if (target.checked) session.selected.add(id);
        else session.selected.delete(id);
        if (was !== session.selected.has(id)) session.selectedCount645 += target.checked ? 1 : -1;
        const count = $('att292SelectedCount645'); if (count) count.textContent = String(session.selectedCount645);
      }
      return;
    }
    if(event.target.id==='att597Type'){if(bulk597?.running){event.target.value=bulk597.typeId;return;}bulkClear597();$('att597Run').disabled=true;$('att597Rows').innerHTML='';$('att597Status').textContent='أعد اختيار الملفات للنوع الجديد.';return;}
    if(event.target.id==='att597Files'){if(bulkLive597())bulkPreview597(bulk597.id,Array.from(event.target.files||[]));event.target.value='';return;}
    if (event.target.id !== 'att292File') return; const file = event.target.files && event.target.files[0]; if (!file || !request) return;
    const token = request.id; picked({ requestId: token, file }); event.target.value = '';
  });
  d.addEventListener('cancel', event => { if (event.target.id === 'att292File' && request && !request.processing) { request = null; requestContext = null; w.__schoolAttachmentRequest = null; } });
  d.addEventListener('click', async event => {
    const button = event.target.closest && event.target.closest('[data-att292]'); if (!button) return; event.preventDefault(); if (button.disabled) return;
    const expected = context(); button.disabled = true;
    try {
      const action = button.dataset.att292;
      if (action === 'release-files') { await releaseSelected(expected); } else if (action === 'review-open') {
        if (reviewSession?.running) return;
        reviewSession = {context: expected, selected: new Set(), filters: {}, page: 0, running: false};
        $('att292StudentPanel').hidden = true;
        $('att292ReviewPanel').hidden = false;
        renderReview();
      } else if (action === 'review-back') {
        if (reviewSession?.running) return;
        $('att292ReviewPanel').hidden = true;
        $('att292StudentPanel').hidden = false;
        reviewSession = null;
      } else if (['review-approve', 'review-approve-all', 'review-reject'].includes(action)) {
        await reviewBatch(action);
      } else if (action.startsWith('review-')) {
        const session = reviewSession;
        if (!session || session.running || !current(session.context)) return;
        if (action === 'review-select') for (const {row} of filteredReviews(reviewRows(), session.filters)) session.selected.add(String(row.id));
        if (action === 'review-clear') session.selected.clear();
        if (action === 'review-prev') session.page--;
        if (action === 'review-next') session.page++;
        renderReview();
      } else if (action === 'bulk-pick') bulkBegin597();
      else if(action==='bulk-run') await bulkRun597();
      else if(action==='bulk-stop'){if(bulk597?.running){bulk597.pauseRequested=true;bulkStatus597('جارٍ إكمال المجموعة المحلية الحالية قبل الإيقاف المؤقت.');}}else if(action==='bulk-cancel'){if(bulk597?.running)throw Error('أوقف الدفعة وانتظر تأكيد الحفظ أولًا.');bulkClear597();$('att597Run').disabled=true;}
      else if (action === 'pick') begin(button.dataset.student, '');
      else if (action === 'replace') { const row = A().find(D(), button.dataset.id); begin(row.studentId, row.id); }
      else if (action === 'view') await view(button.dataset.id);
      else if (action === 'approve') await decide(button.dataset.id, 'approved');
      else if (action === 'reject') await decide(button.dataset.id, 'rejected');
      else if (action === 'needs_update') await decide(button.dataset.id, 'needs_update');
      else if (action === 'delete') await remove(button.dataset.id);
      else if (action === 'migrate') await migrate(button.dataset.student);
      else if (action === 'retry-save') await retrySave();
      else if (action === 'add-type') $('att292TypeSettings').insertAdjacentHTML('beforeend', typeRow({ id: 'custom' + Date.now().toString(36), label: 'نوع جديد', ownerType: 'student', requiresReview: true, active: true }));
    } catch (error) { failure(error, expected); }
    finally { if(button.dataset.att292==='bulk-run'&&bulkLive597()&&bulk597.completed){bulkProgress657(bulk597);}else button.disabled = false; }
  });

  const requestJobs=new Map();
  const approvedRequest=r=>r?.targetType==='student'&&['معتمد','موافق','مقبول','approved'].includes(r.status)&&Array.isArray(r.attachments)&&r.attachments.length>0;
  const proofType=a=>['studentPhoto','birthCertificate','guardianId'].includes(a.kind)?a.kind:'other';
  function requestFileState(db,r,a){
    const studentId=r.targetId||r.studentId,typeId=proofType(a),marker='-'+a.proofId.toLowerCase()+'.';
    const files=(db.studentAttachments292||[]).filter(row=>String(row.studentId)===String(studentId)&&row.typeId===typeId);
    const filed=files.find(row=>String(row.originalName||'').toLowerCase().includes(marker));
    return {studentId,typeId,files,filed};
  }
  function needsRequestDocuments(r){
    if(!approvedRequest(r))return false;
    return r.attachments.some(a=>{const row=requestFileState(D(),r,a).filed;return !row||row.current!==false&&!row.deletedAt&&row.status==='pending_review';});
  }
  async function fileApprovedRequest(id){
    const ctx=context(),key=JSON.stringify([ctx.scope,String(id)]);
    if(requestJobs.has(key))return requestJobs.get(key);
    const job=(async()=>{
      const db=ctx.db,user=ctx.user,request=()=>(db.v12?.dataChangeRequests||[]).find(r=>String(r.id)===String(id));
      function checked(a){
        requireCurrent(ctx);const r=request();if(!approvedRequest(r)||!r.attachments.some(x=>x.kind===a.kind&&x.proofId===a.proofId))throw Error('لا يوجد قرار اعتماد لهذا المرفق.');
        const state=requestFileState(db,r,a),student=pupil(state.studentId);
        if(!student.portalDocuments313?.some(x=>x.kind===a.kind&&x.proofId===a.proofId))throw Error('لم يصل أثر الموافقة إلى سجل الطالب.');
        return {...state,r,student};
      }
      if(!approvedRequest(request()))throw Error('الطلب غير معتمد.');
      if(needsRequestDocuments(request())&&w.__schoolNativeHost){
        saveReady();
        if(await w.SchoolOfflineData.committed()===false)throw Error('أكد حفظ قرار الإدارة على الجهاز ثم استكمل مرفقاته.');
        requireCurrent(ctx);
      }
      for(const a of request().attachments){
        let state=checked(a),row=state.filed;
        const changeKey='request-proof:'+state.studentId+':'+a.kind+':'+a.proofId,reviewKey=changeKey+':review';
        if(activePending()?.key===changeKey||activePending()?.key===reviewKey){await persistPending(activePending());state=checked(a);row=state.filed;}
        if(!row){
          const {data,mimeType,size}=await w.SchoolWorkflow.readRequestProof(state.r,a.proofId);state=checked(a);row=state.filed;
          if(a.kind==='studentPhoto'&&!mimeType.startsWith('image/'))throw Error('صورة الطالب يجب أن تكون ملف صورة.');
          if(!row){
            const currentFiles=state.files.filter(x=>x.current!==false&&!x.deletedAt&&(state.typeId!=='guardianId'||String(x.ownerId)===String(state.student.guardianId||state.student.parentId)));
            const old=state.typeId==='other'?null:currentFiles[0],stamp=state.r.decidedAt||state.r.appliedAt;
            if(old&&(currentFiles.length>1||!Number.isFinite(Date.parse(stamp))||Date.parse(old.uploadedAt)>Date.parse(stamp)))throw Error('يوجد مستند أحدث أو أكثر من نسخة حالية. راجع ملف الطالب قبل الاستبدال.');
            const label=String(a.name||a.kind).replace(/\.[^.]+$/,'').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,60)||a.kind;
            const name=label+'-'+a.proofId.toLowerCase()+'.'+({'image/png':'png','image/jpeg':'jpg','application/pdf':'pdf'})[mimeType];
            const input={studentId:state.studentId,typeId:state.typeId,yearId:state.r.yearId||db.settings?.academicYearId,reason:'اعتماد مرفق طلب تعديل بيانات الطالب '+id};
            if(state.typeId==='other')Object.assign(input,{relatedType:'dataRequest',relatedId:id,slot:a.proofId});
            const file={name,mime:mimeType,data,size};
            row=await commitMutation(()=>old?A().replace(db,user,old.id,{...input,expirationDate:old.expirationDate},file,stamp):A().create(db,user,input,file,stamp),'حفظ مرفق طلب تعديل البيانات في ملف الطالب',{key:changeKey,kind:'file',studentId:state.studentId,authorize:()=>current(ctx)&&A().can(db,user,old?'edit':'add',old||{studentId:state.studentId})});
          }
        }
        checked(a);
        if(row&&!row.deletedAt&&row.current!==false&&row.status==='pending_review'){
          await commitMutation(()=>A().review(db,user,row.id,'approved','اعتماد وثيقة طلب الطالب '+id),'اعتماد مرفق طلب الطالب',{key:reviewKey,kind:'review',studentId:state.studentId,authorize:()=>current(ctx)&&A().can(db,user,'approve',row)});
        }else if(row?.status==='rejected')throw Error('الوثيقة مرفوضة في سجل المرفقات. راجع قرار المراجعة.');
      }
    })();
    requestJobs.set(key,job);try{return await job;}finally{requestJobs.delete(key);}
  }

  w.SchoolStudentFiles = Object.assign({}, legacy, {
    attachmentBatchActive: () => releasing===D() || !!(bulk597?.running && bulkLive597() && !bulk597.stopped),
    show, renderTab, picked, settingsHtml, saveSettings, fileApprovedRequest, needsRequestDocuments, openAttachment: view, bulkPreview597, bulkNativeAllowed597,
    canPick: () => { try { if (!request) return !!legacy.canPick?.(); if (!current(requestContext) || String(request.userId) !== String(U().id)) return false; const row = request.replaceId ? A().find(D(), request.replaceId) : { studentId: request.studentId }; return !!row && A().can(D(), U(), request.replaceId ? 'edit' : 'add', row); } catch (_) { return false; } },
    canOpen: () => { try { const opened = w.__schoolAttachmentOpen; if (opened && !opened.attachmentId) return !!legacy.canOpen?.(); const row = opened && readableFile(opened.attachmentId); return !!row && !row.deletedAt && A().can(D(), U(), 'view', row) && ((row.data || row.dataUrl) === opened.data || fetchedFile701?.row===row&&fetchedFile701.data===opened.data&&current(fetchedFile701.session)); } catch (_) { return false; } }
  });
})(window, document);

