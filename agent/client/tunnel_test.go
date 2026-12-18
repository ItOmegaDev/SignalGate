package client

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// TestTunnelForwardsRequestThroughSynStream guards against the unbuffered
// io.Pipe deadlock where the SYN handler wrote the request before starting
// the goroutine that reads it.
func TestTunnelForwardsRequestThroughSynStream(t *testing.T) {
	target := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		_, _ = io.WriteString(w, "pong")
	}))
	defer target.Close()
	targetAddr := strings.TrimPrefix(target.URL, "http://")
	_, portStr, err := net.SplitHostPort(targetAddr)
	if err != nil {
		t.Fatalf("split target addr: %v", err)
	}
	var localPort int
	if _, err := fmt.Sscanf(portStr, "%d", &localPort); err != nil {
		t.Fatalf("parse port: %v", err)
	}

	gateway, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatalf("listen fake gateway: %v", err)
	}
	defer gateway.Close()

	resultCh := make(chan string, 1)
	errCh := make(chan error, 1)
	go func() {
		conn, err := gateway.Accept()
		if err != nil {
			errCh <- err
			return
		}
		defer conn.Close()
		// Handshake frame from the agent.
		if _, _, _, err := readFrame(conn); err != nil {
			errCh <- err
			return
		}
		if _, err := conn.Write(encodeFrame(0, FrameAck, []byte(`{"status":"ready"}`))); err != nil {
			errCh <- err
			return
		}
		// Open a stream with a minimal HTTP request, mirroring gateway SYN payload.
		req := "GET / HTTP/1.1\r\nHost: demo.test\r\n\r\n"
		if _, err := conn.Write(encodeFrame(1, FrameSyn, []byte(req))); err != nil {
			errCh <- err
			return
		}
		var body strings.Builder
		for {
			_, frameType, payload, err := readFrame(conn)
			if err != nil {
				errCh <- err
				return
			}
			switch frameType {
			case FrameData:
				body.Write(payload)
				_, _ = conn.Write(encodeFrame(1, FrameAck, nil))
			case FrameFin:
				resultCh <- body.String()
				return
			}
		}
	}()

	client := NewTunnelClient(gateway.Addr().String(), "demo", "test", localPort, "test-token")
	go func() {
		if err := client.Start(); err != nil {
			errCh <- err
		}
	}()
	defer client.Stop()

	select {
	case resp := <-resultCh:
		if !strings.Contains(resp, "pong") || !strings.HasPrefix(resp, "HTTP/1.1 200") {
			t.Fatalf("unexpected response through tunnel: %q", resp)
		}
	case err := <-errCh:
		t.Fatalf("fake gateway failed: %v", err)
	case <-time.After(3 * time.Second):
		t.Fatal("tunnel request timed out: SYN stream deadlocked")
	}
}
