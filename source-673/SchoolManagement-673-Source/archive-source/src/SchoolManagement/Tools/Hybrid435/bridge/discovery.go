package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net"
	"net/url"
	"regexp"
	"strconv"
	"time"
)

const discoveryPort = 47435

var noncePattern437 = regexp.MustCompile(`^[a-f0-9]{32}$`)

// Discovery advertises only an untrusted hint. It cannot issue a new certificate,
// choose the client's authority, receive a password, or mutate school data.
func discoveryReply437(c Config, packet []byte) ([]byte, error) {
	var query struct {
		Protocol  string `json:"protocol"`
		Nonce     string `json:"nonce"`
		School    string `json:"schoolId"`
		Authority string `json:"authorityId"`
	}
	if len(packet) > 512 {
		return nil, errors.New("discovery size")
	}
	decoder := json.NewDecoder(bytes.NewReader(packet))
	decoder.DisallowUnknownFields()
	if decoder.Decode(&query) != nil || !json.Valid(packet) || query.Protocol != "school-lan437" || !noncePattern437.MatchString(query.Nonce) || query.School != c.Profile.SchoolID || query.Authority != c.Profile.AuthorityID {
		return nil, errors.New("discovery query")
	}
	endpoint, err := url.Parse(c.Profile.LocalEndpoint)
	if err != nil {
		return nil, err
	}
	port, err := strconv.Atoi(endpoint.Port())
	if err != nil || port < 1024 || port > 65535 {
		return nil, errors.New("discovery port")
	}
	return json.Marshal(struct {
		Protocol  string `json:"protocol"`
		Nonce     string `json:"nonce"`
		School    string `json:"schoolId"`
		Authority string `json:"authorityId"`
		Port      int    `json:"port"`
	}{"school-lan437", query.Nonce, query.School, query.Authority, port})
}
func sameLAN437(ip net.IP) bool {
	if !privateIPv4(ip.String()) {
		return false
	}
	interfaces, err := net.Interfaces()
	if err != nil {
		return false
	}
	for _, nic := range interfaces {
		if nic.Flags&net.FlagUp == 0 || nic.Flags&net.FlagLoopback != 0 {
			continue
		}
		addresses, err := nic.Addrs()
		if err != nil {
			continue
		}
		for _, a := range addresses {
			if network, ok := a.(*net.IPNet); ok && privateIPv4(network.IP.String()) && network.Contains(ip) {
				return true
			}
		}
	}
	return false
}
func runDiscovery437(ctx context.Context, c Config, report func(string)) {
	conn, err := net.ListenUDP("udp4", &net.UDPAddr{IP: net.IPv4zero, Port: discoveryPort})
	if err != nil {
		report("LAN discovery unavailable; paired HTTPS addresses remain usable")
		return
	}
	defer conn.Close()
	go func() { <-ctx.Done(); conn.Close() }()
	packet := make([]byte, 513)
	window := time.Now()
	replies := 0
	for ctx.Err() == nil {
		_ = conn.SetReadDeadline(time.Now().Add(time.Second))
		n, peer, err := conn.ReadFromUDP(packet)
		if err != nil {
			if ctx.Err() != nil {
				return
			}
			if e, ok := err.(net.Error); ok && e.Timeout() {
				continue
			}
			report("LAN discovery stopped after socket error")
			return
		}
		if time.Since(window) >= time.Second {
			window = time.Now()
			replies = 0
		}
		if replies >= 16 || !sameLAN437(peer.IP) {
			continue
		}
		reply, err := discoveryReply437(c, packet[:n])
		if err != nil {
			continue
		}
		replies++
		if _, err = conn.WriteToUDP(reply, peer); err != nil && ctx.Err() == nil {
			report("LAN discovery reply was not delivered")
		}
	}
}
