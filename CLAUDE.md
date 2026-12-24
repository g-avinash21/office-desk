# Office Desk: working notes for Claude

Offline single-file TallyPrime workbench for a CA office. Live at https://g-avinash21.github.io/office-desk/.

## Owner's standing rules (Avinash G, CA Final student, family tax office in Bengaluru)

These apply to every change, whichever Claude model or plan is used.

1. **Accuracy first.** "Accuracy and Automation" is the motto. Never guess a figure; if data is missing, say what is missing.
2. **Cite the law.** Every legal point names its section, rule or notification (e.g. Rule 42 of the CGST Rules, 2017; s.17(5) CGST Act; Notification 17/2025-CT). Income-tax: from tax year 2026-27 cite the Income-tax Act, 2025, with the 1961 section alongside.
3. **Tally is fragile.** Read TallyPrime only in small steps with time limits; never switch the loaded company; nothing may hang or freeze Tally. Safety checks on any push run in the background without asking the user.
4. **Ledgers come from Tally.** Every ledger field is a drop-down of ledgers synced from Tally, never typed by hand.
5. **Bank reconciliation:** the passbook is final. Post what is missing in Tally, never the reverse.
6. **No client data in the repo.** Never commit statements, loan papers, Tally exports or client names. Test files stay outside the repo.
7. **Test before calling it done.** Check the change on real data (the owner tests against his Tally) and run the repo's tests.
8. **Publishing:** tell the owner what changed and wait for a "yes" before pushing. Fix everything found in one go, then publish once; don't ask "should I fix this?" for each item.
9. **Writing style:** plain, simple English. No em dashes in on-screen text. Desktop first (17-24 inch monitors).
10. **Credit line:** keep "Concept by Avinash G" in the app.

## How this repo is laid out

- `index.html` and `Office_Desk.html` are the **same file** (about 14 MB). Edit one, then copy it over the other so they stay identical.
- The page is built from many small modules, but the build folder is **not** in this repo. Edit the HTML directly: find a function by name, change it, keep the rest untouched. Search before adding; most helpers already exist.
- `Tally_Desk.html` is the older Tally Desk tool kept for reference.
- No .bat files: the owner had them removed for good (24 Dec 2026). Desk (`desk/`) is the only connection to TallyPrime. Never add a .bat, or a screen that downloads one. `desk/testdata/old-launcher.txt` is the last old launcher, kept only to test that Desk closes and removes it.
- `DESIGN.md` is the design system; `CREDITS.md` lists third-party code (e.g. the Uiverse download switch, MIT).
- `tests/` are Node tests with no dependencies: run `node --test` from the repo folder. They pull functions out of `Office_Desk.html` by name.

## Rules learned the hard way

- Bank statements: an entry is "proven" only when previous balance plus or minus its amount equals the printed balance. Never show an unproven row as proven; flag rows where the bank's own figures don't add up.
- ATM *charges* (GST on ATM withdrawal, ATM fee) go to Bank charges / GST on bank charges as a Payment; only real withdrawals go to Cash.
- Loan papers: the lender is never the borrower's repayment bank. Hire-purchase statements are dues and receipts, not a loan ledger. "Correct this" (manual override) stays closed by default.
- GST close: ledgers are classed from Tally's GST settings, with a one-time mapping the user confirms; nothing posts until the mapping is confirmed.
- Tax-ledger test: a line is GST only if its ledger is under Duties & Taxes; purchase ledgers named "IGST PURCHASE @ 18%" are not tax.
- Never write a `//` comment inside a one-line statement: it swallows the rest of the line. Use `/* */`.
- The footer Download switch shows only on the website; saved copies carry `<meta name="od-copy">` and must not show it.

## Standalone (`solo44`, `solo44css`, `soloGate`)

