# Ideas and credits

Office Desk is one offline HTML file. No code from the projects below is copied into it.
They were suggested as references, and only their **ideas** were written afresh in plain JavaScript.
The repositories were not opened or audited when the ideas were taken; the notes below say what each is
described as doing.

| Project | What it is described as doing | Idea used in Office Desk |
|---|---|---|
| Rakeshks7/gst-recon-engine | GST matching that runs in the browser | Invoice numbers compared after cleaning (INV-2023/01 = INV202301). Office Desk already did this. |
| man-singh-dev/GSTLens | GST validation rules | Money worked in whole paise; IGST vs CGST/SGST checked against the state code; totals must carry through. Used in the background check. |
| arinbiki/GST-ITC-Reconciliation-Engine | Two-pass matching | Exact match first, then a controlled near match. Office Desk already did this. |
| SHalimoosavi/SYJ-GST-Reconciliation | GST reconciliation with many automated tests | Built-in test cases with known answers that run every time the file opens. |
| Tamil-Venthan/Rekvia | Reconciliation with one-to-one pairing | Two identical bills are paired one-to-one and never double-matched. Office Desk already did this; now covered by a start-up test. |
| KedarDamale/Automated-Reconcillation | Reconciliation separating date-only differences | Same invoice and tax with only the date different is marked "timing, not value". |
| Pritish-23/ITC-Guard | ITC risk tagging and supplier follow-up | Risk scoring already existed. |
| SGFGOV/sgf-gstin-validator | GSTIN format and checksum | GSTIN checksum check already existed. |
| danielhaim1/TitleCaser, btxtiger/change-case-all | Title and sentence case with exceptions | ALL-CAPS supplier names and new ledger names in normal case, with short forms (GST, LLP, MG) and initials kept. Written afresh. |
| dave8172/tally-aiagent, puneetkeshav/tally-integration | Safe writes to TallyPrime (described) | Ledger names checked against Tally's own spelling before a push; Tally's reply checked before marking pushed. Written afresh. |
| resilient-tech/india-compliance | Indian GST features for ERPNext | Reference only. |
| aerele/reconciler | Supplier-wise and document-wise GSTR-2B view | Reference only. |
| S-Addithya/GST-Graph-Reconciliation-Engine | Risk levels across GSTR-1, 2B and 3B | Reference only. |

Checks written for Office Desk itself: the Tally input GST ledger vs purchase register check, the
PASS / CHECK audit row in every Excel export, and the SHA-256 code of each source file printed on the
working paper.

## PDF tools and bank statements

| Project | Idea used in Office Desk |
|---|---|
| gitstq/PDFCraft | Compress, trim margins, edit details, PDF to text, extract images, page numbers, watermark — written afresh in plain JavaScript. |
| mahinexe/Fileora | Two pages per sheet, page numbers, PDF to text — written afresh. |
| Repotic (screens described by the user) | Opening/closing balance check, jump to the first balance break, keyboard shortcuts. |

## UI elements (Uiverse.io, MIT) — in use, recoloured to the app's teal

- Loader in "Find the bills" — mobinkakei (Mobeen), https://uiverse.io/mobinkakei/pink-deer-76
- Segmented control — Yaya12085 (Yaya Mohamed), https://uiverse.io/Yaya12085/rude-mouse-79, with the select animation by 00Kubi, https://uiverse.io/00Kubi/smooth-termite-31
- Mode tiles — Pankaj-Meharchandani, https://uiverse.io/Pankaj-Meharchandani/curly-robin-81
- Option cards with a side note — escannord, https://uiverse.io/escannord/purple-gecko-48
- Drawn tick box — PriyanshuGupta28, https://uiverse.io/PriyanshuGupta28/tough-puma-94
- Notifications — Cybercom682, https://uiverse.io/Cybercom682/empty-wolverine-58
- Spinner — NourSafta (Nour), https://uiverse.io/NourSafta/cold-rabbit-94
- Search glow (dark mode only) — Lakshay-art (Lakshay Gupta), https://uiverse.io/Lakshay-art/curvy-earwig-22
- Orbit radio — risabbir (R. Sabbir), https://uiverse.io/risabbir/good-chicken-7 (older screens)

## Language (built in)

- fastest-levenshtein v1.0.16 — Kasper Unn Weihe, https://github.com/ka-weihe/fastest-levenshtein (MIT). Counts how many letters two words differ by, to read misspelt GST words in ledger names.
- sql.js v1.17.0 — sql.js authors, https://github.com/sql-js/sql.js (MIT); SQLite itself is in the public domain. Works out the GST abstract and the profit a second time, to double check them.
- wink-nlp and wink-eng-lite-web-model — GRAYPE Systems Private Limited, https://github.com/winkjs/wink-nlp (MIT). Used by Office Desk Assist to split messages into sentences, find negation and read dates such as "15th December" or "next Monday". Carried gzipped inside the page and unpacked on first use. The intent model is trained inside the page on examples written for Office Desk.

## Checked with

- Hallmark sloplint — nutlope, https://github.com/nutlope/hallmark (MIT). Used to check readability (contrast) of the page; not part of the file.

## PDF reading (built in)

- PDF.js — Mozilla Foundation and contributors, https://github.com/mozilla/pdf.js (Apache License 2.0). Reads PDFs that Office Desk's own reader cannot open, and draws pages of scans for OCR. Carried gzipped in the page; unpacked on first use.

- Download switch in the footer: from Uiverse.io by nazar-gavrylyk, https://uiverse.io/nazar-gavrylyk/evil-dragon-24 (MIT License, Copyright (c) nazar-gavrylyk (Nazar)).

## Downloads (built in)

- client-zip v2.6.0 — David Junger (Touffy), https://github.com/Touffy/client-zip (MIT). Writes the "All as ZIP" file in Downloads.
