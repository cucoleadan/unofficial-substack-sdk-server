# Unofficial Substack SDK Server

A small, self-hosted Bun and Hono HTTP API built on [`unofficial-substack-sdk`](https://www.npmjs.com/package/unofficial-substack-sdk). It lets an operator expose selected authenticated Substack actions from a VPS without putting a Substack session token in browser code.

> This is an unofficial community project. It is not affiliated with, endorsed by, or supported by Substack. Substack's web API can change without notice.

## Why a separate server?

The SDK stays a normal npm dependency for application developers. This project is a private-by-default deployment application: it is intentionally marked `private` and is not published to npm. Clone it, configure it, and run it on infrastructure you control.

## Security model

- Every `/v1/*` route requires `Authorization: Bearer <API_TOKEN>`.
- The server binds to `127.0.0.1` by default. Put Caddy or another TLS reverse proxy in front of it.
- The Substack session token is read only from server environment variables. It is never returned or logged.
- Write-capable routes are disabled unless `ENABLE_WRITE_ENDPOINTS=true` is set.
- CORS is deliberately not enabled. Do not expose this as a browser API.

The bearer token grants access to your Substack account through this server. Generate a long random value, store it like a password, and rotate it if it is exposed.

## Quick start

```sh
git clone https://github.com/YOUR_ACCOUNT/unofficial-substack-sdk-server.git
cd unofficial-substack-sdk-server
cp .env.example .env
bun install --frozen-lockfile
bun run dev
```

Set `SUBSTACK_SESSION_TOKEN`, `SUBSTACK_PUBLICATION_URL`, and a random `API_TOKEN` in `.env`. For example, generate a token with:

```sh
openssl rand -base64 48
```

Check the process locally:

```sh
curl http://127.0.0.1:3030/healthz
curl -H "Authorization: Bearer $API_TOKEN" http://127.0.0.1:3030/v1/activity
```

Use `bun run start` in production. See [deployment instructions](docs/DEPLOYMENT.md) for Caddy, systemd, Docker, and Compose examples.

## Configuration

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `SUBSTACK_SESSION_TOKEN` | Yes | — | Value of the `substack.sid` cookie only. |
| `SUBSTACK_PUBLICATION_URL` | Recommended | — | Required by publication-scoped routes. |
| `API_TOKEN` | Yes | — | At least 32 characters; authenticates all `/v1/*` requests. |
| `HOST` | No | `127.0.0.1` | Listener address. Use `0.0.0.0` only inside a container or protected private network. |
| `PORT` | No | `3030` | Listener port. |
| `ENABLE_WRITE_ENDPOINTS` | No | `false` | Enables routes with external side effects. |

## API

All endpoints return the upstream JSON without reshaping it. Error responses use `{ "error": { "code", "message" }, "requestId" }`. Full operation metadata is available in [openapi.yaml](openapi.yaml).

| Method | Route | SDK method | Write flag required |
| --- | --- | --- | --- |
| `GET` | `/healthz` | — | No authentication |
| `GET` | `/v1/profile` | `getAuthenticatedProfile` | No |
| `GET` | `/v1/profiles/:handle` | `getPublicProfile` | No |
| `GET` | `/v1/profiles/by-id/:id` | `getProfileById` | No |
| `GET` | `/v1/profiles/by-id/:id/posts` | `getProfilePosts` | No |
| `GET` | `/v1/profiles/by-id/:id/notes` | `getProfileNotes` | No |
| `GET` | `/v1/posts/:id` | `getPost` | No |
| `GET` | `/v1/posts/:id/comments` | `getPostComments` | No |
| `GET` | `/v1/notes` | `getNotes` | No |
| `GET` | `/v1/notes/:id` | `getNote` | No |
| `GET` | `/v1/comments/:id` | `getComment` | No |
| `GET` | `/v1/activity` | `getActivity` | No |
| `GET` | `/v1/activity/unread` | `getUnreadActivity` | No |
| `GET` | `/v1/email-stats` | `getEmailStats` | No |
| `GET` | `/v1/email-stats/all` | `getAllEmailStats` | No |
| `GET` | `/v1/subscribers` | `getSubscriberStats` | No |
| `GET` | `/v1/following` | `getFollowing` | Yes |
| `POST` | `/v1/connectivity/test` | `testConnectivity` | Yes |
| `POST` | `/v1/attachments` | `createAttachment` | Yes |
| `POST` | `/v1/notes` | `publishNote` | Yes |

`getFollowing()` and `testConnectivity()` both make a Substack settings request internally, so this server treats them as side-effecting even though they return data.

`/v1/subscribers` may contain subscriber personal data. `/v1/email-stats/all` can issue many upstream requests. Limit access carefully and avoid exposing either route to untrusted clients.

### Publishing a Note

Set `ENABLE_WRITE_ENDPOINTS=true`, then create an optional attachment before publishing:

```sh
curl -X POST http://127.0.0.1:3030/v1/attachments \
  -H "Authorization: Bearer $API_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"url":"https://example.com/article","type":"link"}'
```

Pass the resulting attachment ID to `POST /v1/notes`. Publishing is a public, irreversible action. This server does not add a retry queue or idempotency layer, so do not blindly retry a timed-out publish request.

## Development

```sh
bun install --frozen-lockfile
bun run test:all
bun run dev
```

Tests use a mocked SDK client and never need a real Substack account, session token, or network request.

## Open source

This repository is MIT licensed. See [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and [SECURITY.md](SECURITY.md) before contributing or reporting a vulnerability.
