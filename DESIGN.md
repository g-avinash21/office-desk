# Office Desk design direction: Return form (22 Dec 2026)

Chosen by the owner from three options. The screens look like a GST or income-tax form, which the staff already know how to read. The rules live in one block at the end of `index.html` (`<style id="odForm">`), on screen only: letters, PDF and print are not affected. Older look blocks above it are kept because the layout builds on them.

| Part | Light / dark | Rule |
|---|---|---|
| Band (menu strip, card heading) | #123f7c / #1a3a68 | White heading, one line of help under it |
| Main action in a band | #ffd45c with dark text | One yellow button in a card, never two |
| Table heading | #e3ebf6 / #1b2b45 | Every cell is boxed; amounts are on the right |
| Text | #0f1c2e / #e8eef8 | At least 4.5:1 on its background |
| Corners | 0 on cards and tables, 2px on controls | Round only: switch, radio, status dot, calendar day |
| Green, amber, red | status only | Always with a word |

The rules below (labels, focus, states, wording) still hold.

---

# Earlier direction: Mint

One line of reasoning per choice, so a future change has something to be checked against.

## Direction
Calm, light, readable all day. Office Desk is used for hours by accountants reading numbers, so the surface is quiet and the accent is used only for "this is the active or primary thing".

## Tokens (in the Mint block of the style sheet)
| Token | Value (light / dark) | Why |
|---|---|---|
| --mint-bg | #e6f2f0 / dark teal-black | Soft canvas so white cards separate without heavy shadows |
| --mint-surface | #ffffff / dark surface | Cards and inputs |
| --mint-ink | #0d2a29 | Body text, 15:1 on white |
| --mint-muted | #4f6b69 | Secondary text, at least 4.5:1 on the canvas and on white |
| --mint-accent | #0a7a6b / #3ccfb9 | One accent: active tab, primary button, today and selected day |
| --r-card / --r-ctrl | 20px / 12px | Cards softer than controls; not everything is a pill |
| Font | Manrope 500/600/700, embedded | Offline file, so the font is embedded; numerals are tabular |

Category colours (calendar only, never the sole cue; every dot also has a text label): Income tax teal, GST amber #b45f06 (dark #f0a64f), TDS blue #4a63d8 (dark #8fa2ff).

## Rules
- Sentence case labels. No tracked uppercase.
- Control heights: 40px default, 32px small, 44px on touch screens.
- One border per field. No nested boxes.
- No gradients, glows or glass. Shadows only for elevation (the radio slider).
- Every data region has full, loading, empty and error states.
- Visible focus ring on every control; reduced-motion users get no transitions.
- No em dashes in UI text. No invented numbers: every statutory date carries its section or rule.
- Light and dark are both complete.

## Components added in this pass
- Top pill navigation with sub-tab pills (sliding pill, from Uiverse, credited in the style sheet).
- Home bento grid and clock tile.
- Statutory calendar (GST, Income tax, TDS; FY 2026-27 and 2027-28; Karnataka).
- Sliding radio group (Uiverse.io, devsebastian44, MIT), used for the financial-year switch.

## Calendar data rules
- Dates and citations live in `CAL_R` (one row per obligation, with the Income-tax Act 2025 and 1961 Act references).
- A government extension is never applied automatically: type it into "Set extended date" on that day.
- Items marked "confirm on portal" are ones whose 2025-Act text was not seen in enacted form.

## Credits
Manrope (SIL OFL 1.1). Uiverse.io elements credited in the style sheet comments (sliding tab pill; sliding radio by devsebastian44, MIT).
