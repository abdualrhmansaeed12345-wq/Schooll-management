# Source735 exporter

This review-branch reconstruction replaces the scratch-only exporter that became inaccessible when the executor disconnected. It has a new source hash and must pass its own tests and actual inventory. It does not claim to be a byte-identical recovery of that earlier program.

## Scope

The default command performs an inventory. It creates no source ZIP. The final export must select the accepted delivery commit, its complete Git tree, and its application tree explicitly. Do not select an earlier compilation commit after release documentation has been added.

The exporter reads immutable Git blobs through one bounded batch and recomputes every blob ID, SHA256 and the complete tree. Untracked files and working-tree edits do not enter the package. The active project must remain735 /13.10.543 with application ID com.alhumairi.schoolmanagement.

All3618 original source paths and modes must remain present. Every current tracked source file is included, including new scripts, tests, public release metadata, and historical SOURCE-MANIFEST/SOURCE-PROVENANCE files. The only omitted current tracked file is the exact duplicate whole-source archive:

- SchoolManagement-734-Complete-Source-Under26MB.zip
-25,210,721 bytes
-SHA256 cfbe60e1f4c192f57815bf187020615404d65bcc1f9b747295ce2a2d2ea6847c
-Git blob2a09541acb8ae43fd7d46b426928566d7b2207c5

The original archive's three packaging metadata entries are outside its3618 source files. The new archive adds separately versioned metadata:

- SOURCE-EXPORT-735-FILE-MANIFEST.json
- SOURCE-EXPORT-735-PROVENANCE.json
- README-EXPORT-735-AR.txt

No tracked historical manifest or provenance is rewritten by the exporter.

## Compression and verification

The original archive is a real ZIP using methods98 (PPMd),14 (LZMA) and8 (DEFLATE). Its size, SHA256 and Git blob are fixed. Its original source manifest is also pinned. Every original entry is independently decompressed by libarchive and checked against that manifest before any compressed bytes are reused.

Unchanged source entries reuse the exact original compressed payload. Changed/new entries use the smaller of deterministic DEFLATE9 and ZIP LZMA. Each output path gets its committed Unix mode and the selected commit's UTC timestamp; entry order is fixed. The compression implementation versions are recorded. Repeatability assumes the same Python/zlib/LZMA toolchain.

The size limit is strictly below26,000,000 decimal bytes. Equality fails. The complete calculated size includes both ZIP headers, UTF8 names and all metadata. Final export checks actual length again and independently reads every output entry with libarchive, checking exact membership, modes, sizes, SHA256, Git blob IDs and CRC32. The complete target Git tree must be reconstructable from the output plus the pinned omitted duplicate-archive leaf. Only then is a final filename linked into place without overwriting an existing file.

Users should extract this mixed-method ZIP with7-Zip. Some older ZIP extractors do not support PPMd or LZMA. It is one direct source ZIP, not an XZ/TAR archive, and it requires no joining tool or extra parts.

## Runtime

Use Python3.12, Git, libarchive, and the Python binding libarchive-c==5.3. The dedicated Ubuntu workflow installs only that pinned Python binding. No application signing key is needed.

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
    --final-release-commit SAME_EXPLICIT_ACCEPTED_DELIVERY_COMMIT \
    --public-metadata PATH_TO_COMMITTED_PUBLIC_RELEASE_VERIFICATION

The public-metadata option may repeat. It must refer to nonempty tracked files. This gate makes an intended final snapshot explicit; the exporter does not itself accept binary builds or infer successful delivery from file presence. Release acceptance remains a separate prerequisite.

The output directory must be fresh and outside the repository. Inventory emits only the versioned guide/manifest/provenance and SOURCE-EXPORT-RESULT.json. Final export additionally emits the verified standalone ZIP. No remote writes, deployment, Git mutation or library saving occur inside the exporter.

## Review evidence

The first actual baseline inventory ran at639dddf575058e71a0cb4b4307555aaf1d83397a in run48288592836. It checked the original archive against current Windows source472ce1521be2abd94cf0e8800d1ea8ff962d3188: all3618 original source paths/modes were present, and3647 current source files remain after the exact duplicate archive is omitted.

windows-integration.json and windows-socket-portability.patch retain the previously reviewed Windows integration. They are provenance records for that source commit, not a claim that the running full installer build has passed.
