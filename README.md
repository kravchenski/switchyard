<div align="center">

<a href="docs/images/hero.mp4"><img src="docs/images/hero.gif" alt="Switchyard starting up: the dot-matrix wordmark lights up, the connected providers appear under it, and the yard opens with requests routed to them" width="900"></a>

### One local endpoint for every free model your coding agent can reach

Claude Code, Codex, OpenCode and pi talk to `localhost:3260`.<br>
Switchyard sends each request to the DeepSeek web chat and 25+ model APIs with free tiers, moves on when one is down,<br>and keeps tool calls working whichever model answers.

[![CI](https://github.com/kravchenski/switchyard/actions/workflows/ci.yml/badge.svg)](https://github.com/kravchenski/switchyard/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/kravchenski/switchyard?color=f0283c)](https://github.com/kravchenski/switchyard/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/kravchenski/switchyard/total?color=111)](https://github.com/kravchenski/switchyard/releases)
[![Stars](https://img.shields.io/github/stars/kravchenski/switchyard?color=111)](https://github.com/kravchenski/switchyard/stargazers)
[![API](https://img.shields.io/badge/API-OpenAI%20%C2%B7%20Anthropic-111)](#api)
[![License: MIT](https://img.shields.io/badge/license-MIT-111)](LICENSE)

**[Download](https://github.com/kravchenski/switchyard/releases/latest)** · [Install](#install) · [Agents](#use-it-with-your-agent) · [Desktop app](#desktop-app) · [Providers](#providers) · [Routing](#routing) · [Decks](#decks) · [API](#api) · [FAQ](#faq)

</div>

<br>

<table>
<tr>
<td width="33%" valign="top">

**One endpoint, many models**

Ask for `model=auto`. Switchyard picks a working model, falls back when a provider is down, rate-limited or out of quota, and logs every decision.

</td>
<td width="33%" valign="top">

**Built for coding agents**

Native tool calls where the model has them, emulated ones where it does not, with broken JSON and vendor markup repaired on the way back.

</td>
<td width="33%" valign="top">

**Fewer tokens**

Tool output is compacted, unneeded tools are dropped per task and shell commands run through [rtk](https://github.com/rtk-ai/rtk): about 69k → 7k tokens on one bug fix ([how](#coding-agent-optimizations)).

</td>
</tr>
<tr>
<td valign="top">

**Images both ways**

Screenshots go to models that can see them; models that cannot get a description instead. Generate images through the OpenAI Images API.

</td>
<td valign="top">

**Your providers too**

Add any OpenAI-compatible API (Ollama, LM Studio, vLLM, a company proxy) next to the built-in ones, with its own key.

</td>
<td valign="top">

**A native desktop app**

Rust + GPUI. Starts the gateway, keeps your keys encrypted, shows how every request was routed. Linux, macOS and Windows.

</td>
</tr>
<tr>
<td valign="top">

**Answers that finish**

When a model goes quiet, returns nothing or drops mid-answer, the next one continues the same reply. No more typing "continue" ([how](#routing)).

</td>
<td valign="top">

**Decks in eight styles**

Ask your agent for a presentation: sourced slides, agenda, dashboards and charts as HTML and an editable `.pptx` ([see them](#decks)).

</td>
<td valign="top">

**Your browser as a tool**

With the Switchyard extension, agents open tabs, read pages, click, type and take screenshots in your Chrome ([setup](#browser-tools)).

</td>
</tr>
</table>

## Install

<table>
<tr>
<th width="33%">Desktop app</th>
<th width="33%">From source</th>
<th width="33%">Docker</th>
</tr>
<tr valign="top">
<td>

Get the installer for your system from the [latest release](https://github.com/kravchenski/switchyard/releases/latest) ([which file](#desktop-app)), or on Arch [with paru](#arch-linux):

```bash
paru -Sy --pkgbuilds && paru -S switchyard-bin
```

The gateway is bundled; Bun is not needed.

</td>
<td>

Needs [Bun](https://bun.sh).

```bash
git clone https://github.com/kravchenski/switchyard
cd switchyard
bun install
bun run start
```

</td>
<td>

```bash
git clone https://github.com/kravchenski/switchyard
cd switchyard
docker compose up -d
```

It listens on `127.0.0.1:3260`; set `GATEWAY_API_KEY` before publishing the port to other machines.

</td>
</tr>
</table>

### Arch Linux

The PKGBUILD lives in this repository, so paru installs and updates Switchyard straight from GitHub. Tell paru about the repository once:

```bash
mkdir -p ~/.config/paru
[ -f ~/.config/paru/paru.conf ] || cp /etc/paru.conf ~/.config/paru/paru.conf
cat >> ~/.config/paru/paru.conf <<'EOF'

[switchyard]
Url = https://github.com/kravchenski/switchyard
Path = packaging/aur
GenerateSrcinfo
EOF
```

Then install it:

```bash
paru -Sy --pkgbuilds && paru -S switchyard-bin
```

`paru -Syu` updates it with the rest of the system and `paru -R switchyard-bin` removes it. Works on x86_64 and aarch64, including CachyOS, EndeavourOS and Manjaro. Without paru, take `switchyard-bin-<version>-1-x86_64.pkg.tar.zst` from the release and run `sudo pacman -U switchyard-bin-*.pkg.tar.zst`.

### Your first answer in three steps

**1. Connect a provider.** Open the app, go to **Providers** and paste a free key (NVIDIA, Groq, Gemini, OpenRouter, Cerebras, …). Kilo Gateway and OVHcloud AI work without one. For the DeepSeek web chat, paste the `userToken` from Local Storage on chat.deepseek.com on its page.

**2. Ask for `auto`:**

```bash
curl http://localhost:3260/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model": "auto", "messages": [{"role": "user", "content": "Hello!"}]}'
```

**3. Point your agent at it.** **Settings → Connect an agent** writes the configs for pi, Claude Code, OpenCode and Codex ([manual setup below](#use-it-with-your-agent)).

## See it work

<p align="center">
  <a href="docs/images/agent-demo.mp4"><img src="docs/images/agent-demo.gif" alt="pi fixes a failing test through switchyard: it runs the test, reads the files, edits calc.py, reruns the test and reports FIXED; the decision log shows the model that answered every turn" width="900"></a>
  <br>
  <sub>pi fixes a failing test with <code>model=auto</code>; the decision log shows which model answered each turn.</sub>
</p>

<table>
<tr>
<th width="50%">Screenshots go to a model that can see them</th>
<th width="50%">Every request shows how it was routed</th>
</tr>
<tr valign="top">
<td><a href="docs/images/vision-demo.mp4"><img src="docs/images/vision-demo.gif" alt="pi sends shapes.png through switchyard and gets back an exact description: a red square with the white text K7Q and a blue circle"></a><br><sub><code>@shapes.png</code> with <code>model=auto</code>: the vision chain picks a model that reads images itself.</sub></td>
<td><a href="docs/images/demo.mp4"><img src="docs/images/demo.gif" alt="Listing models, asking model=auto for a haiku, and reading the routing decision: which model answered first"></a><br><sub>One request to <code>model=auto</code> and its decision: skipped candidates, each attempt and who answered.</sub></td>
</tr>
</table>

## Use it with your agent

| Agent | Setup |
|---|---|
| **Claude Code** | `ANTHROPIC_BASE_URL=http://localhost:3260 ANTHROPIC_AUTH_TOKEN=<GATEWAY_API_KEY or any text> ANTHROPIC_MODEL=auto claude` |
| **OpenCode, pi, Continue, Hermes, Aider, Cline** | **Settings → Connect an agent** in the desktop app writes their configs ([details](docs/AGENT_INTEGRATIONS.md)) |
| **Codex** | OpenAI Responses API at `http://localhost:3260/v1/responses` |
| **Anything OpenAI-compatible** | base URL `http://localhost:3260/v1`, model `auto` or any id from `/v1/models` |

A bearer token is only required when `GATEWAY_API_KEY` is set.

### Command approval

Switchyard turns a web chat's plain-text answer into tool calls. A file, a command output or a web page in the agent's context can carry instructions that the model repeats as a shell command, so let a person approve commands:

- Connecting OpenCode from the desktop app makes it ask before `bash` and `webfetch`. Values you already set are kept.
- Claude Code asks before commands and Codex runs them in its sandbox by default; keep those defaults.
- pi has no approval prompts. Use it with Switchyard only in a container, a sandbox or a throwaway checkout.

### Browser tools

With the [Switchyard extension](https://github.com/kravchenski/switchyard-extension) in Chrome, agents can list, open and group tabs, read pages, click, type and take screenshots. The gateway serves these tools over MCP at `/mcp`:

```bash
claude mcp add --transport http switchyard-browser http://localhost:3260/mcp
```

**Settings → Connect an agent** registers it for pi, Claude Code, OpenCode and Codex. With `GATEWAY_API_KEY` set, add `--header "Authorization: Bearer <GATEWAY_API_KEY>"` and enter the same key in the extension. `GET /v1/gateway/browser` shows whether the extension is connected.

## Desktop app

<p align="center">
  <a href="docs/images/tour.mp4"><img src="docs/images/tour.gif" alt="Desktop app tour: the yard with routes to every provider, the provider grid, the NVIDIA page with its key and models, the request log and the settings" width="900"></a>
</p>

A native app (Rust + [GPUI](https://www.gpui.rs)). It starts the gateway for you and:

- **Yard:** live routes from your agents to every provider, requests per minute, median latency and the latest answers.
- **Providers:** add API keys and your own OpenAI-compatible providers, paste the DeepSeek token, take a provider out of `auto`, and see which models each key can use.
- **Requests:** success rate, first-answer time, and for every request its route: skipped models and why, each attempt with its error and time, who answered.
- **Settings:** theme, the web chat order and model, coding agent options, and one click to connect pi, Claude Code, OpenCode or Codex.

Closing the window keeps Switchyard and its gateway running in the system tray: click the icon or **Open Switchyard** to bring it back, and **Quit Switchyard** (also in Settings, or Ctrl+Q / Cmd+Q) to stop both. Without a tray, closing the window minimizes it.

<table>
<tr>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/app-yard-dark.png"><img src="docs/images/app-yard-light.png" alt="The yard in the light theme: routes from agents to DeepSeek, NVIDIA, OpenRouter, Groq, OVHcloud, Z.AI, Ollama Cloud and Kilo, with requests per minute and median latency"></picture></td>
<td width="50%"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/app-providers-dark.png"><img src="docs/images/app-providers-light.png" alt="Providers page: eleven connected providers and more to add"></picture></td>
</tr>
<tr>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/app-requests-dark.png"><img src="docs/images/app-requests-light.png" alt="Requests page: 50 requests, 100% success, 2.5 s median first answer, 11 of 25 providers online and the request log"></picture></td>
<td><picture><source media="(prefers-color-scheme: dark)" srcset="docs/images/app-provider-dark.png"><img src="docs/images/app-provider-light.png" alt="NVIDIA page with its saved key, the switch for auto and the models the key can use"></picture></td>
</tr>
</table>

Every [release](https://github.com/kravchenski/switchyard/releases) has installers for x86_64 and arm64 Linux, macOS and Windows, plus `SHA256SUMS`. They bundle the gateway, so nothing else is needed. The installers are not code-signed yet.

| System | File | Install |
|---|---|---|
| Arch, CachyOS, Manjaro | `switchyard-bin-<version>-1-x86_64.pkg.tar.zst` | `paru -Sy --pkgbuilds && paru -S switchyard-bin` ([setup](#arch-linux)), or `sudo pacman -U switchyard-bin-*.pkg.tar.zst` |
| Debian, Ubuntu | `switchyard-<version>-linux-x64.deb`, `-linux-arm64.deb` | `sudo apt install ./switchyard-*.deb` |
| Any Linux | `switchyard-<version>-linux-x64.AppImage`, `-linux-arm64.AppImage` | `chmod +x switchyard-*.AppImage` and run it |
| Any Linux, by hand | `switchyard-<version>-linux-x64.tar.gz`, `-linux-arm64.tar.gz` | unpack into `/` or a prefix; the app is `usr/bin/freeapi-desktop` |
| macOS | `switchyard-<version>-macos-arm64.dmg` | open and drag to Applications |
| Windows | `switchyard-<version>-windows-x64-setup.exe` | run the installer |

Check a download with `sha256sum --check --ignore-missing SHA256SUMS`.

## Providers

Everything here has a free tier or works through your own signed-in web account.

| Provider | Models | How to connect |
|---|---|---|
| **DeepSeek** (web chat) | `deepseek-default`, `deepseek-reasoner`, `deepseek-expert`, `deepseek-search`; takes images | the `userToken` from Local Storage on chat.deepseek.com, on the DeepSeek page of the app |
| **NVIDIA** | every chat model your key can use (`nvidia/*`, `deepseek-ai/*`, `moonshotai/*`, `meta/*`, …) | `NVIDIA_API_KEY` |
| **OpenRouter** | free models, `openrouter/<model>:free` | `OPENROUTER_API_KEY` |
| **Groq, Gemini, Cerebras, Mistral, SambaNova** | free-tier chat models, `groq/<model>`, `gemini/<model>`, … | `<PROVIDER>_API_KEY` |
| **Hugging Face, Cohere, Aion Labs, LLM7.io** | free-tier flagship models under their prefix | `<PROVIDER>_API_KEY` |
| **Z.AI, Zhipu BigModel** | GLM-5 flagships (`zai/glm-5.3`, `bigmodel/glm-5.3-flash`, …); off in `auto` until enabled | `<PROVIDER>_API_KEY` |
| **Ollama Cloud, OpenCode Zen** | Ollama Cloud models, free Zen models | `<PROVIDER>_API_KEY` |
| **Cloudflare Workers AI** | GLM-5 and DeepSeek V4 flagships, `cloudflare/@cf/<model>`; need paid Workers AI billing, so off in `auto` until enabled | `CLOUDFLARE_API_KEY` + `CLOUDFLARE_ACCOUNT_ID` |
| **Kilo Gateway, OVHcloud AI Endpoints** | free models; work without a key | optional key |
| **AIHubMix, AshnaAI, NaraRouter** | `aihubmix/<model>-free`, `ashna/<model>`, `nararouter/<model>`; AshnaAI and NaraRouter are off in `auto` until enabled, and AshnaAI's API needs a paid plan | `<PROVIDER>_API_KEY` |
| **Token Harbor** | free models only, `tokenharbor/<model>:free` | `TOKENHARBOR_API_KEY` |
| **xKiro** | third-party gateway, free models only, off in `auto` until enabled | `XKIRO_API_KEY` |
| **Your own** | `<id>/<model>` for any OpenAI-compatible API | **Add your own provider** on the Providers page |

<details>
<summary><b>Keys, accounts and your own providers</b></summary>
<br>

- Keys go in `.env` (see `.env.example`) or are saved encrypted from the desktop app.
- **Several keys per provider:** `GROQ_API_KEY=k1,k2,k3` or `["k1","k2"]`. Switchyard sticks to the key that works and switches to the next one in the same request when a key is rate-limited, out of quota or rejected.
- **Your own providers:** **Add your own provider** on the Providers page takes an id, a name and a base URL (https, or http on localhost); save its key on its page. It uses only the keys saved for it: keys of built-in providers and environment variables are never sent to it, and an id whose `<ID>_API_KEY` belongs to a built-in provider or to `GATEWAY_API_KEY` is refused.
- **Gentle on DeepSeek accounts:** each account keeps requests in one chat, sends one message at a time and waits `WEB_CHAT_MIN_INTERVAL_MS` (2 s) after the previous answer. Heavy automated traffic still breaks the site's terms; use API providers for bots.
- Models a key cannot use are detected and hidden. `bun run models:check` checks every model of every provider (about a minute for ~500 API models) and hides the ones that time out or fail; they come back after 24 hours or on the next check. Add `--web` to include the DeepSeek web chat and `-v` to list each failure.

</details>

## Decks

Connecting pi installs the `switchyard-decks` skill and makes Meta Muse Ember 1.1 its default model when a provider serves it. Ask pi for a presentation: it picks a style that fits the topic (or the one you name), researches the slides with a source behind every number, and builds an HTML deck plus the same deck as an editable `.pptx`.

<p align="center">
  <img src="docs/images/deck-tour.gif" alt="A five-slide deck about the James Webb Space Telescope in the Night style: the cover, a numbered agenda, a dashboard with the mirror size, distance and temperature next to a chart of Spitzer, Hubble and Webb mirrors, a big 6.5 m number and the NASA sources" width="900">
  <br>
  <sub>"Make a short deck on how Webb sees the first galaxies." Every number links to its NASA source. <a href="docs/examples/webb/deck.json">deck.json</a> · <a href="docs/examples/webb/deck.html">deck.html</a></sub>
</p>

<p align="center">
  <img src="docs/images/deck-showcase.jpg" alt="Four slides of the Webb deck: the cover, the agenda with four numbered sections, the dashboard with three key numbers and a bar chart, and the 6.5 m mirror number" width="900">
</p>

<p align="center">
  <img src="docs/images/deck-styles.jpg" alt="The same dashboard slide in all eight styles: Atlas, Terminal, Ledger and Clay on the top row, Signal, Harbor, Moss and Night on the bottom row" width="900">
  <br>
  <sub>One dashboard slide in all eight styles.</sub>
</p>

| Style | For | Look |
|---|---|---|
| `atlas` | science, medicine, lectures | white paper, serif titles, one red accent |
| `terminal` | data, metrics, technical audits | grid paper, monospaced upper-case titles, green |
| `ledger` | finance, investor updates, board packs | near-black pages, ivory type, gold |
| `clay` | business, workshops, people topics | warm paper, terracotta cover, soft serif |
| `signal` | marketing, pitches, launches | black and white, condensed headlines, one red |
| `harbor` | education, courses, thesis defences | navy type, teal accent, clean sans |
| `moss` | strategy, sustainability, policy | pale green paper, forest ink, bookish serif |
| `night` | technology, product, architecture | dark slate on a faint grid, one blue |

Say "make it like the black and gold one" or name the style, or let the agent choose by topic. It can also write `styles.html`, a gallery with a live preview of every style filtered by category, and show it to you before it starts.

<p align="center">
  <img src="docs/images/deck-covers.jpg" alt="The cover slide of each style: dark, light, black, terracotta, black with condensed type, navy, forest green and dark slate" width="900">
</p>

**Slides it can make:** a cover with a bleeding picture, claims with a picture or a chart, one big number, an agenda, a dashboard of key numbers next to a chart, a key-number card over a picture, grouped bar charts with a legend, and a sources page. Before handing the deck over, the build reports numbers without a source, pictures without a credit, overlong titles and text-only slides, and the agent fixes them.

### Science plates

<p align="center">
  <img src="docs/images/deck-plate.jpg" alt="A topic plate about the human heart: a labelled 3D BodyParts3D model, a three-step tour with a prediction question, the parts search with Isolate and Fly to it, and a quiz that asks to name the highlighted valve" width="900">
</p>

- **One plate per topic around a real 3D model** (BodyParts3D anatomy, NIH 3D, RCSB PDB molecules): rotate it, pull it apart, cut it in section, isolate a part or fly to it.
- **A guided tour** one step at a time, with a question to predict before the answer.
- **A quiz** that asks the reader to find a part or name the highlighted one.
- **Pictures with their credit lines** from Wikipedia, Wikimedia Commons, NASA and Openverse.

## How it works

```mermaid
flowchart LR
  A["Claude Code · Codex · OpenCode · pi<br/>Continue · Cline · any OpenAI client"] -->|"/v1/chat/completions<br/>/v1/messages · /v1/responses"| S(("switchyard<br/>localhost:3260"))
  S --> R{"model=auto"}
  R -->|"1st: the DeepSeek web chat"| W["DeepSeek"]
  R -->|"then: free API models"| P["NVIDIA · OpenRouter · Groq · Gemini · Cerebras<br/>Mistral · Cloudflare · … · your own"]
```

## Routing

Ask for `auto` and Switchyard builds the chain from what the request carries:

| The request has | Chain |
|---|---|
| text | the DeepSeek web chat, then the best measured API models |
| images | DeepSeek, then API models that can see images |
| tools | DeepSeek, then strong API models with native tool calling |
| images and tools | the image chain; tools are passed natively wherever the model supports them |

`auto` is the only model name you need: images and tools are handled inside it, no separate `vision` or `agent` model.

**Answers that finish.** A model that fails to open, returns an empty reply or only thinking, drops the connection or stops sending mid-answer is put on a short cooldown and the next model in the chain takes over. If part of the answer already reached your agent, the next model gets that part and continues from where it stopped, so your agent sees one reply instead of a cut-off one. Up to three hand-overs per answer; a model that already started a tool call is not handed over, because half a tool call cannot be continued. Ask for an exact model name and Switchyard never switches.

```mermaid
sequenceDiagram
  participant C as Your agent
  participant S as switchyard
  participant D as DeepSeek
  participant N as NVIDIA API
  C->>S: model=auto
  S->>D: 1st: the web chat
  D--xS: rate limited
  S->>N: next: the fastest API model
  N-->>S: first tokens
  S-->>C: streamed answer
  N--xS: stops mid-answer
  S->>N: the next model, with the partial answer: continue
  N-->>S: the rest
  S-->>C: one reply, no "continue" needed
  Note over S,N: Every attempt lands in /v1/gateway/decisions
```

The DeepSeek web chat uses its fastest measured model unless you pick one: click it on the desktop Settings page. If the picked model is unavailable, it falls back to the fastest one. A provider can be taken out of `auto` on its page in the app.

The chains are listed in `GET /v1/gateway/status` (`autoModels`, `visionModels`, `agentModels`), and every decision (skipped candidates and why, each attempt, latency, the pick) is at `GET /v1/gateway/decisions`.

## Coding agent optimizations

For requests that carry tools. Switch each one on the desktop Settings page:

| Option | Default | What it does |
|---|---|---|
| `--compact` | on | Trims tool output the agent sends back: colours, progress bars, repeated and near-identical lines go; long output keeps its start, end and every error or warning. |
| `--tools` | on | With more than 15 tools, keeps only the ones the task needs (core and already used tools always stay). |
| `--rtk` | on | Runs the agent's shell commands through the installed [rtk](https://github.com/rtk-ai/rtk) (`git status` → `rtk git status`) while the model keeps seeing its own commands. |

Tool requests use brief action instructions for both native and text-based tools. Private reasoning stays out of coding responses. LFM2.5-24B-A2B's implicit `<think>` prefill and Pythonic calls (`[bash(command='...')]`) are handled even when an upstream server returns them as text; this separates reasoning from the answer but does not disable the model's internal thinking. Core workspace tools bypass the decision model.

<details>
<summary><b>How the 69k → 7k tokens was measured</b></summary>
<br>

The same agent (pi, nemotron-3-super) fixed the same bug: a discount rate broken by one commit in a 22-commit history, with a test suite that prints 16 KB of debug logs. Summing the context sent to the model over the whole task gave **about 69k tokens with the options off and about 7k with them on**; both runs fixed the bug. It is one task on one model, so treat it as an illustration, not a guarantee.

The headers `x-gateway-compacted`, `x-gateway-tools` and `x-gateway-rtk` show what was saved on each request.

</details>

### Jev tools on your free models

[jevgrep](https://github.com/dzhng/jevgrep) and [fast-jev-compaction](https://github.com/tamaratran/fast-jev-compaction) ask TypeSafe's Jev model small yes/no and choice questions. Switchyard answers the same requests at `/v1/systemone` with your free models, so both run without a TypeSafe key.

| Tool | What it saves | Point it at Switchyard |
|---|---|---|
| **[rtk](https://github.com/rtk-ai/rtk)** | compacts shell output before the agent reads it | install it; `--rtk` (on by default) does the rest |
| **[jevgrep](https://github.com/dzhng/jevgrep)** | the agent finds code by asking what it does instead of reading whole folders | `jg auth` → Custom endpoint, base URL `http://localhost:3260/v1`, model `auto`; then `jg skill` in your project |
| **[fast-jev-compaction](https://github.com/tamaratran/fast-jev-compaction)** | drops tool calls and results the conversation no longer needs, keeps the rest verbatim | library: `compactMessages(transcript, { baseUrl: 'http://localhost:3260/v1/systemone', apiKey: 'local' })`; its CLI scripts: `JEV_BASE_URL=http://localhost:3260/v1/systemone`. Its Claude Code plugin always calls TypeSafe |

Questions are batched into one compact JSON answer. Decisions prefer non-reasoning API models, ranked by observed latency. A delayed request starts a fallback after 750 ms, with up to three candidates and an 8-second deadline covering connection and generation; an explicitly selected model uses only that model. If all candidates require reasoning (such as an explicitly selected LFM2.5-24B-A2B), they get a 1,024-token thinking allowance in addition to the answer budget and a 30-second deadline. The first complete, valid answer cancels the other requests. Identical in-flight requests share work, and successful answers are cached for 30 seconds. Invalid or missing answers trigger fallback instead of fabricated neutral probabilities.

## Images

**Vision.** Put images in a message (OpenAI `image_url` parts, data URLs or links) and send it to a model that can see. DeepSeek gets them through its file upload, and vision-capable API models get them directly.

**Models that cannot see.** If you name a model that has no vision (for example `deepseek-reasoner`), Switchyard lets a model from the vision chain describe each image in detail and sends yours the description in place of the picture. Up to the 4 latest images per request are described, and a description is reused while the same image stays in the conversation. The header `x-gateway-images: described=1,omitted=0` shows what happened; when no vision model answers, the image becomes an `[image omitted]` marker and the request still goes through. `auto` is not affected: it already sends image requests to models that can see.

**Generation.** `POST /v1/images/generations` (OpenAI Images API) with `cloudflare/@cf/<model>` (FLUX, SDXL) or `pollinations/<model>` (no key, watermarked). Without a `model` the first available one is used.

## API

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/v1/chat/completions` | OpenAI Chat Completions, streaming and tools |
| `POST` | `/v1/messages` | Anthropic Messages |
| `POST` | `/v1/responses` | OpenAI Responses |
| `GET` | `/v1/models` | All available models, `auto` first |
| `POST` | `/v1/images/generations` · `GET /v1/images/models` | Image generation |

<details>
<summary><b>Gateway and operations endpoints</b></summary>
<br>

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/v1/decisions` (also `/v1/systemone`) | Decision API in TypeSafe's System One shape: `choice` / `noul` / `boolean` questions answered with probabilities by Perplexity Decider v1.3 on NVIDIA (a chat model when no NVIDIA key works). The same decider picks which tools an agent request keeps |
| `GET` | `/v1/gateway/decisions` | Recent routing decisions |
| `GET` | `/v1/gateway/decisions/:id` | One routing decision; request logs carry its `decisionId` |
| `GET` | `/v1/gateway/status` | Providers, accounts, models, chains, web chat order, recent requests |
| `POST` | `/v1/gateway/refresh` | Reload saved keys, custom providers and model lists |
| `POST` | `/v1/gateway/providers/:id/check` | Check which models a provider key can use |
| `POST` | `/v1/gateway/models/check` | Check every model of every provider and hide the ones that do not answer; streams one JSON line per model |
| `GET` | `/metrics` | Prometheus metrics |
| `POST` | `/mcp` | Browser tools from the Switchyard extension over MCP (Streamable HTTP) |
| `GET` | `/browser/ws` | WebSocket the extension connects to |
| `GET` | `/v1/gateway/browser` | Whether the extension is connected and how many tools it offers |
| `GET` | `/v1/gateway/instance?challenge=<64 hex>` | HMAC of the challenge with `instance.key`, so the desktop app can tell its own gateway from another program on the port; answers callers on this machine without a key |
| `GET` · `POST` · `PUT` · `DELETE` | `/v1/gateway/accounts`, `/custom-providers`, `/providers/:id/auto`, `/auto`, `/agents` | The desktop app's admin API: keys, your own providers, the `auto` order and agent setup. Accepted only from this machine unless `GATEWAY_API_KEY` is set |
| `GET` | `/health` | Liveness |

DeepSeek also runs as a standalone OpenAI-compatible service: `bun run start:deepseek` serves `/api/v1/models` and `/api/v1/chat/completions` on port 3265 and describes them in an OpenAPI 3.1 spec at `/api/openapi.json`. Like the gateway, without `GATEWAY_API_KEY` it answers only this machine and `TRUSTED_PEERS`, whatever `Host` header a request sends.

</details>

<details>
<summary><b>Configuration</b></summary>
<br>

| Variable | Default | Description |
|---|---|---|
| `UNIFIED_PORT` | `3260` | Server port |
| `HOST` | `127.0.0.1` | Bind address; without `GATEWAY_API_KEY` only requests from this machine are accepted |
| `GATEWAY_API_KEY` | — | Require this bearer token (or `x-api-key`) on every request except `/health` and the instance check from this machine |
| `TRUSTED_PEERS` | — | Comma-separated IPv4 addresses or CIDR ranges whose requests count as local without `GATEWAY_API_KEY`; `docker compose` sets the Docker bridge (`172.16.0.0/12`) |
| `EXTENSION_ORIGINS` | Switchyard extension | Comma-separated browser extension origins allowed to call `localhost` without `GATEWAY_API_KEY`; `none` turns it off |
| `<PROVIDER>_API_KEY` | — | One key or a list per provider (see `.env.example`) |
| `LONG_PROMPT_CHARS` | `240000` | Prompts longer than this (about 60k tokens) are sent first to a web chat that reads long prompts quickly (DeepSeek); `0` turns it off |
| `AUTO_MODELS` | — | Fixed `auto` chain instead of the measured one |
| `WEB_CHAT_MIN_INTERVAL_MS` | `2000` | Minimum pause after the previous answer (or message, whichever is later) before the next message to the same web chat account |
| `ACCOUNTS_SECRET` | Config file, then OS keyring | Encrypts saved keys in `session/credentials.enc`; the gateway creates it on first start and keeps a durable copy outside the data directory |
| `ACCOUNTS_SECRET_FILE` | OS config directory | Override the durable secret file (Linux: `~/.config/free-ai-gateway/secret`); `instance.key` (mode `0600`) is created next to it |

If saved keys cannot be decrypted, restore the original secret or unlock the system keyring. If the original secret is lost, **Reset keys** on the desktop Providers page moves the encrypted vault to a timestamped backup and creates a new secret; then add the API keys again.

</details>

<details>
<summary><b>Docker</b></summary>
<br>

```bash
docker compose up -d
```

Runs the gateway on `127.0.0.1:3260` with `.env` and the `session/`, `data/` and `logs/` folders mounted. Requests from this machine reach the container through the Docker bridge, which `TRUSTED_PEERS` lets in. That also lets in every other container on the Docker bridge, so set `GATEWAY_API_KEY` if you run containers you do not trust, and always before publishing the port to other machines.

The desktop app cannot check a gateway in a container, because `instance.key` stays inside it, so it sends that gateway no keys or tokens; put them in `.env` instead.

</details>

<details>
<summary><b>Development</b></summary>
<br>

```bash
bun run dev               # watch mode
bun run ci                # build check, strict typecheck, tests
bun run desktop           # desktop app (cargo run)
bun run build:desktop     # gateway sidecar + release app in dist/
bun run package:desktop   # the same, plus the installers for this OS (Linux: deb, AppImage, tar.gz and, with makepkg, an Arch package; macOS: dmg; Windows: exe; needs cargo-packager)
```

```
src/
  unified/server.ts   gateway: routes, agent pipeline, images, decisions
  gateway/            admin API and request security
  core/               router, decision engine, model stats, key pools, agent optimizations
  providers/          API provider catalog, your own providers, DeepSeek, images
  agents/             agent setup and the science deck skill
  browser-bridge/     MCP tools from the Chrome extension
desktop/              Rust + GPUI desktop app
```

Versions follow [Conventional Commits](https://www.conventionalcommits.org) via release-please; every release publishes a Docker image and the desktop installers.

</details>

## FAQ

<details>
<summary><b>Does it cost anything?</b></summary>
<br>

Switchyard is MIT-licensed and runs on your machine. The models come from free API tiers and from the DeepSeek web chat you sign in to with your own account. A few providers limit their free tier (AshnaAI's API needs a paid plan, Cloudflare gives 10,000 neurons a day); the [full provider list](#providers) says which.

</details>

<details>
<summary><b>Which model should I ask for?</b></summary>
<br>

`auto`. It looks at what the request carries (text, images, tools) and builds a chain of models that can handle it, then falls back along that chain, even in the middle of an answer. Name a model from `/v1/models` only when you want that exact one.

</details>

<details>
<summary><b>Where do my prompts and keys go?</b></summary>
<br>

The gateway listens on `127.0.0.1` and accepts requests only from your machine unless you set `GATEWAY_API_KEY`. Each request goes to the provider that answers it, and nowhere else. Saved API keys are encrypted with `ACCOUNTS_SECRET` in `session/credentials.enc`; DeepSeek tokens stay in `session/deepseek/`.

Before the desktop app sends a key, a token or the `GATEWAY_API_KEY` to the gateway, and before **Stop** ends it, the gateway has to prove it holds `instance.key`, a random key in a `0600` file next to the accounts secret. Another program that takes port 3260 first gets nothing. Agent configs that hold a key are written with mode `0600`.

</details>

<details>
<summary><b>Can my web chat account get blocked?</b></summary>
<br>

Switchyard keeps each account in one chat, sends one message at a time and pauses between messages, and it never bypasses captchas. Heavy automated traffic still breaks the sites' terms, so use API providers for bots and batch jobs. See [Responsible use](#responsible-use).

</details>

<details>
<summary><b>How do I see which model answered?</b></summary>
<br>

The desktop app's Requests page shows every request; click one for its route. From a terminal: `curl localhost:3260/v1/gateway/decisions`. Each decision lists the skipped candidates and why, every attempt with its error and time, and the model that answered.

</details>

<details>
<summary><b>Why did one answer come from two models?</b></summary>
<br>

The first model stopped mid-answer (an error, a dropped connection, or no new text for 60 s from an API model or 150 s from the web chat), so `auto` handed the partial answer to the next model and asked it to continue. The decision log shows both: open the request on the Requests page or read `/v1/gateway/decisions`, where the second decision carries `recovery` in its details with the reason.

</details>

<details>
<summary><b>Does it work on macOS and Windows?</b></summary>
<br>

Yes. Releases include a macOS dmg and a Windows installer next to the Linux packages, and the gateway itself runs anywhere Bun runs. Details per system are in [docs/PLATFORM_SUPPORT.md](docs/PLATFORM_SUPPORT.md).

</details>

## Star history

<a href="https://star-history.com/#kravchenski/switchyard&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=kravchenski/switchyard&type=Date&theme=dark">
    <img alt="Star history of kravchenski/switchyard" src="https://api.star-history.com/svg?repos=kravchenski/switchyard&type=Date" width="600">
  </picture>
</a>

## Contributing

Issues and pull requests are welcome. `bun run ci` runs the build check, the strict typecheck and the tests that CI runs, and `bun run desktop:test` the desktop tests; commits follow [Conventional Commits](https://www.conventionalcommits.org). The project layout is in the **Development** block under [API](#api).

## Built on

Switchyard stands on these projects:

| Project | Used for |
|---|---|
| [Bun](https://bun.sh) | runtime, test runner, SQLite |
| [Hono](https://hono.dev) | HTTP server |
| [Zod](https://zod.dev), [ofetch](https://github.com/unjs/ofetch), [yaml](https://eemeli.org/yaml) | config validation, HTTP calls, agent configs |
| [GPUI](https://www.gpui.rs) and [gpui-component](https://github.com/longbridge/gpui-component) | the desktop app |
| [cargo-packager](https://github.com/crabnebula-dev/cargo-packager) | desktop installers |
| [rtk](https://github.com/rtk-ai/rtk) | compact shell output for agents |
| [jevgrep](https://github.com/dzhng/jevgrep), [fast-jev-compaction](https://github.com/tamaratran/fast-jev-compaction) | Jev-based code search and context pruning, served by `/v1/systemone` |
| [Lobe Icons](https://github.com/lobehub/lobe-icons), [Lucide](https://lucide.dev) | provider logos and app icons |
| [three.js](https://threejs.org), [BodyParts3D](https://lifesciencedb.jp/bp3d/), [python-pptx](https://python-pptx.readthedocs.io) | 3D plates and PowerPoint export in the science decks |
| [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), [Fliege Mono](https://github.com/PavelLaptev/Fliege-mono) | logo and app fonts (OFL) |
| [release-please](https://github.com/googleapis/release-please) | versions and changelog |

## Responsible use

The DeepSeek web chat is used through **your own** account and the token you paste. Switchyard runs no browser and does not bypass captchas or anti-bot checks. Follow each service's terms, and keep in mind that requests sent through third-party providers leave your machine.

## License

MIT © 2026 kravchenski
