# Certificate assets

The certificate and transfer layouts, borders and corner ornaments are HTML/CSS/SVG authored for this application from the user's layout references. No student data, approved seal or signature was copied from those references.

- Amiri Regular and Bold: https://github.com/aliftype/amiri (SIL Open Font License 1.1). `FONT-LICENSE.txt` is bundled. Original TTFs were converted to WOFF2 without changing glyphs. The embedded fonts keep certificates available offline.
- Yemen emblem: https://commons.wikimedia.org/wiki/File:Emblem_of_Yemen.svg (public domain, contributor Connormah). Downloaded from https://upload.wikimedia.org/wikipedia/commons/8/82/Emblem_of_Yemen.svg . The original SVG is included; a grayscale rendering is used on transfer letters.
- QR Code Generator by Kazuhiko Arase: https://github.com/kazuhikoarase/qrcode-generator (MIT). `QR-LICENSE.txt` is bundled. QR codes encode a local certificate identifier only; they are not an online verification service.

Assets retrieved 2026-09-06. Source TTFs and the conversion script are retained under Assets/CertificateSources and Tests/prepare-certificate-assets.py; only the prepared offline assets are packaged in the application.
