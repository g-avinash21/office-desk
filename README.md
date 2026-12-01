# Office Desk

*(formerly Tally Desk)*

**Open the tool:** https://g-avinash21.github.io/tally-desk/ (or download `Office_Desk.html`).

Offline, single-file workbench for a CA office on TallyPrime — bank statements to Tally, bank reconciliation, suspense clearing, GST abstract (GSTR-3B vs books), purchases not in GSTR-2A (180 days), TDS (Income-tax Act 2025), PDF tools and a compliance health check. Concept by Avinash G.

## Files

| File | What it is |
|---|---|
| `Office_Desk.html` | The tool. Open in Chrome or Edge. |
| `Office_Desk_Auto.zip` | The tool + `Office Desk Auto.bat` (connects to TallyPrime on port 9000). Unzip once and run the .bat. (If TallyPrime allows a direct browser connection, the .bat is not needed.) |
| `Office_Desk_MCP.zip` | Optional MCP server so an AI assistant can read your books and draft entries or ledgers that you approve. Kill switch (`read_only`), blocked ledgers, duplicate refusal, read-back from Tally after posting. See `MCP Setup.txt` inside. |
| `Office_Desk_AI_Pack.tdpack` | Optional AI pack (≈19 MB). Install inside the tool: Bank Statement → Tally → Learning Engine → Install from pack file. |
| `Office_Desk_Handbook.pdf` | Plain-language guide to every module. |

## Start

1. In TallyPrime: F1 Help → Settings → Connectivity → TallyPrime acts as Server, port 9000.
2. Unzip `Office_Desk_Auto.zip`, run `Office Desk Auto.bat` and keep its window open.
3. Open `Office_Desk.html`, click the status badge at the top and Sync. Pick the company and year.

Everything runs on your computer; nothing is uploaded. The only internet use is the optional "Download & install" of the AI pack.

## Open-source parts
Tesseract.js 5, tesseract.js-core and the English model (Apache-2.0) · jsQR (Apache-2.0) · simple-statistics (ISC) · Razorpay IFSC bank data (MIT) · kharchalens narration clean-up idea (MIT) · AI pack: all-MiniLM-L6-v2 (Apache-2.0) with ONNX Runtime Web (MIT).

UI elements: liquid radio by xyzswas (MIT), segmented radio by Yaya12085 (MIT), orbit radio by risabbir (MIT) — from Uiverse.io, adapted.
