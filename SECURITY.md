# What leaves your PC

Office Desk is one HTML file that runs in Chrome or Edge on the office PC. It has no server and no account.

## Tally data
- Office Desk talks to TallyPrime only through **Office Desk Auto** on the same PC (`127.0.0.1:9190`), which passes the XML to TallyPrime on `127.0.0.1` (port 9000, or the port you set).
- Office Desk Auto accepts calls only from this file opened from the PC, from `localhost` pages and from the tool's own GitHub page (`g-avinash21.github.io`). Any other website is refused (HTTP 403), so a web page cannot read or write your Tally.
- No Tally data, bank statement, GST file or letter is uploaded anywhere by Office Desk.

## Things that use the internet, only when you click them
| Feature | What happens |
|---|---|
| Open the tool from `g-avinash21.github.io` | GitHub serves the file. Your data is not sent to GitHub. Downloading `Office_Desk.html` and opening it from the PC works the same. |
| AI pack "Download & install" | Downloads the model and ONNX Runtime from huggingface.co, cdn.jsdelivr.net or unpkg.com. Installing from the `.tdpack` file needs no internet. |
| WhatsApp button on a supplier letter | Opens web.whatsapp.com with the letter text filled in. You choose whether to send it. |
| Local AI console | Talks to Ollama on `127.0.0.1:11434`, on the same PC. |

## Data kept in the browser
Settings, learned bank rules, letter logs, supplier replies and ITC choices are kept in the browser on that PC (local storage, with a copy in the browser's IndexedDB). ⚙ → **Office Desk data on this computer** downloads them as one file; nothing else reads them.

## Reporting a problem
Open an issue on https://github.com/g-avinash21/office-desk or tell Avinash G directly. Please do not attach client data.
