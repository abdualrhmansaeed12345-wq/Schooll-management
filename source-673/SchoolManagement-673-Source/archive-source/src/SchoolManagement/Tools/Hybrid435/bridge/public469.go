package main

import (
	"context"
	"encoding/json"
	"net"
	"net/http"
	"time"
)

// Failure of the Internet connector never takes the working LAN gateway down.
// A temporarily occupied loopback port is retried without touching the API/DB.
func runPublicOrigin469(ctx context.Context, c Config, backend *http.Client, report func(string)) {
	for ctx.Err() == nil {
		listener, err := net.Listen("tcp4", c.PublicListen)
		if err == nil {
			server := &http.Server{Handler: publicHandler469(c, backend), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 40 * time.Second, WriteTimeout: 85 * time.Second, IdleTimeout: 90 * time.Second, MaxHeaderBytes: 16 << 10}
			finished := make(chan struct{})
			go func() {
				select {
				case <-ctx.Done():
					shutdown, cancel := context.WithTimeout(context.Background(), 5*time.Second)
					defer cancel()
					_ = server.Shutdown(shutdown)
				case <-finished:
				}
			}()
			err = server.Serve(listener)
			close(finished)
			_ = listener.Close()
		}
		if ctx.Err() != nil {
			return
		}
		report("School tunnel origin unavailable; LAN remains active")
		if !delay(ctx, 5*time.Second) {
			return
		}
	}
}

// The tunnel terminates at a loopback-only listener on the SAME school PC.
// The existing public relay protocol reaches the original API/database directly;
// no cloud database, stored business ACK or second writer is introduced.
func publicHandler469(c Config, backend *http.Client) http.Handler {
	mux := http.NewServeMux()
	prefix := "/hybrid435/" + c.Profile.SchoolID
	mux.HandleFunc(prefix+"/identity", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet {
			problem(w, 405, "METHOD_NOT_ALLOWED", "GET required")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 1500*time.Millisecond)
		defer cancel()
		reply := backendCall(ctx, backend, c.Backend, []byte(`{"action":"health"}`), 32768)
		var state struct {
			OK     bool   `json:"ok"`
			Status string `json:"status"`
		}
		_ = json.Unmarshal(reply.Body, &state)
		respond(w, 200, Identity{true, protocol, c.Profile.SchoolID, c.Profile.AuthorityID, "relay", reply.Status == 200 && state.OK && state.Status == "READY", false, c.Profile.CloudEndpoint, c.Profile.PrivateEndpoint})
	})
	slots := make(chan struct{}, 8)
	mux.HandleFunc(prefix+"/api/sync", func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			problem(w, 429, "HYBRID_BUSY", "خادم المدرسة مشغول. بقيت العملية على جهازك.")
			return
		}
		body, action, ok := readPacket(w, r, c.MaxRequestBytes, c.Profile.SchoolID)
		if !ok {
			return
		}
		if action == "register_school" {
			problem(w, 403, "HYBRID_LOCAL_SETUP_REQUIRED", "تهيئة المدرسة متاحة من الكمبيوتر المحلي فقط.")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 80*time.Second)
		defer cancel()
		writeReply(w, backendCall(ctx, backend, c.Backend, body, c.MaxResponseBytes), c.Profile.AuthorityID)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-School-Authority435", c.Profile.AuthorityID)
		w.Header().Set("Cache-Control", "no-store")
		// No peer, setup, database or arbitrary upstream route is exposed.
		if r.URL.Path != prefix+"/identity" && r.URL.Path != prefix+"/api/sync" {
			problem(w, 404, "HYBRID_ROUTE_NOT_FOUND", "مسار المدرسة غير موجود.")
			return
		}
		mux.ServeHTTP(w, r)
	})
}
