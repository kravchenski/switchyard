# Switchyard desktop design system

Soft and friendly: a warm canvas, white cards that float on soft shadows, round shapes, large type and plenty of air. The app should feel calm, like a well-made consumer app, not like an admin panel.

Every value below lives in `src/ui.rs`. Change a token there, never inline in a page.

## Principles

- **Four places.** Home, Providers, Requests, Settings. A provider opens from its tile, never from the sidebar.
- **Home answers one question first:** is the gateway running, and where do I point my client.
- **Tiles, not tables,** for things a person picks. Tables only for logs.
- **Shadows in light, borders in dark.** Cards have no border in light mode and a quiet border in dark mode.
- **One accent.** Blue marks the primary action, the selected nav icon and links. Status colors only mean status.
- **Say it in plain words.** Labels read as sentences a person would say: "Add key", "Ready", "Your gateway is stopped".

## Color

| Token | Role | Light | Dark |
| --- | --- | --- | --- |
| `CANVAS` | Page background | `#F6F5F2` | `#17161A` |
| `SIDEBAR` | Sidebar | `#EFEDE8` | `#1D1C21` |
| `SURFACE` | Cards | `#FFFFFF` | `#232227` |
| `SUBTLE` | Card hover, inset rows | `#F8F7F4` | `#28272D` |
| `HOVER` | Hover on canvas and sidebar | `#EBE9E4` | `#2E2D33` |
| `SELECTED` | Selected nav item | `#FFFFFE` | `#34333A` |
| `BORDER` | Dividers, dark card border | `#EBE8E3` | `#302F35` |
| `BORDER_STRONG` | Input focus, strong dividers | `#DCD8D1` | `#403E46` |
| `TEXT` | Body text | `#1F1D1A` | `#F2F0EC` |
| `MUTED` | Secondary text | `#6F6A63` | `#AAA59E` |
| `FAINT` | Hints, counts | `#A29D95` | `#77736D` |
| `PRIMARY` | Accent | `#2E66E8` | `#7AA2FF` |
| `PRIMARY_SOFT` | Icon bubbles, banners | `#E6EEFD` | `#1F2A45` |
| `SUCCESS_SOFT` | "Ready" pill | `#E3F5EC` | `#16301F` |
| `WARNING_SOFT` | Warning pill and banner | `#FDF1DC` | `#33270F` |
| `DANGER_SOFT` | Failed pill, danger button | `#FDE8E8` | `#3A1C1E` |
| `NEUTRAL_SOFT` | Outline buttons, URL pill, segmented track | `#F0EEE9` | `#2A292F` |
| `GREEN` / `AMBER` / `RED` | Status dots | `#22A06B` / `#E08A00` / `#E5484D` | same |

Light values must stay unique: `dark_variant` maps each one to its dark value.

## Type

Figtree for the interface, JetBrains Mono for addresses, times and latency.

| Use | Size / line | Weight |
| --- | --- | --- |
| Page title | 28 / 34 | Bold |
| Hero title | 22 / 28 | Bold |
| Stat value | 28 / 34 | Bold |
| Section title | 17 / 24 | SemiBold |
| Body, nav, buttons | 14 | Medium or SemiBold |
| Descriptions, tile notes | 13 | Regular |
| Pills | 12 | SemiBold |

## Space, size and shape

- Content is centered, at most 1120 wide, with 40 side padding (20 when compact).
- Page sections are 32 apart; cards in a grid are 16 apart.
- Radii: cards 18, buttons and nav items 12, provider marks 30% of their size, pills and switches fully round.
- Heights: buttons 38, nav items 40, chips 34, pills 24, table rows 52.

## Components

- **Nav item.** Icon and label. Selected: a white pill with a small shadow, semibold text and a blue icon.
- **Gateway card.** Bottom of the sidebar: status dot, status line, the address (click to copy) and the Run or Stop button. Home hides the button because its hero has it.
- **Hero.** Home only: a 64 round icon, the gateway state in plain words, the address pill and the Run or Stop button.
- **Page header.** Title only, no global actions. A provider page adds a back link, a 56 logo, its status pill with one line of detail, and its own actions on the right.
- **Provider tile.** Connected: 88 tall, a 48 logo, the name with a green dot when ready and one line of detail; a pill only when something is wrong. To add: 72 tall, a 40 logo, the name, "Free API key" and a round plus. Tile width comes from the window width so every row is full.
- **Stat tile.** A card per number, label above, value below.
- **Pill.** Soft background, colored dot and text in the same hue.
- **Button.** Primary is solid blue. Outline is a neutral soft fill. Danger is a red soft fill.
- **Empty state.** A card with a 52 blue icon bubble, a title and one sentence.
- **Switch.** 40 × 24, knob 20, blue when on.
- **Segmented control.** Chips on a round neutral track.
