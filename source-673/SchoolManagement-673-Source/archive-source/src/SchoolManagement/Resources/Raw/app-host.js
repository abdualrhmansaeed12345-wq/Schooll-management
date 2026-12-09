/* Navigation-free Android commands, installed before database and login scripts. */
(function (window, document) {
'use strict';
window.schoolAppNavigate = function (command) {
  if (!/^schoolapp:\/\//i.test(String(command || ''))) return false;
  if (window.SchoolAppHost && typeof window.SchoolAppHost.postMessage === 'function') {
    window.SchoolAppHost.postMessage(command);
    return true;
  }
  if (window.__schoolDesktopHost && window.chrome?.webview) { window.chrome.webview.postMessage(command); return true; }
  if (window.__schoolPortalNativeHost === true) {
    window.location.href = command; // Compatibility path; native handler always cancels it.
    return true;
  }
  return false;
};
window.schoolAppReload = function () {
  if (!window.schoolAppNavigate('schoolapp://reload')) window.location.reload();
};
// Each active synchronization has a bounded native service lease. A stale
// completion cannot stop a later session. No credentials cross this command.
let syncWake611='',serial611=0;
window.SchoolSyncWake611={
  owns:id=>!!id&&id===syncWake611,
  begin:()=>{
    if(!window.__schoolNativeHost&&!window.__schoolDesktopHost&&!window.SchoolAppHost)return ()=>{};
    if(syncWake611)return ()=>{};
    const id='sync611-'+Date.now().toString(36)+'-'+(++serial611).toString(36);
    syncWake611=id;
    try{if(!window.schoolAppNavigate('schoolapp://sync-background611?mode=start&id='+id))syncWake611='';}catch{syncWake611='';}
    return ()=>{if(syncWake611!==id)return;syncWake611='';try{window.schoolAppNavigate('schoolapp://sync-background611?mode=stop&id='+id);}catch{}};
  }
};
window.addEventListener('pagehide',()=>{const id=syncWake611;syncWake611='';if(id)try{window.schoolAppNavigate('schoolapp://sync-background611?mode=stop&id='+id);}catch{}});
// The application has no server-rendered forms. Never submit into android_asset,
// including Enter presses before another script has attached its own listener.
document.addEventListener('submit', function (event) { event.preventDefault(); }, true);
})(window, document);
