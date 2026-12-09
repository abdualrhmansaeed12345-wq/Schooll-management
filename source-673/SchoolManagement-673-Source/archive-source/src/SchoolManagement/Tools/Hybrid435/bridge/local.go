package main

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"sync"
	"time"
)

func localHandler(c Config, backend *http.Client) http.Handler {
	mux := http.NewServeMux()
	// Identity is credential-free and is trusted only through the paired TLS pin.
	mux.HandleFunc("/hybrid435/identity", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" {
			problem(w, 405, "METHOD_NOT_ALLOWED", "GET required")
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 1500*time.Millisecond)
		defer cancel()
		result := backendCall(ctx, backend, c.Backend, []byte(`{"action":"health"}`), 32768)
		var state struct {
			OK     bool   `json:"ok"`
			Status string `json:"status"`
		}
		_ = json.Unmarshal(result.Body, &state)
		respond(w, 200, Identity{true, protocol, c.Profile.SchoolID, c.Profile.AuthorityID, "local", result.Status == 200 && state.OK && state.Status == "READY", false, c.Profile.CloudEndpoint, c.Profile.PrivateEndpoint})
	})
	slots := make(chan struct{}, 8)
	mux.HandleFunc("/api/sync", func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			problem(w, 429, "HYBRID_BUSY", "خادم المدرسة مشغول. تبقى العملية في الطابور المحلي.")
			return
		}
		body, _, ok := readPacket(w, r, c.MaxRequestBytes, c.Profile.SchoolID)
		if !ok {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 80*time.Second)
		defer cancel()
		writeReply(w, backendCall(ctx, backend, c.Backend, body, c.MaxResponseBytes), c.Profile.AuthorityID)
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-School-Authority435", c.Profile.AuthorityID)
		mux.ServeHTTP(w, r)
	})
}
func postPeer(ctx context.Context, client *http.Client, address string, secret, body []byte, limit int64) (int, []byte, error) {
	req, err := http.NewRequestWithContext(ctx, "POST", address, bytes.NewReader(body))
	if err != nil {
		return 0, nil, err
	}
	req.Header.Set("Authorization", "Bearer "+string(secret))
	req.Header.Set("Content-Type", "application/json")
	out, err := client.Do(req)
	if err != nil {
		return 0, nil, err
	}
	defer out.Body.Close()
	data, err := readBounded(out.Body, limit)
	return out.StatusCode, data, err
}
func delay(ctx context.Context, d time.Duration) bool {
	t := time.NewTimer(d)
	defer t.Stop()
	select {
	case <-ctx.Done():
		return false
	case <-t.C:
		return true
	}
}

// Remote commands execute against the exact same local backend and database as
// LAN commands. No secondary writer, revision translation, snapshot overwrite or
// manufactured business receipt is introduced. Credentials are never logged.
func runPeer(ctx context.Context, c Config, secret []byte, cloud, backend *http.Client, report func(string)) {
	if c.Profile.CloudEndpoint == "" {
		return
	}
	var group sync.WaitGroup
	group.Add(1)
	go func() {
		defer group.Done()
		for ctx.Err() == nil {
			attempt, cancel := context.WithTimeout(ctx, 10*time.Second)
			status, data, err := postPeer(attempt, cloud, peerURL(c.Profile, "heartbeat"), secret, []byte(`{}`), 16384)
			cancel()
			var identity struct {
				OK        bool   `json:"ok"`
				Authority string `json:"authorityId"`
				School    string `json:"schoolId"`
			}
			_ = json.Unmarshal(data, &identity)
			if err != nil || status != 200 || !identity.OK || identity.Authority != c.Profile.AuthorityID || identity.School != c.Profile.SchoolID {
				report("VPS relay heartbeat not confirmed")
			}
			if !delay(ctx, 5*time.Second) {
				return
			}
		}
	}()
	for worker := 0; worker < 3; worker++ {
		group.Add(1)
		go func() {
			defer group.Done()
			backoff := time.Second
			for ctx.Err() == nil {
				poll, cancel := context.WithTimeout(ctx, 25*time.Second)
				status, body, err := postPeer(poll, cloud, peerURL(c.Profile, "next"), secret, []byte(`{}`), c.MaxRequestBytes*4/3+4096)
				cancel()
				if err != nil || status != 200 && status != 204 {
					if !delay(ctx, backoff) {
						return
					}
					if backoff < 15*time.Second {
						backoff *= 2
					}
					continue
				}
				backoff = time.Second
				if status == 204 {
					continue
				}
				var work Work
				if json.Unmarshal(body, &work) != nil || len(work.ID) != 32 || work.RemainingMS < 1 || work.RemainingMS > 75000 || int64(len(work.Body)) > c.MaxRequestBytes {
					report("Invalid relay work rejected")
					if !delay(ctx, time.Second) {
						return
					}
					continue
				}
				// Validate school and JSON before forwarding even though the peer is authenticated.
				var packet struct {
					School string `json:"schoolId"`
					Action string `json:"action"`
				}
				if json.Unmarshal(work.Body, &packet) != nil || packet.School != c.Profile.SchoolID && packet.Action != "health" && packet.Action != "status" || packet.School != "" && packet.School != c.Profile.SchoolID || packet.Action == "register_school" || packet.Action == "change_school_id" {
					report("Cross-school or unsupported relay work rejected")
					continue
				}
				execute, cancel := context.WithTimeout(ctx, time.Duration(work.RemainingMS)*time.Millisecond)
				out := backendCall(execute, backend, c.Backend, work.Body, c.MaxResponseBytes)
				cancel()
				payload, _ := json.Marshal(out)
				complete, cancel := context.WithTimeout(ctx, 8*time.Second)
				status, _, err = postPeer(complete, cloud, peerURL(c.Profile, "complete/"+work.ID), secret, payload, 16384)
				cancel()
				if err != nil || status != 200 {
					report("Remote response not delivered; original operation receipt must be recovered")
				}
			}
		}()
	}
	group.Wait()
}
func relayConfigFromLocal(c Config, publicOrigin string) (Config, error) {
	origin := strings.TrimRight(publicOrigin, "/")
	c.Profile.CloudEndpoint = origin + "/hybrid435/" + c.Profile.SchoolID + "/api/sync"
	if err := checkProfile(c.Profile); err != nil {
		return c, err
	}
	c.Listen = "127.0.0.1:5154"
	c.Backend = ""
	c.CertFile = ""
	c.KeyFile = ""
	c.PeerSecretFile = "/etc/school-hybrid435/peer-secret.private"
	return c, nil
}
func printableStatus(c Config) string {
	return fmt.Sprintf("School bridge 435: %s | authority %s | no independent cloud replica", c.Profile.SchoolID, c.Profile.AuthorityID)
}
