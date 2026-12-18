# SignalGate Gateway (Go Core)

Go edge ingress: public HTTP/HTTPS listener, SNI TLS termination, 9-byte framed binary multiplexing tunnel, per-IP token-bucket rate limiting, and a private control-plane IPC listener.

## Features

- **Multiplexed wire protocol:** 9-byte header framing (`[StreamID: 4B][Type: 1B][Length: 4B]`).
- **Rate limiting:** per-IP atomic token bucket with burst capacity.
- **Tunnel security:** TLS on the tunnel wire is enabled by default (`-tunnel-tls=true`, fail-closed). Optional mTLS with `-tunnel-ca`. Plain TCP requires an explicit `-tunnel-tls=false` and is for local debugging only.
- **TLS termination:** SNI-driven routing for `*.signalgate.mesh`; self-signed ECDSA certificates are generated into `-cert-dir` unless ACME is enabled.
- **ACME (optional):** build with `-tags acme` (adds `golang.org/x/crypto/acme`) and run with `-acme -acme-domains cert.example.com -acme-email ops@example.com`. Without the tag `-acme` is a no-op/error and the gateway stays self-signed.
- **Private IPC:** `/internal/*` and `/metrics` live on `-internal-addr` (default `127.0.0.1:8081`), require `-internal-secret` / `SIGNALGATE_INTERNAL_SECRET`, and are disabled when the secret is empty.

## Build & Run

```bash
cd gateway
go build -tags acme -o ../bin/signalgate-gateway .

# Minimal local run
../bin/signalgate-gateway \
  -http-port 8080 -tls-port 8443 -tunnel-port 4242 \
  -internal-addr 127.0.0.1:8081 \
  -internal-secret "$(openssl rand -hex 32)" \
  -domain signalgate.mesh
```

Key flags: `-http-port`, `-tls-port`, `-tunnel-port`, `-domain`, `-rps`, `-burst`, `-internal-addr`, `-internal-secret`, `-cert-dir`, `-tunnel-tls`, `-tunnel-cert`, `-tunnel-key`, `-tunnel-ca`, `-tunnel-max-conns`, `-acme`, `-acme-domains`, `-acme-email`, `-acme-cache`.

## Tests

```bash
go vet ./... && go test ./...
go test ./... -bench=. -benchmem
```
