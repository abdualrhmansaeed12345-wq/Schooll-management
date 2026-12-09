package main

import (
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/hex"
	"encoding/json"
	"encoding/pem"
	"errors"
	"fmt"
	"math/big"
	"net"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const protocol = 435

var schoolPattern = regexp.MustCompile(`^SCH-[A-Z2-9]{6,24}$`)
var authorityPattern = regexp.MustCompile(`^LAN435-[a-f0-9]{32}$`)
var hex64 = regexp.MustCompile(`^[a-f0-9]{64}$`)

type Profile struct {
	Version           int    `json:"version"`
	SchoolID          string `json:"schoolId"`
	AuthorityID       string `json:"authorityId"`
	LocalEndpoint     string `json:"localEndpoint"`
	CloudEndpoint     string `json:"cloudEndpoint"`
	CertificateSHA256 string `json:"certificateSha256"`
	Mode              string `json:"mode"`
	PrivateEndpoint   string `json:"privateEndpoint,omitempty"`
}
type Config struct {
	Profile          Profile `json:"profile"`
	Listen           string  `json:"listen"`
	Backend          string  `json:"backend"`
	CertFile         string  `json:"certFile"`
	KeyFile          string  `json:"keyFile"`
	PeerSecretFile   string  `json:"peerSecretFile"`
	MaxRequestBytes  int64   `json:"maxRequestBytes"`
	MaxResponseBytes int64   `json:"maxResponseBytes"`
	PublicListen     string  `json:"publicListen,omitempty"`
}

func privateIPv4(s string) bool {
	ip := net.ParseIP(s)
	return ip != nil && ip.To4() != nil && (ip[12] == 10 || ip[12] == 172 && ip[13] >= 16 && ip[13] <= 31 || ip[12] == 192 && ip[13] == 168)
}
func overlayIPv4(s string) bool {
	ip := net.ParseIP(s).To4()
	return privateIPv4(s) || ip != nil && ip[0] == 100 && ip[1] >= 64 && ip[1] <= 127
}
func checkProfile(p Profile) error {
	if p.Version != 1 || !schoolPattern.MatchString(p.SchoolID) || !authorityPattern.MatchString(p.AuthorityID) || !hex64.MatchString(p.CertificateSHA256) || p.Mode != "local-relay" {
		return errors.New("invalid school profile")
	}
	u, err := url.Parse(p.LocalEndpoint)
	if err != nil || u.Scheme != "https" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.Path != "/api/sync" || !privateIPv4(u.Hostname()) || (u.Port() == "" || u.Port() == "443") {
		return errors.New("local endpoint must be an explicit private IPv4 HTTPS address and /api/sync path")
	}
	if p.CloudEndpoint != "" {
		c, err := url.Parse(p.CloudEndpoint)
		if err != nil || c.Scheme != "https" || c.User != nil || c.RawQuery != "" || c.Fragment != "" || c.Path != "/hybrid435/"+p.SchoolID+"/api/sync" || !strings.Contains(c.Hostname(), ".") || net.ParseIP(c.Hostname()) != nil || strings.HasSuffix(c.Hostname(), ".local") || strings.ContainsAny(c.Host, " \t\r\n") {
			return errors.New("cloud URL must be public HTTPS at /hybrid435/SCHOOL/api/sync")
		}
	}
	if p.PrivateEndpoint != "" {
		v, err := url.Parse(p.PrivateEndpoint)
		if err != nil || v.Scheme != "https" || v.User != nil || v.RawQuery != "" || v.Fragment != "" || v.Path != "/api/sync" || !overlayIPv4(v.Hostname()) || v.Port() == "" || v.Port() == "443" || p.PrivateEndpoint == p.LocalEndpoint {
			return errors.New("private endpoint must be explicit private/overlay IPv4 HTTPS with /api/sync")
		}
		port, err := strconv.Atoi(v.Port())
		if err != nil || port < 1024 || port > 65535 {
			return errors.New("private TLS port must be 1024..65535")
		}
	}
	return nil
}
func loadConfig(path, mode string) (Config, []byte, error) {
	var c Config
	b, err := os.ReadFile(path)
	if err != nil {
		return c, nil, err
	}
	if len(b) > 16384 {
		return c, nil, errors.New("configuration too large")
	}
	dec := json.NewDecoder(strings.NewReader(string(b)))
	dec.DisallowUnknownFields()
	if err = dec.Decode(&c); err != nil {
		return c, nil, err
	}
	if err = checkProfile(c.Profile); err != nil {
		return c, nil, err
	}
	if c.PublicListen != "" {
		if mode != "local" || c.Profile.CloudEndpoint == "" {
			return c, nil, errors.New("public tunnel origin requires local mode and an authorized HTTPS cloud route")
		}
		host, portText, listenErr := net.SplitHostPort(c.PublicListen)
		port, portErr := strconv.Atoi(portText)
		_, localPort, _ := net.SplitHostPort(c.Listen)
		backend, _ := url.Parse(c.Backend)
		if listenErr != nil || host != "127.0.0.1" || portErr != nil || port < 1024 || port > 65535 || strconv.Itoa(port) != portText || portText == localPort || backend != nil && portText == backend.Port() {
			return c, nil, errors.New("public tunnel origin must bind literal 127.0.0.1 on a separate port 1024..65535")
		}
	}
	if c.MaxRequestBytes == 0 {
		c.MaxRequestBytes = 8 << 20
	}
	if c.MaxResponseBytes == 0 {
		c.MaxResponseBytes = 8 << 20
	}
	if c.MaxRequestBytes < 1024 || c.MaxRequestBytes > 16<<20 || c.MaxResponseBytes < 1024 || c.MaxResponseBytes > 16<<20 {
		return c, nil, errors.New("invalid bounded message limits")
	}
	for _, p := range []string{c.PeerSecretFile} {
		if !filepath.IsAbs(p) {
			return c, nil, errors.New("secret file must use an absolute path")
		}
	}
	secret, err := os.ReadFile(c.PeerSecretFile)
	if err != nil {
		return c, nil, err
	}
	secret = []byte(strings.TrimSpace(string(secret)))
	if !hex64.Match(secret) {
		return c, nil, errors.New("peer secret must be 32 random bytes in hexadecimal")
	}
	if mode == "local" {
		b, err := url.Parse(c.Backend)
		if err != nil || b.Scheme != "http" || b.User != nil || b.RawQuery != "" || b.Fragment != "" || b.Path != "/api/sync" || net.ParseIP(b.Hostname()) == nil || !net.ParseIP(b.Hostname()).IsLoopback() {
			return c, nil, errors.New("backend must be literal loopback HTTP /api/sync")
		}
		if !filepath.IsAbs(c.CertFile) || !filepath.IsAbs(c.KeyFile) {
			return c, nil, errors.New("local TLS files must use absolute paths")
		}
		if c.Profile.PrivateEndpoint != "" {
			v, _ := url.Parse(c.Profile.PrivateEndpoint)
			host, port, err := net.SplitHostPort(c.Listen)
			if err != nil || host != "0.0.0.0" || port != v.Port() {
				return c, nil, errors.New("private route requires existing IPv4 wildcard listener on the same TLS port; restrict access with firewall/VPN ACLs")
			}
		}
	} else if mode == "relay" {
		host, _, err := net.SplitHostPort(c.Listen)
		if err != nil || net.ParseIP(host) == nil || !net.ParseIP(host).IsLoopback() {
			return c, nil, errors.New("relay must listen on loopback behind an HTTPS reverse proxy")
		}
	}
	return c, secret, nil
}
func freshHex(n int) string {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		panic(err)
	}
	return hex.EncodeToString(b)
}
func writeNew(path string, b []byte, perm os.FileMode) error {
	f, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, perm)
	if err != nil {
		return err
	}
	defer f.Close()
	if _, err = f.Write(b); err != nil {
		return err
	}
	return f.Sync()
}
func writeJSONNew(path string, v any, perm os.FileMode) error {
	b, err := json.MarshalIndent(v, "", "  ")
	if err != nil {
		return err
	}
	return writeNew(path, append(b, '\n'), perm)
}
func initialize(dir, school, host string, port int) error {
	if !schoolPattern.MatchString(school) || !privateIPv4(host) || port < 1024 || port > 65535 {
		return errors.New("supply school ID, private LAN IPv4 and port 1024..65535")
	}
	abs, err := filepath.Abs(dir)
	if err != nil {
		return err
	}
	if _, err = os.Stat(abs); err == nil {
		return errors.New("refusing to overwrite an existing host directory")
	}
	if err = os.MkdirAll(abs, 0700); err != nil {
		return err
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return err
	}
	serial, err := rand.Int(rand.Reader, new(big.Int).Lsh(big.NewInt(1), 128))
	if err != nil {
		return err
	}
	now := time.Now()
	cert := x509.Certificate{SerialNumber: serial, Subject: pkix.Name{CommonName: school + " local school service"}, NotBefore: now.Add(-5 * time.Minute), NotAfter: now.AddDate(2, 0, 0), KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}, BasicConstraintsValid: true, IPAddresses: []net.IP{net.ParseIP(host)}}
	der, err := x509.CreateCertificate(rand.Reader, &cert, &cert, &key.PublicKey, key)
	if err != nil {
		return err
	}
	keyBytes, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		return err
	}
	p := Profile{1, school, "LAN435-" + freshHex(16), fmt.Sprintf("https://%s:%d/api/sync", host, port), "", fmt.Sprintf("%x", sha256.Sum256(der)), "local-relay", ""}
	c := Config{Profile: p, Listen: fmt.Sprintf("0.0.0.0:%d", port), Backend: "http://127.0.0.1:5153/api/sync", CertFile: filepath.Join(abs, "server-cert.pem"), KeyFile: filepath.Join(abs, "server-key.pem"), PeerSecretFile: filepath.Join(abs, "peer-secret.private"), MaxRequestBytes: 8 << 20, MaxResponseBytes: 8 << 20}
	for _, v := range []struct {
		name string
		b    []byte
	}{{c.CertFile, pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der})}, {c.KeyFile, pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: keyBytes})}, {c.PeerSecretFile, []byte(freshHex(32))}} {
		if err = writeNew(v.name, v.b, 0600); err != nil {
			return err
		}
	}
	if err = writeJSONNew(filepath.Join(abs, "local-host.json"), c, 0600); err != nil {
		return err
	}
	return writeJSONNew(filepath.Join(abs, "school-connection.public.json"), p, 0644)
}
