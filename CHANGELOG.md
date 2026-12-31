# Changelog

Dates are when the change went live on https://g-avinash21.github.io/office-desk/.

## 2026-12-31

### Handbook inside the app
- Guide & handbook now explains every screen, button and check: what it does, why it exists, how to use it, what the app checks by itself, its limits and the law. 188 topics with pictures of a made-up company, a search box, and one PDF of the whole. It takes the place of the older guide.
- Its pictures are kept apart and are opened only when a page is shown, so the app starts as before.

### Faults found while writing it, now fixed
- GSTR-3B Abstract: credit given up to an expense ledger such as "ITC Reversed" or "Ineligible ITC" was taken for a closing entry and left out. It now counts, and the double check follows the same line. A journal that closes GST and gives up credit together counts only what was given up, when the heads prove it.
- Duplicates (health check): a repeat is ticked by itself only when a bill or payment number proves it, never for loan, EMI or account numbers. A whole group can no longer be deleted.
- Client bills: a bill entered in Tally with a later date is found.
- Full reconciliation: a bill in Tally that is not in the 2B shows its full total, not its GST.
- GST year close: RCM payable stays head by head.
- Receipts for sales bills: the voucher ID comes from the bill, so the same receipt sent twice is one voucher; a second receipt for the same bill is asked first.
- Bulk sales: a UPI or sales report is read by its headings in any column order. Failed, refunded and return rows are left out and counted; anything unclear stops the file. Old .xls files are read.
- Batch entry: nothing is made without a debit and a credit ledger; "Replace a month-end lump entry" opens again.
- MSME: each company keeps its own list of micro and small suppliers.
- Undo last change is under Also here on This month. Search finds screens by their present names and by common words.

## 2026-12-30

### GST closing entry with a small balance put to a party
- A year-end closing Journal was still counted as credit in the GSTR-3B Abstract when its last small balance was put to a party or another balance sheet ledger. It is now left out on every screen.
- It is left out only when GST ledgers stand on both sides, the balance is less than the GST moved between them, and there is no sale, purchase, expense, income, asset or RCM ledger in it.
- Bills entered by Journal, tax-only bills, credit reversed to an expense and RCM entries still count.
- The double check by a second method finds these entries by its own working, so it does not say "differs" because of them.

### GST closing entries are not counted as GST
- A Journal, Payment or Contra that balances and holds only GST ledgers, GST payable / paid, the electronic cash or credit ledger, bank, cash, round-off, interest or late fee only moves GST already counted. One rule now leaves it out on every screen.
- GSTR-3B Abstract: it was counted when the GST ledgers are kept under an expense group in Tally, and when Tally gave no Profit & Loss and the vouchers were read instead.
- GSTR-2B check: such a Journal with a party name on it was listed as a purchase.
- Books check: the Rule 42 limit counted its debits as input GST, and the Rule 86B check counted its credits as output tax.
- Credit reversed to an expense, or a bill entered by Journal, still counts.

### Clear, in one place on every screen
- Two buttons at the bottom left: **Clear this screen** (for the next account or file) and **Clear all screens** (for the next client). Clear this screen is grey while nothing is loaded. The bin without a name in the top bar is gone.
- Statement to Tally: Clear now empties every account loaded, not only the one shown, and also the loan paper, the bank, the ledger, the dates and the password. Bank reconciliation forgets its ledger, dates and password too.
- Clear was missing after a loan paper, in GSTR-3B › Invoices and in ITC for GSTR-3B: added.
- Clear pressed while Tally is being read keeps the screen empty.
- Nothing in Tally is changed by Clear. Ledgers, settings and learned rules stay.

## 2026-12-29

### Loan account statements of Union Bank and other banks
- A bank's statement of a loan account (all balances owed to the bank, interest charged and "Loan Coll." rows) opens the loan card, as the Bank of India one does. Before, its interest and payments were offered as bank entries, through Suspense.
- The lender is read from the IFSC. A loan on which only the interest is paid is said so, and no EMI is shown for it.
- A savings or current account with a loan recovery in it is still read as a bank statement.

### Bank of India loan statement
- The "Sweep facility accounts statement" of a Bank of India loan account (the print with bars between the columns) is read as a loan paper. Before, the running balance was taken as the amount and the interest period as the date.
- Each row is proved by the running balance and the closing balance. The card shows, for each year, what was owed at the start, interest charged, paid, and owed at the end, and names the months without a payment.
- The interest is the amount the bank charged, on the bank's own dates: one Journal for each month, or one for the year. Payments are not posted from this paper: they are in the borrower's own bank statement.
- No Journal is offered when a balance does not follow or when the bank has reversed an entry.
- A savings or current account printed the same way is read in Statement to Tally and in Bank reconciliation.

### Full check of Office Desk: 93 faults found and put right
- **Tally:** "Undo" after "Make one Contra" no longer deletes the Contra when the old entries are already gone. "Delete ticked" works only in the company the push report belongs to. An import is not sent a second time when the link breaks. Reads that left out the company and the port now name them.
- **Voucher IDs:** a longer ID, so two different entries can never replace each other. Bank, suspense, cash and bill clearing entries dated from 01-02-2027, and monthly expenses and 2B purchases from FY 2027-28, get it. Earlier entries keep the ID they have, so nothing already in Tally is entered twice.
- **Bank:** both sides of a transfer between own banks are posted once, also when one statement is pushed alone. "Every line to Suspense" posts both sides. Part files of one month are joined. The Suspense XML changes the receipts in Tally instead of making new ones. Month-first dates are recognised by their order.
- **2B and ITC:** amended bills count only the change (Rule 60 CGST Rules, 2017), as the portal does. A ZIP of JSON files is read. IMS and 2B can be loaded together. Purchase Orders are not taken as bills, and purchase returns reduce the ITC. No reclaim journal for reverse charge or for ITC that is not available. A bill in the 2A and not in the 2B is reversed in full (s.16(2)(aa) CGST Act).
- **GSTR-3B and GSTR-1:** Clear forgets the client's name and GSTIN. Files of two GSTINs are not mixed. Entries made twice in Tally are named before any ITC is advised to be moved to expense. Tables that are not read are said.
- **TDS, dues, accounts:** amounts typed with commas are read in full or the line is refused. Names with a comma are kept in 26AS and MSME. Unfiled yearly and quarterly returns stay on Client deadlines after 1 April. Depreciation already booked in the year is asked about before posting.
- **Page:** a dropped file is loaded once and goes to the right screen. The backup holds everything. Full storage is told each time and never hides saved rules.

### GSTR-3B › Invoices (new tab)
- Names the bills behind each month's sales difference between the 3B and Tally. Only months with a difference are read, a part of a month at a time, and nothing is written to Tally. The Abstract is not changed.
- With the GSTR-1 (JSON): bill by bill, also when bill numbers in Tally and GSTR-1 run apart. Without it: a bill is suggested only when value and tax both agree. More than one answer, or none, is said so and the GSTR-1 is asked for.
- Item lines without a GST taxability are pointed out. If the bills read do not add up to Tally's figure, no bill is named.
- Exempt, nil and non-GST purchases (Table 5) are listed with possible bills.
- Excel: Summary, Invoices, Item details, and Exempt purchases when they differ.

### GST menu
- "2B with purchase register" is in Standalone only. In Auto, Purchases & ITC compares the same 2B with Tally.
- With GSTR-2B no longer shows the GSTR-1 folder button.

### Passbook converter: Standalone only
- Taken out of the Bank menu and the guide in Auto mode: Statement to Tally reads the same PDFs, photos, Excel, CSV and text files. It stays in Standalone, which has no Statement to Tally.
- Changing from Standalone to Auto while the converter is open goes to Statement to Tally.

## 2026-12-28

### GSTR-3B Abstract: non-GST purchases
- Table 5 of the filed 3B has two rows. The abstract took only "Composition, Exempt, Nil rated"; it now adds "Non GST supply" too, on the screen and in the Excel, so the difference with the books is right.

### Loan interest month by month
- Bank, Statement to Tally, loan papers: one Journal for each EMI, dated on the EMI, with the monthly table. One Journal for the year is still there as a choice.
- Interest from the last EMI to 31 March is added to that year and taken off the first EMI of the next. It now counts 31 March itself, as the lender's own days do.
- Before posting, the year is read in Tally. Interest already there, posted the other way or by hand, stops the posting, so it is never counted twice.
- Loan money in the lender's statement that is not in the loan ledger is pointed out.

### Loan statements with no running balance (Mahindra Finance)
- Bank, Statement to Tally: a statement of account with "Due Created" and "Repayment Received" rows is now read. The lender is no longer mistaken for the bank whose old loan was closed.
- The reading is proved by the lender's own totals. The year's interest is worked out day by day at each rate and offered as a Journal only when it agrees with the lender's total interest.
- Shows where the loan money went, extra payments that reduced the principal, any amount the lender still holds, interest from the last EMI to 31 March, and a cheque whose cleared amount differs from what was credited.
- With a bounced payment, overdue interest or totals that do not agree, no interest is offered and the reason is given.

### Books split at 31 March (last year is another company in Tally)
- 180 days and April to date now read the last six months of bills from last year's company too, when both are open in Tally. The company on Tally's screen is never changed, and it is read one month at a time.
- Last year's company is accepted by its GSTIN; one with another GSTIN is never used, and nothing is guessed when two fit.
- A small copy of those bills is kept on this PC, so last year's company need not be open every time. The screen says which one is used and on what date it was read.
- When neither is available, the unpaid bills are still listed, with the ITC shown as not known and a note on what to open.
- A late bill of last year in this year's 2B is marked when it is already booked in last year's company, with its voucher number.

## 2026-12-27

### Purchases & ITC: tabs that explain themselves
- Each tab says under its name what it answers, such as "Did the supplier file the bill?" and "Is the supplier paid in time?". Client bills and 2A Excel are under More, so there are five tabs and not seven.

### The last 180 days in the month boxes
- 180 days: boxes for the months of the last 180 days, counted back from today and also across 31 March, with the unpaid amount, its ITC and how many bills are over or due. Everything older is in the first box.
- April to date: each month's box has a 180d line. Unpaid bills from before 1 April are named below the boxes.
- A year that is over is shown as on 31 March, because later payments are in the next year's books. Before, every unpaid bill of that year was counted to today and looked overdue.

### April to date, in every month of the year
- The screen always shows the twelve months of the year chosen at the top. A month to come is a dash; a 2B is Missing only from the 14th of the next month (Rule 60(7), CGST Rules).
- In April it says when the first 2B of the year comes, and where to do March and earlier.
- For a year that is over it names the later 2Bs that hold late bills, up to the last date for the credit (s.16(4), CGST Act). A 2B after that date is no longer asked for.
- Fixed: when the year was changed while this screen was open, the months stayed those of the earlier year.

### Desk 1.7.0
- The installer shows the licence terms (EULA) and installs only after they are accepted. They are also at eula.html.
- New look for the installer: graphite and yellow, like the app.
- Every download button now gives Desk-Setup.exe, the modern window. Desk.msi stays only for IT departments and for the quiet updates of Desk.

### Type them here, and the older accuracy points
**Vouchers**
- Batch entry, "Type them here": a sheet like Excel. Tab and Enter move on, rows can be pasted from Excel, ledgers are chosen from Tally, a red row says what is wrong, drafts are kept. Only ready rows are posted, and Tally is counted before and after to prove they went in.

**GST**
- New: With your Excel (GSTR-3B). The month-wise 3B working typed in Excel is checked figure by figure with the filed returns; the cell to correct is named, with the likely reason.
- 3B against 2B: each tax head is compared, and imports and ISD also when only one side has them.
- GSTR-1 against Tally: an invoice and a credit note with the same number are two documents; exempt sales stand apart; sales booked through other voucher types are read.
- Table 13: the year in 001/25-26 is not taken for the number.
- An amended bill takes the place of the first one and is matched to the bill number in the books. A "CGST %" column is not money.
- ITC kept for later: a bill found in the 2B of its own month leaves the list, and the "claim now" notice stays until the month is done.
- Reverse charge: the tax is counted once; a bill marked "ITC not available" is paid but not claimed. A credit note always reduces the ITC. When your own GSTIN is not known the bill is marked to check.
- The scan for ineligible bills says so when Tally gave no answer.

**Bank**
- 31-02 is not a date. Month-first files (04/15/2025) are read as such. A line that could not be read is counted and said. The closing balance printed in an Excel or CSV is compared with the last entry.
- A workbook with one sheet for each month is joined when the balance runs on; a sheet left out is named.
- Suspense matching: 1,25,000 typed with commas is read whole or refused, never as 1.

**Reports, parties and ledgers**
- Signed accounts against Tally: scans and one-sided (vertical) accounts are read too, only when the lines add up to the printed totals.
- Ledger and FIFO from a later date bring the earlier entries into the opening balance.
- Ledger merge moves the vouchers first and the opening balance last, and only when the books begin in this year.
- Changing the year at the top reads the opening balances of that year.
- Balance confirmation on a past date uses the ledger balance of that date. Letters have one sentence and list for each matter.
- Home: a month Tally did not answer is shown as not read, not as nil. Purchases are compared by the supplier's bill number.

### What was left over from the six sets of books
**Bank**
- Statements printed as pictures: when the only photo in the file is the bank's logo, the whole page is drawn and read. "Page Total" lines are not entries, and the "Grand Total" printed on the paper proves the whole reading. Only doubtful pages are read twice.
- Two downloads of the same months are joined by date, amount and balance, even when the bank words the narration differently.
- Karur Vysya: the payer's name, UPI number and reference are kept with the entry. Before, the first words were lost.
- A lender's account of dues and receipts is never taken for a repayment schedule. Each row is proved by the running balance; overdue interest, bounce charges and other charges stand apart; the year's interest is worked out and offered only when it agrees with the lender's own totals.

