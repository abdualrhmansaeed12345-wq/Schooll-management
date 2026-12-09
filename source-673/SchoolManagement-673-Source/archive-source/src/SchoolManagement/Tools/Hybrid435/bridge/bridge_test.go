package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"encoding/pem"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

func testConfig() Config {
	return Config{Profile: Profile{1, "SCH-TESTABCD", "LAN435-0123456789abcdef0123456789abcdef", "https://192.168.137.1:7443/api/sync", "", strings.Repeat("a", 64), "local-relay", ""}, MaxRequestBytes: 1 << 20, MaxResponseBytes: 1 << 20}
}
func send(t *testing.T, client *http.Client, address string, body []byte, secret string) (int, []byte) {
	t.Helper()
	req, err := http.NewRequest("POST", address, bytes.NewReader(body))
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Content-Type", "application/json")
	if secret != "" {
		req.Header.Set("Authorization", "Bearer "+secret)
	}
	r, err := client.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer r.Body.Close()
	b, err := io.ReadAll(r.Body)
	if err != nil {
		t.Fatal(err)
	}
	return r.StatusCode, b
}
func TestLocalForwardsOriginalAndBusinessRejection(t *testing.T) {
	c := testConfig()
	var got []byte
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got, _ = io.ReadAll(r.Body)
		respond(w, 409, map[string]any{"ok": false, "code": "FINANCIAL_YEAR_CLOSED"})
	}))
	defer backend.Close()
	c.Backend = backend.URL + "/api/sync"
	local := httptest.NewServer(localHandler(c, backend.Client()))
	defer local.Close()
	body := []byte(`{ "action":"sync_push", "schoolId":"SCH-TESTABCD", "operations":[{"operationId":"OP-1","payloadHash":"unchanged","payload":{"amount":100}}] }`)
	status, result := send(t, local.Client(), local.URL+"/api/sync", body, "")
	if status != 409 || !bytes.Equal(body, got) || !bytes.Contains(result, []byte("FINANCIAL_YEAR_CLOSED")) {
		t.Fatalf("mutated/replaced original or refusal: %d %s", status, result)
	}
}
func TestLocalDoesNotForwardForeignSchool(t *testing.T) {
	for _, body := range []string{`{"action":"account_login","schoolId":"SCH-OTHERABC"}`, `{"action":"health","schoolId":"SCH-OTHERABC"}`, `{"action":"sync_push"}`, `{"action":"change_school_id","schoolId":"SCH-TESTABCD"}`} {
		t.Run(body, func(t *testing.T) {
			c := testConfig()
			calls := 0
			back := httptest.NewServer(http.HandlerFunc(func(http.ResponseWriter, *http.Request) { calls++ }))
			defer back.Close()
			c.Backend = back.URL
			handler := localHandler(c, back.Client())
			r := httptest.NewRequest("POST", "/api/sync", strings.NewReader(body))
			r.Header.Set("Content-Type", "application/json")
			w := httptest.NewRecorder()
			handler.ServeHTTP(w, r)
			if w.Code != 409 || calls != 0 {
				t.Fatal(w.Code, calls)
			}
		})
	}
}
func TestNoFakeReadinessWhenBackendOffline(t *testing.T) {
	c := testConfig()
	c.Backend = "http://127.0.0.1:1/api/sync"
	h := localHandler(c, newClient(time.Second))
	w := httptest.NewRecorder()
	h.ServeHTTP(w, httptest.NewRequest("GET", "/hybrid435/identity", nil))
	var id Identity
	if json.Unmarshal(w.Body.Bytes(), &id) != nil || id.BackendReady || id.CloudReplicaReady {
		t.Fatal(w.Body.String())
	}
}
func TestRelayRequiresPeerSecret(t *testing.T) {
	c := testConfig()
	b := newBroker()
	h := relayHandler(c, []byte(strings.Repeat("b", 64)), b)
	for _, path := range []string{"heartbeat", "next", "complete/" + strings.Repeat("a", 32)} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest("POST", "/hybrid435/"+c.Profile.SchoolID+"/peer/"+path, strings.NewReader(`{}`))
		h.ServeHTTP(w, r)
		if w.Code != 401 {
			t.Fatal(path, w.Code)
		}
	}
	if b.connected() {
		t.Fatal("unauthorized heartbeat altered presence")
	}
}
func TestRelayOfflineNeverAcknowledges(t *testing.T) {
	c := testConfig()
	h := relayHandler(c, []byte("secret"), newBroker())
	r := httptest.NewRequest("POST", "/hybrid435/"+c.Profile.SchoolID+"/api/sync", strings.NewReader(`{"action":"sync_push","schoolId":"SCH-TESTABCD"}`))
	r.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 503 || !strings.Contains(w.Body.String(), "HYBRID_PRIMARY_OFFLINE") {
		t.Fatal(w.Code, w.Body.String())
	}
}
func TestBoundedBrokerAndOneDelivery(t *testing.T) {
	b := newBroker()
	b.maxTasks = 1
	b.maxBytes = 5
	b.heartbeat()
	if _, err := b.enqueue([]byte("123456"), time.Second); err == nil {
		t.Fatal("byte limit ignored")
	}
	task, err := b.enqueue([]byte("12345"), time.Second)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = b.enqueue([]byte("1"), time.Second); err == nil {
		t.Fatal("slot limit ignored")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	work, ok := b.claim(ctx)
	if !ok || work.ID != task.id {
		t.Fatal("not delivered")
	}
	if _, again := b.claim(ctx); again {
		t.Fatal("delivered twice")
	}
	if !b.complete(task.id, Reply{200, []byte(`{"ok":true}`)}) || b.complete(task.id, Reply{200, []byte(`{"ok":true}`)}) {
		t.Fatal("reply must complete once")
	}
	b.remove(task.id)
	if b.bytes != 0 || len(b.order) != 0 || b.complete(task.id, Reply{200, nil}) {
		t.Fatal("task/bytes retained after cancellation")
	}
}
func TestExpiredTaskNotAppliedOrCompleted(t *testing.T) {
	b := newBroker()
	now := time.Now()
	b.clock = func() time.Time { return now }
	b.heartbeat()
	task, err := b.enqueue([]byte("x"), time.Second)
	if err != nil {
		t.Fatal(err)
	}
	now = now.Add(2 * time.Second)
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Millisecond)
	defer cancel()
	if _, ok := b.claim(ctx); ok {
		t.Fatal("expired command delivered")
	}
	if b.complete(task.id, Reply{200, []byte(`{}`)}) {
		t.Fatal("expired command acknowledged")
	}
}
func TestRelayRoundTripSameAuthorityIdempotentBackend(t *testing.T) {
	c := testConfig()
	var mu sync.Mutex
	applied := map[string]int{}
	calls := 0
	backend := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		var p struct {
			Action    string `json:"action"`
			School    string `json:"schoolId"`
			Operation string `json:"operationId"`
		}
		raw, _ := io.ReadAll(r.Body)
		if json.Unmarshal(raw, &p) != nil {
			t.Error("JSON changed")
		}
		mu.Lock()
		defer mu.Unlock()
		calls++
		if p.Operation != "" {
			if applied[p.Operation] == 0 {
				applied[p.Operation] = 1
			}
		}
		respond(w, 200, map[string]any{"ok": true, "schoolId": p.School, "operationId": p.Operation, "status": "Applied", "revision": 1})
	}))
	defer backend.Close()
	c.Backend = backend.URL + "/api/sync"
	secret := []byte(strings.Repeat("c", 64))
	broker := newBroker()
	relay := httptest.NewTLSServer(relayHandler(c, secret, broker))
	defer relay.Close()
	c.Profile.CloudEndpoint = relay.URL + "/hybrid435/" + c.Profile.SchoolID + "/api/sync"
	ctx, cancel := context.WithCancel(context.Background())
	done := make(chan struct{})
	go func() { defer close(done); runPeer(ctx, c, secret, relay.Client(), backend.Client(), func(string) {}) }()
	defer func() { cancel(); <-done }()
	for i := 0; i < 200 && !broker.connected(); i++ {
		time.Sleep(time.Millisecond * 5)
	}
	if !broker.connected() {
		t.Fatal("bridge did not connect")
	}
	body := []byte(`{"action":"sync_push","schoolId":"SCH-TESTABCD","operationId":"OP-SAME"}`)
	for i := 0; i < 2; i++ {
		status, b := send(t, relay.Client(), c.Profile.CloudEndpoint, body, "")
		if status != 200 || !bytes.Contains(b, []byte("OP-SAME")) {
			t.Fatal(status, string(b))
		}
	}
	mu.Lock()
	defer mu.Unlock()
	if calls != 2 || len(applied) != 1 {
		t.Fatal(calls, applied)
	}
}
func TestNoRedirectsFromBackend(t *testing.T) {
	var leaked bool
	evil := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		leaked = true
		respond(w, 200, map[string]bool{"ok": true})
	}))
	defer evil.Close()
	back := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, evil.URL, 307) }))
	defer back.Close()
	r := backendCall(context.Background(), newClient(time.Second), back.URL, []byte(`{"password":"test"}`), 1024)
	if leaked || r.Status != 503 {
		t.Fatal("redirect followed")
	}
}
func TestBackendHTMLNotBusinessSuccess(t *testing.T) {
	back := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { _, _ = w.Write([]byte("<html>log in</html>")) }))
	defer back.Close()
	r := backendCall(context.Background(), newClient(time.Second), back.URL, []byte(`{}`), 1024)
	if r.Status != 503 {
		t.Fatal("accepted HTML")
	}
}
func TestBodyLimitsAndMethod(t *testing.T) {
	c := testConfig()
	c.MaxRequestBytes = 10
	h := localHandler(c, newClient(time.Second))
	for _, method := range []string{"POST", "GET"} {
		w := httptest.NewRecorder()
		r := httptest.NewRequest(method, "/api/sync", strings.NewReader(strings.Repeat("x", 20)))
		r.Header.Set("Content-Type", "application/json")
		h.ServeHTTP(w, r)
		if method == "POST" && w.Code != 413 || method == "GET" && w.Code != 405 {
			t.Fatal(method, w.Code)
		}
	}
}
func TestProfilesRejectUnsafeDestinations(t *testing.T) {
	c := testConfig()
	for _, local := range []string{"http://192.168.1.1:7443/api/sync", "https://127.0.0.1:7443/api/sync", "https://public.example:7443/api/sync", "https://192.168.1.1:7443/api/sync?secret=x", "https://u:p@192.168.1.1:7443/api/sync", "https://169.254.169.254:7443/api/sync"} {
		p := c.Profile
		p.LocalEndpoint = local
		if checkProfile(p) == nil {
			t.Fatal(local)
		}
	}
	for _, cloud := range []string{"https://192.168.1.1/api/sync", "http://cloud.example/hybrid435/SCH-TESTABCD/api/sync", "https://cloud.example/api/sync", "https://cloud.example/hybrid435/SCH-OTHERABC/api/sync"} {
		p := c.Profile
		p.CloudEndpoint = cloud
		if checkProfile(p) == nil {
			t.Fatal(cloud)
		}
	}
}
func TestInitializePinSecretsAndNoOverwrite(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "host")
	if err := initialize(dir, "SCH-TESTABCD", "192.168.137.1", 7443); err != nil {
		t.Fatal(err)
	}
	c, secret, err := loadConfig(filepath.Join(dir, "local-host.json"), "local")
	if err != nil {
		t.Fatal(err)
	}
	pub, _ := os.ReadFile(filepath.Join(dir, "school-connection.public.json"))
	if bytes.Contains(pub, secret) || bytes.Contains(pub, []byte("PRIVATE KEY")) {
		t.Fatal("public profile leaks secret")
	}
	b, _ := os.ReadFile(c.CertFile)
	block, _ := pem.Decode(b)
	cert, err := x509.ParseCertificate(block.Bytes)
	if err != nil {
		t.Fatal(err)
	}
	if err = cert.VerifyHostname("192.168.137.1"); err != nil {
		t.Fatal(err)
	}
	hash := sha256.Sum256(cert.Raw)
	if strings.ToLower(c.Profile.CertificateSHA256) != fmtHex(hash[:]) {
		t.Fatal("pin mismatch")
	}
	if err = initialize(dir, "SCH-TESTABCD", "192.168.137.1", 7443); err == nil {
		t.Fatal("replaced existing key")
	}
	pair, err := tls.LoadX509KeyPair(c.CertFile, c.KeyFile)
	if err != nil || len(pair.Certificate) != 1 {
		t.Fatal("bad generated certificate")
	}
}
func fmtHex(b []byte) string {
	const chars = "0123456789abcdef"
	out := make([]byte, 2*len(b))
	for i, v := range b {
		out[i*2] = chars[v>>4]
		out[i*2+1] = chars[v&15]
	}
	return string(out)
}
func TestRelayCannotRegisterSecondAuthority(t *testing.T) {
	c := testConfig()
	b := newBroker()
	b.heartbeat()
	h := relayHandler(c, []byte("key"), b)
	w := httptest.NewRecorder()
	r := httptest.NewRequest("POST", "/hybrid435/SCH-TESTABCD/api/sync", strings.NewReader(`{"action":"register_school","schoolId":"SCH-TESTABCD"}`))
	r.Header.Set("Content-Type", "application/json")
	h.ServeHTTP(w, r)
	if w.Code != 409 || len(b.tasks) != 0 {
		t.Fatal("remote registration must not fork local school")
	}
}

func TestErrorResponsesStillCarryAuthority(t *testing.T) {
	c := testConfig()
	handlers := []struct {
		h    http.Handler
		path string
	}{
		{localHandler(c, newClient(time.Second)), "/api/sync"},
		{relayHandler(c, []byte(strings.Repeat("d", 64)), newBroker()), "/hybrid435/" + c.Profile.SchoolID + "/api/sync"},
	}
	for _, v := range handlers {
		req := httptest.NewRequest("POST", v.path, strings.NewReader(`{"action":"sync_push","schoolId":"SCH-FOREIGN"}`))
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		v.h.ServeHTTP(rec, req)
		if rec.Code != 409 || rec.Header().Get("X-School-Authority435") != c.Profile.AuthorityID {
			t.Fatal("Native client cannot identify an authentic refusal", rec.Code)
		}
	}
}
