# Switchyard desktop design system

A tool for developers that looks like one: four colors, a pixel font for everything you scan, a monospace font for everything you read, hard edges and thin lines. No rounded corners, no shadows, no tinted panels, no colored logos.

Every value below lives in `src/ui.rs`. Change a token there, never inline in a page.

## Palette

Four colors. Everything else is a step between two of them.

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `CANVAS` | Background of every surface | `#E9EAEA` | `#191919` |
| `HOVER` | Hover fill, quiet fills | `#DCDDDD` | `#242424` |
| `BORDER` | Card and table lines | `#C4C5C5` | `#343535` |
| `BORDER_STRONG` | Inputs, icon boxes, switch off | `#858686` | `#858686` |
| `TEXT` | Text, selected nav fill, ready status | `#191919` | `#E9EAEA` |
| `MUTED` | Descriptions | `#585959` | `#9A9B9B` |
| `FAINT` | Labels, hints, unknown status | `#858686` | `#5F6060` |
| `PRIMARY` | The one accent: primary action, problems, switch on | `#F52D48` | `#F52D48` |
| `ON_PRIMARY` | Text on the accent | `#191919` | `#191919` |

Red means "act here" or "something is wrong". It is never decoration.

## Type

- **BoldPixels** (Yūki Pixels, CC BY-SA 4.0, see `assets/fonts/BoldPixels-LICENSE.txt`) for titles, labels, navigation, buttons, badges and numbers. Always uppercase. Only at 16 or 32 px, the font's own pixel grid, so it stays sharp.
- **JetBrains Mono** (OFL) at 13 px for descriptions, addresses, model names and inputs.

## Shape and space

- Corners are square everywhere, including gpui-kit inputs (`style_theme`).
- Cards are a 1 px `BORDER` line on the canvas. Nothing floats.
- Content is centered, at most 1120 wide. Sections are 32 apart, tiles 16 apart.
- Heights: buttons 32, nav items 32, chips 28, badges 24, table rows 48.

## Components

- **Nav item.** Uppercase pixel label. Selected is an inverted block: `TEXT` fill, `CANVAS` text.
- **Button.** Primary is a red block with dark text. Outline is a 1 px `TEXT` frame that inverts on hover. Danger is a red frame that fills on hover.
- **Badge.** Uppercase pixel label in a 1 px frame of its status color. A failing provider gets a solid red block.
- **Status square.** 8 px: filled `TEXT` when ready, red when failing, an empty frame when not connected.
- **Provider mark.** The logo drawn in one color (`TEXT`) inside a square frame.
- **Provider tile.** Connected: 88 tall, mark, uppercase name with status square, one line of detail. To add: 72 tall, mark, name, "Free API key" and a framed plus.
- **Switch.** 40 × 20 square track, 12 px square knob; red when on.
- **Stat tile.** A pixel label over a 32 px pixel number, separated by a left line.
- **Empty state.** A framed icon, an uppercase pixel title, one sentence.