**Reports & audit**
- New: Signed accounts against Tally (Vertical financials, card 6). The signed Profit & Loss and Balance Sheet are set beside Tally line by line, with the entry needed. Nothing is posted.
- Turnover limits use the higher of the books and the filed GSTR-3B.
- New checks: sales and purchases booked straight in Payment, Receipt or Journal; own transfers not entered as Contra; same bill number used twice (Rule 46(b)); tax head that does not suit the party; Journals that adjust many parties; loans taken with a debit balance; ledgers in the bank groups that are not banks in use; parties you both sell to and buy from; income under Capital; assets reduced by Journal; optional vouchers. GSTIN is also checked against the State and PAN in Tally.
- Gaps in bill numbers are looked for only inside one run of numbers.

**Everywhere**
- Optional and cancelled vouchers, delivery notes, orders and memorandum vouchers never count in a figure.
- A tax statement (AIS / 26AS) of another year is refused, with the reason.

### Gaps found by running the app on six real sets of books
Every point was tested first; what already worked was left alone. Each fix has a permanent test with made-up names and figures.

**Bank**
- The bank named in a UPI or NEFT line is the other person's bank. It is taken as the client's own bank only with proof: the client's own name, own account number, or the same reference in the other statement.
- A statement that is already in Tally is not posted again: lines are found by UPI / UTR number, date and amount, and read once more just before posting. A branch or batch number common to two payments does not make them one payment.
- Before posting it asks when the statement is of another year than the open company, and, once for each account, when the statement does not show the client's name or account number.
- The ledger for a line is shown as sure only on evidence: the same payee went to that ledger before, or the payee's name is the ledger's name. A payee who went to two ledgers is asked about. A bare guess goes to Suspense and is only named ("Maybe ..."). In Auto, the three months before the statement are read by themselves to learn the payees.
- Loan instalments need the lender's name or loan number to match, not only the word "loan".
- Statements: ".13" is read as 0.13, charges printed below the closing balance are not entries, and OneCard statements are read with repayments and refunds as credits and proved against the total due.
- Bank reconciliation: money that went and came back in one Contra is two lines; an amount printed on no statement is explained and matched with Tally; a Journal that only moves the balance is named.

**2B with purchase register, This month**
- The GSTR-2B Excel is read with its GSTIN. New results: "Matches, details differ", "Probably the same bill" and a separate "Reverse charge".
- Every GST difference above ₹1 is shown, with the credit allowed (s.16(2)(aa) CGST Act).

**Outstandings, TDS, financial statements**
- Money kept on account is set against the oldest bills, so open bills never add up to more than the balance of the party. A party kept without bills is worked first in, first out.
- TDS on purchases is read even without a TDS ledger; a ledger that stands for many sellers is left out; a TDS receivable ledger is never taken as payable.
- 26AS: the income booked for each deductor is shown before GST, and less income in Tally is pointed out. A "TDS Receivable 194Q" ledger is included.
- Financial statements follow the year chosen above; an overdraft in debit is shown as bank balance, a loan ledger in debit as money given.

**Health check**
- Repeats are told apart by UPI / UTR or bill number. Wages and farm purchases in cash are asked about, not counted as a breach. 40% sales are no longer taken as exempt. A GSTIN printed only on the bill counts.
- New checks: cash of ₹2,00,000 or more paid, large cash at the year end, Journals on a bank, Rule 42 by month, property TDS, loan interest not booked, 12% and 28% after 22-09-2025, GSTINs, and Form 3CD clause by clause from the books.
- One GSTR-3B by itself: asks if exempt sales are inside 3.1(a).

**Home**
- Plain notes when a year has only bank entries, a bank is overdrawn without being an overdraft, or counter sales stand as a customer.

## 2026-12-26

### 2B with purchase register: Auto reads Tally by itself, and bills match without a bill number
- Auto: add the GSTR-2B and the purchases are read from the company open in Tally, by themselves: only purchases, a week at a time, nothing is changed in Tally. The 2B of another GSTIN is refused. An Excel register can still be used instead.
- Auto and Standalone: a Tally register without the supplier's bill number was compared on Tally's own voucher number, so nothing matched. Such entries are now paired by GSTIN, amount and date, one entry with one bill.
- New results: "Entered twice?" (same supplier, amount and date, and only one such bill in the 2B), "Reverse charge", "No ITC taken" and "No GST in it". When one bill of a supplier is left on each side, or it is booked under the supplier's GSTIN of another state, the row says so.
- 2A / 2B, This month: a blank bill number in Tally no longer turns every bill into "check"; each entry answers for one bill only; a second entry of a matched bill is listed under mistakes in Tally; a reverse-charge or mixed-rate bill that is already entered is not asked for again.

## 2026-12-25

### Bank: ICICI "Detailed Statement", and a true result after sending to Tally
- ICICI's Detailed Statement cuts each amount over two lines. It is now read cell by cell: 8 statements, 8,045 entries, every one proven by the running balance. Statement to Tally, Bank reconciliation and the Passbook converter all use it.
- A statement whose own balance proves less than half of its entries is not used at all. Before, a new page layout could give wrong entries without a word.
- After sending, the bank ledger is read again from Tally and the app says how many entries are really there, in which company and for which dates. Entries that did not go in are named, and "Send again" skips what is already in.
- Suspense clearing reads the Suspense ledger again after posting and names any receipt still lying there.
- The app no longer makes up a bank ledger ("ICICI Bank A/c") or party ledgers. If the bank ledger is not in the open company, nothing is sent and the app says so. A line whose ledger is not in Tally goes to Suspense.
- Two entries of the same amount on one day keep separate IDs, so a second sending never writes over the first.
- Bank reconciliation no longer stops to ask when Tally has fewer dates than the passbook, or when the only ledger of that bank has no account number in its name.

### GST Abstract: a 3B made too early is found
- When the RCM in a 3B is exactly the entries up to an earlier date of the month, section 5 says so, and the new section 4D of the Excel lists every voucher left out with its date, number, ledger, value and tax. Ledgers that the 3B leaves out altogether are named apart. Nothing is said when more than one reading fits.
- Interest on September 2025 runs from 25-10-2025, the extended due date (Notification 17/2025-Central Tax, dated 18-10-2025).

### GST Abstract: the RCM difference names its ledger
- When one RCM ledger, or one pair of ledgers, is exactly the month's difference in value and in tax, section 5 names it. When more than one answer fits, none is named.

### Wrong tax, credit or advice (group 2 of the accuracy list)
- Advance tax: a HUF no longer gets the rebate that only an individual gets [s.156 of the 2025 Act; s.87A of 1961]. Years before FY 2025-26 are not worked out, because the slabs were different; FY 2025-26 shows the 1961 sections.
- TDS check: a payee who had TDS on one bill and none on the next is now shown, with TDS booked and the least that is due. One bill on two ledgers is one bill for the ₹30,000 limit (also in Auto-TDS). Limits before 1 April 2025 are used for older years. Last year's unpaid TDS is cleared first.
- GSTR-1: an amended bill adds only its change to the month (Tables 9A, 9C), not the whole bill again. If the month with the first bill is not loaded, the app says so and gives no advice to pay.
- GSTR-2B Excel: ITC Availability, its reason, reverse charge and place of supply are read; the B2BA, CDNRA, ISD and IMPG sheets are read; any other sheet with bills is named.
- An amended credit note no longer removes the invoice with the same number.
- 2A / 2B against Tally: "Accessories", "Processing" and "Real Estate" ledgers are never tax. 180 days: bill 45 of this year does not take the date of last year's bill 45.
- Letters to customers and deductors no longer carry lines about our own input credit.
- Home profit card: a net credit in purchases or a direct loss keeps its side.
- Form 26AS: entries not confirmed (status U, P, O) are named, with the amount. Cash checks: a day's cash sales are a check, not a violation; money lent by the client is not in the loan-in-cash check.

### Desk 1.6.2
- A minimised window no longer closes by itself. A window that breaks comes back by itself; the browser with its blue bar is used only if the window cannot open at all.

### GST Abstract: only real tax ledgers are tax
- The group in Tally decides (Duties & Taxes), then Tally's duty head, then the name. A sales, party, expense or bank ledger is never tax, whatever words are in its name. "CGST on Purchase 9%" under Duties & Taxes is tax.
- The double check uses the group tree by itself, so it no longer agrees with a wrong first working.
- Rent, commission or an asset sold by Journal is output tax. Rent, packing and other income with GST are part of the sales comparison (section 4B), and advances have their own line when the tax on them is in a ledger of its own.
- With inventory: a bill with only rent keeps its tax; a payment or set-off is not ITC; an RCM expense ledger in a sub-group is read.
- RCM: "NO RCM" is not RCM. Section 4C lists the ledgers counted, month by month. Credit on RCM stays with RCM. The time limit for unregistered suppliers runs from the year of the self-invoice (s.16(4), s.31(3)(f), Circular 211/5/2024-GST).
- The return is never copied into the books. A different RCM rate is named.
- "Short paid" and "pay by DRC-03" are not said while the figures are not proved.
- Set-off: cess is counted on both sides (s.11(2), GST (Compensation to States) Act).
- Sales and purchase orders, memorandum and reversing journals are left out by their parent type. A foreign currency amount is read in rupees.

### Entries that could go wrong in Tally
- Move to next month: the voucher is found by its full bill number, year and amount; two that fit are left alone. Only the date is changed, in place. Nothing is deleted, the move is read back, and Undo is there.
- A bill deleted or undone in Tally is offered again. Tally's own voucher number is not taken as the supplier's bill number, and last year's bill 12 is not this year's.
- A blocked bill (s.17(5)) is posted with its GST in the cost.
- An input ledger is not learned from RCM vouchers.
- Bank: a payment and its return on one day are told apart. A cheque entered before the period that clears now is not offered for posting again.

### More entries that could go wrong in Tally
- GST year close: a challan is matched to a bank payment only when a GST ledger, a GST narration or the CPIN says so; the same amount alone is shown as "possibly". What is missing in the files stops the posting. Only the open company's GSTIN counts. A correction posted earlier is not proposed again, and if Tally cannot be read nothing is posted.
- Loan schedule: "Opening Principal" or "Principal Outstanding" is not the principal paid. Opening less closing balance proves the column; if it is not proved, nothing is posted.
- Pasted lists: an amount cut by its own comma (12,500 read as 12) is refused with its line number. Only real GST rates are taken.
- Bill-wise: money is set only against bills that existed on its date and that Tally has by that name; the rest stays On Account. An advance brought forward is used first.
- Cash entries: the entry ID has the date and the company, and Tally is read first, so nothing is posted twice or over last year's entry.
- Day book: when the type of a voucher changes, the old form is deleted only after the new one is read back from Tally.
- 2A / 2B against Tally: a purchase entered by Journal with TDS payable, or with ledgers not named "Input", is found.
- MCP helper: a draft carries its company, shows it on the approval page and is posted only when that company is open. "Committed" means the count agrees. A slip in config.json keeps it read only. Suspense clearing needs the voucher's ID and reads it again.

### GST Abstract: the company by GSTIN, RCM by group, Table 4(A)(3)
- The company of the returns is found in Tally by its GSTIN, so a name spelt differently is no matter. The same name with another GSTIN is not taken. With several companies open, the right one is read by itself. "TallyPrime Active Co." is no longer shown or compared.
- A ledger is reverse charge when its own name or a group above it says RCM or Rev Charge. "No RCM" always wins; in a "No Rev Charge" group only a ledger that says RCM counts. Section 4C shows the group, and lists ledgers that may be RCM.
- Table 4(A)(3) of the 3B is read by itself. If it is not equal to the tax in 3.1(d), the month says "RCM credit does not equal RCM tax". It is not part of purchase ITC and not blamed on the 2B.
- A ledger called only "IGST @ 28%" that is kept under a party group is still counted as tax, and is named in the checks.

## 2026-12-24

### Desk 1.5.5: each action once on a screen
- A download, a read or a push that the bottom bar offers is not shown a second time on the page. In the Passbook converter the choices (Excel, Tally XML) open above the bar.
- Where the big drop box is on the screen there is no separate "Add files" button. It comes back when files are loaded.
- Guide: the search and the link to the example data are at the top, not below the text, and the search works on the list of screens.
- Downloads: Excel files have "Open" too, and XML files do not, as they are for importing in Tally. The folder chosen earlier gives way once to Downloads \ Office Desk; another can be chosen again.

### Desk 1.5.4: files go to Downloads \ Office Desk by themselves
- Edge does not let a page use the Downloads folder itself ("contains system files"). Desk now makes the folder "Office Desk" inside Downloads and saves every file there, with a sub-folder for each client. Nothing has to be chosen, and a file is never written over.
- "Open" in Downloads opens the saved file in Excel or the PDF reader, "Open folder" opens the folder. Desk writes and opens only inside this folder, and only for pages of this PC, never for a website.
- Another folder can still be chosen. If Desk is closed, the file goes to the browser's Downloads as before.
- The top bar shows only the Downloads icon.
- Icons: Desk and the four desks are drawn again, larger and with every edge on a whole pixel, at each size Windows uses (100 to 200 %). The browser gave the taskbar a 16-pixel picture stretched to size; Desk now puts its own sharp icon on its windows. ITC Desk stands on a white tile and Fin Desk has a grey edge, so both are seen on a dark taskbar. `desk/icons.py` draws them.

### Big statements no longer freeze the screen
- Fixed: a statement of 7,618 entries froze Statement to Tally for minutes. Every narration was compared with every ledger from scratch. The work is now done once and kept, in small steps with a count on the screen. The ledgers chosen are the same as before (checked on 1,409 real narrations).
- Fixed: Bank reconciliation took a minute when hardly anything matched. It looks only at the days around each entry, with the same rules and the same answers.
- New: months merged in a jumbled order are put in date order by the running balance, and the screen says so. A month that is not in the file still shows as a break in the balance.
- Months merged into one PDF print one total each: their sum is now used for the check.

