/* Device presentation preference; never goes into the school's records or outbox. */
(function (w, d) {
  'use strict';
  const key = 'school.interface.language742';
  // Capture these before entry-bootstrap namespaces school data by account.
  const storageGet = w.Storage?.prototype.getItem, storageSet = w.Storage?.prototype.setItem;
  let saved;
  try { saved = storageGet.call(w.localStorage, key); } catch (_) {}
  let language = (w.__schoolUiLanguage742 || saved) === 'en' ? 'en' : 'ar';
  const phrases = /[\u0621-\u063a\u0640-\u065f\u0670\u0671]+(?:[ \t\xa0]+[\u0621-\u063a\u0640-\u065f\u0670\u0671]+)*/g;
  const skip = 'script,style,template,noscript,textarea,input,pre,code,math,school-ui-label,[translate="no"],[contenteditable]:not([contenteditable="false"]),[data-school-guide742]';
  const personal = '#schoolPortal .sp-brand strong,#schoolPortal .sp-brand small,#spLoginUsername,#spLoginPassword,#drawerUser,#headerContext,[data-record-name],[data-student-name],[data-person-name]';
  const enumHeading = /^(الحالة|حالة السداد|حالة الرصد|حالة الطلب|الجنس|نوع العملية|نوع السند|الحضور|حالة الحضور|النتيجة|نوع الفاتورة|التصنيف|حالة السجل|نوع الحركة)$/;
  const namedSelect = /(student|guardian|parent|staff|employee|teacher|driver|tailor|supplier|vendor|branch|account|school|bank|person|user|subject|item|warehouse|class|bus|route|year)/i;
  const originals = new WeakMap(), chartSources = new WeakMap();
  const monthNames = {'يناير':'January','فبراير':'February','مارس':'March','أبريل':'April','مايو':'May','يونيو':'June','يوليو':'July','أغسطس':'August','سبتمبر':'September','أكتوبر':'October','نوفمبر':'November','ديسمبر':'December'};
  const captions = {...monthNames,
    'قسم المخزون':'Inventory section','قسم الزي':'Uniform section','قسم المواصلات':'Transport section',
    'أقسام مركز المخزون':'Inventory sections','أقسام إدارة المواصلات':'Transport sections',
    'التجهيز':'Setup','التشغيل':'Operations','الحسابات والتقارير':'Accounts and reports',
    'تجهيز النقل':'Transport setup','الاشتراكات والرحلات':'Subscriptions and trips',
    'اشتراك طالب':'Student subscription','اشتراك موظف':'Staff subscription','رحلة اليوم':"Today's trip",
    'المركبات والمسارات والمحطات':'Vehicles, routes and stops','لوحة النقل':'Transport overview',

    'جارٍ التحقق من التفعيل':'Checking activation','تحقق من وقت الجهاز':'Check the device clock',
    'انتهت حصة الترخيص':'License allowance used up','يلزم التحقق من التفعيل':'Activation verification required',
    'اختر الشعبة أولاً':'Select a section first','اختر تعريف الرسوم':'Select a fee definition',
    'رسوم الزي المدرسي — تعريف جديد':'School uniform fee — new definition',
    'يوجد أكثر من رسم زي فعال لهذه الشعبة؛ راجع التعريفات المكررة في إعدادات الرسوم.':'Multiple active uniform fees exist for this section. Review them in fee settings.',
    'تعريف الرسوم مرتبط بسياسة زي أخرى. راجع السياسة قبل التغيير.':'This fee is linked to another uniform policy. Review the policy before changing it.',
    'تعذر فتح دليل الأصناف. أعد فتح الشاشة.':'Could not open the item catalog. Reopen this screen.',
    'جارٍ التحقق من التفعيل على الجهاز. أعد الحفظ بعد اكتمال التحقق.':'Checking activation on this device. Save again when verification finishes.', 'دليل مدير النظام والمدرسة':'System and school administrator guide','فك ارتباط جهاز':'Unlink device','حسابات الإدارة':'Administrative accounts','جاهزون للتحقق':'Ready for verification','حساب مؤهل':'Eligible account','فك ارتباط الجهاز':'Unlink device','فك الجهاز':'Unlink device','فك الارتباط':'Unlink device','الحسابات الإدارية':'Administrative accounts','مستخدم نشط':'Active user','حساب نشط':'Active account','إضافة سريعة':'Quick add','إدارة الإضافات السريعة':'Manage shortcuts',
    'للمدرسة على الأطراف':'Amount owed to the school','على المدرسة للأطراف':'Amount the school owes',
    'ذمم موجبة بحسب الطرف':'Receivables by counterparty','كما في نهاية الفترة':'at period end',
    'صافي حساب ذمم الطلاب':'Net student receivables','صافي حساب ذمم الموردين':'Net supplier payables',
    'الرصيد السالب دائن للطلاب':'A negative balance is a credit owed to students',
    'الرصيد السالب مدين على الموردين':'A negative balance is a debit due from suppliers',
    'رصيد الصناديق':'Cash on hand','رصيد البنوك':'Bank balances','صافي الحركة النقدية للفترة':'Net cash movement for the period',
    'إيرادات الفترة المرحلة':'Posted revenue for the period','مصروفات الفترة المرحلة':'Posted expenses for the period',
    'المخزون الدفتري':'Inventory book value','رصيد دفتري تراكمي':'Cumulative book balance',
    'لا توجد قيود مرحلة في هذا النطاق':'No posted entries in this scope','مرحباً':'Welcome','مرحبًا':'Welcome','مرحبا':'Welcome','مرحبا بك':'Welcome','كل الفروع المسموحة':'All permitted branches','تراكمي حتى':'Cumulative through','جميع القيود المسموح بها':'All permitted journal entries','مكتمل من السجلات المتاحة':'Complete for the available records','القيود المرحلة':'Posted entries','المسودات والمستندات غير المرحلة خارج المجاميع':'Drafts and unposted documents are excluded from totals','رسوم الدراسة':'Tuition fees','كل الحالات':'All statuses','هامش رسوم الزي المدرسي':'Uniform fee margin','هامش رسوم النقل':'Transport fee margin','هامش رسوم الكتب':'Textbook fee margin','ألف':'thousand','من التحضير':'of attendance records'};
  const tableCaptions = /^(?:لا توجد بيانات|لا توجد سجلات|تراكمي حتى|جميع القيود المسموح بها|القيود المرحلة|المسودات والمستندات|مكتمل من السجلات المتاحة|غير مكتمل من السجلات المتاحة|كل الفروع المسموحة|رسوم (?:الدراسة|الكتب|النقل|الزي)|التكاليف المباشرة|إيراد النشاط|أساس التقرير)/;
  // Cloned form fragments and serialized previews can reinsert our light DOM.
  // Custom elements rebuild their presentation without changing business text.
  class SchoolUiLabel extends HTMLElement {
    connectedCallback() {
      const shadow = this.shadowRoot || this.attachShadow({mode:'open'});
      shadow.textContent = english(this.textContent);
    }
  }
  w.customElements.define('school-ui-label', SchoolUiLabel);
  let observer, started = false;
  const normalize = value => value.replace(/[ \t\xa0]+/g, ' ').trim();
  function english(text) {
    if (typeof text !== 'string') return text;
    const catalog = w.SchoolEnglish742;
    if (!catalog) return text;
    if (text.startsWith('عرض تبويبات ')) return 'Show tabs for '+english(text.slice('عرض تبويبات '.length));
    return text.replace(/ر\.ي(?=\s|$)/g,'YER').replace(/ر\.س(?=\s|$)/g,'SAR')
      .replace(phrases, match => captions[normalize(match)] || catalog[normalize(match)] || match);
  }
  function display(text) { return language === 'en' ? english(text) : text; }
  function direction() {
    d.documentElement.lang = language;
    d.documentElement.dir = language === 'en' ? 'ltr' : 'rtl';
    for (const b of d.querySelectorAll('[data-school-language742]'))
      b.setAttribute('aria-pressed', String(b.dataset.schoolLanguage742 === language));
  }
  function frozen(el) {
    if (el.closest(skip + ',' + personal)) return true;
    const own = w.currentUser, settings = w.db?.settings;
    if (el.childElementCount === 0 && el.firstChild?.nodeType === 3 && (el.textContent === own?.name || el.textContent === own?.username || (el.textContent === settings?.schoolName && el.textContent !== 'نظام إدارة المدارس المتكامل'))) return true;
    const name = el.closest('#drawerSchool,#spLoginSchoolName,#headerSchool,#spSchoolName');
    return !!name && name.textContent.trim() !== 'نظام إدارة المدارس المتكامل';
  }
  function tableRecord(el) {
    const cell = el.closest('td');
    if (!cell || el.closest('button,a,label,summary') || cell.hasAttribute('data-school-ui-copy742')) return false;
    const table = cell.closest('table'), head = table?.tHead?.rows;
    const heading = head?.length ? head[head.length - 1].cells[cell.cellIndex]?.textContent.trim() : '';
    if (!heading && tableCaptions.test(cell.textContent.trim())) return false;
    if (cell.colSpan > 1 && /^لا توجد (بيانات|سجلات)/.test(cell.textContent.trim())) return false;
    return !enumHeading.test(heading || '');
  }
  function optionLabel(option) {
    const last = originals.get(option)?.get('label');
    const explicit = last && option.getAttribute('label') === last.english ? last.original : option.getAttribute('label');
    const text = explicit || option.text;
    if (last && last.original === null && last.source !== text && option.getAttribute('label') === last.english) {
      option.removeAttribute('label'); originals.get(option).delete('label');
    }
    const select = option.closest('select');
    if (!select || !text) return;
    // A selected record's label may be an arbitrary school-provided name.
    if (namedSelect.test(select.id+' '+select.name) && option.value &&
        !/(?:type|kind|status|role|mode|scope|gender|method|filter)$/i.test(select.id || select.name) &&
        !/^(اختر|حدد|كل |جميع )/.test(text)) return;
    if (option.hasAttribute('value') && /^[0-9]|^(?:SCH|OP|TX)-/i.test(option.value)) return;
    translatedAttribute(option, 'label', text);
    translatedAttribute(option, 'aria-label', text);
  }
  function translatedAttribute(el, name, source) {
    let state = originals.get(el);
    const last = state?.get(name);
    if (last && el.getAttribute(name) === last.english) return;
    const translated = english(source);
    if (!source || source === translated) return;
    if (!state) originals.set(el, state = new Map());
    state.set(name, { original: el.getAttribute(name), english: translated, source });
    el.setAttribute(name, translated);
  }
  function decorateElement(el) {
    if (frozen(el)) return;
    for (const name of ['aria-label','title','placeholder','alt']) {
      const value = el.getAttribute(name);
      if (value) translatedAttribute(el, name, value);
    }
    if (el.tagName === 'OPTGROUP' && el.closest('[data-tm292-section]')) translatedAttribute(el,'label',el.label);
    if (el.tagName === 'OPTION') optionLabel(el);
  }
  function decorateText(node, plain) {
    const el = node.parentElement;
    if (!el || !/[ء-ي]/.test(node.data) || frozen(el) || el.closest('option') || tableRecord(el)) return;
    const translated = english(node.data);
    if (node.data === translated) return;
    if (el.namespaceURI === 'http://www.w3.org/2000/svg') {
      if (!el.closest('text,title,desc')) return;
      if (!plain) chartSources.set(node,{source:node.data,english:translated});
      node.data=translated; return;
    }
    if (plain || el.tagName === 'TITLE') { node.data = translated; return; }
    // Legacy modules inspect textContent for department names and guards. Keep
    // their source text in the light DOM and expose the English text for display.
    const label = d.createElement('school-ui-label');
    const source = d.createElement('span');
    source.hidden = true;
    source.setAttribute('aria-hidden','true');
    node.replaceWith(label);
    source.append(node);
    label.append(source);
    label.shadowRoot.textContent = translated;
  }
  function scan(root, plain = false) {
    if (!root || (root.nodeType === 1 && root.closest(skip))) return;
    if (root.nodeType === 3) { decorateText(root, plain); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9) return;
    if (root.nodeType === 1) decorateElement(root);
    const walker = root.ownerDocument?.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (n.nodeType === 1 && (n.matches(skip) || n.matches(personal))) {
          if (n.matches('input,textarea')) decorateElementInput(n);
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    if (root.nodeType === 1 && root.matches('input,textarea')) decorateElementInput(root);
    if (!walker) return;
    // Collect text nodes before replacing any, so the walker stays on the original tree.
    const texts = [];
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (n.nodeType === 1) decorateElement(n); else texts.push(n);
    }
    for (const t of texts) decorateText(t, plain);
  }
  function decorateElementInput(input) {
    if (input.closest('[translate="no"],[data-school-guide742]')) return;
    for (const name of ['placeholder','aria-label','title']) {
      const v = input.getAttribute(name); if (v) translatedAttribute(input,name,v);
    }
  }
  function observe() {
    if (!d.body || language !== 'en') return;
    observer ||= new MutationObserver(changes => {
      const roots = new Set();
      for (const c of changes) {
        if (c.target.nodeType === 1 && c.target.closest(skip) && c.target.tagName !== 'INPUT') continue;
        if (c.type === 'attributes') {
          if (c.target.matches('input,textarea')) decorateElementInput(c.target); else decorateElement(c.target);
        } else if (c.type === 'characterData') {
          const host = c.target.parentElement;
          if (host?.closest('school-ui-label')) { const label = host.closest('school-ui-label'); label.shadowRoot.textContent = english(label.textContent); }
          else roots.add(c.target);
        } else {
          for (const n of c.addedNodes) if (n.isConnected) roots.add(n);
          if (c.target.tagName === 'OPTION') optionLabel(c.target);
        }
      }
      for (const n of roots) {
        if (!n.isConnected || roots.has(n.parentNode)) continue;
        if (n.nodeType === 1 && n.matches('input,textarea')) decorateElementInput(n); else scan(n);
      }
    });
    observer.observe(d.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','title','placeholder','alt','label']});
  }
  function restore() {
    observer?.disconnect();
    for (const text of d.querySelectorAll('svg text,svg tspan,svg title,svg desc')) for (const n of text.childNodes) {
      const last = chartSources.get(n); if (last && n.data === last.english) n.data = last.source;
      chartSources.delete(n);
    }
    for (const label of d.querySelectorAll('school-ui-label')) label.replaceWith(d.createTextNode(label.textContent));
    for (const el of d.querySelectorAll('[aria-label],[title],[placeholder],[alt],option[label],optgroup[label]')) {
      const state = originals.get(el); if (!state) continue;
      for (const [key,last] of state) if (el.getAttribute(key) === last.english) {
        if (last.original === null) el.removeAttribute(key); else el.setAttribute(key,last.original);
      }
      originals.delete(el);
    }
  }
  function apply(next, persist) {
    if (!['ar','en'].includes(next)) return;
    if (started && language === next) { direction(); return; }
    if (language === 'en' && next === 'ar') restore();
    language = next; direction();
    if (persist) {
      try { storageSet.call(w.localStorage,key,next); } catch (_) {}
      if (w.__schoolNativeHost && typeof w.schoolAppNavigate === 'function') w.schoolAppNavigate('schoolapp://ui-language742/'+next);
    }
    if (language === 'en' && d.body) { scan(d.body); observe(); }
    started = !!d.body;
    d.dispatchEvent(new CustomEvent('school-language742',{detail:language}));
  }
  function readableText(element) {
    if (!element) return '';
    if (language !== 'en' || !element.querySelector('school-ui-label')) return element.innerText;
    const clone = element.cloneNode(true);
    for (const label of clone.querySelectorAll('school-ui-label')) label.replaceWith(d.createTextNode(english(label.textContent)));
    for (const hidden of clone.querySelectorAll('[hidden],script,style')) hidden.remove();
    return clone.textContent;
  }
  function printDocument(html) {
    if (language !== 'en' || typeof html !== 'string') return html;
    const doc = new DOMParser().parseFromString(html,'text/html');
    for (const label of doc.querySelectorAll('school-ui-label')) label.replaceWith(doc.createTextNode(english(label.textContent)));
    const style = doc.createElement('style');
    style.textContent = 'html[lang="en"] body,html[lang="en"] table{direction:ltr} html[lang="en"] th{text-align:start}';
    doc.head.append(style);
    doc.documentElement.lang = 'en'; doc.documentElement.dir = 'ltr';
    if (doc.body.getAttribute('dir') === 'rtl') doc.body.dir = 'ltr';
    scan(doc.body,true);
    return '<!doctype html>'+doc.documentElement.outerHTML;
  }
  for (const name of ['alert','confirm','prompt']) {
    if (typeof w[name] !== 'function') continue;
    const original = w[name].bind(w);
    w[name] = (message,...args) => original(display(message),...args);
  }
  direction();
  d.addEventListener('click',e=>{
    const b=e.target.closest?.('[data-school-language742]'); if (b) apply(b.dataset.schoolLanguage742,true);
  });
  d.addEventListener('DOMContentLoaded',()=>apply(language,false),{once:true});
  w.SchoolLanguage742={get current(){return language;},set:next=>apply(next,true),english,display,readableText,printDocument};
})(window,document);
