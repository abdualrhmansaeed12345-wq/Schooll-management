package main

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"time"
)

func main() {
	if err := run(os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "School bridge:", err)
		os.Exit(1)
	}
}
func run(args []string) error {
	if len(args) == 0 {
		return errors.New("commands: init, local, relay, prepare-relay, prepare-private; see README_AR")
	}
	mode := args[0]
	flags := flag.NewFlagSet(mode, flag.ContinueOnError)
	path := flags.String("config", "", "configuration path")
	dir := flags.String("out", "", "new configuration directory")
	school := flags.String("school", "", "school ID")
	lan := flags.String("lan-ip", "", "private IPv4")
	port := flags.Int("port", 7443, "local TLS port")
	origin := flags.String("cloud-origin", "", "public HTTPS origin")
	privateIP := flags.String("private-ip", "", "school computer IPv4 in the already configured private VPN")
	if err := flags.Parse(args[1:]); err != nil {
		return err
	}
	if mode == "init" {
		if *dir == "" {
			return errors.New("--out required")
		}
		if err := initialize(*dir, *school, *lan, *port); err != nil {
			return err
		}
		fmt.Println("Created private host configuration and public school profile; no business data or cloud service changed.")
		return nil
	}
	if mode != "local" && mode != "relay" && mode != "prepare-relay" && mode != "prepare-private" {
		return errors.New("unknown mode")
	}
	c, secret, err := loadConfig(*path, map[bool]string{true: "local", false: mode}[mode == "prepare-relay" || mode == "prepare-private"])
	if err != nil {
		return err
	}
	if mode == "prepare-private" {
		if *dir == "" || !overlayIPv4(*privateIP) {
			return errors.New("--out and a private/overlay --private-ip are required")
		}
		local, _ := url.Parse(c.Profile.LocalEndpoint)
		host, port, err := net.SplitHostPort(c.Listen)
		if err != nil || host != "0.0.0.0" || port != local.Port() {
			return errors.New("existing wildcard IPv4 TLS listener required; no firewall rule is changed")
		}
		c.Profile.PrivateEndpoint = "https://" + net.JoinHostPort(*privateIP, port) + "/api/sync"
		if err = checkProfile(c.Profile); err != nil {
			return err
		}
		abs, err := filepath.Abs(*dir)
		if err != nil {
			return err
		}
		if err = os.Mkdir(abs, 0700); err != nil {
			return err
		}
		if err = writeJSONNew(filepath.Join(abs, "local-host-updated.json"), c, 0600); err != nil {
			return err
		}
		if err = writeJSONNew(filepath.Join(abs, "school-connection.public.json"), c.Profile, 0644); err != nil {
			return err
		}
		fmt.Println("Prepared a private-network route to the SAME school authority. No VPN installed, firewall changed, service restarted, or database copied. Pair the public profile after applying the host config.")
		return nil
	}
	if mode == "prepare-relay" {
		if *dir == "" {
			return errors.New("--out required")
		}
		abs, err := filepath.Abs(*dir)
		if err != nil {
			return err
		}
		if err = os.Mkdir(abs, 0700); err != nil {
			return err
		}
		relay, err := relayConfigFromLocal(c, *origin)
		if err != nil {
			return err
		}
		if err = writeJSONNew(filepath.Join(abs, "relay-host.json"), relay, 0600); err != nil {
			return err
		}
		if err = writeNew(filepath.Join(abs, "peer-secret.private"), secret, 0600); err != nil {
			return err
		}
		c.Profile = relay.Profile
		if err = writeJSONNew(filepath.Join(abs, "local-host-updated.json"), c, 0600); err != nil {
			return err
		}
		if err = writeJSONNew(filepath.Join(abs, "school-connection.public.json"), c.Profile, 0644); err != nil {
			return err
		}
		fmt.Println("Prepared private relay configuration. Copy only relay-host.json and peer-secret.private through authenticated SSH; keep private files out of customer packages.")
		return nil
	}
	ctx, cancel := signal.NotifyContext(context.Background(), os.Interrupt)
	defer cancel()
	backend := newClient(82 * time.Second)
	cloud := newClient(30 * time.Second)
	var handler http.Handler
	if mode == "local" {
		cert, err := tls.LoadX509KeyPair(c.CertFile, c.KeyFile)
		if err != nil {
			return err
		}
		if len(cert.Certificate) == 0 || fmt.Sprintf("%x", sha256.Sum256(cert.Certificate[0])) != c.Profile.CertificateSHA256 {
			return errors.New("TLS certificate does not match public profile")
		}
		handler = localHandler(c, backend)
		go runDiscovery437(ctx, c, func(s string) { log.Print(s) })
		if c.PublicListen != "" {
			go runPublicOrigin469(ctx, c, backend, func(s string) { log.Print(s) })
		} else {
			go runPeer(ctx, c, secret, cloud, backend, func(s string) { log.Print(s) })
		}
	} else {
		handler = relayHandler(c, secret, newBroker())
	}
	server := &http.Server{Addr: c.Listen, Handler: handler, ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 40 * time.Second, WriteTimeout: 85 * time.Second, IdleTimeout: 90 * time.Second, MaxHeaderBytes: 16 << 10, TLSConfig: &tls.Config{MinVersion: tls.VersionTLS12}}
	go func() {
		<-ctx.Done()
		shutdown, finish := context.WithTimeout(context.Background(), 5*time.Second)
		defer finish()
		_ = server.Shutdown(shutdown)
	}()
	data, _ := json.Marshal(map[string]any{"status": "STARTING", "role": mode, "schoolId": c.Profile.SchoolID, "cloudReplicaReady": false})
	fmt.Println(string(data))
	if mode == "local" {
		err = server.ListenAndServeTLS(c.CertFile, c.KeyFile)
	} else {
		err = server.ListenAndServe()
	}
	if errors.Is(err, http.ErrServerClosed) {
		return nil
	}
	return err
}