### Bank reconciliation: deleting duplicates in Tally
- Fixed: "Voucher does not exist!" when duplicates were deleted. The delete was sent without the voucher date. One entry now goes first and is read back from Tally; the rest follow only the way that worked, 25 at a time, and it stops at the first refusal and says why.
- An entry posted two or three times is now found by the bank's own reference (UPI / UTR number), date, amount and narration. The copy already moved out of Suspense is the one that stays, and an entry whose reference is still open in the bank is never called a duplicate.
- One loader with a count in place of one message for every batch.

### Desk 1.5.3
- Carries the Office Desk page with the changes below. No change in how Desk itself works.

### Bank statements: Bank of Baroda and Axis PDFs
- Fixed: a PDF in which the bank printed every sheet two or three times (Bank of Baroda) was read as that many times the entries. A sheet with the same words, dates and figures is now counted once, and the screen says how many were left out.
- Fixed: in Axis statements the balance and the branch code beside it were read as one number, so balances were lost, small entries were dropped and some debits went to the wrong side.
- New: entries repeated inside a passbook (part of a page printed again) are found from the balance and counted once. Two real entries that look alike have different balances, so both stay.
- The total of debits and credits printed by the bank is now compared with the entries read. If it is not the same, the statement is marked "Check".
- Page notes, footers, web addresses and the bank's name printed across the page no longer enter a narration, and a second narration line stays with its own entry across a page break.

### Downloads
- New: a Downloads button on the top bar. Every Excel, PDF, XML and ZIP made in Office Desk is listed with its client, screen, time and size, and can be opened or saved again for 30 days without working it out again.
- Auto mode: choose a folder once and files are saved there, with a sub-folder for each client. A file with the same name is never written over: the new one is "name (2)". If the folder cannot be used, the file goes to the browser's Downloads and says so. "All as ZIP" puts the list in one file. Uses client-zip (MIT).
- The copies stay in this browser on this computer; nothing is sent anywhere.

### GSTR-3B: exempt purchases
- Fixed: "Why it differs" for Exempt purchases could show the reason of exempt sales. It now names each ledger that makes up Tally's figure, and says when the same amount is in another month's 3B or the year agrees.

### Bank reconciliation: never stuck
- A loader shows while Tally is read and compared, with the ledger, period and seconds taken. on "Tally is read and compared next"
- When the comparison does not start, the screen says why and gives the button for it: Tally not connected, no bank ledger with the passbook's account number (choose from the company's bank ledgers), Tally not answering (try again), or a passbook that may be of another account or client.
- If nothing has started in 3 seconds it starts by itself, once for each passbook, ledger and period.
- When every entry agrees but the opening balance differs, it now says so with the amount. It said "the bank and Tally agree".

### Statement to Tally reads what the Passbook converter reads
- Photos of a passbook (JPG, PNG) can be added in Statement to Tally and in Bank reconciliation. They were taken only by the Passbook converter.
- A PDF with two or more accounts: every account is read as its own bank. Only the first was taken before.
- A second statement finds its own bank and ledger. Before, it could go into the ledger of the file added before it, and two banks whose names could not be read shared one "Other Bank A/c". The bank is now read from the head of the statement only, never from a customer's IFSC in the entries.
- Passbook converter in Auto: "Take to Statement to Tally" hands over the account as checked and corrected there.
- "2B, This month": letters, the reconciliation and the other parts under "Also here" open in the full width of the screen.
- On 27 real statements the entries and totals are the same as in the converter.

### Desk 1.5.2: no .bat files any more
- `Office Desk Auto.bat`, `Office_Desk_Auto.zip` and the two .bat tools are taken off the website. Office Desk no longer makes or asks for a .bat: its messages say "open Desk", and the button downloads Desk.msi.
- At every start Desk closes the old .bat programs, takes them out of the Windows start and moves them, with their hidden helper files, to the Recycle Bin. Before, this was done only when Desk was installed.
- Fixed: with an old .bat program running, Desk's screen said "TallyPrime is not open" though Tally was open. It now says what is really wrong: an old program in Desk's place, Tally busy, or port 9000 turned off in Tally.

### Desk 1.5.1
- Desk.msi, Desk-Setup.exe and Desk.exe carry the new Bank and GST screens below.

### GSTR-3B: Accounting only | With inventory
- The switch for how the client keeps books in Tally is back on the GSTR-3B screen, on the right. It had been moved into Settings.

### GST: new layout
- The whole section is redrawn after the owner's Google Stitch design. Menu: Purchases & ITC, Sales, GSTR-3B, Year close, 2B with an Excel register. Purchases & ITC has one row: This month, April to date, 180 days, Letters, Client bills, ITC for 3B, 2A Excel. Reading, matching, checks and posting work as before.
- GSTR-3B: one screen with three views, With Tally, With GSTR-1 and With GSTR-2B. Press a red figure to see why it differs.
- Sales: every invoice in one table with GSTR-1 and Tally side by side, the difference and what to do; totals month by month.
- Client bills: any cell can be corrected in the table and is checked again at once. A bill can be typed in.
- ITC for 3B (new): Table 4 head by head with the bills behind each figure, ITC still waiting with its last date, the least cash to pay, and an Excel.
- Settings: books, voucher date, differences allowed, names on which no ITC is taken, and letters, in one panel.
- This month: a GSTR-2A loaded alone (JSON or zip, before the 2B comes on the 14th) now lists its bills, what is in Tally and what is to be entered. The list was empty before. After the 11th the bills found only in the 2A are not ticked (office rule).
- 2B with an Excel register says when the file is a 2A.
- Clear now empties GSTR-1, 3B with GSTR-1, 2A Excel and Year close too.
- On two real 2B files (351 and 387 bills) and one of 79 bills, every ITC figure is the same as before the change.

