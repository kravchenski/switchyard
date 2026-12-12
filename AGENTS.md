# Repository Guidelines

## Project Structure & Module Organization
- **`src/`**: Core modules including `api`, `browser`, `gateway`, `providers`, and `middleware`.
- **Service entry points**: the main server is `src/unified/server.ts`; the standalone DeepSeek web API is `src/providers/deepseek/server.ts` (OpenAPI spec at `/api/openapi.json`).
- **`src/unified/server.ts`**: Main OpenCode-compatible API server (port 3260).
- **`test/`**: Unit and integration tests using Bun's test runner.
- **`scripts/`**: Automation for auth, setup, and CI checks.

## Build, Test, and Development Commands
- `bun run start` / `bun run start:unified`: Launches the unified API server (OpenCode-compatible); users run it from the desktop app, there is no user CLI.
- `bun run test`: Runs unit tests in `./test`.
- `bun run check`: Validates TypeScript builds for all entry points.
- `bun run dev`: Starts unified API with watch mode.

## OpenCode API
- **Endpoint**: `http://localhost:3260/v1` (bearer token only when `GATEWAY_API_KEY` is set)
- **Models**:
  - `auto` — the DeepSeek web chat, then flagship API models; requests with images use only image-capable models, requests with tools add strong API models with native tool calling; the default model when the desktop app connects an agent
  - `auto` is the only virtual name; when a model fails, returns nothing or stops mid-answer, `auto` continues the same reply on the next model
  - the DeepSeek web chat in `auto` uses its fastest model unless one is picked on the desktop Settings page
  - `deepseek-*` — DeepSeek web (default, reasoner, expert, search), signed in with a token pasted in the desktop app
  - `moonshotai/*`, `z-ai/*`, `deepseek-ai/*`, `nvidia/*` — NVIDIA API fallback
- **Configure OpenCode**:
  ```bash
  OPENCODE_API_URL=http://localhost:3260
  OPENCODE_API_KEY=
  ```
- **Decks**: the `switchyard-decks` skill (`src/agents/skills/decks/`) builds HTML and `.pptx` decks in eight styles from `styles.json`; `build.py styles <folder>` writes a preview gallery.
- **Arch install**: `paru -Sy --pkgbuilds && paru -S switchyard-bin` after adding the `[switchyard]` repo (`Path = packaging/aur`) to paru.conf.
- Supports OpenAI `/v1/chat/completions`, `/v1/responses`, Anthropic `/v1/messages`, model listing `/v1/models` and image generation `/v1/images/generations` (`/v1/images/models`) a Jev-style decision API `/v1/decisions` (also `/v1/systemone`) answered by Perplexity Decider v1.3 on NVIDIA and the router's decision log `/v1/gateway/decisions`.
- **Instance check**: `GET /v1/gateway/instance?challenge=<64 hex>` returns `{"proof": hex(HMAC-SHA256(key, challenge bytes))}`; the key is 64 hex chars in `instance.key` beside the accounts secret: `dirname($ACCOUNTS_SECRET_FILE)` if set, else `$XDG_CONFIG_HOME/free-ai-gateway` (default `~/.config/free-ai-gateway`) on Linux, `~/Library/Application Support/Free AI Gateway` on macOS, `%APPDATA%\Free AI Gateway` on Windows.

## Coding Style & Naming Conventions
- **Runtime**: Bun-first; avoid Node-specific APIs when Bun equivalents exist.
- **Language**: TypeScript with strict mode enabled.
- **Style**: 2-space indentation, ES modules (`import/export`), camelCase for variables/functions, PascalCase for types/classes.
- **Linting**: Use `knip` for unused dependency/code analysis (`bun run analyze`).

## Testing Guidelines
- **Framework**: Bun built-in test runner (`bun:test`).
- **Naming**: Files must match `*.test.ts` pattern.
- **Scope**: Prefer unit tests for providers/gateway logic; use mocks for external web APIs.
- **Coverage**: Ensure new provider adapters include at least one positive and one negative test case.

## Commit & Pull Request Guidelines
- **Commits**: Follow Conventional Commits format: `type(scope): description`.
  - Examples: `feat(gateway): add streaming support`, `fix(deepseek): handle PoW timeout`.
- **PRs**: Include summary of changes, linked issue numbers, and manual testing notes.
- **CI**: All PRs must pass `bun run check && bun run test` before merge.

## Security & Configuration Tips
- Never commit session data from `session/` directory.
- Use `.env.example` as template; never hardcode credentials.
- Validate all config via schema at startup to prevent runtime failures.
