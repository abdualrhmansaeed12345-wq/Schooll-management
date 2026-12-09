/* Keep the selected School Settings tab visible after each page render and tap. */
(() => {
  'use strict';
  let handledTabs;
  const centerActive = tabs => {
    const active = tabs?.querySelector('button.is-active');
    if (!tabs || !active) return;
    requestAnimationFrame(() => active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }));
  };
  const findNewTabs = () => {
    const tabs = document.querySelector('#cfgPage > .cfg-tabs');
    if (!tabs) {
      handledTabs = undefined;
      return;
    }
    if (tabs !== handledTabs) {
      handledTabs = tabs;
      centerActive(tabs);
    }
  };
  document.addEventListener('click', event => {
    const tab = event.target.closest('#cfgPage > .cfg-tabs > button[data-cfg]');
    if (!tab) return;
    requestAnimationFrame(findNewTabs);
  });
  new MutationObserver(findNewTabs).observe(document.documentElement, { childList: true, subtree: true });
  findNewTabs();
})();
