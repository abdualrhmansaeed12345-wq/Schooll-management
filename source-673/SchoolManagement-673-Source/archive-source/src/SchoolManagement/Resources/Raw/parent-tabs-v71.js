/* Parent layout is rendered by portal-tabs.js. No polling or duplicate services. */
(function(w,d){
'use strict';
if(w.ParentTabsV71)return;
w.ParentTabsV71=true;
// Selection and authorization stay in SchoolPortal / SchoolPortalTabs.
// In particular, never mark a detail page as the parent home page.
})(window,document);
