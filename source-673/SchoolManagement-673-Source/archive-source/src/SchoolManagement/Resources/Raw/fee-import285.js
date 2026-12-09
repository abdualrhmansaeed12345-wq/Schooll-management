(function (w, d) {
  'use strict';
const copyTransaction725=value=>w.SchoolLazyMedia723?.enabled()?w.SchoolLazyMedia723.cloneJson(value):JSON.parse(JSON.stringify(value));
  const $ = id => d.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean = value => String(value ?? '').trim().replace(/[أإآ]/g, 'ا').replace(/\s+/g, ' ').toLowerCase();
  const digits = value => String(value ?? '').replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776));
  let preview = null, sourceDb = null, sourceUser = null, sourceYear = null, busy = false;

  function permitted() {
    if (!w.db || !w.currentUser || !w.SchoolErpCore) throw Error('سجل الدخول إلى مساحة المدرسة أولاً.');
    w.SchoolErpCore.requireRight(w.db, w.currentUser, 'finance', 'configure');
    w.SchoolFeeSettings292?.init?.(w.db);
    w.SchoolFeeSettings292?.assertOpen?.(w.db, w.db.settings?.academicYearId);
  }
  function status(message) { if ($('feeImportStatus')) $('feeImportStatus').textContent = message; }
  function show() {
    permitted(); preview = null; sourceDb = w.db; sourceUser = w.currentUser; sourceYear = w.db.settings?.academicYearId;
    w.setContent('استيراد تعريفات الرسوم', '<section class="sw-page" id="feeImport285" dir="rtl"><header class="sw-hero"><h2>استيراد تعريفات الرسوم</h2></header><section class="sw-card"><p>الأعمدة: الصف، الفصل الدراسي، اسم تعريف الرسم، المبلغ الافتراضي. يُطبق الاستيراد على السنة الحالية بعد المعاينة.</p><div class="sw-toolbar"><button type="button" data-fi="pick">اختيار ملف Excel أو CSV</button><button type="button" data-fi="back">العودة إلى تعريفات الرسوم</button></div><input id="feeImportFile" type="file" accept=".xlsx,.csv" hidden><label>التعريف الموجود<select id="feeImportDuplicate"><option value="skip">تجاهله</option><option value="update">تحديث مبلغه</option></select></label><p id="feeImportStatus" role="status">اختر الملف أولاً.</p></section><section id="feeImportPreview" class="sw-card"></section><div class="sw-toolbar"><button id="feeImportCommit" type="button" data-fi="commit" class="sw-primary" disabled>اعتماد وحفظ تعريفات الرسوم</button></div></section>');
    $('feeImportFile').onchange = async event => { const file = event.target.files?.[0]; if (!file) return; try { if (!/\.csv$/i.test(file.name)) throw Error('في المتصفح اختر CSV؛ داخل تطبيق Windows أو Android يمكنك اختيار XLSX.'); const objects = w.schoolV6ParseCsv(await file.text()); receive({fileName:file.name,sheets:[{name:'CSV',rows:[Object.keys(objects[0] || {}),...objects.map(Object.values)]}]}); } catch (error) { status(error.message); } };
    $('feeImportDuplicate').onchange = () => { if (preview) prepare(preview.payload); };
  }
  function parseRow(headers, cells, sheetName, classes) {
    const data = Object.fromEntries(headers.map((h, i) => [clean(h), cells[i] ?? '']));
    const get = (...keys) => { for (const key of keys) if (data[clean(key)] !== undefined) return String(data[clean(key)]).trim(); return ''; };
    const classText = get('الصف', 'اسم الصف', 'النطاق', 'الفصل', 'class', 'grade') || sheetName;
    const cls = classes.find(c => String(c.id) === classText || clean(c.name) === clean(classText));
    const name = get('اسم تعريف الرسم', 'اسم الرسم', 'البند', 'الرسم', 'name');
    const term = get('الفصل الدراسي', 'الفترة', 'term') || 'السنة كاملة';
    const amountText = digits(get('المبلغ الافتراضي', 'المبلغ', 'amount')).replace(/,/g, '').trim();
    const amount = Number(amountText);
    const error = !cls ? 'الصف غير موجود' : !name ? 'اسم الرسم فارغ' : !['الفصل الأول','الفصل الثاني','السنة كاملة'].includes(term) ? 'الفصل الدراسي غير صحيح' : !amountText || !Number.isFinite(amount) || amount < 0 ? 'المبلغ غير صحيح' : '';
    return {classId:cls?.id, className:cls?.name || classText, name, term, amount, error};
  }
  function prepare(payload) {
    permitted(); if (w.db !== sourceDb || w.currentUser !== sourceUser || w.db.settings?.academicYearId !== sourceYear) throw Error('تغيرت مساحة العمل أو السنة؛ أعد فتح الاستيراد.');
    const classes = (w.db.classes || []).filter(c => c.active !== false && !c.deletedAt);
    const staged = [], seen = new Set();
    for (const sheet of payload.sheets || []) {
      const rows = sheet.rows || []; if (!rows.length) continue;
      const headers = rows[0].map(String);
      for (const cells of rows.slice(1)) {
        if (!cells.some(v => String(v ?? '').trim())) continue;
        const row = parseRow(headers, cells, sheet.name, classes);
        const key = [row.classId, row.term, clean(row.name)].join('|');
        if (!row.error && seen.has(key)) row.error = 'تعريف مكرر داخل الملف';
        seen.add(key); staged.push(row);
      }
    }
    if (!staged.length) throw Error('لم أجد تعريفات رسوم في الملف. راجع أسماء الأعمدة.');
    const existing = w.db.feePlans || [], mode = $('feeImportDuplicate')?.value || 'skip';
    const actions = staged.map(row => {
      if (row.error) return {...row, action:'خطأ'};
      const found = existing.find(x => x.active !== false && String(x.yearId || '') === String(sourceYear || '') && String(x.classId) === String(row.classId) && clean(x.term || 'الفصل الأول') === clean(row.term) && clean(x.name) === clean(row.name));
      return {...row, existingId:found?.id, action:found ? (mode === 'update' ? 'تحديث' : 'تجاهل المكرر') : 'إضافة'};
    });
    preview = {payload, actions, mode};
    $('feeImportPreview').innerHTML = '<h3>معاينة ' + actions.length + ' تعريف</h3><div class="sg-scroll"><table class="sg-table"><thead><tr><th>الصف</th><th>الفصل الدراسي</th><th>الرسم</th><th>المبلغ</th><th>الإجراء</th></tr></thead><tbody>' + actions.slice(0,40).map(x => '<tr><td>'+esc(x.className)+'</td><td>'+esc(x.term)+'</td><td>'+esc(x.name)+'</td><td>'+esc(x.amount)+'</td><td>'+esc(x.error || x.action)+'</td></tr>').join('') + '</tbody></table></div>' + (actions.length > 40 ? '<p>تظهر أول 40 صفاً فقط في المعاينة؛ تُفحص جميع الصفوف قبل الحفظ.</p>' : '');
    const invalid = actions.filter(x => x.error).length, changed = actions.filter(x => ['إضافة','تحديث'].includes(x.action)).length;
    status(invalid ? 'يوجد ' + invalid + ' صف يحتاج تصحيحاً؛ لم تُحفظ أي بيانات.' : 'جاهز: ' + changed + ' إضافة أو تحديث، و' + (actions.length - changed) + ' مكرر متجاهل.');
    $('feeImportCommit').disabled = !!invalid || !changed;
  }
  function receive(payload) {
    if (!$('feeImport285')) return;
    try { prepare(payload); } catch (error) { preview = null; status(error.message); if ($('feeImportCommit')) $('feeImportCommit').disabled = true; }
  }
  async function commit() {
    if (busy || !preview || !$('feeImport285')) return;
    permitted(); if (w.db !== sourceDb || w.currentUser !== sourceUser || w.db.settings?.academicYearId !== sourceYear) throw Error('تغيرت مساحة العمل أو السنة؛ أعد المعاينة.');
    if (preview.actions.some(x => x.error)) throw Error('صحح الصفوف غير الصالحة قبل الحفظ.');
    busy = true; $('feeImportCommit').disabled = true;
    const previous = w.db.feePlans, previousAudit=copyTransaction725(w.db.v12?.feeSettingsAudit292||[]), previousLedger=copyTransaction725(w.db.v12?.operationLedger||[]), next = (previous || []).map(x => ({...x}));
    try {
      let added = 0, updated = 0;
      const feeCore=w.SchoolFeeSettings292;
      if(!feeCore)throw Error('خدمة إعدادات الرسوم غير متاحة؛ أعد فتح الشاشة.');
      for (const row of preview.actions) {
        const cls=(w.db.classes||[]).find(x=>String(x.id)===String(row.classId)),type=feeCore?.inferType?.(row.name)||'tuition';
        if (row.action === 'إضافة') { const created={id:'FEE-'+crypto.randomUUID(),classId:row.classId,term:row.term,name:row.name,amount:row.amount,yearId:sourceYear,branchId:cls?.branchId||'',schoolType:feeCore?.schoolType?.(w.db)||'all',feeType:type,serviceCode:type,dueDate:(w.db.years||[]).find(x=>String(x.id)===String(sourceYear))?.end||'',minimumPayment:0,revenueAccountId:feeCore?.defaultRevenue?.(type)||'4101-FEES',collectionAccountId:'',allowDiscount:type!=='penalty',configurationVersion:1,active:true,createdAt:new Date().toISOString(),createdBy:sourceUser.id};next.push(created);feeCore?.audit?.(w.db,sourceUser,'importCreate','feePlans',null,created);added++; }
        if (row.action === 'تحديث') { const found = next.find(x => String(x.id) === String(row.existingId)); if (!found) throw Error('تغير تعريف موجود؛ أعد المعاينة.'); const before={...found};Object.assign(found,{amount:row.amount,configurationVersion:Number(found.configurationVersion||0)+1,updatedAt:new Date().toISOString(),updatedBy:sourceUser.id});feeCore?.audit?.(w.db,sourceUser,'importUpdate','feePlans',before,found);updated++; }
      }
      w.db.feePlans = next;
      if (w.saveDb('استيراد تعريفات الرسوم: '+added+' إضافة و'+updated+' تحديث') === false) throw Error('تعذر حفظ التعريفات على الجهاز؛ راجع مساحة التخزين.');
      w.SchoolOfficeSync?.saved(); preview = null; status('حُفظت '+added+' تعريفات جديدة وحُدثت '+updated+' تعريفات. ستُزامن عند الاتصال.');
    } catch (error) { w.db.feePlans = previous;w.db.v12=w.db.v12||{};w.db.v12.feeSettingsAudit292=previousAudit;w.db.v12.operationLedger=previousLedger;throw error; }
    finally { busy = false; }
  }
  d.addEventListener('click', event => { const button = event.target.closest('[data-fi]'); if (!button) return; event.preventDefault(); const action = button.dataset.fi; if (action === 'back') return w.SchoolErp.show('fees'); if (action === 'pick') { if (w.__schoolNativeHost) { status('اختر ملف الرسوم من الجهاز…'); w.schoolAppNavigate('schoolapp://pick-workbook?kind=fees'); } else $('feeImportFile').click(); } if (action === 'commit') commit().catch(error => { status(error.message); $('feeImportCommit').disabled = false; }); });
  const oldReceive = w.v133OnNativeWorkbook;
  w.v133OnNativeWorkbook = function(kind, payload) { if (kind === 'fees') return receive(payload); return oldReceive?.apply(this, arguments); };
  const oldStatus = w.v134NativeWorkbookStatus;
  w.v134NativeWorkbookStatus = function(kind, state, message) { if (kind === 'fees') { if ($('feeImport285')) status(message); return; } return oldStatus?.apply(this, arguments); };
  w.SchoolFeeImport285 = {show, receive, prepare, commit, parseRow};
})(window, document);
