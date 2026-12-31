# Office Desk

[![tests](https://github.com/g-avinash21/office-desk/actions/workflows/ci.yml/badge.svg)](https://github.com/g-avinash21/office-desk/actions/workflows/ci.yml)

**Open the tool:** https://g-avinash21.github.io/office-desk/ (or download `Office_Desk.html`).

Offline, single-file workbench for a CA office on TallyPrime: bank statements to Tally, bank reconciliation, suspense clearing, GST abstract (GSTR-3B vs books), GSTR-2A / 2B to Tally with reconciliation, supplier letters, 2A / 2B of April to date against Tally (180 days, letters), TDS (Income-tax Act 2025), PDF tools and a compliance health check. Concept by Avinash G.


## Desk: all four desks in one program (Windows)

[Download Desk Setup](https://github.com/g-avinash21/office-desk/releases/latest/download/Desk-Setup.exe) and open it: it installs for this Windows user (no administrator needed), adds an icon and moves the old Desk .bat files to the Recycle Bin. Remove it in Windows Settings, Apps. ([Desk.msi](https://github.com/g-avinash21/office-desk/releases/latest/download/Desk.msi) is the same for those who install with Windows Installer; [Desk.exe](https://github.com/g-avinash21/office-desk/releases/latest/download/Desk.exe) runs without installing.) Office Desk, ITC Desk, GSTR-9 Desk and Fin Desk open from one screen and work offline. The connection to TallyPrime is inside: no .bat file, and Chrome does not ask to connect.

- Free to use. The [licence terms](https://g-avinash21.github.io/office-desk/eula.html) are shown before installing (`desk/EULA.txt`; run `python3 desk/eula.py` after a change).
- It answers only this PC (`127.0.0.1:9190`). Other websites are refused. Tally data is not sent anywhere.
- When online it takes newer pages of the four desks from this website. Nothing is sent.
- It is not signed with a paid certificate, so Windows may show "Windows protected your PC": More info, Run anyway. The source is in `desk/`; GitHub builds the file, tests it on Windows and prints its SHA-256 on the [release page](https://github.com/g-avinash21/office-desk/releases).
- With Desk.exe alone, "Keep it" on its screen copies it to `%LOCALAPPDATA%\Desk` and adds a Desktop icon, for this Windows user only. "Take it off" undoes this.
- There are no .bat files any more. At every start Desk closes the old Office, Tally, Fin and ITC Desk .bat programs, takes them out of the Windows start and moves them to the Recycle Bin.
- It does not start with Windows unless you turn that on. When its last window has been closed for 30 minutes it closes by itself.
- "Old .bat files: Find them" lists every old .bat file of these tools on this PC. Only the ticked ones go, to the Recycle Bin. Other .bat files are never touched.

### The Desk Engine (`desk/engine.go`)

All four desks ask TallyPrime through one engine, one question at a time.

- **Tally is not held up.** After a heavy question Tally gets a short rest. A question whose window was closed is dropped. When Tally stops answering, the engine first knocks and does not pile up questions.
- **Vouchers already read are used again only with proof.** Tally is asked for the id and version number of every voucher the question covers, and for its counter of masters. One voucher added, altered or deleted, and everything asked is read afresh. Tally's own counters do not move when a voucher is deleted, so they are never trusted alone.
- **It checks itself.** An answer is kept only if it holds as many vouchers as the proof. Kept answers are compared with a full fresh reading from time to time; one difference and the engine stops reusing until Desk is started again.
- Kept answers stay on this PC (`%LOCALAPPDATA%\Desk\engine`), 45 days and 300 MB at most, and go when Desk is removed.
- What it is doing: http://127.0.0.1:9190/desk/engine. Tests: `cd desk && go test .`
- Methods learnt from [tally-database-loader](https://github.com/dhananjay1405/tally-database-loader) (MIT), [TallyConnector](https://github.com/Accounting-Companion/TallyConnector), [singleflight](https://github.com/golang/sync), [groupcache](https://github.com/golang/groupcache), [gobreaker](https://github.com/sony/gobreaker) and [httpcache](https://github.com/gregjones/httpcache). No code was copied.

## Standalone: without TallyPrime

Choose **Standalone** at the top. The page changes in place, only three tools stay, and TallyPrime is not asked for anything:

- **Passbook converter:** bank statements (PDF, Excel, CSV, TXT), scans and photos of a passbook into one Excel or a Tally XML. Every balance is worked out again; press an entry to see its picture and correct it. Loan schedules, statements of EMIs and interest certificates give principal and interest by year.
- **2B with purchase register:** the GSTR-2B against a register in Excel, from any software.
- **PDF tools:** merge, split, unlock, compress, number and stamp.

Everything else is in Auto.

## How it connects to TallyPrime

```mermaid
flowchart LR
  A["Office_Desk.html<br/>(Chrome or Edge)"] -- "XML, one request at a time" --> B["Desk<br/>127.0.0.1:9190"]
  B -- "XML" --> C["TallyPrime<br/>127.0.0.1:9000"]
  C -- "reply" --> B -- "reply" --> A
```

```
 Office_Desk.html  ──►  Desk (127.0.0.1:9190)  ──►  TallyPrime (127.0.0.1:9000)
   one request at a time        forwards on this PC only              HTTP port, Both / Server
```

Everything stays on the PC. TallyPrime does not let a web page read its replies, so Desk passes the XML along and only accepts calls from this file, localhost pages and the tool's own GitHub page.

**Keeping TallyPrime responsive**
- Requests go to Tally one at a time, with a short gap after each reply so Tally's own screen stays free for typing. Identical reads are shared.
- Long voucher reads go month by month, and the reports fetch only the fields Office Desk uses.
- Pushes never send more than 50 vouchers in one go. Tally's reply is checked (`CREATED`, `ERRORS`, `LINEERROR`) before anything is marked as pushed, and the vouchers are read back afterwards.
- Ledger names are matched to Tally's own spelling (spaces and case), and a ledger Tally already holds is never created again.

## GSTR-2B reconciliation

Checked against a commercial reconciliation tool's output on 18,709 invoices from the office's own clients (2026):

| | Invoices |
|---|---|
| Same result | 18,557 (99.2%) |
| Bills found in Tally that the other tool called "Not in Books" (books entered after its run) | 72 |
| Typing differences of one character, or the same number in another format, that Office Desk pairs and the other tool leaves apart (TOSO / T0SO, NE/277 / NE/2177, 545 / SVT-545/26-27) | 40 |
| Bills the other tool matched "with AI" although the numbers differ by two or more characters (H-227 / H-167, 4989 / 4991, 3586 / 3856): Office Desk never matches these by itself; 14 are shown as "Possible pair", the rest stay as separate bills | 39 |
| Same bill entered twice in the books file | 1 |

The page also shows each supplier's totals with the ITC at risk, and the Excel has Summary, Bills (with the reason each pair matched) and Supplier-wise sheets.

Matching: same supplier GSTIN (or same PAN for a branch), bill number with the year and prefixes taken off, GST within ₹1, dates within 5 days. A bill number may be off by **one character at most** (and only when the GST agrees). Two or more characters off, like H-227 and H-167, is shown as **"Possible pair"** and left unticked: two real bills of the same amount must not hide each other, or one is never entered and the other is never chased. A 9,400-invoice run takes about one second.

## Try it with example data

Open https://g-avinash21.github.io/office-desk/?demo, or use the link at the foot of the Guide. It loads a made-up company, so every screen has figures to look at and every button can be tried. It is off unless you open it that way. It cannot reach your Tally or the internet, and your saved settings are neither read nor changed.

## Files

| File | What it is |
|---|---|
| `Office_Desk.html` / `index.html` | The tool (the same file twice; `index.html` is what the GitHub page serves). Open in Chrome or Edge. |
| `desk/` | Desk, the Windows program that opens all four desks and connects them to TallyPrime. Download it from the [release page](https://github.com/g-avinash21/office-desk/releases/latest). |
| `Office_Desk_MCP.zip` | Optional MCP server so an AI assistant can read your books and draft entries or ledgers that you approve. Kill switch (`read_only`), blocked ledgers, duplicate refusal, read-back from Tally after posting. See `MCP Setup.txt` inside. |
| `Office_Desk_AI_Pack.tdpack` | Optional AI pack (about 19 MB). Install inside the tool: Bank Statement → Tally → Learning Engine → Install from pack file. |
| `Office_Desk_Handbook.pdf` | The handbook inside the app, as a PDF. |
| `tests/office-desk.test.js` | Regression tests (`node --test`, no dependencies). They run on every push. |
| `CHANGELOG.md`, `SECURITY.md`, `DESIGN.md`, `CREDITS.md` | Changes, what leaves the PC, design rules, credits. |

## Start

1. In TallyPrime: F1 Help → Settings → Connectivity → TallyPrime acts as Both / Server, port 9000.
2. Open [Desk Setup](https://github.com/g-avinash21/office-desk/releases/latest/download/Desk-Setup.exe) once. It installs Desk.
3. Open Desk from its icon, choose Office Desk, click the status badge at the top and Sync. Pick the company and year.

Settings, learned rules, letter logs and ITC choices are kept in the browser on that PC. ⚙ → **Office Desk data on this computer** downloads a backup; **Restore from backup** brings it back on another PC.

## Tests

```
node --test
```

The tests read `Office_Desk.html` itself: every script must compile, `index.html` and `Office_Desk.html` must be the same file, and the rules behind the screens are checked (year taken off bill numbers, 2B candidate window, H-227 vs H-167 never matched (Possible pair), one-character typos still matched, supplier-name case, ledger spelling, 50-voucher push parts, the Tally progress note, Rephrase keeping figures, table pages, backup keys). The screens themselves are tested in a real browser before each release.

## Open-source parts
Tesseract.js 5, tesseract.js-core and the English model (Apache-2.0) · jsQR (Apache-2.0) · simple-statistics (ISC) · Razorpay IFSC bank data (MIT) · kharchalens narration clean-up idea (MIT) · winkNLP (MIT) · PDF.js (Apache-2.0) · pdfmake (MIT) · AI pack: all-MiniLM-L6-v2 (Apache-2.0) with ONNX Runtime Web (MIT). Supplier-name casing follows the approach of change-case-all and TitleCaser (MIT). Full list in `CREDITS.md`.

UI elements: liquid radio by xyzswas (MIT), segmented radio by Yaya12085 (MIT), orbit radio by risabbir (MIT) — from Uiverse.io, adapted.
