# Switchyard desktop design system

A rail yard drawn on a dot-matrix display. Four colors, one monospace font, numbers and charts made of dots, physical keys with a hard bottom edge. No gradients, no glows, no tinted icons.

Every value below lives in `src/ui.rs`, `src/glyph.rs` and `src/home.rs`. Change a token there, never inline in a page.

## Palette

Four colors. Everything else is a step between two of them.

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `CANVAS` | Window background | `#E9EAEA` | `#121212` |
| `TILE` | Tiles, the nav pill, cards | `#DCDDDD` | `#1C1C1C` |
| `HOVER` | Hover fill, the newest departure, unlit wordmark dots | `#D3D4D4` | `#262626` |
| `BORDER` | Table lines | `#C4C5C5` | `#343535` |
| `BORDER_STRONG` | Inputs, icon boxes, switch off | `#858686` | `#858686` |
| `TEXT` | Text, lit dots, selected tab | `#191919` | `#E9EAEA` |
| `MUTED` | Descriptions, idle track labels | `#585959` | `#9A9B9B` |
| `FAINT` | Column titles, hints | `#6B6C6C` | `#858686` |
| `DOT_OFF` | Unlit dots of a number or a chart | `#C9CACA` | `#2A2A2A` |
| `RAIL` / `RAIL_BUSY` | Idle and busy track dots | `#B0B1B1` / `#6B6C6C` | `#3F4040` / `#6A6B6B` |
| `PRIMARY` | The accent: requests per minute, failures, the stopped power key | `#F52D48` | `#F52D48` |
| `ON_PRIMARY` | Text on the accent | `#191919` | `#191919` |

Red means traffic or trouble. It is never decoration.

## Type

- **Fliege Mono** (Pavel Laptev, OFL, see `assets/fonts/FliegeMono-OFL.txt`) for all text: Regular, Medium, SemiBold and Bold.
- Numbers that matter are not text: they are a 5 × 7 dot font (`glyph.rs`) with unlit dots kept, so a display never changes size.

## Shape and space

- Tiles are rounded 28, keys 18, inner buttons 16 to 20. Tiles are 12 apart.
- Content is centered, up to 1360 wide, with 40 on each side (20 when narrow).
- A top bar holds the dot mark, the name, a pill of four tabs and the version.

## Home

- **Yard.** Agents enter on the left, pass the AUTO switch and fan out to one track per connected provider (up to eight). Each new request runs as a train on its provider's track, red when it failed. A down provider's track is red.
- **Rate.** A red tile: requests in the last minute as three dot digits, and the last 30 minutes as a dot histogram with the peak minute lit.
- **Gateway.** A light tile: LIVE, BOOT or OFF in dots, a strip of the last 24 requests, the address as a key that copies it, and the power key (dark when running, red when stopped).
- **Latency.** The median of recent successful requests in dot digits and the last 30 requests as a histogram, failures in red.
- **Departures.** The last five requests in plain rows: age, model, provider, seconds, FAIL or SLOW. New rows flip in.
- **Keys.** One light key per connected provider with its logo drawn in pixels, a ring that fills while it serves, and the last latency; a red Add key opens Providers.
- **Splash.** On launch: the wordmark (Inter Display SemiBold rasterized to 11 rows of dots) lights up behind a sweep, provider logos connect one by one along a dot rail, and the yard opens once the rail is full.

## Logos and motion

- Provider logos are 24 × 24 pixel bitmaps in their brand color (`pixel_logos.rs`); a provider without one gets a pixel monogram of its first letter.
- A picture picked on a provider page is redrawn into the same 24 × 24 grid and kept in `data/logos/<id>.txt` (at most 8 MB and 4096 px a side).
- The tab pill and the theme switch slide their thumb on a spring; messages rise from the bottom as a pill and slide away after a few seconds.

## Components

- **Tab and switch.** Rounded labels on a track; a `TEXT` thumb slides under the selected one.
- **Button.** Primary is a red block with dark text. Outline is a 1 px `TEXT` frame that inverts on hover. Danger is a red frame that fills on hover.
- **Badge.** Uppercase bold label in a 1 px frame of its status color. A failing provider gets a solid red block.
- **Status square.** 8 px: filled `TEXT` when ready, red when failing, an empty frame when not connected.
- **Provider mark.** The logo drawn in one color (`TEXT`) inside a square frame.
- **Provider tile.** Connected: 88 tall, mark, uppercase name with status square, one line of detail. To add: 72 tall, mark, name, "Free API key" and a framed plus.
- **Switch.** 40 × 20 square track, 12 px square knob; red when on.
- **Stat tile.** A bold label over a 32 px bold number, separated by a left line.
- **Empty state.** A framed icon, an uppercase pixel title, one sentence.
