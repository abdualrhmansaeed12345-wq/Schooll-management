package main

import (
	"bytes"
	"context"
	"encoding/json"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestPublic469OriginalBytesAndAuthority(t *testing.T) {
	c := testConfig()
	c.Profile.CloudEndpoint = "https://school.example.invalid/hybrid435/" + c.Profile.SchoolID + "/api/sync"
	var got []byte
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got, _ = readBounded(r.Body, 1<<20)
		respond(w, 409, map[string]any{"ok": false, "code": "FINANCIAL_YEAR_CLOSED"})
	}))
	defer backend.Close()
	c.Backend = backend.URL + "/api/sync"
	server := httptest.NewServer(publicHandler469(c, backend.Client()))
	defer server.Close()
	body := []byte(`{ "action":"sync_push", "schoolId":"SCH-TESTABCD", "operations":[{"operationId":"OP-PUBLIC469","payloadHash":"unchanged"}] }`)
	status, result := send(t, server.Client(), server.URL+"/hybrid435/"+c.Profile.SchoolID+"/api/sync", body, "")
	if status != 409 || !bytes.Equal(got, body) || !bytes.Contains(result, []byte("FINANCIAL_YEAR_CLOSED")) {
		t.Fatal("public transport changed the original operation or business rejection")
	}
}

func TestPublic469ConfigRejectsAnyNonLoopbackExposure(t *testing.T) {
	root := t.TempDir()
	c := testConfig()
	c.Profile.CloudEndpoint = "https://school.example.invalid/hybrid435/" + c.Profile.SchoolID + "/api/sync"
	c.Listen = "0.0.0.0:7443"
	c.Backend = "http://127.0.0.1:5153/api/sync"
	c.CertFile, c.KeyFile, c.PeerSecretFile = filepath.Join(root, "cert.pem"), filepath.Join(root, "key.pem"), filepath.Join(root, "peer.private")
	if err := os.WriteFile(c.PeerSecretFile, []byte(strings.Repeat("c", 64)), 0600); err != nil {
		t.Fatal(err)
	}
	file := filepath.Join(root, "config.json")
	for _, address := range []string{"127.0.0.1:47461", "0.0.0.0:47461", "192.168.50.1:47461", "localhost:47461", "127.0.0.1:5153", "127.0.0.1:7443", "127.0.0.1:80", "127.0.0.1:65536"} {
		c.PublicListen = address
		b, _ := json.Marshal(c)
		if err := os.WriteFile(file, b, 0600); err != nil {
			t.Fatal(err)
		}
		_, _, err := loadConfig(file, "local")
		if (err == nil) != (address == "127.0.0.1:47461") {
			t.Fatalf("unexpected validation for %s: %v", address, err)
		}
	}
}

func TestPublic469OccupiedPortRecoversWithoutTakingLANDown(t *testing.T) {
	c := testConfig()
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		respond(w, 200, map[string]any{"ok": true, "status": "READY"})
	}))
	defer backend.Close()
	c.Backend = backend.URL + "/api/sync"
	occupied, err := net.Listen("tcp4", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	c.PublicListen = occupied.Addr().String()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done, reported := make(chan struct{}), make(chan string, 2)
	go func() {
		defer close(done)
		runPublicOrigin469(ctx, c, backend.Client(), func(s string) { reported <- s })
	}()
	select {
	case <-reported:
	case <-time.After(3 * time.Second):
		t.Fatal("origin failure must be reported")
	}
	local := httptest.NewRecorder()
	localHandler(c, backend.Client()).ServeHTTP(local, httptest.NewRequest("GET", "/hybrid435/identity", nil))
	if local.Code != 200 || !bytes.Contains(local.Body.Bytes(), []byte(`"backendReady":true`)) {
		t.Fatal("LAN must remain usable")
	}
	occupied.Close()
	client := &http.Client{Timeout: time.Second}
	ready := false
	for deadline := time.Now().Add(8 * time.Second); time.Now().Before(deadline); {
		r, err := client.Get("http://" + c.PublicListen + "/hybrid435/" + c.Profile.SchoolID + "/identity")
		if err == nil {
			r.Body.Close()
			ready = r.StatusCode == 200
			if ready {
				break
			}
		}
		time.Sleep(100 * time.Millisecond)
	}
	if !ready {
		t.Fatal("public origin must retry after its port becomes free")
	}
	cancel()
	select {
	case <-done:
	case <-time.After(3 * time.Second):
		t.Fatal("public listener must stop with its owned context")
	}
}

func TestPublic469NoAdministrativeOrForeignRoute(t *testing.T) {
	c := testConfig()
	calls := 0
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { calls++; respond(w, 200, map[string]bool{"ok": true}) }))
	defer backend.Close()
	c.Backend = backend.URL + "/api/sync"
	h := publicHandler469(c, backend.Client())
	for _, p := range []string{"/api/sync", "/health", "/api/internal/native-import", "/hybrid435/SCH-OTHERAAA/api/sync", "/hybrid435/" + c.Profile.SchoolID + "/peer/next"} {
		r := httptest.NewRequest("POST", p, strings.NewReader(`{"action":"health"}`))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != 404 {
			t.Fatal(p, w.Code)
		}
	}
	for _, b := range []string{`{"action":"register_school","schoolId":"SCH-TESTABCD"}`, `{"action":"account_login","schoolId":"SCH-OTHERAAA"}`, `{"action":"change_school_id","schoolId":"SCH-TESTABCD"}`} {
		r := httptest.NewRequest("POST", "/hybrid435/"+c.Profile.SchoolID+"/api/sync", strings.NewReader(b))
		r.Header.Set("Content-Type", "application/json")
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code < 400 {
			t.Fatal("accepted administrative or foreign-school request")
		}
	}
	if calls != 0 {
		t.Fatal("forbidden request reached the school API")
	}
}

func TestPublic469IdentityNeverClaimsCloudData(t *testing.T) {
	for _, ready := range []bool{false, true} {
		c := testConfig()
		c.Profile.CloudEndpoint = "https://school.example.invalid/hybrid435/" + c.Profile.SchoolID + "/api/sync"
		backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			respond(w, 200, map[string]any{"ok": ready, "status": "READY"})
		}))
		c.Backend = backend.URL + "/api/sync"
		w := httptest.NewRecorder()
		publicHandler469(c, backend.Client()).ServeHTTP(w, httptest.NewRequest("GET", "/hybrid435/"+c.Profile.SchoolID+"/identity", nil))
		var i Identity
		if json.Unmarshal(w.Body.Bytes(), &i) != nil || i.Role != "relay" || i.SchoolID != c.Profile.SchoolID || i.BackendReady != ready || i.CloudReplicaReady || i.CloudEndpoint != c.Profile.CloudEndpoint {
			t.Fatal("incorrect public identity", w.Body.String())
		}
		if w.Header().Get("Cache-Control") != "no-store" {
			t.Fatal("readiness must not be cached")
		}
		backend.Close()
	}
}
