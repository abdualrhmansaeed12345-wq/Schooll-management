package main

import (
	"context"
	"encoding/json"
	"net"
	"strings"
	"testing"
	"time"
)

func query437(c Config) []byte {
	b, _ := json.Marshal(map[string]any{"protocol": "school-lan437", "nonce": strings.Repeat("b", 32), "schoolId": c.Profile.SchoolID, "authorityId": c.Profile.AuthorityID})
	return b
}
func TestPrivateProfile437(t *testing.T) {
	c := testConfig()
	for _, host := range []string{"100.64.0.1", "100.127.255.254", "10.1.2.3", "172.20.0.5"} {
		c.Profile.PrivateEndpoint = "https://" + host + ":7443/api/sync"
		if err := checkProfile(c.Profile); err != nil {
			t.Fatal(host, err)
		}
	}
	for _, endpoint := range []string{"https://8.8.8.8:7443/api/sync", "https://127.0.0.1:7443/api/sync", "https://100.128.0.1:7443/api/sync", "http://100.64.0.1:7443/api/sync", "https://100.64.0.1:7443/api/sync?password=x", c.Profile.LocalEndpoint} {
		c.Profile.PrivateEndpoint = endpoint
		if checkProfile(c.Profile) == nil {
			t.Fatal("unsafe private route accepted", endpoint)
		}
	}
}
func TestDiscoveryValidation437(t *testing.T) {
	c := testConfig()
	query := query437(c)
	reply, err := discoveryReply437(c, query)
	if err != nil {
		t.Fatal(err)
	}
	var out map[string]any
	json.Unmarshal(reply, &out)
	if len(out) != 5 || out["port"] != float64(7443) || out["nonce"] != strings.Repeat("b", 32) {
		t.Fatal(string(reply))
	}
	for _, bad := range [][]byte{[]byte(`{}`), []byte(strings.Repeat("x", 513)), []byte(strings.Replace(string(query), c.Profile.SchoolID, "SCH-OTHERAA", 1)), []byte(strings.Replace(string(query), strings.Repeat("b", 32), "short", 1)), append(query, []byte(`{}`)...), []byte(strings.TrimSuffix(string(query), "}") + `,"password":"no"}`)} {
		if _, err := discoveryReply437(c, bad); err == nil {
			t.Fatal("invalid discovery accepted")
		}
	}
}
func TestActualDiscoveryUDP437(t *testing.T) {
	addresses, err := net.InterfaceAddrs()
	if err != nil {
		t.Fatal(err)
	}
	var local net.IP
	for _, a := range addresses {
		if n, ok := a.(*net.IPNet); ok && sameLAN437(n.IP) {
			local = n.IP.To4()
			break
		}
	}
	if local == nil {
		t.Fatal("private network required; not counted as passed")
	}
	c := testConfig()
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	done := make(chan struct{})
	messages := make(chan string, 8)
	go func() { defer close(done); runDiscovery437(ctx, c, func(s string) { messages <- s }) }()
	conn, err := net.DialUDP("udp4", &net.UDPAddr{IP: local}, &net.UDPAddr{IP: local, Port: discoveryPort})
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	time.Sleep(100 * time.Millisecond)
	conn.SetDeadline(time.Now().Add(2 * time.Second))
	if _, err = conn.Write(query437(c)); err != nil {
		t.Fatal(err)
	}
	packet := make([]byte, 1024)
	n, err := conn.Read(packet)
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(packet[:n]), c.Profile.AuthorityID) {
		t.Fatal("wrong authority hint")
	}
	cancel()
	select {
	case <-done:
	case <-time.After(time.Second):
		t.Fatal("discovery did not stop")
	}
	select {
	case msg := <-messages:
		t.Fatal(msg)
	default:
	}
}
