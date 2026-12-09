# Report borders491

Only Resources/Raw/operations.js production code changed, within reportCss476.
The shared paper and cells retain the existing navy/gold design. The screen frame
does not change dimensions. The print frame stays inside the printable area with
2 mm of cloned inner padding; it repeats on multi-page reports without clipping.
Single-page school layouts keep their inset outline and existing paper orientation.

## Reproduce

From the project root in PowerShell:

    $env:REPORTS491_OUTPUT = Join-Path $PWD 'artifacts\Update491\Reports'
    node --test Tests/ReportBorders491/report-borders491.test.cjs
    node Tests/ReportBorders491/browser491.cjs

The baseline defaults to artifacts/Update491/BeforeAll. Override it with
REPORTS491_BEFORE_ROOT if that source snapshot is elsewhere.
The browser harness uses an isolated, owned Chrome profile and synthetic fixtures.
HTTP and HTTPS requests are blocked. It never opens the live application or school DB.

For actual PDF validation, in a Python environment with PyMuPDF and numpy:

    python Tests/ReportBorders491/pdf-check491.py artifacts/Update491/Reports/visual

## Evidence

- Nine test groups compare102 complete HTML document pairs:17 base reports,
  64 custom reports and21 financial/result/layout/preview cases, including3699 cells.
- All report markup and text are identical after removing styles, and normalized
  synthetic DB state is unchanged by rendering.
- Eight actual PDF pairs,19 final pages: receipt, purchase, student invoice,
  80 invoices,237 students, full result card, staff attendance and landscape timetable.
- PDF text is exactly preserved, A4 and page counts match, and all text fits inside
  the frame. Raster checks require visible borders along more than95% of all four
  edges on every page. All19 rendered pages were visually inspected.
- The80-invoice fixture already has a fourth page containing only its configured
  footer in the baseline. The change neither adds nor removes that existing page.
  No new blank or footer-only page was introduced.
- Preview1440 px and390 px uses the app's actual stylesheet order and checks borders,
  cell overflow and preserved mobile text.
- Windows WebView2 and Android WebView printing sources both consume this shared HTML.
  Native Android printing and a physical printer were not exercised.

The ReportsDesign476 suite contains a historical migration assertion between
different result-card layouts. Its log with BeforeAll491 is retained as
baseline-tests.txt; that changed reference is unsuitable for the historical
assertion and is not evidence of an application regression. The491 tests reuse
its synthetic fixture factories and compare each result layout with the same
layout in BeforeAll491. The original476 tests remain unchanged.

Current approved artifacts are in artifacts/Update491/Reports/visual.
visual-r1 and visual-r2 retain rejected intermediate renderings; they are not the
approved output. operations491.diff and SOURCE_REPORTS491.json identify the exact
production change and hashes.
