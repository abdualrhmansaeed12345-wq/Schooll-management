package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type Identity struct {
	OK                bool   `json:"ok"`
	Protocol          int    `json:"hybridProtocol"`
	SchoolID          string `json:"schoolId"`
	AuthorityID       string `json:"authorityId"`
	Role              string `json:"role"`
	BackendReady      bool   `json:"backendReady"`
	CloudReplicaReady bool   `json:"cloudReplicaReady"`
	CloudEndpoint     string `json:"cloudEndpoint"`
	PrivateEndpoint   string `json:"privateEndpoint,omitempty"`
}
type Reply struct {
	Status int    `json:"status"`
	Body   []byte `json:"body"`
}
type Work struct {
	ID          string `json:"id"`
	Body        []byte `json:"body"`
	RemainingMS int64  `json:"remainingMs"`
}

func respond(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}
func problem(w http.ResponseWriter, status int, code, message string) {
	respond(w, status, map[string]any{"ok": false, "code": code, "message": message, "httpStatus": status, "retryable": status == 503 || status == 504 || status == 429})
}
func readBounded(r io.Reader, limit int64) ([]byte, error) {
	b, err := io.ReadAll(io.LimitReader(r, limit+1))
	if err != nil {
		return nil, err
	}
	if int64(len(b)) > limit {
		return nil, errors.New("message limit exceeded")
	}
	return b, nil
}
func readPacket(w http.ResponseWriter, r *http.Request, limit int64, school string) ([]byte, string, bool) {
	if r.Method != "POST" {
		problem(w, 405, "METHOD_NOT_ALLOWED", "استخدم POST.")
		return nil, "", false
	}
	media := strings.TrimSpace(strings.Split(r.Header.Get("Content-Type"), ";")[0])
	if media != "application/json" && media != "text/plain" {
		problem(w, 415, "JSON_CONTENT_REQUIRED", "يلزم طلب JSON.")
		return nil, "", false
	}
	b, err := readBounded(r.Body, limit)
	if err != nil {
		problem(w, 413, "HYBRID_REQUEST_TOO_LARGE", "الطلب يتجاوز ميزانية النقل؛ بقي الأصل على الجهاز.")
		return nil, "", false
	}
	var p map[string]json.RawMessage
	if json.Unmarshal(b, &p) != nil || p == nil {
		problem(w, 400, "INVALID_REQUEST", "طلب غير صالح.")
		return nil, "", false
	}
	var action, id string
	if json.Unmarshal(p["action"], &action) != nil || len(action) > 100 {
		problem(w, 400, "INVALID_ACTION", "نوع الطلب غير صالح.")
		return nil, "", false
	}
	if x, exists := p["schoolId"]; exists {
		if json.Unmarshal(x, &id) != nil {
			problem(w, 400, "SCHOOL_ID_INVALID", "هوية المدرسة غير صالحة.")
			return nil, "", false
		}
	}
	if action != "health" && action != "status" && id != school {
		problem(w, 409, "HYBRID_SCHOOL_MISMATCH", "هذا الاتصال يخص مدرسة أخرى؛ لم تُرسل العملية.")
		return nil, "", false
	}
	if id != "" && id != school {
		problem(w, 409, "HYBRID_SCHOOL_MISMATCH", "هوية المدرسة لا تطابق البوابة.")
		return nil, "", false
	}
	if action == "change_school_id" {
		problem(w, 409, "HYBRID_ID_CHANGE_REQUIRES_REPAIR", "تغيير هوية مدرسة مرتبطة بشبكة محلية يحتاج نقلًا متحققًا؛ لم تتغير الهوية.")
		return nil, "", false
	}
	return b, action, true
}
func newClient(timeout time.Duration) *http.Client {
	return &http.Client{Timeout: timeout, Transport: &http.Transport{Proxy: http.ProxyFromEnvironment, MaxIdleConns: 16, MaxIdleConnsPerHost: 8, IdleConnTimeout: 90 * time.Second, ResponseHeaderTimeout: 75 * time.Second, DisableCompression: false}, CheckRedirect: func(*http.Request, []*http.Request) error { return errors.New("redirect rejected") }}
}
func backendCall(ctx context.Context, client *http.Client, endpoint string, body []byte, limit int64) Reply {
	req, err := http.NewRequestWithContext(ctx, "POST", endpoint, bytes.NewReader(body))
	if err != nil {
		return unavailableReply("HYBRID_BACKEND_UNAVAILABLE")
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	r, err := client.Do(req)
	if err != nil {
		return unavailableReply("HYBRID_RESULT_UNCONFIRMED")
	}
	defer r.Body.Close()
	b, err := readBounded(r.Body, limit)
	if err != nil || !json.Valid(b) || r.StatusCode < 200 || r.StatusCode >= 600 {
		return unavailableReply("HYBRID_BACKEND_RESPONSE_INVALID")
	}
	return Reply{r.StatusCode, b}
}
func unavailableReply(code string) Reply {
	b, _ := json.Marshal(map[string]any{"ok": false, "code": code, "message": "لم يصل إقرار مؤكد من خدمة المدرسة. بقي أصل العملية على جهازك؛ لا تعِد إنشاء السند.", "httpStatus": 503, "retryable": true})
	return Reply{503, b}
}
func writeReply(w http.ResponseWriter, r Reply, authority string) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-School-Authority435", authority)
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.WriteHeader(r.Status)
	_, _ = w.Write(r.Body)
}
func peerURL(p Profile, suffix string) string {
	u, _ := url.Parse(p.CloudEndpoint)
	u.Path = "/hybrid435/" + p.SchoolID + "/peer/" + suffix
	return u.String()
}
