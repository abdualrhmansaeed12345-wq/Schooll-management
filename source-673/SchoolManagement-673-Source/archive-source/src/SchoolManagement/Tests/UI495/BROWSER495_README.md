# UI495 actual-script browser gate

Preparation only. Do not execute until the parent reviews and authorizes this runner.

Run from the accepted Windows source with the installed fixed Chrome executable:

```text
node Tests/UI495/browser495.cjs
```

The runner refuses non-Windows execution and arguments that could redirect the source, executable, output root, profile, or endpoint. It opens only `C:\Program Files\Google\Chrome\Application\chrome.exe`, with a new nonce-owned profile beneath `artifacts/Update495/UI495/Run-...`. It never attaches to an existing browser, reads SchoolData, launches PowerShell/Runtime/Tailscale, invokes a service, or changes production data. Chrome downloads and renderer network requests are blocked before source injection. An invalid fixed browser proxy, CSP, and explicit network/native traps provide additional boundaries. The driver connects only to the loopback CDP endpoint advertised inside its own fresh profile. Cleanup closes only that owned browser.

All linked CSS and inline styles are read in active index order, including repeated links. A declared selection of production UI and core scripts is loaded in index order, together with the exact inline `goRevision` function. The actual final router, role-template overrides, student registry, financial management, inventory, report center, school design and navigation enhancers are included. A small synthetic shell replaces only base shell functions and persistence/native boundaries. Every source file read is hashed before execution and checked again afterward.

At 390 and 1440 pixels the gate covers:

- Four operational role homes, with the current role home present once.
- Accountant supplier tab, existing administrator-created supplier and fee references, and absence of ungranted fee configuration controls.
- Archivist navigation through the actual final router into the late registry; document upload controls with no student lifecycle, approval, or delete controls.
- Cashier finance actions and receipt account choices limited to the assigned account; no default invoice/purchase authority.
- Storekeeper inventory, students/requests and stock-count tabs, with no default purchase-invoice authority.
- Actual policy, stock-count, and request modals: resolved CSS variables, viewport bounds, and reachable submit controls inside the scrollable body.
- Black sidebar child-navigation labels, inventory tabs, and the existing attendance tabs.
- Controller report render and actual debounced student search over 1200 synthetic students, branch/class filters, enrollment-read complexity, and the actual fit/original/print preview modes.

The fresh run folder receives screenshots, a start receipt, Chrome stdout/stderr logs, and a final `BROWSER495_RESULT.json` with checks, exact source hashes, blocked requests, browser errors, and limitations. Existing evidence is never overwritten. A failed case retains a failure screenshot and returns a nonzero exit code.

This is a real Chrome render/integration gate, not a native signed-in session or a server synchronization test. The save boundary is memory-only and opening screens must not call it. No OS picker, file upload, PDF viewer, download or print dialog is opened. The synthetic archivist has the explicit documents map already covered by the actual v30/new-account pure regression; this fixture does not grant documents to an old legacy account automatically. Browser font/image files outside inline/data resources are blocked; no pixel-perfect platform-font claim is made.
