# Canonical record spool725

Run `dotnet run --project Tests/CanonicalRecords725/CanonicalRecords725.csproj -c Release` with .NET10. The program builds synthetic SQLite workspaces and prints a JSON result with assertion names, source-page reads/bytes and canonical range-read counts. It never uses a real school database.

The test covers exact JavaScript UTF-16 string-ID order (including Arabic, supplementary characters, empty and embedded-NUL IDs), original projected rows/media, shared base/live pages, COW edits/shrink/growth/ID changes, fallback only for unsupported IDs, capability and corruption errors, bounded uploads, generation/school isolation, request/view limits and temporary-file cleanup. It also checks that ordinary large rows obey both the16MiB UTF-8 response limit and the16MiB conservative retained-JS estimate, with a single bounded oversized-row exception.

Original SQLite bytes, schema and root receipt are compared across canonical operations. A second large view must not reread source pages; arbitrary and backward range reads must preserve the same ordinal mapping.

Add `-- --benchmark` to measure the unchanged synthetic six-year Android fixture (366,898 records and607,179,388 bytes of ordinary historical fields). The benchmark reports first and baseline open/read times separately for each of the three collections, verifies each source page is read once, checks every row's identity/order/score, and asserts that the SQLite read plan uses indexed ranges without a full scan or temporary sort. It does not alter any Android acceptance deadline.

## Recorded native measurement

The local Linux .NET10.0.400 run passed all244 default assertions, including the process-lifetime cases below. The optional native rowid benchmark also passed with the following seconds per collection:

| Collection | Rows | First open | Full read | Baseline open | Baseline full read |
| --- | ---: | ---: | ---: | ---: | ---: |
| Monthly assessments |102,528|2.114|0.672|0.173|0.674|
| Grade submissions |125,312|1.515|0.810|0.188|0.819|
| Operation ledger |139,058|1.581|0.863|0.207|0.972|

Both views together read733,796 rows in5,734 bounded requests. They read each of the2,867 source pages exactly once, totaling607,182,255 original page bytes. The private SQLite file used764,166,144 bytes and was removed on `Clear`; the school database hash stayed unchanged. The range query plan used the `ordered_rows` primary-key range and the `records` composite-key index, with no full scan or repeated sort. SQLite's page cache is limited to8MiB, and row/response buffers have separate16MiB limits with the documented single-row exception.

These timings exercise the native API directly on the local machine. Android and Windows WebView execution, bridge overhead, UI admission and the existing runtime deadlines are verified by their separate platform gates.

## Interrupted-process cleanup

`Prepare` scans only canonical cache directories with a matching bounded ownership receipt. A live cache holds `live725.lease` open with `FileShare.None`; a second independent open verifies that the operating system actually enforces its exclusivity. This avoids treating a disabled or unsupported Unix file lock as proof that the owner is dead. The lease remains open until disposal; reclamation never relies on a PID or age.

Cleanup accepts only the exact SQLite, upload, receipt and lease filenames. It rejects symlinks, Windows reparse points, nested directories, malformed ownership metadata and unexpected files. Deletion is nonrecursive, and the ownership receipt remains until all payload files have been removed. An uncertain path is preserved.

The default suite starts an actual child process with an open canonical view, proves that another session cannot sweep it, forcibly kills the child, and calls `Prepare` with no canonical pages. It verifies that the orphan payload is removed while another live view stays usable, then reopens the original records. Additional cases preserve foreign files/directories, cache-shaped symlinks/junctions and links with allowed SQLite filenames. Normal `Clear` still removes the receipt and lease, and the source database hash remains unchanged throughout. The JSON report records the reclaimed orphan byte count.
