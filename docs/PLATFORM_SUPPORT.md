# Platform Support

Switchyard runs as a native desktop app with the gateway bundled, or as the gateway alone on Bun or in Docker.

| Platform | Desktop app | Gateway on Bun | Docker Compose | CI |
| --- | --- | --- | --- | --- |
| Linux x64/arm64 | `.pkg.tar.zst`, `.deb`, AppImage, `.tar.gz` | Supported | Supported | Tested |
| macOS arm64 | `.dmg` | Supported | Docker Desktop | Tested |
| Windows x64 | `-setup.exe` | Supported | Docker Desktop / WSL2 | Tested |

## Arch Linux

paru installs and updates the `switchyard-bin` package from the PKGBUILD in `packaging/aur`. Add the repository to `~/.config/paru/paru.conf` once (copy `/etc/paru.conf` there first if you have no user config):

```ini
[switchyard]
Url = https://github.com/kravchenski/switchyard
Path = packaging/aur
GenerateSrcinfo
```

Then:

```bash
paru -Sy --pkgbuilds && paru -S switchyard-bin
```

`paru -Syu` picks up new releases. The full walkthrough is in the [README](../README.md#arch-linux).

## Portable Commands

Use the same commands in Bash, zsh, PowerShell, and Command Prompt:

```text
bun install
bun run start
bun run start:deepseek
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