- `soloGate` must stay the first script on the page: it refuses every request to Tally and its helper while Standalone is on.
- The owner wants Standalone kept bare: three tools (`SOLO_SECTIONS`), everything else in Auto only. Do not add screens there unless he asks.
- The Auto | Standalone switch works in place (`odSoloSet`), without loading the page again. It is refused while entries are being posted (`window.tdImporting`).
- Passbook converter: the passbook is final. A balance that does not agree is shown, never corrected (`pbWalk`). Only the user corrects an entry (`pbEdit`), and it is marked as corrected.
- OCR (`/*ocr-full*/` in `TDOCR`): photo straightened, shadows evened, table found by the running balance (`solve`), a figure that does not fit is enlarged and read again. Anything not read but worked out carries `[OCR: ...: check]` and is shown in red, never as agreeing.
- XML files for Tally are written in UTF-16 with a mark (`odXmlBlob`), and direct requests say `charset=utf-8`: otherwise Tally shows the rupee sign as other letters.

## After every change

1. Set the footer stamp ("Office Desk vYYYY.MM.DD · Updated on DD-MM-YYYY HH:MM IST") to the time of this release, then copy the edited file so `index.html` and `Office_Desk.html` match. Write the same date and time (DD-MM-YYYY HH:MM) in `VERSION.txt`: open copies compare themselves with it and say when they are old.
2. `node --test` must pass.
3. Add a dated entry at the top of `CHANGELOG.md` in plain words.
4. Tell the owner, wait for "yes", then commit and push. (The owner has said to publish without asking for fixes he requested; still fix everything found, then publish once.)

## Statement reading (24 Dec 2026)
- Statement to Tally (`pdConvert`), Bank reconciliation and the Passbook converter (`brsReadOne`) use the same parser. Script `rd44` gives Auto the rest of what the converter has: photos, all accounts of a PDF, hand-over (`odPbToTally`). A new file never inherits the bank or ledger of the file before it. The bank comes from the statement head (`pdHeadOf`).

## GST screens (24 Dec 2026)
- Script `gst44` with style `gst44css`: layout only, made like the Bank screens. Roots `#gk-stage`, `#gk-itc3b`, `#gk-a2x`, `#gk-gabs`, `#gk-gret`, `#gk-gstr1`, `#gk-gyc`; "This month" sets the parts of `#p2uMain` in three columns after each `p2uPaint`. Old cards stay in the page, hidden, and open from "Also here". State is `window.GK`; bottom bar buttons are in `gkBar`.
- `gkTable4` (plain function, tested) splits the 2B lines over Table 4 of GSTR-3B; its totals must always equal `caFig`.
- A 2A without a 2B: `p2uRows` lists the 2A lines (`only2A`). With a 2B the list is of the 2B.
- Settings (`#gkSet`) moves the existing boxes into one panel; do not make second copies of a setting.

## Bank screens (tabs pdf, brs, suspense, 24 Dec 2026)

- Script `bnk44` with style `bnk44css` draws `#bk-pdf`, `#bk-brs`, `#bk-suspense`. It is the layout only: the old tables stay in the page, hidden and still drawn, and the boxes (ledger, period, switches, statement) are the same elements moved into the panels. Do not copy reading, matching or posting rules into it.
- `r.off` on a statement row means "tick removed": `mbXml` leaves it out. `r._in` (found in Tally) is for showing only; `mbXml` makes its own check again before posting.
- `.a2-gr` is the panel grid, `.a2-g` is the green text colour: do not mix them.

## 2A / 2B, April to date (tab n2a, 24 Dec 2026)

- Rules are plain functions, tested in `tests/`: `a2dMatch` (matching and results) and `a2dUnpaid` (180 days). The screen is the script `a2d44` with its style `a2d44css`, drawn in `#a2d`; the old cards of the tab stay in the page, hidden, because other screens still read `n2`.
- A month whose 2B is not loaded is never read as "not filed": no letter goes out for a bill that may be in it. The 2B of a month is out on the 14th of the next month (Rule 60(7)).
- Auto only: it is not shown in Standalone. Tally is read once per company, by `n2Fetch`, a month at a time; the 180-day check reuses those vouchers and asks Tally only for open bills and ledger balances.

## Commit identity (who gets the credit)

- Only two identities may appear on a commit, as author, committer or co-author:
  - the owner: `g-avinash21 <357662514+g-avinash21@users.noreply.github.com>`
  - Claude: `Claude <noreply@anthropic.com>`
- Never make up an email. `noreply@users.noreply.github.com` belongs to a stranger on GitHub, who was then listed as a contributor (Dec 2026).
- Before the first commit, run `git config user.email` and check it. The "Commit identity" workflow fails if any other email is pushed.
