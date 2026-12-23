# Office Desk design direction: graphite and yellow, full gridlines (23 Dec 2026)

Chosen by the owner after many options and drawn in Google Stitch. All rules sit in `<style id="od43">` and the script after it in `index.html`.

- **Colours:** bar #2A2F36, main button and open tab #F7C81E with #17120C text, selected row #FEF6D8, table heading #E9ECEF, lines #C5CBD1, text #1B1F24, quiet text #565D66. Done #157347, check #1B5A94, wrong #BA1A1A. Yellow is never a warning.
- **Font:** Manrope. Headline 19px bold, body 13 to 14px, amounts in even-width digits.
- **Frame:** menu in the bar, one row of sub tabs with search, clock and due dates, one headline with figures on the right, then the work edge to edge. No side menu, cards, shadows or gradients. Corners 4px.
- **Tables:** gridlines on all sides, on every screen except Home.
- **Home:** white boxes on #F3F5F7, no gridlines. Chart colours: sales #0095C8, purchases #D6006C, then #6D3BD1, #00A08A, #F0641E, #2F62D9. Checked for colour blindness.
- **Bottom bar:** presses buttons that are already on the screen; it has no action of its own. No keyboard shortcuts except Ctrl+K.
- **More:** a screen shows only the parts its work needs; the rest wait under "More" in the headline (`more43` block, list `M`). Add a new side section to that list instead of stacking it on the screen. Result tables stay hidden until there is a result (list `W`).
- Nothing recorded means nothing shown: never a guessed "Done".

(Older notes below are kept for history.)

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
