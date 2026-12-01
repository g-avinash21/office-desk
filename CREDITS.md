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

## UI elements (Uiverse.io, MIT)

- Liquid Iridescent Radio — xyzswas (Louis Studios), https://uiverse.io/xyzswas/curly-fish-69
- Segmented radio — Yaya12085 (Yaya Mohamed), https://uiverse.io/Yaya12085/rude-mouse-79
- Glass radio — chase2k25 (chandu.exe), https://uiverse.io/chase2k25/slimy-chipmunk-97 (tried; not used on the light theme)
- Segmented radio animation — 00Kubi (Kubi), https://uiverse.io/00Kubi/smooth-termite-31
- Moving-dot radio list — Temani Afif (https://codepen.io/t_afif/pen/abaYxQj) and Pradeepsaranbishnoi (Pradeep Saran), https://uiverse.io/Pradeepsaranbishnoi/wise-snake-15
- YES/NO switch — SouravBandyopadhyay (Sourav Bandyopadhyay), https://uiverse.io/SouravBandyopadhyay/empty-grasshopper-29
- Notifications — xerith_8140 (Xerith), https://uiverse.io/xerith_8140/stupid-panther-7
- Busy loader — alexruix (Alex Ruiz), https://uiverse.io/alexruix/fluffy-starfish-52
- Search glow (dark mode) — Lakshay-art (Lakshay Gupta), https://uiverse.io/Lakshay-art/curvy-earwig-22
- Quick-actions button — neerajbaniwal (Neeraj), https://uiverse.io/neerajbaniwal/sweet-sloth-99
- Radio cards — jubayer-10 (MD Jubayer Hossain), https://uiverse.io/jubayer-10/serious-mule-39
