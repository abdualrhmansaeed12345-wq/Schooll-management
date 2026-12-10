# Roles495: operational roles, shared references and document authority

The executable gate is `roles495.test.cjs`. It uses the real JavaScript cores and screen functions with synthetic in-memory school data and small VM DOM adapters. It has no browser, process launch, network, native bridge, service or production-data access.

## Verified behavior

- Accountant supplier routing and the supplier tab are available; the fee list uses existing administrator-created definitions without presenting unauthorized configuration controls.
- Finance-view revocation also blocks center admission and retained action handlers. Cashier default buttons cover collection/payment on assigned accounts, without invoice or purchase creation.
- ERP invoice/purchase creation and edit use `canDocument495` before mutation. Cashier invoice delegation and cashier/storekeeper purchase delegation require the existing live template route or precise tab grant; an explicit route/tab denial wins.
- Explicit account permissions and live templates remain authoritative over operational defaults. No default administrative, configuration, approval, year-closing or student lifecycle authority is added to the four operational roles.
- The lifecycle account editor no longer marks a normal built-in role as a revoked template when no template exists. An inactive actual template still denies access.
- Independent `documents` rights allow a new archivist to upload/replace files while `students.add/edit/delete` remain false. The test calls the actual v30 account form, captures its generated complete permission grid and executes its actual save callback.
- A required-review document stays pending; default archivist cannot approve or delete it. Replacing it preserves the previous version and leaves student/enrollment bytes unchanged.
- Legacy accounts/templates with no `documents` property keep the prior attachment authority. Legacy normalization preserves that absence; an explicit `documents` object does not fall back to student permissions. A live template always overrides stale individual permission copies.
- The late-loaded student management route is exercised. Archivist can read/export the registry, with enrollment, demographic, lifecycle and deletion actions denied. Branch, selected-year and disabled-account restrictions are retained.

## Evidence

`BEFORE495_R3.tap` runs the same 27 focused tests against the exact local Update494 baseline: 5 pass, 22 fail. `AFTER495_R4.tap` passes all 27. `LEGACY495_R2.tap` passes all 226 selected existing role and attachment tests, unchanged.

The actual inline `goRevision` dispatcher and `route-final250` getter exposed one additional route integration defect: the office dispatcher returned the older archive roster before the late student registry could run. `ROUTE495_BEFORE_R1.tap` preserves that failing case. The existing office dispatcher now delegates to the registered late registry while keeping its admission check and handled return value. `AFTER495_R6.tap` passes all 28 focused tests, and `LEGACY_ROUTE495_R3.tap` reruns all 30 unchanged legacy route checks after this one-branch correction. No index or router ownership change was made.

`INVENTORY_ROUTE495_BEFORE_R1.tap` records the second exact-dispatch case: the storekeeper's existing `inventory` home route still entered the legacy ERP screen, and the modern hub was inaccessible. The same office dispatcher now delegates the admitted inventory routes to the registered inventory center, requiring effective `inventory.view` as well as existing template route admission. `AFTER495_R7.tap` passes all 29 focused tests; `LEGACY_ROUTE495_R4.tap` passes all 30 unchanged legacy route checks after the correction.

The first fixture attempt lacked a window event adapter and is not acceptance evidence. Earlier intermediate logs remain available. The first regression run exposed the historical test runner's default `D:` path, two native denial-precedence cases, and a scope-message regression. The runner received its existing source-root environment parameter, and source fixes restored the original assertions; no old tests were weakened.

## Reproduction

From the project root, with Node:

```text
node --test --test-reporter=tap Tests/Roles495/roles495.test.cjs
```

Set `SCHOOL_ROLES495_SOURCE_ROOT` to the exact baseline root for the before gate. For the existing legacy route test, set its existing `SCHOOL_SOURCE453` parameter to this source root, then run:

```text
node --test --test-reporter=tap Tests/RolePermissions453/roles-permissions453.test.cjs Tests/RolePermissions453/legacy-route-permissions453.test.cjs Tests/AttachmentSave453/attachments-save.test.cjs Tests/SyncMedia454/attachments454.test.cjs
```

## Actual-browser recipe

Use a fresh isolated browser profile and synthetic records, with network access blocked. Load production CSS and scripts in the actual `index.html` order, including `roles-finance-v30`, `role-templates250`, `role-templates253`, `student-attachments292`, the late `student-management292`, and `financial-management292`. Do not substitute only the early Office renderer.

At 390 and 1440 pixels: open each of accountant, archivist, storekeeper and cashier role homes; follow its admitted routes. For accountant, open the financial supplier tab and the shared supplier list, then class fee definitions; keep original supplier/fee IDs and verify read-only definitions have no creation controls. For archivist, save a synthetic account using the actual complete v30 grid, open the late student registry and the document tab, and verify document operations without student-edit controls. For storekeeper, open inventory and existing stock workflows while purchase-invoice and financial-settlement creation remain absent. For cashier, verify assigned-account collection/payment controls and no invoice/purchase creation. Revoke a live permission and verify newly rendered navigation plus retained event handlers honor it.

The VM gate does not prove visual layout, native caching, real HTTP synchronization, persistence, Windows/Android builds or deployment. Those have separate owners/gates; no live installation was changed by this work.
