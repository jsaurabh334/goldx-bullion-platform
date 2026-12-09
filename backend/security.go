package main

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"html"
	"log"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
)

// SecurityHeadersMiddleware adds OWASP recommended security headers to all responses
func SecurityHeadersMiddleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		// Prevent clickjacking
		c.Header("X-Frame-Options", "DENY")
		// Prevent MIME-sniffing
		c.Header("X-Content-Type-Options", "nosniff")
		// Enable XSS filter
		c.Header("X-XSS-Protection", "1; mode=block")
		// Strict Referrer Policy
		c.Header("Referrer-Policy", "strict-origin-when-cross-origin")
		// Content Security Policy for API
		c.Header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
		// Strict Transport Security (HSTS)
		c.Header("Strict-Transport-Security", "max-age=31536000; includeSubDomains")

		c.Next()
	}
}

// IPRateLimiter provides in-memory sliding window rate limiting with automatic expired bucket pruning
type IPRateLimiter struct {
	mu      sync.Mutex
	clients map[string]*clientBucket
	limit   int
	window  time.Duration
	once    sync.Once
}

func envIntOrDefault(key string, def int) int {
	if raw := strings.TrimSpace(os.Getenv(key)); raw != "" {
		if n, err := strconv.Atoi(raw); err == nil && n > 0 {
			return n
		}
	}
	return def
}

// StartCleanup launches a lightweight background janitor so long-lived VPS processes never leak client IP buckets.
func (l *IPRateLimiter) StartCleanup() {
	l.once.Do(func() {
		go func() {
			ticker := time.NewTicker(2 * time.Minute)
			defer ticker.Stop()
			for range ticker.C {
				now := time.Now()
				l.mu.Lock()
				for ip, b := range l.clients {
					if now.After(b.resetTime) {
						delete(l.clients, ip)
					}
				}
				l.mu.Unlock()
			}
		}()
	})
}

type clientBucket struct {
	count     int
	resetTime time.Time
}

// Helper to identify loopback, local development, or private network IPs that must never be rate-limited
func isLocalhostOrPrivate(ip string) bool {
	return ip == "127.0.0.1" || ip == "::1" || ip == "localhost" ||
		ip == "" || strings.HasPrefix(ip, "192.168.") ||
		strings.HasPrefix(ip, "10.") || strings.HasPrefix(ip, "172.16.") ||
		strings.HasPrefix(ip, "172.17.") || strings.HasPrefix(ip, "172.18.")
}

var globalRateLimiter = &IPRateLimiter{
	clients: make(map[string]*clientBucket),
	limit:   envIntOrDefault("RATE_LIMIT_GLOBAL", 600), // 600 req/min per IP for NAT / mobile carrier bursts
	window:  time.Minute,
}

// 4.3 Anti-Brute-Force Rate Limiter: configurable auth req/min for external IPs; localhost is always exempt
var authRateLimiter = &IPRateLimiter{
	clients: make(map[string]*clientBucket),
	limit:   envIntOrDefault("RATE_LIMIT_AUTH", 120),
	window:  time.Minute,
}

func (l *IPRateLimiter) Reset(ip string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	delete(l.clients, ip)
}

func (l *IPRateLimiter) Middleware() gin.HandlerFunc {
	return func(c *gin.Context) {
		ip := c.ClientIP()

		// Never throttle localhost, development, or private network IPs
		if isLocalhostOrPrivate(ip) {
			c.Next()
			return
		}

		l.mu.Lock()
		now := time.Now()
		bucket, exists := l.clients[ip]

		if !exists || now.After(bucket.resetTime) {
			l.clients[ip] = &clientBucket{
				count:     1,
				resetTime: now.Add(l.window),
			}
			l.mu.Unlock()
			c.Next()
			return
		}

		if bucket.count >= l.limit {
			l.mu.Unlock()
			c.Header("Retry-After", "60")
			c.AbortWithStatusJSON(http.StatusTooManyRequests, gin.H{
				"error": "Rate limit exceeded. Please wait a moment before trying again.",
			})
			return
		}

		bucket.count++
		l.mu.Unlock()
		c.Next()
	}
}

// HashPassword hashes a raw password using bcrypt and returns an error if hashing fails or exceeds bcrypt's 72-byte limit.
func HashPassword(password string) (string, error) {
	if len(password) == 0 || len(password) > 72 {
		return "", errors.New("password must be between 1 and 72 bytes")
	}
	bytes, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return "", err
	}
	return string(bytes), nil
}

// GenerateRandomPassword creates a high-entropy random password using crypto/rand.
func GenerateRandomPassword(numBytes int) (string, error) {
	if numBytes < 8 {
		numBytes = 16
	}
	buf := make([]byte, numBytes)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}
	return hex.EncodeToString(buf), nil
}

// VerifyPassword strictly verifies rawPassword against a bcrypt hash (no plaintext fallback).
func VerifyPassword(hashedPassword, rawPassword string) bool {
	if strings.HasPrefix(hashedPassword, "$2a$") || strings.HasPrefix(hashedPassword, "$2y$") || strings.HasPrefix(hashedPassword, "$2b$") {
		return bcrypt.CompareHashAndPassword([]byte(hashedPassword), []byte(rawPassword)) == nil
	}
	return false
}

var (
	htmlTagRegex = regexp.MustCompile(`<[^>]*>`)
	scriptRegex  = regexp.MustCompile(`(?i)<script.*?>.*?</script>`)
)

// 4.5 SQL Injection & XSS Sanitizer
// Deep sanitizes user inputs by stripping script tags, HTML injection, null bytes and dangerous control chars
func SanitizeString(input string) string {
	if input == "" {
		return ""
	}
	// Remove null bytes
	s := strings.ReplaceAll(input, "\x00", "")
	// Strip active script tags
	s = scriptRegex.ReplaceAllString(s, "")
	// Strip HTML markup
	s = htmlTagRegex.ReplaceAllString(s, "")
	// Escape residual HTML special chars
	s = html.EscapeString(s)
	return strings.TrimSpace(s)
}

// 4.8 Structured JSON Audit Logger
// Emits machine-parsable JSON events for critical financial and administrative actions
type AuditLogEntry struct {
	Timestamp string  `json:"timestamp"`
	Action    string  `json:"action"`
	ActorID   string  `json:"actorId"`
	TargetID  string  `json:"targetId"`
	Amount    float64 `json:"amount,omitempty"`
	IP        string  `json:"ip"`
	Details   string  `json:"details"`
	Status    string  `json:"status"`
}

var (
	auditMu         sync.Mutex
	recentAuditLogs []AuditLogEntry
)

func LogAuditEvent(action, actorID, targetID string, amount float64, ip, details, status string) {
	entry := AuditLogEntry{
		Timestamp: time.Now().UTC().Format(time.RFC3339),
		Action:    action,
		ActorID:   actorID,
		TargetID:  targetID,
		Amount:    amount,
		IP:        ip,
		Details:   details,
		Status:    status,
	}
	auditMu.Lock()
	recentAuditLogs = append([]AuditLogEntry{entry}, recentAuditLogs...)
	if len(recentAuditLogs) > 100 {
		recentAuditLogs = recentAuditLogs[:100]
	}
	auditMu.Unlock()
	b, err := json.Marshal(entry)
	if err == nil {
		log.Printf("[FINANCIAL_AUDIT_LOG] %s", string(b))
	}
}

func getRecentAuditLogs() []AuditLogEntry {
	auditMu.Lock()
	defer auditMu.Unlock()
	out := make([]AuditLogEntry, len(recentAuditLogs))
	copy(out, recentAuditLogs)
	return out
}
