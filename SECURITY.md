# Security Policy

## Sensitive Local Data

Switchyard keeps provider keys and web chat tokens on your machine. Never publish:

- `session/`, including `session/credentials.enc` and `session/deepseek/`
- the accounts secret and `instance.key` in the OS config directory
  (Linux: `~/.config/free-ai-gateway/`)
- logs containing provider responses
- `.env` files

Saved keys are encrypted with the accounts secret. The vault, the secret,
`instance.key`, account files, the request database and generated agent configs
that hold a key are written with mode `0600`, their folders with `0700`.

## What the Gateway Accepts

- It listens on `127.0.0.1:3260`. Without `GATEWAY_API_KEY` a request must come
  from this machine (or `TRUSTED_PEERS`) and name a local `Host`, which also
  stops DNS rebinding. The standalone DeepSeek server and the web UI apply the
  same peer check.
- Web pages cannot call the gateway: cross-origin requests are refused, and
  pages never reach `/v1/gateway/*` writes, the admin API or `/mcp`. Only the
  Switchyard extension (`EXTENSION_ORIGINS`) may open `/browser/ws`.
- Your own providers use only the keys saved for them. They never read
  environment variables, and ids that would map to a built-in provider's
  `<ID>_API_KEY` or to `GATEWAY_API_KEY` are refused.

## Desktop App

- The app sends keys, tokens and `GATEWAY_API_KEY` to the gateway, and stops a
  gateway it did not start, only after the gateway answers
  `GET /v1/gateway/instance` with an HMAC made with `instance.key`. A program
  that takes port 3260 before the gateway gets nothing and cannot be stopped
  through the app.
- Links open without a shell (`rundll32 url.dll,FileProtocolHandler` on
  Windows) and only when they are plain `https` URLs (`http` on localhost).
- Pasted logo paths on network shares (`\\host\share`, `file://host/…`) are
  refused, so Windows does not send your NTLM hash to another host.

## Safe Deployment

- Keep the gateway on localhost unless a trusted reverse proxy protects it.
- Set `GATEWAY_API_KEY` when other local users, processes or containers are
  not trusted. `docker compose` trusts the whole Docker bridge
  (`TRUSTED_PEERS=172.16.0.0/12`).
- Never commit `session/`, logs or a populated `.env`.
- Rotate provider keys and tokens immediately if a session directory is exposed.
- Run `bun run audit` and `bun run ci` before releases.

## Known Limits

- The desktop app checks the gateway on one connection and sends a secret on
  the next. A program could slip in between only if the gateway restarts at
  that moment.
- The desktop app cannot check a gateway running in Docker, because
  `instance.key` stays inside the container; it sends that gateway no secrets.
- Prompts go to the provider that answers them. Web chat answers can repeat
  instructions from files and pages, so keep agents on approval prompts.

## Reporting

Do not open a public issue for vulnerabilities that expose credentials,
sessions, account data, or authentication bypasses. Contact the repository
maintainer privately with:

- affected version or commit;
- reproduction steps;
- impact;
- suggested mitigation, if available.

## Supported Versions

Security fixes target the latest `main` branch and the latest release of the
desktop app and container image. Switchyard connects to the DeepSeek web chat,
so upstream changes may require rapid compatibility updates.
