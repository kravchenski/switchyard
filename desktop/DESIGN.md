# Switchyard desktop design system

Switchyard is a signal box for your models: it shows where every request went and why. The interface should feel like a precise instrument. It is calm and dense, the data is the loudest thing on screen, and color appears only when something needs attention.

Every value below lives in `src/ui.rs`. Change a token there, never inline in a page.

## Principles

1. **Data first.** Model names, latencies and counts carry the page. Chrome (borders, fills, labels) stays quiet.
2. **Structure from lines, not shadows.** Surfaces sit flat on the page and are separated by 1 px hairlines. No drop shadows on page content.
3. **Color means state.** The green accent marks the one primary action and the current selection's focus. Amber and red appear only when something is degraded or broken. The normal, healthy state has no badge and no dot.
4. **Never color alone.** Every colored state also has a word ("Failed", "Signed out").
5. **Plain words.** Sentence case, no internals (environment variable names, process ids, `model=auto`, polling intervals). Unknown values are "—".

## Color

Neutrals follow a 12-step scale (Radix-style): app background, subtle background, element background, hover, selected, subtle border, strong border, faint text, muted text, text.

| Token | Role | Light | Dark |
|---|---|---|---|
| `CANVAS` | page background | `#FBFBFC` | `#0F1012` |
| `SIDEBAR` | sidebar background | `#F4F5F7` | `#141518` |
| `SURFACE` | tables, panels | `#FFFFFF` | `#17181B` |
| `SUBTLE` | table header, input wash | `#F7F8F9` | `#1B1C20` |
| `HOVER` | hover fill | `#EEF0F2` | `#212328` |
| `SELECTED` | selected nav item, active segment | `#E7E9EC` | `#282A30` |
| `BORDER` | separators, panel outlines | `#E6E8EB` | `#26282D` |
| `BORDER_STRONG` | inputs, outline buttons | `#D7DAE0` | `#34373D` |
| `TEXT` | primary text | `#17181C` | `#ECEDEF` |
| `MUTED` | secondary text, icons | `#62666F` | `#9A9FA8` |
| `FAINT` | table headers, metadata | `#8E929B` | `#6E737C` |
| `PRIMARY` | accent: primary button, switch on | `#1A7A4C` | `#3DB07A` |
| `ON_PRIMARY` | text on the accent | `#FFFFFF` | `#07140D` |

State tints (badge background / badge text): success `#E5F2EB / #166B42` (dark `#13281D / #5FD39A`), warning `#FCF3E6 / #A8520A` (dark `#2A2110 / #F5B54A`), danger `#FCEEEE / #C42B2B` (dark `#2C1517 / #F27A7A`). Dots: green `#16A34A`, amber `#D97706`, red `#DC2626`, gray `#A1A5AD`.

## Type

Plus Jakarta Sans for the interface, JetBrains Mono for data only (latency, counts, times, ids, URLs, the version).

| Role | Size / line | Weight |
|---|---|---|
| Page title | 20 / 28 | Semibold |
| Section title | 14 / 20 | Semibold |
| Body, table cells, buttons | 13 / 20 | Regular, buttons Medium |
| Secondary text | 12 / 16 | Regular, `MUTED` |
| Table header, sidebar group label | 11 / 16 | Semibold, uppercase, `FAINT` |
| Data | 12 / 16 mono | Regular |
| Stat value | 22 / 28 | Semibold |

## Space, size and shape

- 4 px grid: 4, 8, 12, 16, 20, 24, 32.
- Page padding 24 (16 when compact). Gap between sections 24, inside a section 12.
- Radii: 4 badges, 6 buttons, inputs, nav items and segments, 8 provider marks, 10 panels and tables. Only switches and status dots are round.
- Heights: nav item 30, button 30, input 32, table header 32, table row 40, badge 20, switch 32 × 18.
- Icons: 15 in navigation and buttons, 14 inside small controls. One icon set (Lucide).

## Components

- **Sidebar.** `SIDEBAR` fill with a hairline on its right edge. Brand in the interface font, version in mono. Pages first, then a "Providers" group label, then providers. A provider shows a dot only when it is degraded, signed out or not connected.
- **Header.** Page title on the left, the API toggle on the right as an outline button. "Run API" is the one primary button; "Stop API" is a normal outline action, not red.
- **Panel** (`card`). `SURFACE`, 1 px `BORDER`, radius 10, no shadow.
- **Table.** Inside a panel. Header row 32 px on `SUBTLE` with uppercase 11 px labels. Rows 40 px with a hairline between them. Numeric columns in mono. Status column shows a badge only for failures.
- **Badge.** 20 px, radius 4, 11 px medium, tinted background with matching text. Static, one per row.
- **Button.** Primary: accent fill, `ON_PRIMARY` text. Outline: `SURFACE` fill, `BORDER_STRONG` outline, `HOVER` on hover. Danger: outline with danger text, only for destructive actions.
- **Segmented control / filter chips.** 28 px, radius 6; the active segment gets `SELECTED`, others are muted text.
- **Switch.** 32 × 18, knob 14, accent when on.
- **Stat tile.** 12 px muted label over a 22 px semibold value; tiles share one panel with hairline dividers.
- **Empty state.** Short title, one sentence that adds information, at most one primary action. Rendered outside the table.
