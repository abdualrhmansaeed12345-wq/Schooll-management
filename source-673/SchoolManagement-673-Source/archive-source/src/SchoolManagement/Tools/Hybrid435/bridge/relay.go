package main

import (
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"sync"
	"time"
)

type task struct {
	id       string
	body     []byte
	deadline time.Time
	done     chan Reply
	claimed  bool
}

// Broker stores requests only in bounded volatile memory. A queued command is NOT
// a business ACK. The caller's existing durable outbox remains authoritative.
type Broker struct {
	mu       sync.Mutex
	tasks    map[string]*task
	order    []string
	changed  chan struct{}
	bytes    int64
	lastSeen time.Time
	clock    func() time.Time
	maxTasks int
	maxBytes int64
}

func newBroker() *Broker {
	return &Broker{tasks: map[string]*task{}, changed: make(chan struct{}), clock: time.Now, maxTasks: 16, maxBytes: 32 << 20}
}
func (b *Broker) notify()    { close(b.changed); b.changed = make(chan struct{}) }
func (b *Broker) heartbeat() { b.mu.Lock(); defer b.mu.Unlock(); b.lastSeen = b.clock() }
func (b *Broker) connected() bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	return b.clock().Sub(b.lastSeen) < 30*time.Second
}
func (b *Broker) enqueue(body []byte, timeout time.Duration) (*task, error) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.clock().Sub(b.lastSeen) >= 30*time.Second {
		return nil, errors.New("offline")
	}
	if len(b.tasks) >= b.maxTasks || b.bytes+int64(len(body)) > b.maxBytes {
		return nil, errors.New("busy")
	}
	t := &task{freshHex(16), append([]byte(nil), body...), b.clock().Add(timeout), make(chan Reply, 1), false}
	b.tasks[t.id] = t
	b.order = append(b.order, t.id)
	b.bytes += int64(len(body))
	b.notify()
	return t, nil
}
func (b *Broker) remove(id string) {
	b.mu.Lock()
	defer b.mu.Unlock()
	if t := b.tasks[id]; t != nil {
		b.bytes -= int64(len(t.body))
		delete(b.tasks, id)
	}
	kept := b.order[:0]
	for _, key := range b.order {
		if key != id {
			kept = append(kept, key)
		}
	}
	b.order = kept
	b.notify()
}
func (b *Broker) claim(ctx context.Context) (Work, bool) {
	for {
		b.mu.Lock()
		b.lastSeen = b.clock()
		for _, id := range b.order {
			if t := b.tasks[id]; t != nil && !t.claimed && b.clock().Before(t.deadline) {
				t.claimed = true
				w := Work{t.id, append([]byte(nil), t.body...), t.deadline.Sub(b.clock()).Milliseconds()}
				b.mu.Unlock()
				return w, true
			}
		}
		changed := b.changed
		b.mu.Unlock()
		select {
		case <-ctx.Done():
			return Work{}, false
		case <-changed:
		}
	}
}
func (b *Broker) complete(id string, r Reply) bool {
	b.mu.Lock()
	defer b.mu.Unlock()
	t := b.tasks[id]
	if t == nil || !t.claimed || !b.clock().Before(t.deadline) {
		return false
	}
	select {
	case t.done <- r:
		return true
	default:
		return false
	}
}
func relayHandler(c Config, secret []byte, b *Broker) http.Handler {
	mux := http.NewServeMux()
	prefix := "/hybrid435/" + c.Profile.SchoolID
	peer := func(w http.ResponseWriter, r *http.Request) bool {
		candidate := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		if len(candidate) != len(secret) || subtle.ConstantTimeCompare([]byte(candidate), secret) != 1 {
			problem(w, 401, "PEER_AUTH_REQUIRED", "ربط الخادم غير مصرح.")
			return false
		}
		if r.Method != "POST" {
			problem(w, 405, "METHOD_NOT_ALLOWED", "POST required")
			return false
		}
		return true
	}
	mux.HandleFunc(prefix+"/identity", func(w http.ResponseWriter, r *http.Request) {
		if r.Method != "GET" {
			problem(w, 405, "METHOD_NOT_ALLOWED", "GET required")
			return
		}
		respond(w, 200, Identity{true, protocol, c.Profile.SchoolID, c.Profile.AuthorityID, "relay", b.connected(), false, c.Profile.CloudEndpoint, c.Profile.PrivateEndpoint})
	})
	mux.HandleFunc(prefix+"/peer/heartbeat", func(w http.ResponseWriter, r *http.Request) {
		if !peer(w, r) {
			return
		}
		b.heartbeat()
		respond(w, 200, map[string]any{"ok": true, "authorityId": c.Profile.AuthorityID, "schoolId": c.Profile.SchoolID})
	})
	mux.HandleFunc(prefix+"/peer/next", func(w http.ResponseWriter, r *http.Request) {
		if !peer(w, r) {
			return
		}
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		work, ok := b.claim(ctx)
		if !ok {
			w.WriteHeader(204)
			return
		}
		respond(w, 200, work)
	})
	mux.HandleFunc(prefix+"/peer/complete/", func(w http.ResponseWriter, r *http.Request) {
		if !peer(w, r) {
			return
		}
		id := strings.TrimPrefix(r.URL.Path, prefix+"/peer/complete/")
		if len(id) != 32 {
			problem(w, 400, "TASK_INVALID", "Invalid task")
			return
		}
		raw, err := readBounded(r.Body, (c.MaxResponseBytes*4/3)+4096)
		if err != nil {
			problem(w, 413, "REPLY_LIMIT", "Reply too large")
			return
		}
		var out Reply
		dec := json.NewDecoder(strings.NewReader(string(raw)))
		dec.DisallowUnknownFields()
		if dec.Decode(&out) != nil || out.Status < 200 || out.Status >= 600 || int64(len(out.Body)) > c.MaxResponseBytes || !json.Valid(out.Body) {
			problem(w, 400, "REPLY_INVALID", "Invalid reply")
			return
		}
		if !b.complete(id, out) {
			problem(w, 409, "TASK_EXPIRED", "انتهى انتظار العميل؛ إقرار العمل الأصلي يفحص عبر بروتوكوله.")
			return
		}
		respond(w, 200, map[string]bool{"ok": true})
	})
	slots := make(chan struct{}, 8)
	mux.HandleFunc(prefix+"/api/sync", func(w http.ResponseWriter, r *http.Request) {
		select {
		case slots <- struct{}{}:
			defer func() { <-slots }()
		default:
			problem(w, 429, "HYBRID_BUSY", "بوابة المدرسة مشغولة؛ المحاولة محفوظة محليًا.")
			return
		}
		raw, action, ok := readPacket(w, r, c.MaxRequestBytes, c.Profile.SchoolID)
		if !ok {
			return
		}
		if action == "register_school" {
			problem(w, 409, "LOCAL_REGISTRATION_REQUIRED", "أنشئ مساحة هذه المدرسة من كمبيوترها عبر الشبكة المحلية أولًا.")
			return
		}
		deadline := 72 * time.Second
		if action == "account_route" || action == "ping" {
			deadline = 7 * time.Second
		}
		if action == "account_login" || action == "login" {
			deadline = 14 * time.Second
		}
		t, err := b.enqueue(raw, deadline)
		if err != nil {
			code := "HYBRID_PRIMARY_OFFLINE"
			status := 503
			if err.Error() == "busy" {
				status = 429
				code = "HYBRID_BUSY"
			}
			problem(w, status, code, "كمبيوتر المدرسة غير متاح أو مشغول. البيانات محفوظة؛ لا يوجد إقرار من الخادم بعد.")
			return
		}
		defer b.remove(t.id)
		timer := time.NewTimer(deadline)
		defer timer.Stop()
		select {
		case out := <-t.done:
			writeReply(w, out, c.Profile.AuthorityID)
		case <-r.Context().Done():
			return
		case <-timer.C:
			writeReply(w, unavailableReply("HYBRID_RESULT_UNCONFIRMED"), c.Profile.AuthorityID)
		}
	})
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-School-Authority435", c.Profile.AuthorityID)
		mux.ServeHTTP(w, r)
	})
}
