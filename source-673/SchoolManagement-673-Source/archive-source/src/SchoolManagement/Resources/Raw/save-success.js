(function (w, d) {
  'use strict';

  const MESSAGE = 'تم الحفظ بنجاح';
  const SAVE_PATTERN = /(?:حفظ|احفظ|save|commit|draft|💾|🖫|🖪)/i;
  const CONTROL_SELECTOR = 'button, input[type="submit"], input[type="button"], input[type="image"], [role="button"], a';
  const state = {
    pendingUntil: 0,
    timer: 0,
    removeTimer: 0,
    lastShownAt: 0,
    lastReason: '',
    nativePendingReason: '',
  };

  function controlText(control) {
    if (!control) return '';
    const data = control.dataset ? Object.values(control.dataset) : [];
    const icon = control.querySelector?.('svg, use, i, img, [data-icon]');
    const iconData = icon ? [
      icon.textContent,
      icon.className?.baseVal || icon.className,
      icon.getAttribute?.('href'),
      icon.getAttribute?.('xlink:href'),
      icon.getAttribute?.('data-icon'),
      icon.getAttribute?.('aria-label'),
      icon.getAttribute?.('title'),
      icon.getAttribute?.('alt'),
    ] : [];
    return [
      control.textContent,
      control.value,
      control.getAttribute?.('aria-label'),
      control.getAttribute?.('title'),
      control.getAttribute?.('name'),
      control.id,
      control.className,
      control.getAttribute?.('onclick'),
      ...data,
      ...iconData,
    ].filter(Boolean).join(' ');
  }

  function isSaveControl(target) {
    const control = target?.closest?.(CONTROL_SELECTOR);
    if (!control || control.disabled || control.getAttribute('aria-disabled') === 'true') return false;
    return SAVE_PATTERN.test(controlText(control));
  }

  function mark(target) {
    if (!isSaveControl(target)) return false;
    state.pendingUntil = Date.now() + 15000;
    return true;
  }

  function clearPending() {
    state.pendingUntil = 0;
  }

  function pending() {
    return state.pendingUntil >= Date.now();
  }

  function node() {
    let element = d.getElementById('schoolSaveSuccess');
    if (element) return element;
    element = d.createElement('div');
    element.id = 'schoolSaveSuccess';
    element.className = 'school-save-success';
    element.setAttribute('role', 'status');
    element.setAttribute('aria-live', 'polite');
    element.setAttribute('aria-atomic', 'true');
    element.innerHTML = '<span class="school-save-success__icon" aria-hidden="true">✓</span><span>' + MESSAGE + '</span>';
    d.body.appendChild(element);
    return element;
  }

  function show(reason) {
    const now = Date.now();
    const normalizedReason = String(reason || '');
    if (now - state.lastShownAt < 450 && normalizedReason === state.lastReason) return;
    state.lastShownAt = now;
    state.lastReason = normalizedReason;
    const element = node();
    clearTimeout(state.timer);
    clearTimeout(state.removeTimer);
    element.classList.remove('show');
    requestAnimationFrame(() => element.classList.add('show'));
    state.timer = w.setTimeout(() => {
      element.classList.remove('show');
      state.removeTimer = w.setTimeout(() => element.remove(), 240);
    }, 2800);
  }

  function notifyLocalSaved() {
    if (w.__schoolNativeHost === true && (w.__schoolNativeSavePending || w.__schoolNativeSaveFailed)) return;
    const generation = Number(w.__schoolNativeSaveGeneration || 0);
    // ACK journal checkpoints already publish their accepted-sync event. They
    // must not trigger another read of every visible list for every receipt.
    if (w.__schoolNativeHost === true && generation === w.__schoolSyncInternalSaveGeneration326) return;
    if (typeof w.CustomEvent === 'function') d.dispatchEvent(new w.CustomEvent('school-data-saved', {detail: {generation, source: w.__schoolNativeHost === true ? 'sqlite' : 'browser-local'}}));
  }

  function saved(reason) {
    if (w.__schoolNativeHost !== true) notifyLocalSaved();
    else w.SchoolAutoSync?.refreshIndicator328?.();
    if (!pending()) return false;
    clearPending();
    if (w.__schoolNativeHost === true) {
      state.nativePendingReason = String(reason || '');
      return true;
    }
    return true;
  }

  function confirmed() {
    notifyLocalSaved();
    if (!state.nativePendingReason) return false;
    state.nativePendingReason = '';
    return true;
  }

  function failed(message) {
    clearPending();
    state.nativePendingReason = '';
    const old = d.getElementById('schoolSaveFailure');
    if (old) old.remove();
    const element = d.createElement('div');
    element.id = 'schoolSaveFailure';
    element.setAttribute('role', 'alertdialog');
    element.setAttribute('aria-modal', 'true');
    element.setAttribute('aria-label', 'تعذر الحفظ المحلي');
    const explanation = d.createElement('p');
    explanation.textContent = 'لم يُؤكد حفظ التغييرات على هذا الجهاز. أعد الحفظ؛ ستبقى المزامنة متوقفة حتى نجاح الحفظ المحلي.';
    element.appendChild(explanation);
    if (message) { const reason = d.createElement('p'); reason.textContent = String(message); element.appendChild(reason); }
    w.console?.error?.('Local save failed', String(message || 'لم يصل تأكيد التخزين المحلي.'));
    const failedData = w.db, failedUser = String(w.currentUser?.id ?? ''), school = data => JSON.stringify([data?.settings?.schoolCode, data?.v12?.tenant?.schoolId, data?.settings?.syncV6?.schoolId]), failedSchool = school(failedData);
    const retry = d.createElement('button'); retry.type = 'button'; retry.textContent = 'إعادة محاولة الحفظ'; retry.dataset.saveRetry385 = '1';
    let retrying = false;
    retry.onclick = async () => {
      if (retrying) return;
      const current = () => failedData === w.db && failedUser === String(w.currentUser?.id ?? '') && failedSchool === school(w.db);
      if (!failedData || !current()) { explanation.textContent = 'تغيّرت مساحة البيانات أو الحساب. أغلق التنبيه وراجع الحفظ في المدرسة الحالية.'; retry.disabled = true; return; }
      retrying = true; retry.disabled = true;
      try {
        if (typeof w.saveDb !== 'function' || w.saveDb('إعادة حفظ التغييرات المحلية') === false) throw Error('لم يقبل الجهاز إعادة الحفظ. تحقق من المساحة ثم حاول مجددًا.');
        if (w.__schoolNativeHost === true) {
          if (typeof w.SchoolOfflineData?.committed !== 'function') throw Error('تعذر التحقق من إقرار الحفظ المحلي. أعد فتح التنبيه بعد التحقق من التخزين.');
          await w.SchoolOfflineData.committed();
        }
        if (!current()) { explanation.textContent = 'تغيّرت مساحة البيانات أو الحساب أثناء الحفظ؛ راجع نتيجة الحفظ في المدرسة الحالية.'; return; }
        if (d.getElementById('schoolSaveFailure') === element) element.remove();
      } catch (error) { if (element.isConnected) explanation.textContent = error?.message || String(error); }
      finally { retrying = false; if (retry.isConnected) retry.disabled = false; }
    };
    element.appendChild(retry);
    const close = d.createElement('button'); close.type = 'button'; close.textContent = 'إغلاق'; close.onclick = () => element.remove(); element.appendChild(close);
    Object.assign(element.style, {position:'fixed',top:'30%',left:'50%',transform:'translateX(-50%)',zIndex:'100000',maxWidth:'min(92vw,520px)',padding:'18px 22px',border:'2px solid #b42318',borderRadius:'12px',background:'#fff',color:'#60110d',boxShadow:'0 12px 38px #0004',fontWeight:'700',textAlign:'center',direction:'rtl'});
    d.body.appendChild(element);
    close.focus?.();
    return true;
  }

  d.addEventListener('pointerdown', event => {
    if (!mark(event.target)) clearPending();
  }, true);
  d.addEventListener('click', event => mark(event.target), true);
  d.addEventListener('input', clearPending, true);
  d.addEventListener('change', clearPending, true);
  d.addEventListener('submit', event => {
    if (mark(event.submitter)) return;
    const candidates = [...(event.target?.querySelectorAll?.(CONTROL_SELECTOR) || [])];
    const candidate = candidates.find(isSaveControl);
    if (candidate) mark(candidate);
  }, true);

  function rejected(message) {
    clearPending();state.nativePendingReason='';
    d.getElementById('schoolSaveFailure')?.remove();
    d.getElementById('schoolSaveValidation512')?.remove();
    const element=d.createElement('section');element.id='schoolSaveValidation512';
    element.setAttribute('role','alertdialog');element.setAttribute('aria-modal','true');
    element.setAttribute('aria-label','لم تُحفظ العملية');
    const title=d.createElement('h3');title.textContent='لم تُحفظ العملية';element.appendChild(title);
    const detail=d.createElement('p');detail.textContent=String(message||'راجع بيانات النموذج قبل الحفظ.');element.appendChild(detail);
    const explanation=d.createElement('p');explanation.textContent='صحح البيانات ثم احفظ مجددًا. لم تُضف هذه المحاولة إلى المزامنة.';element.appendChild(explanation);
    const close=d.createElement('button');close.type='button';close.textContent='العودة إلى النموذج';close.onclick=()=>element.remove();element.appendChild(close);
    Object.assign(element.style,{position:'fixed',top:'25%',left:'50%',transform:'translateX(-50%)',zIndex:'2147483647',width:'min(92vw,520px)',boxSizing:'border-box',padding:'18px 22px',border:'2px solid #b42318',borderRadius:'12px',background:'#fff',color:'#60110d',boxShadow:'0 12px 38px #0004',textAlign:'right',direction:'rtl'});
    d.body.appendChild(element);close.focus?.();return true;
  }

  w.SchoolSaveFeedback = { saved, confirmed, failed, rejected, show, mark, isSaveControl, message: MESSAGE };
})(window, document);
