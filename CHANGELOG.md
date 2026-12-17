# Changelog

Dates are when the change went live on https://g-avinash21.github.io/office-desk/.

## 2026-12-17
- **GST review by three agents (CA, software, UI/UX), combined and tested together.**
  - CA: the "ITC in this 2B" box subtracted credit notes the wrong way (BRR Bakes Nov 2026: now ₹64,467.58 = the 2B's own summary; claim ₹63,624.54, same on box, tile, Excel and PDF). 2B "ITC not available" bills held and kept out of 4(A)(5) → 4(D)(2) (Notfn 14/2022-CT; Circular 170/02/2022-GST para 4.3). Place-of-supply check (hotel in another state, s.12(3) IGST Act; POS 96 per Circular 184/16/2022-GST). Wrong tax type flagged (s.7/s.8 IGST Act). s.16(4): last year's bills in a 2B after 30 Nov are not "claim this month". Reverse charge out of 4(A)(5) (3.1(d), then 4(A)(3)). ISD / import records not pushed as purchases. Wording: office-rule ITC reduces 4(A)(5) (s.16(1)), GSTR-9 Table 8E; Rule 37 reversal 4(B)(2), reclaim 4(A)(5) + 4(D)(1); time limit over 4(B)(2); citations "para 4.3".
  - Software: no false "error" when Tally created every voucher (Tally's reply is a first answer; the read-back decides); a slow Tally no longer downloads XML or re-ticks bills (that risked duplicates); push history keeps the full id so Roll back works. Voucher numbers follow series like PUR-0045 → PUR-0046 and 45/26-27 → 46/26-27, skip used numbers, and warn on Debit Note numbers already used. Move to next month reads Tally's "Not Applicable" marks and leaves vouchers with items, cost centres, bank or TDS details untouched. Mixed-rate rule tightened (₹0.10, 0.2% or ₹1 when heads are whole rupees). Excel check line now really checks.
  - UI/UX: "What to do" column reads as sentences again (page about a quarter shorter); narrower action column; dark-theme text fixed; header "Review & push" goes to the Push button; a Steps strip (check, push, write to suppliers, ITC for 3B); clearer default section order; smaller inner title.
- **Mixed-rate bills from the 2B JSON are held, not pushed at one rate.** The JSON gives one total per bill; a bill counts as one rate only if that rate gives the GST shown (±₹0.10 or 0.6%). CN 683 (₹843.19, GST ₹24.82: 0% + 5%) had been booked whole at 3%.
- **Voucher numbers on push.** A supplier's credit note goes in as a Debit Note numbered with the credit note no. (as the office enters them); voucher types numbered by hand (Manual) get the next number after the highest one read from Tally, instead of 1 for every voucher.
- **GSTR-2B reconciliation, rebuilt.** On the 2B page a Reconciliation card (as per 2B / as per Tally, then Matched, typed differently, differs, possible pair, not in Tally this month / earlier month, no ITC, in Tally not in 2B, in 2A not in 2B) with taxable, IGST, CGST, SGST, Cess, GST, 2B value and Tally total; click a line to see those bills. **Excel**: Summary (live formulas, a check that every 2B bill is counted, ITC for the 3B with the table and Circular 170/02/2022-GST, what to do), All bills (2B side, Tally side, difference, ITC, reason, what to do; filters and frozen headers; totals follow the filter), To push, Check in Tally, Not in 2B, No ITC, Matched, Supplier-wise. **Save as PDF**: an A4 report of the same.
- **Reasons from the figures**: each bill gets a reason worked out from its own amounts, dates, bill numbers and days apart, and an "In short" line that winkNLP picks from the full note; amounts and dates in bold.
- **Bills in Tally, not in the 2B**: choose "Keep the date, defer ITC" (the ITC register) or "Move to next month": each voucher is read in full, deleted and entered again dated the 1st of next month (supplier bill no. and date kept); if Tally refuses, the original is put back.
- **Tally period kept on the financial year.** Tally keeps the dates of the last request as its period (a 2B month read left it at e.g. 1-11-2026 to 31-10-2027). After dated reads, once Tally is free, one small request puts the period back to 1 April – 31 March of the year just read.
- **2B push matches a bill entered by hand**: entry mode "Accounting Invoice" (VCHENTRYMODE), buyer and consignee name, GSTIN, state and country, checked against a TallyPrime export of a Debit Note that Tally accepts (not uncertain). That export also shows original invoice details are not needed for a debit note.
- **2B push: no false "failed".** New ledgers: the push goes by what is in Tally after creating them (read back up to three times, spaces and case evened out), not by Tally's error count; it stops only if a ledger is really missing. Vouchers: after every push the 2B page reads Tally again and, if every bill is there, clears the "Tally took X of Y" warning and says all are entered; if not, it names the bills not found. Nothing is checked when nothing was sent.
- **2B push: supplier on the voucher.** Bills now carry Supplier (Bill from), Mailing Name and Country (India), and the supplier's state from the GSTIN when missing, so Tally no longer lists them under "GST Registration Details of the Party are invalid or not specified".
- **Week view** on Client deadlines (Month / Week switch): one column per day with soft coloured blocks for GST, income tax, TDS and your clients' own dates.
- **Progress bar in the page header**: 2B page "Bills in Tally x / y" with a "Review & push N bills" button; Bank page "Rows with a ledger x / y" with "Review N in Suspense".
- **Follow-up list** on Not in 2A · 180 days: one row per supplier with a status chip (Urgent, Follow up, Check, Letter sent, Done) and a "Letter sent" mark.
- **Screen switcher**: white track, open screen as a solid dark pill.
- **2B push into Tally: no more Uncertain Transactions.** Bills now go in as Accounting Invoice (not "As Voucher"), with the company's own GST registration on every voucher (GSTRegistration, CMPGSTIN, CMPGSTRegistrationType, CMPGSTState: TallyPrime 3.0 schema) and Place of Supply = the company's state. The registration name is read from Tally (Tax Unit) before each push; if it cannot be read, Tally's default "<State> Registration" is used. Also applies to "Move to Machinery".
- **New look across the tool** (idea from the Steadi dashboard, Mint colours kept): summary tiles with a small icon, a big figure (paise smaller) and the note as a coloured pill; the main menu as separate pills; the screen switcher as a grey track with the open screen raised in white; plain buttons as soft filled pills; rounder cards and fields. The 180-day card has summary tiles (reverse now, pay before day 180, suppliers to follow up).
- **180-day check without bill-wise details** (2B page): for suppliers kept without bill-wise details, payments and debit notes are set against the oldest bills first, so the unpaid part is the latest Purchase bills that add up to the closing balance (s.16(2) second proviso, Rule 37). Balance above this year's bills is shown as "last year" to check in last year's books. Purchase bills are read newest month first and the read stops once every supplier is covered.
- **2B page: "In Tally" and "Not in Tally" now agree.** The GST lines of Tally bills are not read (that read froze Tally), so a bill in Tally is matched on its total against the 2B (within ₹1); a different total is flagged. Bills whose supplier ledger has no GSTIN and bills entered as a Journal are found too. Each matched line says how it was found (GSTIN + bill no., or party ledger + bill no.).
- **Wrong file guard** (JSON, Excel, CSV, also in a zip or folder): a file of another client is not mixed with the files loaded; on the 2B page a file of another month is not mixed either, and a month other than this month's return loads only after a yes. Office Desk remembers which GSTIN each Tally company was used with and asks before loading another.
- **ITC register** (2B page): bills in Tally not yet in a 2B (ITC later, s.16(2)(aa)), how long they wait, and the 3B in which each was claimed; Excel.
- **Drop a file anywhere:** GST portal files open on 2A / 2B → Tally, bank statements on Statement → Tally.
- Office rule: no ITC for **Porter** charges (trade name, legal name SmartShift, or its PAN), like bank charges.
- **Amounts in words** (Indian system) in supplier letters, the push button and the Excel summary.
- **Bank narrations:** dates, amounts, UPI ids and codes taken out of the party name (winkNLP, offline).
- **Rephrase:** a fourth wording, plain English.

## 2026-12-16
- **Move sections** on the two GSTR tabs (2A / 2B → Tally, Not in 2A · 180 days): drag a section by its handle (⠿, top right) to a new place. The order is kept in this browser; Reset order puts it back.
- The "Reading Tally…" note beside the connection badge is removed.
- **2B page: By supplier** (GSTIN-wise totals): bills, GST in 2B and in Tally, matched, not in Tally, not filed by the supplier, **ITC at risk** (s.16(2)(aa)) and bills to check, suppliers with ITC at risk first.
- **Excel now has three sheets:** Summary (ITC you can claim, ITC at risk, bills and GST by status), Bills (with a "Matched because" column) and Supplier-wise, with status cells coloured green, amber or red.
- The "Supplier not filed" card shows the GST as **ITC at risk**.

## 2026-12-15 (night)
- **2B reconciliation: automatic matching only when the bill number is off by one character at most** (TOSO / T0SO, NE/277 / NE/2177, SRS500597 / SRS00597) and the GST agrees. The same number in another format (545 and SVT-545/26-27, INV-847 and INV2627-847) still matches. Two or more characters off (H-227 / H-167) is shown as **Possible pair**, unticked, even with the same GST and date, so two separate bills of the same amount cannot hide each other. The Possible pair note now also shows on vehicle and other ITC-checked bills.
- Test added: H-227 vs H-167 with the same GST one day apart lands in Possible pair and is never matched.

## 2026-12-15 (evening)
- **Tally stays responsive:** a short gap after every Tally reply, company scans join the same one-at-a-time line, a note beside the connection badge says what is being read ("Reading Tally: 01-10-2026 to 31-10-2026"), and no push ever sends more than 50 vouchers in one go (bigger ones go in parts and Tally's answers are added up).
- **2B reconciliation about 7 times faster on large runs** (9,400 invoices: 7.2 s → 1.1 s). Results unchanged on the 18,709-invoice check.
- **Long tables** (Day Book, bank statements, payment detail, BRS) show 200 rows a page with Previous / Next. Before, rows after 800, 1,000 or 1,500 were not shown at all.
- **Backup and restore** of Office Desk's saved data (⚙ → Office Desk data on this computer, or Ctrl+S). A copy is kept in IndexedDB and offered back if the browser's storage is found empty. If storage fills up, old push history is shortened instead of saves failing silently.
- Figures in every table line up (tabular numbers).
- Tests: `tests/office-desk.test.js` (`node --test`) and a GitHub check on every push. `README.md`, `SECURITY.md`, this file.

## 2026-12-15
- 2B reconciliation: no pairing on GST and date alone (shown as "Possible pair", unticked); one wrong character pairs only with the same GST; a year right after the number (99/26-27) is read correctly; the duplicate warning is never hidden by ITC notes.
- New ledgers: ALL-CAPS names created in normal case; ledgers already in Tally never touched.
- Letters: ALL-CAPS supplier name and address in normal case; **Rephrase** (three wordings per supplier, figures unchanged); WhatsApp button; the next letter answers the supplier's last reply; no letters when no GSTR-2A is loaded.
- Push to Tally: ledger names re-read before a push that seems to need a new ledger and spelt as Tally has them; Tally's reason shown when it refuses a voucher.
- 2B import: Move to asset ledger for capital goods; totals rounded to the rupee through the round-off ledger; Tally's period no longer changes when Office Desk reads it.
- 2A / 2B → Tally redesigned as one page (stat cards, one bill list, Excel, push), following the office's monthly workflow (2A till the 11th, 2B from the 14th); GSTR-2B reconciliation embedded; ITC rules (bank and payment-app charges, s.17(5) flags); capital goods (s.2(19), s.16(3)).
- Not in 2A · 180 days: IGST purchase ledgers read as purchases; "uploaded next year" uses the supplier's invoice date.
- Tally reads: a date filter Tally honours (was sending the whole year); GST and Tally safety (no automatic heavy reads, week or month-sized reads).

## 2026-12-14
- Business dashboard (KPI cards, month chart, top parties).
- Practice checks: GSTR-1 sales checks, PAN in Auto-TDS, TDS late fee, late-return interest, BRS ageing.

## 2026-12-13
- Mint redesign: top navigation, Home, statutory due-date calendar (GST, income tax, TDS; FY 2026-27 and 2027-28), consistent forms and tables; themes (Mint, Lime, Blaze; light and dark).
- Time and due-date pills on every tab with a reminder card; Save as PDF (offline); TDS fixes, GST rates, advance tax calculator.
