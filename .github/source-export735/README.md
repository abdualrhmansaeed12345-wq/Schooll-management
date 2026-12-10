# Source735 exporter

This exporter packages an explicitly selected source snapshot for release 735. Its implementation passed 17 focused tests and a complete source inventory in run 48292437264. Source packaging and binary release acceptance are recorded separately.

## Scope

The default command performs an inventory. It creates no source ZIP. The final export must select the intended delivery source commit, its complete Git tree, and its application tree explicitly. Do not select an earlier compilation commit after release documentation has been added.

The exporter reads immutable Git blobs through one bounded batch and recomputes every blob ID, SHA256 and the complete tree. Untracked files and working-tree edits do not enter the package. The active project must remain 735 / 13.10.543 with application ID com.alhumairi.schoolmanagement.

All 3618 original source paths and modes must remain present. Every current tracked source file is included, including new scripts, tests, public release metadata, and historical SOURCE-MANIFEST/SOURCE-PROVENANCE files. The only omitted current tracked file is the exact duplicate whole-source archive:

- SchoolManagement-734-Complete-Source-Under26MB.zip
- 25,210,721 bytes
- SHA256 cfbe60e1f4c192f57815bf187020615404d65bcc1f9b747295ce2a2d2ea6847c
- Git blob 2a09541acb8ae43fd7d46b426928566d7b2207c5

The original archive's three packaging metadata entries are outside its 3618 source files. The new archive adds separately versioned metadata:

- SOURCE-EXPORT-735-FILE-MANIFEST.json
- SOURCE-EXPORT-735-PROVENANCE.json
- README-EXPORT-735-AR.txt

No tracked historical manifest or provenance is rewritten by the exporter.

## Compression and verification

The original archive is a real ZIP using methods 98 (PPMd), 14 (LZMA) and 8 (DEFLATE). Its size, SHA256 and Git blob are fixed. Its original source manifest is also pinned. Every original entry is independently decompressed by libarchive and checked against that manifest before any compressed bytes are reused.

Unchanged source entries reuse the exact original compressed payload. Changed/new entries use the smaller of deterministic DEFLATE 9 and ZIP LZMA. Each output path gets its committed Unix mode and the selected commit's UTC timestamp; entry order is fixed. The compression implementation versions are recorded. Repeatability assumes the same Python/zlib/LZMA toolchain.

The size limit is strictly below 26,000,000 decimal bytes. Equality fails. The complete calculated size includes both ZIP headers, UTF8 names and all metadata. Final export checks actual length again and independently reads every output entry with libarchive, checking exact membership, modes, sizes, SHA256, Git blob IDs and CRC32. The complete target Git tree must be reconstructable from the output plus the pinned omitted duplicate-archive leaf. Only then is a final filename linked into place without overwriting an existing file.

Users should extract this mixed-method ZIP with 7-Zip. Some older ZIP extractors do not support PPMd or LZMA. It is one direct source ZIP, not an XZ/TAR archive, and it requires no joining tool or extra parts.

## Runtime

Use Python 3.12, Git, libarchive, and the Python binding libarchive-c==5.3. The dedicated Ubuntu workflow installs only that pinned Python binding. No application signing key is needed.

Run the focused checks:

    python3 -B -W error::EncodingWarning -m unittest discover -s .github/source-export735 -p test_export_source735.py -v

Inventory requires full immutable values:

    python3 -B .github/source-export735/export_source735.py \
      --repo /path/to/repository \
      --commit FULL_FINAL_OR_REVIEW_COMMIT \
      --expected-tree FULL_SOURCE_TREE \
      --expected-application-tree FULL_APPLICATION_TREE \
      --output /fresh/path/outside/the/repository

Final export additionally requires:

    --mode export \
    --final-release-commit SAME_EXPLICIT_DELIVERY_SOURCE_COMMIT \
    --public-metadata PATH_TO_COMMITTED_PUBLIC_RELEASE_VERIFICATION

The public-metadata option may repeat. It must refer to nonempty tracked files. This gate makes the intended source snapshot explicit. The exporter records the committed public metadata exactly, including any incomplete binary validation. It does not accept APK, AAB, Windows, or SyncAPI builds or infer binary acceptance from file presence. Provenance records sourcePackageOnly:true and binaryAcceptanceVerifiedByExporter:false.

The output directory must be fresh and outside the repository. Inventory emits only the versioned guide/manifest/provenance and SOURCE-EXPORT-RESULT.json. Final export additionally emits the verified standalone ZIP. No remote writes, deployment, Git mutation or library saving occur inside the exporter.

## Review evidence

The exporter at commit 0e7493acc8c688b98a2fb90e6c4c06003f850106 passed 17 tests and a complete inventory in [run 48292437264](https://github.com/abdualrhmansaeed12345-wq/Schooll-management/actions/runs/48292437264). That inventory selected delivery commit e90567f580df1aa174644c58164815b9677063fa and source tree af28b24b03c6203d35b89f77d72272995dcd6551. It preserved all 3618 original project paths and modes and accounted for all 3649 current source files after omission of the one pinned duplicate archive. Its estimated complete ZIP size was 25,398,594 bytes; this is historical inventory evidence, not the size of a later export.

Each final export reruns the complete inventory against its own pinned source commit, verifies the actual ZIP, and emits SOURCE-EXPORT-RESULT.json with actual size and digest. The delivery workflow also checks the outer GitHub download artifact against the same 26,000,000-byte limit. The separately generated export receipt is the authority for that particular archive. The source's committed VALIDATION735.json remains an honest snapshot of the component build results at its commit.

The original archive is only a compression cache for reproducing this small source ZIP. Application builds use the direct source tree. If the cache is absent from an extracted source snapshot, retrieve its exact pinned Git blob from repository history before running this exporter; no application source file was removed to satisfy the upload limit.