### Bank: new layout
- Statement to Tally, Bank reconciliation and Suspense are redrawn after the owner's Google Stitch design: files and choices on the left, one table in the middle, checks and totals on the right, one yellow button. Titles, help paragraphs, numbered cards and "More" menus are gone. Reading, matching, learning and the checks before posting are the same.
- Statement to Tally: tabs for Need a ledger, Suspense, Between own banks, Already in Tally and To check. Entries already in Tally are marked before posting (one light read of that bank's vouchers), and the button says how many will be entered. A line without its tick is not posted. Each line says why its ledger was chosen.
- Bank reconciliation: the ledger of each missing entry can be seen and changed before it is posted. The Bank Reconciliation Statement stays beside the table.
- Suspense: all receipts in one table, with the possible parties side by side, and any ledger can be chosen where nothing was found. The downloaded file has only the ticked receipts (it had all of them).
- Fixed: on "2A / 2B, April to date" the word "Match" was drawn wrongly in its cell, and amounts that agree now show in green.

### GST abstract Excel
- The month column stays in view when the sheet is moved to the right.
- Fixed: a year-end or monthly GST set-off entry with a ledger like "G.S.T  Paid" (with dots) was read as a purchase bill, so ITC of that month came out wrong, even in minus. Set-off entries are now known also by the ledger's group (Duties & Taxes).
- Fixed: the warnings at the top of the sheet and the word "Fix" in the list of checks showed as "-".

### 2A / 2B, April to date (Auto only)
- GST → Purchases & ITC → "2A / 2B, April to date" replaces "Not in 2A · 180 days". Layout after the owner's Google Stitch design.
- Reconciliation: the GSTR-2A and 2B of all months together (JSON, Excel, CSV or zip) against every purchase bill in Tally, which is read by itself, a month at a time. Each bill shows Match, Differs, In 2A not in 2B, In neither or Not in Tally, the month of the 2B it came in, and what to do. Totals, a month-wise summary, and an Excel with formulas.
- A month whose 2B is missing or not out yet is named. Its bills are not called "not filed", and no letter is made for a bill that may be in it.
- A bill entered under another supplier's GSTIN, entered twice, booked without GST, or with the number typed differently is told apart.
- 180 days: bills not paid within 180 days of the bill date, the ITC on the unpaid part and the GSTR-3B to reverse it in (s.16(2), second proviso, CGST Act; Rule 37, CGST Rules, 2017). Payments not set against a bill are taken against the oldest bills first, and the screen says so.
- Letters: one per supplier for bills not in the 2B, GST that differs, or a GSTR-3B the supplier has not filed (Rule 37A). Zip of PDFs, one PDF, or WhatsApp.
- Fixed: a GSTR-2B JSON loaded on the old screen came in with GST zero and no date on some bills.
- Fixed in all letters: "&" in a supplier's name was printed as "&Amp;". The line "Your GSTR-1 shows other invoices, but not the ones listed below" was also added to letters about bills that were filed.
- Checked on the real books of two clients (about 890 and 2,300 bills, April 2026 on) with 2A and 2B files made from them and mistakes put in: every bill came out as planned, except three that the rules leave to the user.

### Passbook converter with full OCR, a bare Standalone, and the rupee sign in Tally
- Standalone has only three tools now: Passbook converter, 2B with purchase register and PDF tools. The other screens are in Auto only. The box on its Home is removed.
- The Auto | Standalone switch changes the page in place. Files already read stay.
- Passbook converter reads photos (JPG, PNG) and scans. A photo that is tilted, sideways, upside down, in shadow or lying on a table is put right first. The balance column is found by the figures themselves, and a figure that does not fit is enlarged and read again. What could not be read is shown in red.
- Press any entry to correct it, with its picture from the scan beside it. The balances are checked again at once, and the Excel says which entries were corrected.
- Loan papers open in the converter: repayment schedule, statement of EMIs paid and interest certificate, with principal and interest by financial year, an Excel, and one journal for the year's interest.
- One Download button with Excel and Tally XML (Payment and Receipt vouchers against Suspense). CSV is removed.
- 2B with purchase register: several months can be loaded together, the months whose 2B is still missing are named, and each bill says in which month's 2B it is. Tally's own GSTR-3B voucher register can be loaded as it is.
- Fixed: in some PDF statements without a printed opening balance the first entry was taken on the wrong side (paid as received). The column it is printed in now decides. In Auto too.
- Fixed: the rupee sign in narrations came into Tally as other letters when Office Desk talked to Tally directly or when a downloaded XML was imported.

### Desk 1.5.0
- Carries this Office Desk inside.
- Fixed: Desk said there was an update when there was none. The same page published again is not counted, "Desk x is out" shows only when its files are ready to download (and never in the Store version), and an open window offers only a page that is really newer, from Desk itself.

### Standalone: Office Desk without Tally
- New: the switch at the top is now "Auto | Standalone" (it was "Auto | Manual"). Standalone keeps only the screens that work on files, and asks Tally for nothing at all while it is on. Layout after the owner's Google Stitch design.
- Home in Standalone: drop any file. A bank statement, a GSTR-2B, a purchase register or an ordinary PDF opens in the right tool by itself.
- New: Passbook converter. Statements of any bank (PDF, also scanned, Excel, CSV, text) into one Excel or CSV. Files of one account are joined and entries repeated in a second file are left out. Every printed balance is worked out again: an entry that does not agree, or a missing month, is shown in red and never corrected. The Excel has formulas and a sheet by month. Also under Bank in Auto.
- New: 2B with purchase register. The GSTR-2B against a register in Excel or CSV from any software, by the same matching as the Tally screen. A missing column is named, never guessed. Also under GST in Auto.
- In Standalone too: PDF tools, bank reconciliation with a bank book in Excel, GSTR-2A one line per invoice, GSTR-1 with GSTR-3B, advance tax, depreciation, MSME payments, financial statements from a trial balance, due dates and the guide.
- Excel files now carry the worked-out figures along with their formulas, so they also show in a phone preview.
- Checked on 78 real files (loan papers and GST portal ledgers among them are refused, with the reason): 2,304 entries agree with their printed balance; 16 do not, because the statement's own figures do not add up. 2B: 32 mistakes put into a register of 351 real bills, in two layouts, were all found and nothing else.

## 2026-12-23

### Desk 1.4.0: Desk Setup and the Microsoft Store package
- New: Desk-Setup.exe, a setup window of our own after the owner's Google Stitch design. The four ledgers of the icon stack up while Desk is installed. "Start with Windows" is off and "Move my old .bat files to the Recycle Bin" is on. It knows an older, the same and a newer Desk, and says in plain words why something did not work. Desk.msi does the work inside it; on a PC without WebView2 the ordinary Windows windows appear.
- New: a package for the Microsoft Store ("Desk by Avinash G"). The Store installs and updates it, so "Update Desk" and "Start with Windows" are not shown there.
- New: privacy page (privacy.html).

### Desk 1.3.0: Desk Engine, light pages, Desk.msi
- New: one Desk Engine for all four desks. One question at a time, a rest for Tally after a heavy one, and vouchers already read are used again only when it is proved that none was added, altered or deleted. A deleted voucher does not move Tally's own counters, so these are not trusted alone. It compares itself with full fresh readings and stops reusing at the first difference. GSTR-9 Desk uses it with its helper 1.9.9.
- Light pages: the big parts of each page (scan reader, HSN list, PDF fonts and others) are kept beside it and loaded when first needed. Not one letter of a script is changed; a test puts every page together again and compares.
- Light on the PC: Desk does not start with Windows unless you turn it on, and closes by itself 30 minutes after its last window is closed. If an earlier Desk had turned "start with Windows" on, it is turned off once.
- "Old .bat files: Find them" looks on the whole PC, shows the list first, and moves only the ticked ones to the Recycle Bin.
- New: Desk.msi installs Desk for this Windows user, without an administrator. It is listed in Windows under Installed apps and is removed there. Made by GitHub with the WiX Toolset 5 and tried on Windows, window by window. "Update Desk" uses it when Desk was installed with it.
- New look of the first screen and the installer, after the owner's Google Stitch design, with the tools' own icons. New Desk icon: four ledgers, one for each tool, in its colour.

### Bill numbers with a year in them
- Fixed: to compare bill numbers without their year, the end of SI-26/27-3275 ("27-3275") was taken for a year, so every bill of such a supplier looked like one bill. "Entered twice" then listed bills that were all different, and a new bill could be shown as already in Tally. Only a real financial year is taken off now (26/27, 2026-27, 2627).
- The same number in another financial year is another bill (25-26/304 and 26-27/304).
- "Entered twice" shows each amount. When the amounts differ it says that one bill may have been entered in parts, and it asks to compare with the supplier's bill before anything is deleted.

### Desk.exe 1.1.0
- Closes the old .bat launchers by itself, also the hidden one of Fin Desk. "Keep it" moves the old Office, Tally, Fin and ITC Desk .bat files to the Recycle Bin. No other .bat file is touched; the GSTR-9 Desk helper stays, it is still needed for the GST portal.
- "Update Desk": a newer Desk.exe is put in with one press, after its fingerprint is checked.

### Desk.exe: all four desks in one Windows program
- New: Desk.exe holds Office Desk, ITC Desk, GSTR-9 Desk and Fin Desk with the Tally connection inside. It takes the place of Office Desk Auto and the ITC Desk launcher. The GSTR-9 Desk helper for the GST portal stays separate.
- One request at a time goes to Tally, whichever desk asks. ITC Desk keeps its own rules: reads only, and new Journal vouchers.
- "Bring my saved data" moves clients, settings and letter logs of all four desks from the website to this PC, once. The website keeps its copy.

### 2B check: right answer and much faster; Office Desk Auto becomes permanent
- Fixed: the 2B check asked Tally for bills without saying the period. Tally then answered for whatever dates its own screen was on: no bills at all, or no answer for a long time. This was the real cause of "Push to Tally" for every bill. Every such request now carries its dates.
- Faster: the check uses the light report of the GST Abstract (method of tally-database-loader, MIT), leaves sales, receipts and payments in Tally, and reads the GST lines in the same go instead of day by day. On real books one week of 613 vouchers went from 4.6 to 0.1 seconds.
- Proved: the purchases read must equal Tally's own Purchase Accounts total for the same dates, within ₹1. If not, everything is read again without shortcuts. The message shows the total and the seconds taken.
- If nothing has changed in Tally since the last check (its own change counter), the same bills are used at once.
- The page is no longer drawn again after every step of the reading.
- Fixed: when Tally answered before the page had finished loading, the ledger list could stop at the first ledger ("Live · 1").
- Office Desk Auto can be made permanent (press Y once): it starts by itself with Windows, hidden, with an "Office Desk" icon on the Desktop, and keeps its page up to date. For this Windows user only; "Remove Office Desk.bat" takes it off.
- The website offers "Open it there" when Office Desk runs on the PC, and takes the saved settings and letter log along.

### GSTR-2A / 2B, letters to suppliers, and Office Desk Auto
- Fixed: the portal's GSTR-2A file calls the bill date and credit notes by other names than the 2B (idt, cdn, nt_dt). They were not read, so letters printed "Not known" as the date and 2A credit notes were lost. The portal's invoice value is read too, so a bill that also has exempt items is no longer shown as "differs".
- Fixed: when Tally was off, busy or sent nothing, every bill looked new ("Push 315 bills", "No letters needed"). Until Tally is read in full the screen now says so, and nothing can be pushed or written.
- New: a bill in the 2A but not in the 2B is checked for the supplier's filing. Filed after the cut-off: "Filed late: next 2B", no letter (Rule 60(7) CGST Rules, 2017). Not filed: letter.
- Fixed: fully exempt bills no longer count as "Supplier not filed" and get no letter. A bill is never listed twice.
- Fixed: an invoice is never matched with a purchase return (Debit Note) of the same number, and purchase returns are no longer counted as bills to move to next month.
- Reminders: "Second Reminder" only after the reply date in the earlier letter is over. The signature stays on the page with its letter.
- Office Desk Auto now opens Office Desk at http://127.0.0.1:9190/ instead of as a file, so Chrome does not ask to "Allow" the connection each time. Saved settings and the letter log move over once, by themselves. Needs the new Office Desk Auto download once.
- The "Year mismatch" bar no longer shows when the company's books cover the year chosen.

### Double check by a second method
- The GST Abstract (sales, purchases, exempt, output tax and ITC on the bills, every month) is worked out a second time by SQLite (sql.js, MIT), built into the page. So is the profit in Financial statements. Nothing more is read from Tally and it takes about a second.
- If the two workings differ by more than ₹1, the month and the figure are named and the working is marked to be checked before filing. No figure is ever changed.
- It finds mistakes in the working. A wrong entry in Tally is the same in both, and still needs the other checks.

### Tested on five real companies: figures corrected
- Fixed: the main group of every ledger was read as "Primary". Because of this, sales and purchase bills with no GST were shown as taxable when the ledger name does not say exempt, the months said "bills ₹0.00, NOT TALLIED", and the staff-mistake checks stayed silent. All three now work.
- Fixed: Balance Sheet. The profit of the year was counted twice (Tally's "Profit & Loss A/c" already includes it), and stock kept as stock items was left out. When Tally's own opening balances do not agree, the amount and the reason are stated.
- Fixed: payments such as LIC, medical and income tax under Capital Account were given a share of profit. They are drawings. Shares now add up to exactly 100%.
- Fixed: balances were read with only an end date, so a sales or expense ledger could show a few days in place of the year. Both dates are now always sent.
- Fixed: Tally's period was not put back after a read. It is now sent as a report with typed dates, the only kind that moves the period.
- Fixed: a GST set-off entry with a round-off, interest or late fee line was counted as fresh input credit.
- Fixed: a Credit Note entered against a purchase ledger reduced the output tax. The ledger now decides, and the entry is listed so its type can be corrected (s.34 CGST Act). Same for a Debit Note against a sales ledger.
- Fixed: reverse charge on an IGST ledger is IGST (s.5(3) IGST Act), not CGST and SGST.
- Home: a client with no sales or purchases (a doctor, a consultant) shows income, expenses and net profit. The overdraft used is shown under the bank balance. A gross loss says to check the stock.

### GST Abstract: CGST must equal SGST
- New guard: for every month, CGST and SGST in Tally are compared, both ways, for output tax and for ITC. If they differ by more than ₹1, the check names the ledger and the vouchers (s.9(1) of the CGST Act and of the State GST Act). A line below the heading of the Excel says which months.
- Such a gap is no longer explained as "ITC lost: move it to expense". It is a wrong entry or a wrong tax head, to be corrected.

### GST Abstract: GST TDS is not ITC, and a clean title
- Fixed: a ledger such as "GST TDS" whose tax head in Tally is "State Cess" was counted as SGST input credit, because of the word "State". SGST then showed more than CGST. GST TDS / TCS (s.51 and s.52 CGST Act) is claimed in the electronic cash ledger, so it is no longer counted as ITC.
- Fixed: the first month could say "bills ₹0.00, NOT TALLIED" when the ledger list had not yet come from Tally. The list is now read first.
- The heading of the Excel files shows only the title. If something is still to be checked, it stands on its own line below: "Check before filing: ...".

### Financial statements: a gap is never silent
- If the Balance Sheet does not tally, or a ledger such as Suspense has no note, the statement, the PDF and the Excel now say so in red, with the amount and the ledger names. Earlier this showed only in a check that folds away.

### ₹ in place of Rs
- Financial statements show ₹, ₹ thousand or ₹ lakh on screen, in the PDF and in the Excel. Amounts in words ("Rupees Two Lakh … Only") stay in words.

### Every PDF in the new design
- The same look as the screens: a yellow bar beside the title, graphite heads, light grey totals. The handbook has a contents page and a table of steps for each screen. Letters to suppliers stay plain black.

### Every Excel in the new design
- All Excel files share one look: graphite heads, light grey totals with a dark line above, thin grey lines, Calibri. Yellow marks only the cells to fill in; green, amber and red mark status. Six different styles are gone.
- Plain tables now have a proper head that stays in view, and print on the width of one page.
- Compared with the earlier files cell by cell: every value, formula and number format is the same.
- Fixed: in "Download Excel" of a screen's tables, columns such as Age (days), Rate and Date are no longer added up in the Total line.

### Bottom bar follows the screen
- It shows only the buttons that do something on that screen at that moment. Clear and Download Excel come once something is loaded, a posting button once there is something to post, and Push history or Undo once something was posted.
- The Guide has one button, Download handbook (PDF), in place of an Excel of the guide.

### Month close taken out of the menu
- The Month close tab, its guide entry and the "See all clients" links are gone. Home still shows the eight steps of the company that is open.
- With no company open, the dark strip on Home is one thin line.

### GSTR-3B against books: With inventory
- Fixed: in "With inventory", a sales or purchase ledger with "IGST" or "Cess" in its name (such as "IGST Purchase @ 18%" or "Sales @ 28% + Cess") was counted as tax, which overstated ITC and cess. The Tally group of the ledger now decides, not the words in its name.
- Fixed: in the same mode, sales and purchases posted to an exempt ledger are shown as exempt, also when the name is misspelt ("Exemted", "Examted").
- Fixed: in the same mode, a bill that comes from Tally with both its ledger line and its item lines now uses the GST rate of each item. Earlier its exempt items were shown as taxable. The tax was right.
- "Accounting vouchers only": figures not changed. It now says when the ledgers carry no GST rate and "With inventory" should be chosen.
- Fixed: on GSTR-2A to Tally, the last word of "Rounding for Tally" (ROUNDUP) came out of its box.

### Only what the work needs on each screen
- Purchases (GSTR-2B) now shows two parts only: GSTR-2B to Tally, and Letters to suppliers. The letters open by themselves once Tally is read in full and a supplier has to be written to.
- The other parts (reconciliation, mistakes in Tally, ITC for GSTR-3B, ITC flag check, 180-day follow-up, by supplier, ITC register, settings, ledgers) wait under a "More" button in the headline. Tick one to show it; the tick is kept in this browser. A step of the month that leads to a hidden part still opens it, a red dot on "More" says mistakes were found, and a bill flagged "ineligible for ITC" shows by itself.
- The same on GSTR-3B against books, 3B against GSTR-1, Not in 2A, Bank reconciliation, Statement to Tally, Suspense, Batch entry, Outstandings, Client deadlines, Health check and AI approvals.
- Result tables no longer show empty: they come up when there is a result.
- On a narrow window or a phone, the clock no longer sits on top of the tabs.
- Nothing is removed. No change to calculations, to what is read from Tally or to posting.

### Fixes, PDF tools and example data
- Fixed: on Statement to Tally, the Tally bank balance was read with the wrong sign. The opening and closing check, and the check before and after a push, said "does not match" when the two agreed.
- Fixed: on GSTR-1 against sales, the sales read from Tally had the wrong sign. Every normal bill was listed as a "minus sale", and the month totals for B2C and for PDF returns showed a false difference. The bill by bill matching was right.
- Fixed: a long company name pushed the Auto Mode switch over the menu; messages could cover the yellow button; deleting every page of a PDF saved an empty file.
- PDF tools redrawn from the owner's Stitch screen: tools in groups, the first page of each file as a picture, drag to put in order, settings for the chosen tool only, and a list of what will be saved.
- Every switch and either/or choice now looks the same: two words in one box, with the filled part gliding across.
- Screens change in one step. Earlier each part of a screen redrew itself on its own timer. The highlight of the menu and tabs glides to the new place.
- Example data: a link at the foot of the Guide (or `?demo` at the end of the address) opens a made-up company in a new tab. Off by default. It cannot reach Tally or the internet, and does not read or change saved settings.

### New look on every screen (graphite bar, yellow buttons, full gridlines)
- Built from the owner's Stitch designs. The menu sits in the dark bar, the screens of a section in one row below it, then one headline with the figures of the screen on its right.
- Home: the month's eight steps, the business dashboard with colour charts (sales and purchases, main expenses, money to receive), and all screens in seven boxes. Every amount carries the ₹ sign.
- Each screen now has its own shape: bank statement and bank reconciliation as one sum (opening + received − paid = closing), suspense as one question at a time, monthly expenses and GSTR-3B against books as a month grid, TDS with a bar towards the yearly limit, advance tax as one line and four dates, outstandings by age with the right letter for each party, receipts and bills side by side, GST year of 180 days as a bar, client deadlines as a month grid with the clients due on the chosen day, financial statements as a page, PDF tools as a list.
- Once the result is on the screen, the inputs fold away. "Change the inputs" brings them back.
- Bottom bar on every screen: How to use, Excel, Undo, Clear, the last updated time and the main button. A button that posts, deletes or undoes in Tally asks for a second press there.
- Keyboard shortcuts removed (Ctrl+S, Alt+D, Alt+X, Alt+C). Only Ctrl+K for search stays.
- New logo and icon.

### Other changes
- QRMP (quarterly GST filing) removed from due dates, letters and settings. Composition (CMP-08) stays.
- Outstandings: before 5:30 in the morning the age of a bill was one day short. Fixed.
- Receipts against bills: after changing the party, the earlier party's receipts could stay on the screen and be posted under the new name. Now they are cleared, and posting is refused until the new party is read.
- Ledgers together / merge is now a screen of its own under Parties (it was inside Day book changes). GSTR-3B against GSTR-1 shows the months side by side with the reason for each difference. Guide shows one screen at a time. Push history shows the client, and an undone batch can no longer be undone twice.
- If Tally could not be read, the reason stays in view and the inputs stay open.
- Otherwise no change to calculations, to what is read from Tally or to the checks before posting.

## 2026-12-22

### Month close, and a calmer layout on the same Indigo look
- New screen Home > Month close: every client for the month in one table, step by step (bank tallied, 2B loaded, checked with Tally, bills entered, bills not in 2B, letters, 3B filed, 3B agrees with the books). Cells fill by themselves from what the screens recorded on this computer; a pending cell opens the right screen. It replaces the "All clients" window.
- One row on top of every screen in place of three, so the work starts higher. Long help is one line with "More". Home shows names only, with the month on top.
- Shorter search bar with Go (Uiverse, Bodyhc, MIT). Go or Enter opens the first result; before, Enter did nothing.
- Plainer names in Batch entry, Day book changes, Outstandings and Financial statements (for example "Pre-Post Checks" is now "Checks before posting").
- The "Return form" colours were tried and not kept. Letters, PDF and print are as before.

### Other screens overhauled (all except Bank and the TDS, 26AS, Advance tax and GSTR-3B screens done earlier today)
- Bulk sales, Bills not in 2A / 2B, Monthly expenses, FIFO, MSME and Depreciation work out by themselves while you type. The Compute, Run and Stage buttons are gone; rows that are not understood are counted and named, not dropped silently.
- FIFO, Depreciation, cash entries and Day book changes are posted straight to Tally instead of an XML file (the file stays in Manual Mode).
- Day book: "Re-saved" and "Altered" were shown before anything had reached Tally. Now a voucher is marked saved only after Tally has been read back.
- Checks before posting: ledger must be in Tally, invoice number not already in Tally, expense not already booked for the month, depreciation not already booked, cash of 2 lakh or more refused (s.186 of the Income-tax Act, 2025; s.269ST of 1961).
- Bulk sales: one party ledger for all UPI names; a first row with a wrong amount is no longer taken for a heading.
- Monthly expenses: ledgers are picked from Tally; "Same as last month" now takes the net of reversals.
- Negative cash runs by itself and covers every Cash-in-Hand ledger.
- Suspense: every feature kept; reads Tally by itself, plain names, no Approve on a row without a match, look-alike ledgers found by themselves.
- Removed as duplicates: Copy Reminder and Reminders .txt (the letters do this), second Undo, JSON and CSV buttons, repeated page descriptions, three counters on Home.
- Financial statements: Note 3 and Note 11 tables no longer cut off. Guide rewritten for these screens.

**Tally is read by itself; "Fetch from Tally" buttons removed**
- GSTR-3B vs books, TDS on expenses, TDS on purchases, 26AS, Advance tax, Receivables, MSME, FIFO, Depreciation, Bank reconciliation, Not in 2A and GSTR-1 vs sales read Tally once the screen has what it needs (a ledger picked, a file loaded), and again only when something has changed in Tally. Figures typed by hand are never overwritten. In Manual Mode the buttons are back.
- Kept as buttons, because they read the whole company or need a period chosen first: Compliance scan, Day Book, Financial statements, group-company scan, voucher batch, and learning from old entries.

**Accuracy**
- Dates: TallyPrime ignores a plain date for lists of vouchers and ledgers and answers for the period on its own screen. Where that was not the full year, voucher reads came back empty (GST shown as 0). Dates are now sent in the form Tally follows, for every screen.
- RCM and cess are read in full: the 45 and 50 second cut-offs are gone, a read that fails is tried again, and what still could not be read is named on the screen and in the Excel instead of showing nil.
- An empty answer for a month that has sales is reported as not read, never as nil GST. An answer that arrives broken is refused, not used in part.
- GSTR-3B vs books (accounting vouchers): output GST, ITC, cess and RCM are now the figures posted on every bill, read in one pass, not value x rate worked out from ledger names. Where the two differ, the month is named. Checked on a year of real purchase bills with 45 cess ledgers: GST and cess exact in every month.
- Ledgers such as "28+Cess", "CESS @ 28.37" (no % sign) and "Rent received - GST" are no longer left out. A sales or purchase ledger with "cess" in its name is not taken for a cess ledger. A purchase from a supplier called "... Sales Corporation" is not counted as a sale. RCM credit posted to the ordinary input ledger is counted once.
- An old copy (an open tab, or a file in a folder) says so and offers the latest version. The GST abstract prints the version it was made with.
- **3B vs GSTR-1 vs Tally**: Tally is read by itself even when only the GSTR-1 is loaded. IGST, CGST, SGST and the taxable / exempt split are compared, not only totals. A list says why each month differs and what to do, using the books to tell which return looks wrong, with staff mistakes on sales bills. The Excel carries the same list, and is saved as DRAFT when the books are not tallied or the two returns are of different GSTINs.
- **Guardrail**: the sales and purchases of every bill read must equal Tally's own Profit & Loss in every month, within ₹1. If they do not, or anything was not read, the screen says NOT TALLIED or NOT READ with the month and amount, it is read again, the result is not kept, and the Excel is saved as DRAFT.
- GST on cash sales billed with stock items is no longer taken for a tax payment and left out.
- **Staff mistakes in Tally are caught** (GSTR-3B vs books, on the screen and in the Excel): every bill is compared with its own ledger. Listed with bill no., date and party: GST at another rate than the ledger, GST on an exempt ledger, no GST on a taxable ledger, CGST not equal to SGST, IGST in place of CGST / SGST or the reverse.
- Misspelt GST words in ledger names (Examted, CGTS, Purchse, "18 percent") are read as meant, with fastest-levenshtein (MIT); each one is listed so the name can be corrected. Words such as export, reserve and vanilla are left alone.
- Exempt ledgers are recognised however they are spelt (Examted, Exemted, Exmpt). A purchase or sale ledger with no rate in its name, whose bill carries no GST, is taken as exempt, and the screen names it.
- RCM value: an expense ledger with "RCM" in its name was taken for a tax ledger, so its value was missed.

**Speed** (GSTR-3B vs books)
- Tally's own GSTR-3B report, its slowest one, is asked once to confirm, not every month, and not at all where it does not follow the period. Pauses between reads follow how quickly Tally answers.
- Nothing changed in Tally since the last read: the books open at once.

**TDS & income tax: the other three screens rebuilt**
- **TDS on expenses** (was Auto-TDS): reads the year's expenses, the TDS already booked and the TDS paid from Tally, and posts only what is short. Limits are tested bill by bill, with the catch-up when the yearly limit is crossed. Challan table with interest, challans paid but not in Tally, and Form 140 [26Q] quarters with the late fee. The office Excel format stays, now fed from the new working. The old CSV box and its separate late-fee card are removed.
- **26AS against Tally**: file on one side, Tally on the other, matched by themselves. Missing credits are entered straight in Tally against a customer picked from a list (remembered for the company); a name that may be the same party is one click. The import file is gone. Pasted figures without a heading row no longer lose their first line.
- **Advance tax**: works out as you type, the next payment and date on top. TDS / TCS and advance tax paid are read from Tally. Instalments not yet due no longer show interest. Boxes that do not apply to a firm or company are hidden. The calendar-file button is removed.
- Monthly expenses: "Roll-forward (Tally)" is now "Same as last month".

**New: TDS on purchases [194Q]** (TDS & income tax)
- s.393(1) Sl. 8(ii) of the Income-tax Act, 2025: reads the year's purchases, the TDS booked and the TDS paid from Tally, and shows for each seller and month what is due, what Tally has and what is left. 0.1% above ₹50 lakh on the value without GST; returns are set off; ledgers with one PAN are one seller.
- One journal a seller a month in the office's own style, pushed only after a confirmation. Challan table with section code 1031, due dates and late-payment interest (s.398(3)). Years up to 2025-26 show s.194Q, 94Q and Form 26Q.
- Challans paid but not entered in Tally: add the receipt PDFs (portal or older bank counterfoil) or type them. They count as paid, one already in Tally is not counted twice, and the missing payment can be entered from the same place after the bank ledger is checked. Last year's balance is cleared before this year's months.
- Auto-TDS no longer reads goods purchases, so the same TDS is never posted twice.

Full review of the tool: calculations, law, bugs and screens.

**Tally safety**
- Undo deletes only vouchers this tool made, and only in the company they were pushed to. Before, undoing a ledger merge could delete the client's own vouchers.
- Changing the company clears the work loaded for the old one, and is refused while vouchers are being sent. If the company in use is closed in Tally, the tool no longer slides to another open one.
- Ledger merge and Day Book changes read each voucher whole from Tally and change only what was asked: bills, bank details, stock and cost centres stay. The backup file now holds the original vouchers.
- Day Book loads a month at a time for the dates given. The push report reads Tally once per push.
- FIFO sets bills on the receipts already in Tally; it no longer makes them again. Suspense keeps two identical receipts apart, keeps bank details, and reads Tally's reply.
- Messages say what Tally really accepted or deleted. The same entry exported twice keeps the same ID in bulk sales, bank, depreciation, cash and 2B reversal files.

**Bank**
- Identical passbook rows are kept; only the overlap between two files is dropped (the 21 Dec note on this was wrong).
- A receipt and a payment of the same amount are a reversal only with reversal wording or the same reference.
- Overdrawn balances ("11,000.00-", a Dr/Cr column after Balance) are read on the right side. A statement without balances shows "not known", never 0.00.
- Dates such as 05-Nov-2026 are read; a date that cannot be read is refused instead of becoming today.

**GST**
- Letters on the 2B page open only after Tally has been read completely. The heading that said "none needed" with a letter due is fixed.
- ITC reversal: no journal for credit notes; a bill blocked under s.17(5) CGST Act is reversed in full. SGST credit is used for IGST only after CGST credit (s.49(5) proviso).
- A deferred bill is kept in the ITC register even when the supplier has another bill of the same amount.
- Rule 37A dates run from the year the credit was taken. GSTR-3B extensions for December 2024 (Notification 2/2025-CT) and March 2026 (Notification 1/2026-CT) added.

**Income-tax**
- Employee PF (s.29(1)(e)), dividend (s.93(2)), cash withdrawal, advance-tax and remission sections corrected to the Income-tax Act, 2025.
- Depreciation is worked on the block, not each ledger; goodwill has no depreciation; goods vehicles start at 15%.
- Late TDS interest runs from the month of deduction (s.398(3)). Auto-TDS: bills are taken in date order, no assumed deposit date, lock is per company and year.
- MSME: agreed days up to 45; bank rate 6.25%. DIR-3 KYC once in three years.

**Vertical financials**: ledgers in sub-groups go to the right heads (press auto-map again for clients already mapped), opening stock from ledgers is used, and Notes 3, 4, 6, 8, 15 and 21 agree with the Balance Sheet.

**Screens**: letter previews readable in dark mode, one name for the same button, empty screens no longer say "No problems", no office path in the file, labels tied to their boxes.

- Letters to suppliers on the 2B page open only after Tally has been read completely for the loaded bills (the owner's rule: no margin for error). Until then the panel, its Download and WhatsApp buttons and the step strip say why ("Reading Tally…", "Connect Tally…", "press Check again").
- One Download button with a small menu: Zip of PDFs (main), "Send all PDFs on WhatsApp (one chat, not a Zip)", All in one Word file, All in one PDF. On Chrome / Edge for Windows the share box hands the PDFs to WhatsApp, 10 at a time; elsewhere each PDF is saved and WhatsApp Web opens.
- Letters: "GSTR-1 / IFF" now reads "GSTR-1 (or IFF, if you file quarterly under QRMP)": IFF is only for QRMP taxpayers (proviso to Rule 59(2) CGST Rules).

## 2026-12-21

- "How it helps": every screen (except Home) shows one plain line under its purpose on how it helps. The first time an option or button is clicked, a small note beside it says how it helps, then fades after 5 seconds; the same note stays as its tooltip. Nothing blocks the click; Esc hides it. The screen-count numbers beside the menu are hidden.
- Finished the rest of the review:
  - One Push button on the 2B page (the bar that stays in view); the list bar keeps Download Excel; the header button reads "Review N bills".
  - Cash rules cite the Income-tax Act, 2025 with the 1961 section alongside: s.185 (269SS), s.186 (269ST), s.188 (269T); penalties s.450 (271D), s.451 (271DA), s.453 (271E). The cash-deposit flag now says "check the source of the cash and the SFT reporting".
  - TCS on liquor, scrap, minerals, forest produce and toll stays at 2%: that is the rate for tax year 2026-27 after the Finance Act, 2026 (s.394 of the Income-tax Act, 2025); the label says so.
  - Depreciation: a 7th column "Block ceased (Y)". A block whose every asset was sold gets no depreciation and its balance shows as a short-term capital loss in brackets (s.74(3) of the Income-tax Act, 2025; s.50(2) of 1961).
  - Lighter Tally reads: depreciation reads only the fixed-asset ledgers, 26AS only the TDS receivable ledgers (one ledger at a time), and the purchase check one month at a time, instead of the whole company for the year in one go.
  - Statement → Tally: "Suspense only" filter removed (it repeated "Every line to Suspense"); rows going to Suspense now show under "Needs attention".
  - Footer "Updated on" shows the real time of the release.
- Review by three checkers (GST law, bugs, screens), all fixed in one go:
  - GST law: "Wrong tax type" now compares Tally with the 2B's own tax heads (a hotel in another state billing CGST + SGST is not flagged) and is skipped when the company GSTIN is not known; GST booked on bills the 2B marks "ITC not available" or blocked under s.17(5) is now flagged; "Claim now" and reclaim JVs skip bills with ITC not available; the s.16(4) date includes "or the annual return date, if earlier"; Rule 37 citations corrected to Rule 37(1) and 37(3) (Notification 19/2022-CT); reverse-charge bills are held for hand entry so the RCM tax is booked (s.9(3)/(4), Table 3.1(d) and 4(A)(3)); a bill from a bank with GST over ₹500 is asked about, not dropped (loan fees, locker rent); a voucher is never moved without its ledger lines.
  - Bank: reconciliation never pre-ticks "Duplicate in Tally" for deletion and needs the same voucher type and ledger (cheques excluded); two identical rows in one passbook file are kept (the passbook is final); the push to Tally reads only the bank ledgers' vouchers and pushes nothing if that read fails.
  - 2B page: a file loaded during the Tally check makes the check run again; GST read for one company is never reused in another; Clear also clears the letters; a slow month's read is waited for instead of piling week reads behind it; letters show "Not known" instead of GST 0.00, the date in any format, and the invoice value from Tally; one count of suppliers to write to everywhere; a reminder only about the same bills; "Mistakes in Tally" compares full bill numbers for "entered twice".
  - Suspense: one bill is not knocked off by two receipts; the same receipt is not created twice. 26AS: tab-pasted data is read; a books row without TAN is not booked again against its 26AS twin.
  - Screens: no GST on bank charges by default; ledger fields pick from Tally with no made-up names; serious letter status in red; Undo is off when nothing was sent; the row "Letter" button opens that supplier; WhatsApp says it counted as sent; step strip wraps at 1366; better contrast; plain words in place of jargon; menu counts removed; em dashes removed from screen text.
- Mistakes in Tally / "GST differs from 2B": only ledgers under Duties & Taxes count as GST. A purchase ledger whose name has IGST / CGST / SGST in it (e.g. "IGST PUR @18%") was counted as tax, so a correct bill showed "GST in Tally ₹3,063.52, in the 2B ₹467.32" (Value Mart, Pluxee 2159). The same fix applies to the "Wrong tax type" check.
- Letters: the invoice value of bills dated into a later month is read from Tally in the same small read as their GST (the supplier's line in the voucher), so it no longer shows "Not known" (Megha Enterprises 3171: ₹1,575). If a value is still not known, the total says "+ not known" instead of looking complete.
- Letter subject shortened to "Invoices not reflected in our GSTR-2B".
- Letters to suppliers (2B page and 2A follow-up): the main button now saves a Zip with one PDF per supplier (001_Supplier.pdf, 002_…), so each letter can be e-mailed on its own. "All in one Word file" and "All in one PDF" stay as the other choices.
- Rephrase button removed: wording now changes by itself. Each supplier gets one of the three wordings, and a reminder moves to the next one. Figures, dates and sections never change.
- Letters to suppliers on the 2B page: only bills dated in the 2B month are written about (for the Nov 2026 2B, bills of 1 to 30 Nov). Older bills are left to their own month's letters; a bill whose date is not known is kept so it is not missed.
- Letters to suppliers: bills already entered in Tally but dated into a later month because they were not in the 2B (the office posts them on the 1st of a later month: e.g. Cropeo bill 012 of 05-11-2026, entered as voucher 1001 on 01-12-2026) now get a letter. Taken: purchase bills whose bill date is up to the end of the 2B month, whose voucher date is after it, and that are in neither the 2A nor the 2B loaded (GSTIN and bill no., also without the year suffix). The letter shows the bill date and the invoice value; the GST is read from Tally with one small read per such date (purchase vouchers of that day only, with their ledger lines), so the letter shows it (Cropeo 012: ₹250). If Tally is slow, the GST stays "Not known" and the letter shows the invoice value.
- Letters to suppliers: every bill the 2B check lists as in Tally but in neither the GSTR-2A nor the GSTR-2B now gets a letter, also when it was not picked up for "ITC later" (each bill once; 2A bills are left to the 2A follow-up).
- This month's work: the lock on "Write to suppliers" added earlier today is removed. The Letters fold and the Letter buttons work at any step again.
- Supplier letters (Word and PDF): the same layout as before, with three fixes. The supplier's name and address no longer spread across the line ("D T D            DISTRIBUTORS"): extra spaces and tabs from Tally's mailing name are squeezed to one, and the To, closing and signature blocks are left-aligned. The supplier's name is in red. The bill date is never blank: when the row has none it is taken from the bill in Tally (same GSTIN or party and bill no.), and if none is found the letter says "Not known"; the FY follows it. For bills not in the 2B, "GST in GSTR-2B" says Nil instead of "Not known".
- GSTR-2B → Tally: the line under the figures said "Checking Tally for bills already entered…" even when no check was running. It now shows the check's progress while it runs (the dates being read), the reason in red with "Check again" if it failed, or "Check Tally now" if it has not run. The check also starts by itself as soon as Tally is connected with the 2B loaded, not only at the moment the file is loaded.
- GSTR-2B → Tally: the check for bills already entered is faster. Tally now leaves out sales, receipts, payments, contras and credit notes before sending, so a whole month is read at once instead of a week at a time. Journals and other types are still read (a bill may be booked as a Journal). If a month is slow it is read a week at a time; if Tally does not take the filter, or a month comes back empty, that month is read the old way, so no bill already in Tally is missed.
- This month's work: "Write to suppliers" stays locked until every step before it is done (Tally checked, held bills cleared, bills pushed). The Letters fold and the Letter buttons on each bill open only then, so no supplier is written to about a bill that is already in Tally or not yet checked.

## 2026-12-20

- Bank statements: an ATM line that is a charge ("GST @18% on ATM withdrawal Chr", ATM fee, decline charge) goes to Bank Charges / GST on bank charges as a Payment, never to Cash as a Contra. Real ATM withdrawals still go to Cash.

- Loan papers: "Correct this" on the loan card (closed unless opened): set what the paper is, the loan type, the facts (lender, account, amount, rate, tenure, EMI, dates) and the interest and principal for a year from the lender's certificate. A correction is kept for that paper and wins over what is read; changing what the paper is reads it again. The card shows "Corrected by hand" and the Journal says the figures were entered by hand.

- Loan papers: a repayment schedule whose amounts are in lakh format ("1,01,410.00 1,00,262.00") lost rows: part of two amounts was taken for a date. Fixed for every schedule. A schedule's column heading is the row with the dates and amounts, not a title like "Details of Interest and Principal Breakup" (interest and principal were swapped). A schedule with a "Loan O/S" column is a schedule, not a running loan account. Hire purchase statements (Sundaram Finance: debited with the whole amount repayable including future interest, credited with instalments) are read as dues and receipts, never posted as a loan ledger. More facts: "Contract No", "First Instalment Due on", EMI from "148740 * 34". Checked: Sundaram interest and principal breakup ties to ₹25,00,000 principal and ₹4,41,006 interest.

- Toolbars: switches, buttons, the row filter and date fields share one height (36px), one corner radius and one gap on every screen.

- Loan papers, any lender: a statement of account that mentions a sanction letter, welcome letter or Key Facts Statement in a footnote (TVS Credit: "as specified in the Key Fact Statement") is read as a statement of dues and receipts, not as that letter. A "Repayment Details" table (instalment no., due date, due amount, received amount) is recognised as dues. More facts: first EMI from "Instl. Period", loan date from "Agreement Date" or "Disbursed Date". Every loan paper checked before keeps its kind.

- Office Desk Auto.bat now keeps Office Desk up to date: each time it starts, when the PC is online, it fetches the latest Office_Desk.html from the website into its folder (only if it changed; the copy in use is kept as Office_Desk_old.html), checks the download is the real page, then opens it. Offline, or if the website cannot be reached, it opens the copy already in the folder as before.

- Loan papers, tax note: now follows the year of the figures. From tax year 2026-27 it cites the Income-tax Act, 2025 (home loan: interest s.22(1)(b), principal s.123 with Schedule XV; education loan: s.129; business interest: s.32(b); old regime only, not under s.202), with the 1961 section alongside; for FY 2025-26 and earlier it cites the 1961 Act (s.24(b), s.80C, s.80E, s.36(1)(iii)) with the 2025 section alongside.

- Bank statements, any bank: a new reader that does not need to know the bank's layout. An entry starts at a date; it is proven when the previous balance plus or minus one of its amounts gives the balance printed on it (whatever the column order, date style or "Cr" / "(Cr)" / "CR." / bracket notation, and however many lines the narration takes). The bank-specific readers stay; for each file the reader that proves more entries is kept, and an entry that cannot be proven is never shown as proven. Narrations no longer start with a time stamp, branch code or stray "Cr.". New this time: Kotak ("24,270.00(Cr)", was refused as a loan paper), Bandhan loan account (54 of 54 proven, nothing extra), SBI and Canara (real narrations), Yes Bank and Punjab & Sind net-banking pages (no longer labelled loan accounts). Rows that do not add up in the bank's own figures (Kotak 24-03-2023, Punjab & Sind rows missing from the web printout) are flagged, not forced. Every statement checked before reads the same.

- Loan papers: the loan type is shown (home, education, gold, vehicle, personal, business, loan against property) with the right tax note: interest u/s 24(b) and principal u/s 80C for a home loan, interest u/s 80E for an education loan, and for personal, gold or vehicle loans no deduction unless the money went into the business (s.36(1)(iii)) or a house (s.24(b)). The lender is never the borrower's repayment bank; when the letterhead does not name it, the footer or registered-office lines do (Bajaj Finance, ICICI Bank). More facts: "Statement of account for <loan no.>", "Loan creation date", "First instalment due date", "EMI commencement date", "A/c No", "Term of loan (...): 36 Months".

- Footer, on the website only: a small Download switch saves Office Desk as one HTML file; on click "Concept by Avinash G" glitters for two seconds. The saved copy (and every local copy) does not show the switch. Switch design from Uiverse.io by nazar-gavrylyk (MIT).

- Loan papers: a lender's statement of EMIs paid with each EMI split into principal and interest (LIC Housing Finance receipt letter, moneyview / Vivriti app loan statement) is now read as "EMIs paid", and gives the year's interest for the Journal; when the paper does not cover all 12 months of the year it says so. A Swarna / jewel loan account (Canara Bank) is read as a gold loan ledger. More facts are found: "Amt. Financed", "Agreement Number", a rate printed as "Rate of Interest % : 8.20" or "Interest Rate 14.00", the EMI from "Due For Instalment" lines, the tenure of app loans, and the lender is the first name on the letterhead (LIC HFL, not the borrower's bank) or the app's lending partner. Checked on Hero FinCorp, Axis Bank car loan, Canara gold loan, LIC HFL and moneyview papers, and the 20 loan papers checked before.

- Credit card statements: "PREVIOUS STATEMENT OUTSTANDING" printed as the first row (Indian Bank) is now the opening balance, not a purchase; a row with offer text printed to its left on the same line (RBL: "Flat 10% discount upto INR1000 3 Apr 2025 RD RESORT ... 2,793.00") is no longer dropped. Both statements now tie to the total due; every card statement checked before gives the same result.

- GST Abstract: a GSTR-3B filed within a due date that CBIC extended is no longer flagged late. September 2025 was due 25-10-2025 (Notification 17/2025-Central Tax dated 18-10-2025), so a return filed on 24-10-2025 now shows "Filed in the extended time: no late fee, no interest" instead of asking for ₹200 late fee and ₹72 interest.

- New screen, GST → GST close (portal ledgers): load the Electronic Liability Register, Cash Ledger and Credit Ledger CSVs (best: 1 April to 30 April of the next year) and close GST in Tally for the year (default) or one month. It checks the GSTIN of every file and of the Tally company, the company's year, and that the files cover the period and its return; works out from the portal the set-off by head (s.49(5), rule 88A), the credit left, the cash ledger balance and the tax, RCM and interest paid after the period (s.50); classes GST ledgers from Tally's own GST settings (other GST ledgers are mapped once by drop-down, saved per company; an unclassed ledger stops posting); finds every challan in the bank books by amount and date and corrects one booked outside GST ledgers (e.g. Drawings) by Journal; and posts the closing Journal only when books and portal agree within ₹10. Books already closed show "Nothing to post". Checked on a client's FY 2025-26 books: the same entries as the manual closing, to the paisa.

- GST Abstract: a month where exempt / nil sales were filed as taxable in 3B (or the reverse) is now listed under "Differences to explain" with the amount and the GSTR-9 table to use. Before, the month table compared taxable + exempt together and showed nil, while the year table showed the taxable line off by the same amount.

- GST Abstract, lighter on Tally: each book read now asks Tally for its 8 days only (before, every one of about 96 requests made Tally walk through every voucher of the company and then filter), with a short pause between requests. The abstract no longer reads the books at all when Tally has another company open than the returns' (it says which company to open).

- GST Abstract: when the folder holds GSTR-3B PDFs of another year (e.g. Apr-Oct 2026 in a 2025-26 abstract), the screen now says so at once (how many, which year, which months still need their own returns), and each empty month names the wrong-year file instead of only "no GSTR-3B in the folder".

- Office Desk Auto (.bat) opened an old copy: it took the first file named like Office_Desk*.html in the folder, so "Office_Desk (1).html" or a test copy in Downloads won over the new download. It now opens the newest copy, and test / mock / backup copies come last. Running it also stops a bridge left running by an older install before starting the new one (before, the old bridge kept running until the next restart).

- ITC flag check on GSTR-2B → Tally: reads one month of purchase / debit note vouchers from Tally (read-only) and lists bills whose purchase line is marked "ineligible for ITC" while the ledger says eligible (GSTR-3B shows them as conflicts with masters and reverses their ITC in Table 4B). Shows the fix in Tally (Update as per Masters, leaving out bills blocked u/s 17(5) CGST Act or under rules 42 / 43). Runs by itself after every push from the page; bills marked Blocked / No ITC on the page are shown apart as correctly flagged.

- Loan papers: Statement → Tally now says which paper it was given and acts on it. Sanction letter, Welcome letter, Key Facts Statement: terms shown (lender, loan account, amount, rate, tenure, EMI, dates), nothing posted. Repayment schedule (also inside loan papers): each EMI checked (principal + interest = EMI) and the year's interest offered as one Journal (Interest on loan Dr, Loan Cr; Tally ledgers only; fixed ID per loan and year, read back after the push). Interest certificate: the same Journal from the lender's figures, with the 24(b) / 80C note. Loan statements of dues and receipts (EMI due / receipt / arrears): not posted, since EMIs come from the bank statement. Gold loan ledgers in whole rupees are read from their running balance. Bank reconciliation refuses papers that hold no running account.

- Credit cards, more layouts (read by layout, not by bank, since one bank prints several): new IndusInd, new HDFC "Billed statements", timed-row cards ("14 Aug 2025 · 21:31"), ICICI rows with a chart label in front ("Others-100%"). The card's own number is used for its last 4 digits (not HDFC's "Alternate Account Number"). The payment slip (due date + minimum due) is no longer taken as a spend. The opening balance must now match the paisa.

- One PDF with two accounts (HDFC current + savings): cut where a new account number starts in a page header, each account read on its own. Bank reconciliation lists each account as its own statement; Statement → Tally uses the account matching the chosen ledger and names the others.
- A misprinted amount ("150000" where the bank's own balances show ₹2,000.00) no longer becomes a ₹13,818.40 receipt: the amount is taken from the two printed balances and the row is marked "[amount from the balance column]".

- PDF reading: when a page comes out blank (SBI Card draws page 1 in a way the built-in reader skipped), that page, or the whole file if no transaction line was found, is read again with PDF.js. SBI Card statements of 2021 and 2025 now read and tie.
- Credit cards: SBI summary row (previous balance ... total outstanding, CR balances), the card's masked last 4 digits (an SMS short-code is no longer taken for the card), GST lines with a decimal rate ("@ 18.00%").

- Credit cards: more layouts read and proved: American Express (month-first dates, CR on the next line), AU (three-line rows), RBL 2025 (payments beside the summary), SBI's undated GST line, "1% convenience fee" rows, points credits. Total due printed in whole rupees is matched to the paise figure. Worked examples printed on the back of a statement are left out.

- Credit card statements: "Credit Card…" in the Bank selector (like NBFC) opens an issuer box. The card ledger is found from the card's last 4 digits, never typed, and never the issuer's savings account. Each statement is proved against its own summary (previous balance + debits - credits = total due, paise exact; whole-rupee totals handled). Anything that does not tie shows "Check: not fully tied". Kept in Tally as Bank OD: spends are Payments, refunds Receipts, card payment from a bank is a Contra.
- Gemini audit fixes: month count for interest, 393(1) threshold, 26AS sections, comma-safe bank paste, A..ZZ Excel columns, rebate test on total income, safe rollback, P2C swap altered in place, history only for Create.
- Staging gate moved into Purchases as "Bills not in 2A / 2B": Tally ledgers only, fixed voucher IDs, read-back check, Undo last push.
- **Bridge (Office Desk Auto.bat, and the copy the app downloads):** Tally's answer is read as UTF-16 or UTF-8 as Tally wrote it, never Latin-1, so the rupee sign and non-English names come back right in read-back checks. Error replies are always valid JSON. `/api/status` uses the same Tally port as pushes and decodes the company name (A & B, not A &amp; B). The window notes when Tally took over 10 s ("busy, not stuck").
- **Supplier letters:** an amount that is not known prints "Not known" (was a dash); reminder subjects read "(2nd Reminder)".
- **Statement → Tally takes a month in pieces.** Pick several files at once (or one after another): files of the same account are joined in date order and lines present in both files are kept once (counted, so two genuine equal entries on one day stay). Before, a second file replaced the first. A file covering the whole earlier period is treated as a re-read and replaces it.
- **Guard rails for mixed-up files:** each file finds its own Tally bank ledger from its account number; a file of another account is never joined (it is refused with both account numbers named); a file read into a ledger whose number does not match is flagged; if the joined files do not continue the running balance (a missing file, another period) the first break date is named and the push asks first.
- **Cash withdrawals and deposits are a Contra.** Statement lines like ATM WDL, ATW, NFS, CWDR, cash withdrawal, self cheque, cash deposit / CDM / BNA, and a failed ATM withdrawal credited back go to the Tally Cash ledger as a Contra. ATM charges and card purchases do not. A ledger learned as Cash is a Contra. Names that only look like cash (CASHEW TRADERS, CASH CREDIT A/c) no longer land on Cash.
- **"4 · Contra: own banks and cash"** (Bank reconciliation) now also finds cash withdrawals / deposits entered in Tally as a Payment or Receipt and turns each into a Contra (same backup, read-back and Undo). The automatic scan after a push reads only the period just pushed.
- **A suggested ledger that is not in Tally goes to Suspense** (the suggestion is shown in the reason), so nothing new is created from a guess.
- **Bank reconciliation checklist (XState):** "This bank's reconciliation" at the top: passbook read, Tally read, missing entries posted, duplicates removed, Contra checked, differences reviewed, reconciled. Steps tick themselves in order and reopen when something changes; "Reconciled" only when the difference is fully explained. Each step opens what it needs.
- **UI:** Passbook password, From and To sit on one row; the screen description of Statement → Tally mentions several banks and Contra.
- **Bank: one screen for statements.** "Analyse statements" is merged into Statement → Tally. Every statement read stays in a "Statements read" list (period, opening, closing, balance check, own-bank transfers), with Show / Remove, and Excel / XML / Push for all banks together. The table now shows the transfer note and the voucher type. Old links to the analyser open this screen.
- **Transfers between the client's own banks: same day or one day apart only** (was up to 3 days). Narration for such a Contra now reads "Being ₹X transferred from A to B" (it said cash).
- **Bank reconciliation, "4 · Transfers between own banks":** scans Tally's bank ledgers for a Payment out of one bank and a Receipt into another for the same amount (same day or next), entered as two plain vouchers against the same ledger or a suspense / transfer ledger. Ticked by itself only when it is the only match and the narration shows the client's own account; others are listed to check. "Make one Contra": downloads a backup of the two old vouchers, creates the Contra (keeping each bank's reconciled date), deletes the old two only after Tally shows the Contra, then reads Tally again (Contra there, old ones gone, bank balances unchanged). Undo puts them back. Runs by itself after a bank push.
- **Bank push checks:** two equal entries on one day are counted (one in Tally means one is still posted); Tally's opening balance is compared with the statement before pushing (asks if it differs); after pushing, Tally's closing is compared with the statement closing and any difference is reported. Same for "Push all banks".
- **Bank reconciliation "Push missing":** two identical bank lines on one day now get their own voucher IDs (one was being dropped); after the push, lines still not in Tally are named.
- **Ledger fields take only Tally ledgers.** Every ledger field is a drop-down of the ledgers synced from Tally; typing only searches. A name not in Tally is refused and the field goes back; a field holding a name that is not in Tally is outlined in red. The Suspense ledger picker shows its drop-down arrow.
- **Undo last push on the 2A / 2B page.** Takes back the last push from this page: asks first (bills, amount, time, company), deletes in Tally only those vouchers by their ID, in the company that is open (never switches company), then reads Tally back and names any bill still there. Bills go back to "to push". Remembers the last 5 pushes per company in this browser.
- **This month's work now keeps a checklist per client and month (XState, MIT, embedded; works offline).** Steps tick themselves and go in order: 2B, Tally checked, bills checked, pushed, JVs or vouchers moved (only when the office reverses by JV or moves to next month), letters sent this month, ITC for 3B. "Mark 3B filed" stays locked till every step is done. Undoing a push reopens the step. A change after the 3B is marked filed is flagged, to be shown in a later 3B (s.39(9) CGST Act). "Keep the N as is" signs off bills with a difference, with the date; the step opens again if that list changes. "All clients" lists every company and month worked on this PC with its step and what is left.

## 2026-12-19
- **Letters to suppliers: the name, not the GSTIN.** The name is taken from the Tally ledger with that GSTIN, the 2B / 2A trade name of the supplier's other bills, its bills already in Tally, or a name typed here; with no name anywhere the letter is addressed to "The Proprietor / Authorised Signatory" (GSTIN line kept). Same name in the reconciliation Excel.
- **"Not pushed (N) Excel" on the 2A / 2B page:** every bill not going to Tally now (held to check, refused by Tally, duplicate, not ticked, 2A not in 2B), with the reason.
- **Push guard rails, automatic:** (a) the voucher ID sent to Tally is made from GSTIN, kind, bill no. and financial year, so the same bill sent twice (second click, retry, another PC) cannot make a second voucher; (b) if Tally changed since the check, the check runs again right before pushing and bills entered meanwhile are left out; (c) a bill ticked twice is sent once; (d) after the push every bill is looked for in Tally: not found, a different amount or found twice is reported and listed in the Excel; (e) a voucher list that comes back cut off is asked again once, and if still cut off the check stops instead of treating missing bills as "not in Tally".
- **Lighter on Tally:** ledgers, groups and voucher types are read again only when Tally's master counter changes, kept across reloads in this browser (up to 12 hours). Vouchers keep the short in-memory reuse only (a deleted voucher does not move Tally's counter). Nothing heavier is sent; requests still go one at a time.
- **2B: amended bills (B2BA) are labelled.** "Amended bill (B2BA), original no. …" on the 2B page and in the reconciliation Excel, with the note that if the original was in an earlier GSTR-2B and its ITC was taken, only the difference counts now. (Office Desk already counted B2BA, matching the portal's own ITC summary.)
- **GSTR-2A one line per invoice: with "Wait for every party name" off it is Excel only.** Creating ledgers in Tally is locked until the switch is on again, so nothing goes to Tally from a download whose names are not settled.
- **GSTR-2A one line per invoice: "Wait for every party name" switch.** On (as before): Download Excel waits until every party has a name and the two-ledger picks are done. Off: download at once and fill the names in the Excel (Party Master sheet; every other sheet picks them up). The checks that it is the right client's 2A for the right month still apply either way. The choice is remembered.
- **2B reconciliation: a 2A bill not in the 2B that is booked in Tally is now found.** It shows as "In Tally, not in 2B" with its voucher and the step: reverse its ITC by a Journal (GST reversal of ITC) and reclaim it when it reaches a 2B (s.16(2)(aa)). Before, it showed only "In 2A, not yet in 2B" with In Tally "No".
- **2B reconciliation: a bill whose GST in Tally differs from the 2B** (seen from its GST lines) is no longer "Matched" on "All bills": it is "In both, amount or date differs" with both GST figures, the same as on "Tally mistakes" (and not listed twice there).
- **"Tally mistakes" sheet: filter by month.** New column "Entered in Tally" (a real date, so Excel's filter groups it by year and month). A bill entered twice takes the date of its latest entry; a ledger mistake (one GSTIN in two ledgers) has no date, as it is in every month.
- **GSTR-2B reconciliation Excel: "In 2A, not yet in 2B" rows now carry the bill.** Bill no., bill date, taxable value, IGST, CGST, SGST, cess, total GST and bill value come from the 2A (they were blank before), the Total line adds them, and the column heading says "As per GSTR-2A" on a sheet of only such rows. Where the portal file gives no name and there is no Tally ledger, Supplier says "Name not in the portal file" instead of repeating the GSTIN. 2B totals unchanged.
- **More text statement layouts:** dates written "01 Apr 2025" or with a time ("01-04-2025 10:15:00"), whole-rupee amounts without paise (taken only under the amount headings, so a cheque no. is never read as money), balances ending "Cr." / "Dr.", a single amount column with a Dr/Cr column, and semicolon-separated files. The 10 real statements give exactly the same rows and totals as before.
- **Text (.txt) bank statements of many layouts are read.** Every bank box (Statement to Tally, bank import, Analyse statements, Bank reconciliation) now names Text beside PDF / Excel / CSV. Three readers, tried in turn: (1) a dashed rule per column (HDFC); (2) pipe-separated (ICICI "Account Number|Tran Date|…", co-operative banks; a single signed "TXN AMT" column is split into withdrawal / deposit); (3) columns without a rule (Bank of Baroda, Union Bank, Central Bank: the last amount on a dated line is the balance, Cr / Dr kept as + / −, and withdrawal or deposit is decided by the balance going down or up; lines under a transaction add to its narration; page headers, page totals and brought-forward lines are left out; a two-line header such as "Value / Post / Date" is understood). A list with only a "Deposit amount" column is read as deposits. Tested on 10 real text files: HDFC 92/92 rows tie, Bank of Baroda 1,243/1,243, Union Bank 3,637/3,637, 273/273 and 13/13 (withdrawals equal the bank's cumulative totals), ICICI 214/214, DCC bank 25/25, SBI 150/150, Central Bank 101/102 (the bank's own interest line on 31-07-2025 does not add up by ₹95.58, and it is flagged). Account number found for each.
- **Bank statements as fixed-width text (HDFC net banking .txt) are read correctly.** Columns are taken from the dashed line under the header, wrapped narrations are joined back, page headers and the summary are skipped. Works in Statement to Tally, the bank import screen, Analyse statements and Bank reconciliation; the Statement to Tally file dialog now lists .txt too. Tested on an HDFC current account statement for Nov 2026: 92 entries (33 debits, 59 credits), debits and credits equal to the bank's own summary, all 92 rows tie to the running balance.
- **Top bar: the sun / moon switch is removed.** Light / Dark is chosen in the Tally connection panel (click Offline / Online). The remaining items are evenly spaced; the client and year dropdowns are as wide as their text, with a small arrow.

## 2026-12-18
- **GST: six screens merged into three.** Returns vs books (GSTR-3B vs books, and 3B vs GSTR-1 vs Tally), Purchases & ITC (2A / 2B to Tally, Not in 2A · 180 days, 2A one line per invoice Excel) and GSTR-1 vs sales. Each part works exactly as before; the parts sit on a second row on the screen, and search still opens each one.
- **Cards removed:** the Working Mode tile on Home (the top bar switch shows the mode), the nil-balance list in Masters Health (Reports & audit > Audit pack > Unused ledgers checks real use and can delete), and an unused hidden copy of the GSTR-1 vs 3B table inside GST Abstract.
- **Masters Health is now "Look-alike ledgers", under Bank > Suspense clearing** (moved from Home), pointing to Vouchers > Day book changes to merge them.
- **New look (indigo).** Indigo slate palette across the app, the Excel files and the PDFs; Lime and Orange themes removed (Light / Dark stay). New "Balance" logo and favicon. White tab strip, one primary button per screen, uniform tables, filters, pager and corners.
- **Top bar:** quiet controls on the navy bar; Auto / Manual uses the Uiverse switch by cuzpq (gentle-goat-72) and Light / Dark the Uiverse sun / moon switch by KshitijAdhikaree (spotty-insect-89), both MIT, credits in the code. Clock and reminder chips light on the bar.
- **Switches and checkboxes across the app:** Uiverse switch by nikk7007 (smooth-fox-6) and checkbox by SelfMadeSystem (calm-cat-84), MIT, credits in the code.
- **Bottom action bar** on 2A / 2B to Tally and the GSTR-2A Excel screen: the main button and what is still left stay in view.
- **Bank statement to Tally: Suspense by its Tally name.** Pick the company's Suspense ledger (any spelling, e.g. "Suspens A/c"; remembered per company). "Send N lines without a ledger to Suspense" in one click, with Undo; "Every line to Suspense" also applies to the Excel.
- **GSTR-2A: two ledgers with one GSTIN are settled by themselves.** The office rule first: the ledger with no opening balance is used. If both or neither have one, the ledger last used for purchase bills this year (bill headers only, read newest week first, stopping as soon as it is known). A true tie is left to choose. Every pick says why, and "merge in Tally" stays on.
- **GSTR-2A Excel: tab "GSTINs for Tally".** Only the GSTINs that have no ledger in Tally, each once, from A1 down, nothing else (every supplier GSTIN when Tally was not read). In TallyPrime: Alt+G > Create Party Using GSTIN/UIN > Alt+F (Alt+L after release 6.2) > this Excel, worksheet "GSTINs for Tally", column A > Ctrl+A: Tally fetches the names from the GST portal and creates the ledgers. Then Names from Tally in Office Desk (it now always reads Tally afresh). Download no longer waits for names of suppliers that have no ledger yet. A "Create ledger(s) in Tally" button also creates them from typed names (Sundry Creditors, GST Regular, GSTIN, state, no opening balance; checked in Tally afterwards; a name already used by another ledger is not created).
- **GSTR-2A Excel: Party Master** (replaces "Parties"), laid out like the office's own: GSTIN (blue) and the name as in the Tally ledger (yellow until typed). Suppliers with no ledger in Tally come first, marked "No ledger: create in Tally", with their state (from the GSTIN), then the ones still without a name. Ledger in Tally (Yes / No), bills, and a note for duplicate ledgers ("Also in Tally as …: merge them") and same-PAN suppliers. A name typed there flows at once into the Summary, For Tally and By supplier; the file is set to automatic calculation and says what to do if Excel is in manual (Formulas > Calculation Options > Automatic, or F9).
- **GSTR-2A screen:** party names panel made uniform (same box size for typing or choosing a ledger, empty ones yellow, one line of tags: bills, From Tally / Typed here, No ledger in Tally, Choose 1 of N ledgers, Merge in Tally, Same PAN). **Download Excel stays off until every step is done** (client and month, the right 2A, every party named), with a line saying what is left. When the company open in Tally changes, the client and GSTIN on the screen follow it.
- **GSTR-2A Excel: a "For Tally" sheet** (second tab). Only what is typed into Tally, one line per bill: date, party name, bill no., whole ₹ by rate, total, GST (2A) and bill value to check what Tally works out, and an "Entered ✓" column (the row turns green; the total row counts "N of 113 entered"). Every cell is a plain link to the Summary, so the Rounding cell (Summary C6) carries through: on the Nov 2026 file TRUNC ₹12,68,147, ROUND ₹12,68,202, ROUNDUP ₹12,68,264. A party with no name yet shows its GSTIN in yellow.
- **GSTR-2A one line per invoice (Excel), new screen, last in the GST menu.** Load the 2A invoices CSV from the portal (MyReport_Taxable_inward_supplies…), or the 2A JSON / zip. Each invoice goes on one line, keyed on supplier GSTIN + invoice no. (as text, so 2619 stays 2619): taxable value split by GST rate (columns for the rates in the file, so a 3% or 40% line is never dropped), IGST / CGST / SGST / cess, invoice value, the supplier's GSTR-1 and GSTR-3B status. The subtotal line ("-") is never added twice.
  - **Only the right 2A.** Month: you choose it (default last month); a file with bills dated after it, or mostly of another month, is stopped. Client: the JSON carries the client GSTIN and is checked exactly; a CSV has none, so its suppliers are compared with the client's Tally ledgers and earlier 2A files, and a file whose suppliers mostly do not match is stopped ("it matches St.Antony better"). Wrong kind of file (credit / debit note CSV, a 2B, GSTR-1 / 3B), duplicate invoices inside the file, the client's own GSTIN as a supplier, credit notes left out: all said. A stopped file can be used only after ticking "use anyway", and the Excel then says so.
  - **Party names from Tally, automatically.** Read from the company already open in Tally (ledger list only, never switches company), and used only when that company is this client. Two ledgers with one GSTIN: the Sundry Creditors one is used; two creditor ledgers: nothing is guessed, you choose from the list (and are told to merge them). Names typed or chosen are kept for next month; names can also be taken from an earlier workbook's Parties sheet. Same PAN under another GSTIN is shown.
  - **The Excel, with working formulas.** Summary (totals tiles; one line per invoice; the Rounding for Tally cell TRUNC / ROUND / ROUNDUP with a drop-down, each rate rounded then added; checks that turn red: 2A taxable − this sheet, 2A invoices − lines here, rate lines vs the 2A subtotal, invoice value vs taxable + tax; a "Look at" column: GSTR-1 not filed so not in the 2B yet (s.16(2)(aa) CGST Act), bill of another month, reverse charge, amended; totals that follow the filter), By rate (tax ÷ taxable must equal the rate), By supplier, Parties (yellow where a name is missing), 2A Data (the file as downloaded + key and real-date helper columns), How it works. Lookups are INDEX/MATCH and SUMIFS on named ranges, so it works in any Excel from 2010 and in LibreOffice; every formula carries its result, so the figures show even in Protected View. Tested on St. Antony Family Bazar's Nov 2026 2A: 113 invoices, 0% / 5% / 18%, taxable ₹12,68,203.95 and TRUNC ₹1,71,100 / ₹9,99,261 / ₹97,786, the same as the office's own workbook; all 3,082 formulas recalculated in LibreOffice agree with the figures written; the CSV and the JSON give the same 113 invoices.
- **2B page: "This month's work", a live guide.** The Steps chips became one row of steps in order: GSTR-2B loaded → GSTR-2A (asked for only when bills have more than one GST rate, with a click to load it; "not needed this month" otherwise) → Check with Tally → Check N bills → Push N bills → Write to N suppliers → ITC for GSTR-3B. Done steps tick themselves, the next one is marked "Next" and highlighted, and each step does its job on a click.
- **2B page: the portal's zip shows in the file dialog.** "Load file" now lists .zip too, so the GSTR-2A (or 2B) zip from the portal can be picked as it is; the files inside are read.
- **Bills with more than one GST rate: split from the GSTR-2A.** The 2B gives only each bill's totals. Load the client's GSTR-2A JSON (the zip from the portal is fine) with the 2B: each bill held as "more than one GST rate" takes its rate-wise lines from the same bill in the 2A (e.g. AG2111 = ₹64,480 @0% + ₹12,904.72 @5%) and is ready to push, only when the 2A lines add up to the 2B's taxable value and GST within ₹1; otherwise (supplier amended the bill) it stays held with both totals shown. Tested on St. Antony Family Bazar's Nov 2026 2A: 24 of 25 held bills split, the altered one held.
- **Reconciliation "Save as PDF" downloads a real PDF** (A4 landscape, page numbers) instead of opening the print window with "about:blank" and the time on every page.
- **Letters: every supplier the card counts gets a letter.** The step "Write to N suppliers" and the letters list now use the same bills (a bill dated outside the month in Tally, or whose ledger has no GSTIN, was left out of the letters).
- **Bill nos. with the year run together (INV-152/2627).** The "2627" was read as the bill's own number, so every bill of such a supplier looked the same: "Entered twice" in Mistakes in Tally, false pairs, holds. The year is now recognised in every form (26-27, 26/27, 2026-27, 2627, 20262027) when it is its own piece of the number; a bill numbered just "2627" keeps it. A bill that is in Tally with only the year or a prefix written differently (INV-152 / INV-152/2627, CR02086 / 2086, INV-32/26-27 / 32/26-27), same supplier, same amount within ₹1, dates within the allowed days, now counts as in Tally (with a note to correct the number) instead of being held.
- **Letters to suppliers: no more ₹0.00.** For bills in Tally but not in the 2B the letter printed GST ₹0.00, because only bill totals are read from Tally. After the 2B check, the GST of those bills is now read from each bill's voucher in Tally (at most 40); where it still is not known, the letter shows "—" and the invoice value (new column), and says "(invoice value ₹…)". A figure never shown as 0.00 when it is not known, in every letter table.
- **Letters: one letter per supplier per day.** Downloading or printing again the same day no longer turns it into the next reminder (Second, Third…) with a new reference: it is the same letter, same reference.
- **Mistakes in Tally: cleaner card and "Export to Excel".** The header is one line: a single count ("10 mistakes in 7 kinds · 2 to correct first"), GST lines read, Check GST lines and Export to Excel. The kinds sit inside the card as filter chips (click one to see only those). Export to Excel: A button on the card downloads the mistakes on their own (Tally_mistakes_<company>_<period>.xlsx): mistake, supplier, GSTIN, bill no., what is wrong and how to correct it in Tally, with a filter and frozen header; says how many bills had their GST lines checked. The sheet is still also in the full reconciliation Excel.
- **Bills in Tally, not in the 2B: "Reverse ITC by JV".** A third choice beside "Keep the date, defer ITC" and "Move to next month" (which stays the default on a new PC). Passes a Journal with GST stat adjustment "Reversal of Input Tax Credit", Additional details "Others", dated the last day of the return month: Dr GST Receivable, Cr the bill's own GST ledgers (read from its purchase voucher, so each company's names such as "Input CGST" or "CGST @ 9%" are used), with rate and taxable value, Reference = bill no., Reference date = bill date, Goods / Services from the purchase ledger. When a reversed bill comes in a later 2B, a reclaim JV ("Increase in Input Tax Credit", Others) puts back exactly what was reversed, line by line; past the s.16(4) time limit it is not reclaimed. The year's GST-adjustment Journals are read first, so a bill is never reversed or reclaimed twice (JVs passed by hand count too); each JV is read back from Tally after posting. "GST Receivable" (or the name you set) is made under Current Assets if missing. XML download for either. s.16(2)(aa), s.16(4) CGST Act.
- **GSTR-2B: six more checks.** (1) A bill no. with the year anywhere in it (INV/26-27/045 = INV/045, real years only; 045/25-26 and 045/26-27 stay two bills) is found in Tally; one with an O/0, I/1, S/5 mix-up is held to check, not pushed twice. (2) The same bill twice in the 2B (same supplier, date and amount, same number at heart, or the original and its amendment) is held; equal bills with different numbers (Sree Balaji 9294 and 9306) are not. (3) A bill in Tally under the supplier's other GSTIN (same PAN) is held with the voucher named (s.16(2)(aa)). (4) Allowed GST / date difference shown and changeable on the Reconciliation card. (5) ITC at risk by supplier, largest first, on the card, in the Excel ("ITC at risk") and the PDF; the supplier-wise view no longer shows "no ITC at risk" when Tally's GST lines were not read (bill value shown instead, never an estimated GST); credit notes and 2B-above-Tally differences are not counted as risk. (6) Wrong file: GSTR-1, GSTR-3B or Table 8A file, a cut or empty JSON, an Excel without a B2B sheet, the same file twice, a 2B whose GSTIN is not the one of the company open in Tally (read from Tally), and a month outside the year chosen at the top; files inside a zip are checked too. Pushing into a company whose GSTIN is not the 2B's is refused.
- **Every year rolls over by itself on 1 April.** The year list, every module's dates, the statutory calendar (now always up to the end of next year's FY, belated / revised ITR dates for each tax year), the advance tax calculator (instalment dates, interest from 1 April, return due dates, file names) and the TDS fee year follow the year chosen at the top. FY 2027-28 is already in the list. Rates for tax year 2027-28 onward are the Finance Act 2026 rates until a Finance Act changes them; the calculator says so. The 2B / 2A / IMS recon tab now ages bills against today, not a fixed 23-11-2026.
- **Redesign, look "Ledger".** Deep pine top bar with the search, Tally status and the same horizontal tabs (thin underline on the open tab); calm off-white pages, quiet borders, one pine tile for the figure that matters ("ITC you can claim"); one font built in (Manrope), so every office PC shows the same; light and dark both. Presentation only: push, Excel, PDF and every check unchanged (24/24 tests, 2B push still "Push 6 bills to Tally · ₹21,11,878.00" on the NRY test file).

## 2026-12-17
- **New look, PC only.** A flat deep Mint band behind the top bar, menu and page title, with the first tiles overlapping it (idea from a banking dashboard); menu pills see-through white on the band, the open page solid white; the menu row stays at the top while scrolling.
- **Design review (Hallmark, Nielsen heuristics, WCAG, cognitive load, craft rules, ui-skills playbook):** text on the band readable everywhere (was 1.4:1 contrast on some pages); band height right on every page; search list and menus above the page; "How to use" / "Clear" always on the title row; keyboard reaches the screen switcher; a clear 2px focus ring on every control; pill text contrast to 4.5:1; no bounce; figures line up; plainer titles and labels. PC only: 1366 to 1920 wide (and 125% scaling), tiles stay 4 across, below 1280px the page scrolls sideways instead of folding.
- **Mistakes in Tally** (2B page and a sheet in the Excel): a bill entered twice, supplier bill no. empty, bill dated after it was entered, ledger with no GSTIN or a GSTIN that is not the 2B's, one GSTIN in two ledgers, bill no. / date typed differently. Found from what Office Desk already reads. "Check GST lines" reads the matched bills' ledger lines, one bill at a time (up to 40 a click), and adds: IGST used for a Karnataka supplier or CGST+SGST for another state (s.7 / s.8 IGST Act), GST in Tally not the 2B's (s.16(2)(aa)), GST taken on a no-ITC bill. Each line says how to correct it in Tally.
- **Plain words**: every line of the reconciliation, each status pill and tile says in one plain sentence what it means and what to do. Round-off up to ₹1 is no longer reported as a difference.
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
