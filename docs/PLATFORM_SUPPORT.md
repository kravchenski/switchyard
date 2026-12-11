# Platform Support

FreeQwenApi uses Bun for the host runtime and supports:

| Platform | Web chats (browser) | Native DeepSeek | Docker Compose | CI |
| --- | --- | --- | --- | --- |
| Linux x64/arm64 | Supported | Supported | Supported | Tested |
| macOS arm64/x64 | Supported | Supported | Docker Desktop | Tested |
| Windows x64 | Supported | Supported | Docker Desktop / WSL2 | Tested |

## Portable Commands

Use the same commands in Bash, zsh, PowerShell, and Command Prompt:

```text
bun install
bun run start:full
bun run start:deepseek:full
bun run start:full -- --check-only
bun run setup:agents -- --dry-run
bun run setup:pi
```

## Docker

Docker images are Linux containers. On macOS and Windows, run them through
Docker Desktop or another Linux-container runtime:

```text
docker compose up -d
docker compose ps
```

The published container image targets `linux/amd64` and `linux/arm64`.

## Path and Session Portability

Runtime paths use Node/Bun path APIs instead of hard-coded separators.
Authentication and remote-chat mappings remain under `session/`. Back up that
directory before moving an installation to another machine.
