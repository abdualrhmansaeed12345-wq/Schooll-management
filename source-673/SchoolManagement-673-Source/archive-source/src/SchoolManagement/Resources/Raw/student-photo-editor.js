(function (w, d) {
  'use strict';
  if (w.SchoolStudentPhotoEditor) return;
  const allowedMimes = ['image/png', 'image/jpeg', 'image/webp'];
  let nativeSelection = null, sequence = 0;
  const previousNativeFile = w.v11OnNativeFile;
  w.v11OnNativeFile = function (kind, payload) {
    if (!String(kind).startsWith('profile-image522-')) return previousNativeFile?.call(w, kind, payload);
    if (nativeSelection?.kind !== kind) return false;
    const selection = nativeSelection;
    nativeSelection = null;
    return selection.receive(payload);
  };
  const displayable = value => /^(?:data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}|https?:\/\/[^\s"'<>]+)$/i.test(String(value || ''));

  function previewImage(box, value, alt) {
    if (displayable(value)) {
      const img = d.createElement('img');
      img.alt = alt;
      img.src = value;
      box.replaceChildren(img);
    } else box.textContent = '—';
  }

  function bind({ input, preview, remove, error, initial = '', current, alt, maxFileBytes, maxDimension, onChange }) {
    let draft, request = null;
    const refresh = () => {
      previewImage(preview, draft ?? initial, alt);
      remove.hidden = !request && !(draft ?? initial);
    };
    async function select(prepare) {
      if (!current()) return false;
      request?.abort();
      const work = new AbortController();
      request = work;
      error.textContent = 'جارٍ تجهيز الصورة…';
      refresh();
      try {
        if (!w.SchoolAttachmentCompression326) throw Error('خدمة تجهيز الصور غير متاحة؛ أعد فتح الشاشة.');
        const result = await prepare({ allowedMimes, maxFileBytes, maxDimension, signal: work.signal });
        if (request !== work || !current()) return false;
        draft = result.data;
        error.textContent = '';
        onChange?.(draft);
        return true;
      } catch (cause) {
        if (request === work && current()) error.textContent = cause.message || 'تعذر تجهيز الصورة.';
      } finally {
        if (request === work) {
          request = null;
          if (current()) refresh();
        }
      }
    }
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      if (file) select(options => w.SchoolAttachmentCompression326.prepareFile(file, options));
    });
    if (w.__schoolNativeHost && typeof w.schoolAppNavigate === 'function') input.addEventListener('click', event => {
      event.preventDefault();
      if (!current()) return;
      const kind = 'profile-image522-' + (++sequence);
      nativeSelection = {
        kind, input,
        receive(payload) {
          return select(options => {
            const base64 = String(payload?.base64 || '');
            const header = Uint8Array.from(atob(base64.slice(0, 32)), c => c.charCodeAt(0));
            const mime = w.SchoolAttachmentCompression326.headerMime(header);
            if (!allowedMimes.includes(mime)) throw Error('اختر صورة PNG أو JPEG أو WebP صالحة.');
            return w.SchoolAttachmentCompression326.prepareData({
              name: payload.fileName, mime, data: 'data:' + mime + ';base64,' + base64
            }, options);
          });
        }
      };
      w.schoolAppNavigate('schoolapp://pick-file?kind=' + kind);
    });
    remove.addEventListener('click', () => {
      if (!current()) return;
      if (nativeSelection?.input === input) nativeSelection = null;
      request?.abort();
      request = null;
      draft = '';
      input.value = '';
      error.textContent = '';
      onChange?.(draft);
      refresh();
    });
    refresh();
    return {
      read() {
        if (request) throw Error('انتظر تجهيز الصورة أو ألغِ اختيارها قبل الحفظ.');
        return draft;
      }
    };
  }

  function enhanceLegacy() {
    const value = d.getElementById('stPhoto'), field = value?.closest('.field');
    if (!field || value.dataset.photoPickerReady) return;
    value.dataset.photoPickerReady = '1';
    field.classList.add('sp-photo-editor-field');
    value.type = 'hidden';
    const editor = d.createElement('div');
    editor.className = 'sp-photo-editor';
    editor.innerHTML = '<div class="sp-photo-preview"></div><div class="sp-photo-actions"><b>الصورة الشخصية</b><label class="sp-photo-button">اختيار صورة<input type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button type="button" class="sp-photo-remove" hidden>إزالة الصورة</button><p class="sp-photo-error" role="alert"></p></div>';
    value.after(editor);
    const database = w.db, actor = w.currentUser, epoch = w.__workspaceEpoch;
    bind({
      input: editor.querySelector('input'), preview: editor.querySelector('.sp-photo-preview'),
      remove: editor.querySelector('button'), error: editor.querySelector('.sp-photo-error'),
      initial: value.value, alt: 'صورة الطالب', maxFileBytes: 512 * 1024, maxDimension: 960,
      current: () => value.isConnected && w.db === database && w.currentUser === actor && w.__workspaceEpoch === epoch,
      onChange: photo => { value.value = photo; value.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  }


  // The original staff registry has a plain file input. Android's native
  // WebView does not use that input's browser chooser; reuse the verified
  // profile-image522 bridge without replacing the staff form or save logic.
  function enhanceLegacyStaff() {
    const preview = d.getElementById('sv6StaffPhotoPreview');
    const input = preview?.closest('.sv6-photo-picker')?.querySelector('input[type="file"]');
    if (!input || input.dataset.staffNativePhotoReady) return;
    const owner = typeof schoolV6PendingStaffFiles === 'undefined' ? null : schoolV6PendingStaffFiles;
    if (!owner) return;
    input.dataset.staffNativePhotoReady = '1';
    input.onchange = null; // The previous inline reader bypasses the native picker.
    input.accept = 'image/png,image/jpeg,image/webp';
    const remove = d.createElement('button');
    remove.type = 'button';
    remove.className = 'sv6-btn outline small';
    remove.textContent = 'إزالة الصورة';
    const error = d.createElement('p');
    error.className = 'sp-photo-error';
    error.setAttribute('role', 'alert');
    input.after(remove, error);
    const database = w.db, actor = w.currentUser, epoch = w.__workspaceEpoch;
    bind({
      input, preview, remove, error, initial: String(owner.photo || ''),
      alt: 'صورة الموظف', maxFileBytes: 512 * 1024, maxDimension: 900,
      current: () => input.isConnected && w.db === database &&
        w.currentUser === actor && w.__workspaceEpoch === epoch &&
        typeof schoolV6PendingStaffFiles !== 'undefined' && schoolV6PendingStaffFiles === owner,
      onChange: photo => { owner.photo = photo; }
    });
  }

  function patchLegacyProfiles() {
    for (const head of d.querySelectorAll('#content [data-student-photo-id]')) {
      if (head.dataset.photoProfileReady) continue;
      const student = (w.db?.students || []).find(row => String(row.id) === head.dataset.studentPhotoId);
      const avatar = head.querySelector('.avatar');
      const photo = w.SchoolStudentAttachments292?.displayPhoto599(w.db,student,w.currentUser) ?? (w.SchoolStudentManagement292Core?.studentPhoto(student) || student?.photo || student?.photoData);
      head.dataset.photoProfileReady = '1';
      if (avatar && displayable(photo)) {
        previewImage(avatar, photo, 'صورة الطالب');
        avatar.classList.add('sp-photo-profile-avatar');
      }
    }
  }

  w.SchoolStudentPhotoEditor = { bind };
  const run = () => { enhanceLegacy(); enhanceLegacyStaff(); patchLegacyProfiles(); };
  const start = () => {
    run();
    const observer = new MutationObserver(run);
    observer.observe(d.body, { childList: true });
    for (const root of [d.getElementById('modalRoot'), d.getElementById('content')]) {
      if (root) observer.observe(root, { childList: true, subtree: true });
    }
  };
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})(window, document);
