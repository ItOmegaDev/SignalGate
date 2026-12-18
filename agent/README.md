# SignalGate Local Agent (Go CLI)

Standalone CLI client that authenticates to the gateway tunnel, opens multiplexed streams, forwards HTTP traffic to a local port, and reports telemetry.

## Usage

```bash
# Build
cd agent
go build -o ../bin/signalgate-agent .

# Expose local port 3000 under subdomain 'myapp'.
# TLS is on by default; pass -tunnel-ca for a self-signed gateway cert.
../bin/signalgate-agent \
  -gateway gateway.example.com:4242 \
  -subdomain myapp \
  -port 3000 \
  -token 'sg_tok_...' \
  -domain example.com \
  -tunnel-tls=true -tunnel-ca ./certs/tunnel-ca.pem

# Auto-discover a local listening port when -port is closed
../bin/signalgate-agent -gateway 127.0.0.1:4242 -subdomain myapp -token 'sg_tok_...' -auto
```

## Flags

- `-gateway` gateway tunnel address (default `gateway.signalgate.mesh:4242`)
- `-subdomain` requested subdomain label
- `-port` local target port (default `3000`)
- `-token` / `-token-file` agent token (or `SIGNALGATE_TOKEN` / `SIGNALGATE_TOKEN_FILE`)
- `-domain` base domain for the public URL (default `signalgate.mesh`)
- `-tunnel-tls` TLS for the tunnel (default `true`; disable only for local debugging)
- `-tunnel-ca` CA bundle to verify the gateway tunnel certificate
- `-tunnel-server-name` override TLS server name
- `-insecure-skip-verify` disable certificate verification (not recommended)
- `-auto` auto-discover active local ports when `-port` is closed (default `true`)
