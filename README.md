![SignalGate banner](assets/banner.png)

# SignalGate

**Go-based network infrastructure software** · vpn.how

A self-hosted edge reverse proxy with a binary multiplexing tunnel, a Go CLI agent, a Node.js control plane and a React dashboard. Built as a reference implementation for high-throughput ingress, tunnel authorization and live telemetry.

![SignalGate dashboard](assets/screenshot.png)

<img src="assets/screenshot-mobile.png" alt="SignalGate mobile dashboard" width="320" />

> **Status:** reference / self-hosted implementation. It is not a multi-tenant SaaS and has not been through an external security audit. Read [Limitations](#limitations) before exposing it to the internet.

## Architecture

```text
Internet ──▶ Go gateway (:80/:443) ──▶ binary tunnel (:4242) ──▶ Go agent ──▶ local service
                    │
                    └── private IPC (:8081, shared secret + Docker network)
                                   │
                        Node.js control plane + React dashboard (:3000, loopback)
                                   │
                              Firestore (Admin SDK)
```

- **Data plane (Go):** public HTTP/HTTPS ingress, subdomain routing, per-IP token-bucket limiting, SNI TLS termination, and the multiplexed tunnel wire.
- **Agent (Go):** authenticates with a per-tunnel token, forwards HTTP requests to a local port, and reports telemetry.
- **Control plane (Node.js/Express):** owns tunnel/token lifecycle, certificates metadata, telemetry aggregation and the dashboard API. It never proxies customer traffic.
- **Dashboard (React/Vite):** live topology, tunnels, traffic, rate limiter, certificates and database views.
- **Storage (Firebase Admin SDK):** optional. Without credentials the control plane runs with in-memory state only.

## Project layout

```text
gateway/        Go ingress gateway (proxy, protocol, limiter, cert manager)
agent/          Go CLI agent (client, stream demuxer, metrics)
src/            React dashboard + Node control-plane modules
src/server/     Firestore access, security primitives and unit tests
db/             Optional PostgreSQL reference schema (not used at runtime)
server.ts       Express control plane
docker-compose.yml
```

## Requirements

- Go **1.22+**
- Node.js **20+** and npm
- Docker + Docker Compose (optional)
- A Firebase service account if you want persistence

## Quick start (local)

```bash
git clone git@github.com:ItOmegaDev/SignalGate.git
cd SignalGate

cp .env.example .env
# Local loopback use: API keys may stay empty.
# Generate the private gateway IPC secret:
openssl rand -hex 32   # SIGNALGATE_INTERNAL_SECRET
# For remote/Docker access, configure users (or a legacy admin key):
openssl rand -hex 24   # SIGNALGATE_API_KEYS=alice:<key>:admin,bob:<key>:viewer
openssl rand -hex 32   # SIGNALGATE_API_KEY (legacy single admin key)
# Optional TOTP MFA secret (base32, >= 16 chars):
openssl rand -base64 32 | tr -d '='   # SIGNALGATE_TOTP_SECRET

npm ci
make build              # Go gateway + agent + dashboard
```

Run the gateway and control plane in separate terminals:

```bash
# Terminal 1 - public ingress on 8080/8443, agent tunnel on 4242
./bin/signalgate-gateway \
  -http-port 8080 -tls-port 8443 -tunnel-port 4242 \
  -internal-addr 127.0.0.1:8081 \
  -domain signalgate.mesh

# Terminal 2 - control plane + dashboard
npm run dev
```

Open `http://localhost:3000`. The control plane binds `127.0.0.1` by default.

### Create a tunnel and connect an agent

```bash
# The response includes the agent token exactly once.
curl -X POST http://127.0.0.1:3000/api/tunnels \
  -H "Authorization: Bearer $SIGNALGATE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"subdomain":"demo","localPort":3000}'
```

```bash
./bin/signalgate-agent \
  -gateway 127.0.0.1:4242 \
  -subdomain demo \
  -port 3000 \
  -token 'sg_tok_...' \
  -domain signalgate.mesh \
  -tunnel-tls=true -tunnel-ca ./certs/tunnel-ca.pem
```

Only the SHA-256 hash of the agent token is stored in the database and sent to the gateway. If a token is lost, rotate it:

```bash
curl -X POST http://127.0.0.1:3000/api/tunnels/<id>/rotate-token \
  -H "Authorization: Bearer $SIGNALGATE_API_KEY"
```

## Configuration

All settings are environment variables; see [`.env.example`](.env.example).

| Variable | Purpose |
| --- | --- |
| `HOST`, `PORT` | Control-plane bind address and port. Non-loopback requires an API key. |
| `SIGNALGATE_API_KEY` | Legacy single admin bearer key (≥ 24 URL-safe chars). Required for remote access if `SIGNALGATE_API_KEYS` is empty. |
| `SIGNALGATE_API_KEYS` | Multi-user keys: `name:key[:admin\|viewer]`, comma-separated. `viewer` is read-only. A non-empty invalid list aborts startup. |
| `SIGNALGATE_TOTP_SECRET` | Optional base32 secret (≥ 16 chars) enabling RFC 6238 TOTP MFA. |
| `SIGNALGATE_ALLOWED_ORIGINS` | Extra allowed browser origins (comma-separated). |
| `SIGNALGATE_INTERNAL_SECRET` | Shared secret for the gateway's private `/internal/*` IPC. |
| `GATEWAY_INTERNAL_URL` | Gateway IPC base URL (default `http://127.0.0.1:8081`). |
| `GATEWAY_PUBLIC_URL` | Gateway public HTTP ingress used by the traffic probe. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Service-account JSON (raw or base64). |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to a service-account JSON. |
| `FIREBASE_PROJECT_ID` | Project ID for ADC (or explicit project selection). |
| `SEED_ADMIN_API_KEY` | Optional first admin record; only its hash is stored. |
| `GEMINI_API_KEY` | Optional server-side AI diagnostics. |
| `SIGNALGATE_AUTO_UPDATE` | Auto-update from GitHub (default `true`). |
| `SIGNALGATE_UPDATE_REPO` | GitHub `owner/repo` allowed as update origin (default `ItOmegaDev/SignalGate`). |
| `SIGNALGATE_UPDATE_BRANCH` | Branch to track (default `main`). |
| `SIGNALGATE_UPDATE_INTERVAL_MS` | Poll interval in ms (default `300000`, minimum `30000`). |

### Automatic updates

The control plane checks `origin` against `https://github.com/ItOmegaDev/SignalGate` (override with `SIGNALGATE_UPDATE_REPO` / `SIGNALGATE_UPDATE_BRANCH`) on startup and then every 5 minutes:

1. `git fetch` the configured branch and compare with `HEAD`.
2. If the working tree is dirty or the local branch has commits not on origin, the update is **blocked** (nothing is overwritten).
3. Otherwise it fast-forwards, runs `npm ci` when lockfiles changed, rebuilds the dashboard and Go binaries with `make build-*`, and restarts the control plane.
4. A failed build rolls the checkout back to the previous commit.

Status and manual triggers: `GET /api/update/status`, `POST /api/update/check`. Set `SIGNALGATE_AUTO_UPDATE=false` to disable; for container deployments opt into a read-only git checkout or run the updater outside Docker.

### Authentication model

- **With `SIGNALGATE_API_KEYS` / `SIGNALGATE_API_KEY`:** every `/api/*` route except `/api/health` requires `Authorization: Bearer <key>`. WebSocket clients pass the key as the second `Sec-WebSocket-Protocol` value.
- **Roles:** `admin` keys can read and mutate; `viewer` keys are limited to `GET`/`HEAD`/`OPTIONS`. Legacy `SIGNALGATE_API_KEY` is treated as `admin`.
- **TOTP MFA:** when `SIGNALGATE_TOTP_SECRET` is set, requests also require `X-SignalGate-TOTP: <6-digit code>` (WebSocket: third subprotocol value). `GET /api/auth/status` reports whether auth/TOTP is enabled.
- **Without any key:** the API is accepted only from loopback; mutations additionally require `X-SignalGate-CSRF: 1`. A non-loopback `HOST` without a key aborts startup.
- Browser origins are checked against the request host (plus `SIGNALGATE_ALLOWED_ORIGINS`).
- From the dashboard console, persist a key for the session with:

  ```js
  localStorage.setItem("signalgate_api_key", "<key>");
  localStorage.setItem("signalgate_totp", "<6-digit code>");
  ```

## Docker

```bash
cp .env.example .env
# set SIGNALGATE_API_KEY and SIGNALGATE_INTERNAL_SECRET
docker compose up -d --build
```

- Gateway: public `80`, `443`, `4242`; private IPC `8081` (Docker network only).
- Dashboard: published as `127.0.0.1:3000` only. Use an SSH tunnel:

  ```bash
  ssh -L 3000:127.0.0.1:3000 user@server
  ```

- Certificates persist in the `signalgate-certs` volume. They are **self-signed** unless the gateway is built/configured with ACME.
- Base images in `Dockerfile.gateway` / `Dockerfile.dashboard` are pinned by digest; the gateway is built with `-tags acme`.

## Gateway CLI flags

```text
-http-port          Public HTTP ingress port (default 80)
-tls-port           Public HTTPS ingress port with SNI TLS (default 443)
-tunnel-port        Agent tunnel port (default 4242)
-domain             Base wildcard domain (default signalgate.mesh)
-rps / -burst       Per-IP token bucket (default 100 / 150)
-internal-addr      Private IPC address (default 127.0.0.1:8081)
-internal-secret    Shared secret for private IPC (required to enable it)
-cert-dir           TLS certificate directory (default ./certs)
-tunnel-tls         Enable TLS on the tunnel wire (default true; fail-closed)
-tunnel-cert        PEM certificate for the tunnel listener (self-signed if omitted)
-tunnel-key         PEM private key for the tunnel listener (self-signed if omitted)
-tunnel-ca          CA bundle to verify agent client certs (enables mTLS)
-tunnel-max-conns   Max concurrent agent connections (default 1024)
-acme              Enable Let's Encrypt (requires -tags acme build)
-acme-domains      Comma-separated domains for ACME
-acme-email        Contact email for ACME registration
-acme-cache        ACME certificate cache dir (default ./acme-cache)
```

## Observability

- Prometheus metrics: `GET /metrics` on the private IPC listener (`:8081`), including active tunnels, goroutines, heap usage and per-tunnel byte counters.
- Profiling: `/debug/pprof/*` (index, cmdline, profile, symbol, trace) behind the same shared-secret auth.
- Agent telemetry: per-tunnel RPS, latency percentiles, bytes in/out, error count, reported every 5 s via `FrameMetrics`.

## Testing, benchmarks and CI

```bash
make test        # go vet + go test + node tests + tsc
make bench       # Go micro-benchmarks (framing, routing, authorization)
make fuzz        # Fuzz wire protocol parser and subdomain validator
make security    # gitleaks over the working tree
npm run build
```

CI (`.github/workflows/ci.yml`) runs Go build/vet/race tests, TypeScript checks, unit tests, the production build and a gitleaks secret scan. A separate DAST workflow (`.github/workflows/dast.yml`) builds gateway/agent, starts the stack with auth enabled, runs an auth smoke check and scans the control plane with OWASP ZAP.

### Benchmarks and fuzzing

```bash
# Go micro-benchmarks (framing, routing, authorization)
cd gateway && go test ./... -bench=. -benchmem

# Fuzz the wire protocol parser and subdomain validator
cd gateway && go test ./protocol/ -fuzz=FuzzReadFrame -fuzztime=30s
cd gateway && go test ./proxy/ -fuzz=FuzzValidSubdomain -fuzztime=30s
```

#### Reference results (Go 1.22, AMD64, 12 cores)

| Benchmark | ns/op | MB/s | B/op | allocs/op |
| --- | --- | --- | --- | --- |
| `ReadFrame` (1 KB payload) | 594 | 1739 | 1136 | 4 |
| `Encode` (1 KB payload) | 460 | 2245 | 1152 | 1 |
| `ValidSubdomain` | 4.6 | - | 0 | 0 |
| `VerifyAuthorization` | 419 | - | 192 | 3 |

These are micro-benchmarks of the hot path; end-to-end RPS/p99 depend on network, local service and hardware.

## Security notes

The following controls are implemented:

- Firestore rules deny **all** direct client access; the server uses the Firebase **Admin SDK**.
- Tunnel/agent tokens are 256-bit CSPRNG values; only SHA-256 hashes are stored and compared in constant time.
- The gateway denies tunnel registration by default: no configured tunnel, inactive tunnel, empty hash or invalid token all fail.
- `/internal/*` handlers live on a separate listener, require a shared secret, and are never attached to the public ingress.
- Control-plane auth supports named admin/viewer keys and optional TOTP MFA; login attempts are rate-limited and locked out after repeated failures.
- Control-plane input is validated (subdomain, ports, protocols, IPs, query shape) and error responses do not leak internals.
- Secrets are redacted from users/collection APIs.
- Request bodies are capped at 1 MB; security headers and a production CSP are set.
- Tunnel wire is TLS by default on both gateway and agent; mTLS is available via `-tunnel-ca`.
- Container base images are pinned by digest; CI includes DAST for the control plane.

See [`SECURITY.md`](SECURITY.md) for the threat model and deployment checklist.

## Limitations

- **TLS is self-signed by default.** The gateway generates ECDSA certificates for the edge mesh; they are not trusted by browsers. For publicly trusted certs, build with `-tags acme` and run with `-acme -acme-domains ...` (Let's Encrypt). Do not present the default as public ACME/Let's Encrypt.
- **The tunnel wire (`:4242`) is TLS by default.** The gateway generates a self-signed tunnel certificate unless `-tunnel-cert`/`-tunnel-key` are supplied, so agents must pass `-tunnel-ca` (or `-tunnel-tls=false` only on a trusted network). Enable mTLS with `-tunnel-ca` on the gateway.
- **Authorization is admin/viewer, not per-tenant.** There is no per-resource RBAC; the control plane is still an admin surface. Optional TOTP MFA is shared across keys.
- **The PostgreSQL schema in `db/` is optional reference material.** The running control plane uses Firestore (or memory).
- **Fuzzing is available locally** (`go test -fuzz=...`); CI runs unit tests, type checks, a secret scan and a control-plane DAST job. There is no external security audit.

## License

[PolyForm Noncommercial 1.0.0](LICENSE) - source-available. You may use, copy, modify and share SignalGate for noncommercial purposes; selling the software or a derivative, or using it commercially, requires a separate commercial license from the author.

---

Made by **ItOmegaDev**

---

## Українською

SignalGate - self-hosted edge reverse proxy: Go-шлюз обробляє публічний трафік, Go-агент тунелює локальні сервіси, Node.js/React відповідають за керування та телеметрію.

Швидкий старт:

```bash
cp .env.example .env
# заповніть SIGNALGATE_API_KEYS (або SIGNALGATE_API_KEY) та SIGNALGATE_INTERNAL_SECRET (openssl rand -hex 32)
npm ci && make build
./bin/signalgate-gateway -http-port 8080 -tls-port 8443 -tunnel-port 4242
npm run dev
```

Автооновлення: панель перевіряє `origin/main` GitHub-репозиторію на старті й кожні 5 хвилин, робить fast-forward, перезбирає дашборд і Go-бінарники та перезапускається. Локальні зміни або розбіжна історія блокують оновлення; невдала збірка відкочується. Вимкнути: `SIGNALGATE_AUTO_UPDATE=false`.

Важливо:

- Панель за замовчуванням слухає `127.0.0.1`; для віддаленого доступу задайте `SIGNALGATE_API_KEYS` (ролі admin/viewer) або `SIGNALGATE_API_KEY`. Опційно вмикається TOTP через `SIGNALGATE_TOTP_SECRET`.
- Firestore-правила закриті повністю; сервер працює через Admin SDK.
- Токени агентів зберігаються лише як SHA-256-хеш.
- TLS у шлюзі **самопідписаний** (ACME доступний при збірці з `-tags acme`); тунель `:4242` за замовчуванням працює через TLS, для self-signed сертифіката агенту потрібен `-tunnel-ca`.
- PostgreSQL-схема в `db/` є довідковою; робоче сховище - Firestore (або пам'ять).
