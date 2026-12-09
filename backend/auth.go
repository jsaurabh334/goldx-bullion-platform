package main

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"strings"
	"sync"
	"time"
)

// 4.4 JWT Revocation & Session Blacklisting
var (
	blacklistedTokens = make(map[string]int64) // token -> expiry unix
	blacklistedUsers  = make(map[string]int64) // userId -> revoked before unix timestamp
	blacklistMu       sync.RWMutex
)

// RevokeToken invalidates a specific active JWT token until its natural expiration
func RevokeToken(tokenString string, expiry int64) {
	blacklistMu.Lock()
	defer blacklistMu.Unlock()
	blacklistedTokens[tokenString] = expiry
}

// RevokeUserSessions revokes all existing JWT sessions for a user (e.g. on password change or account freeze)
func RevokeUserSessions(userID string) {
	blacklistMu.Lock()
	defer blacklistMu.Unlock()
	blacklistedUsers[userID] = time.Now().UnixNano()
}

// IsTokenRevoked checks if a token or user session has been revoked
func IsTokenRevoked(tokenString string, claims *TokenClaims) bool {
	blacklistMu.RLock()
	defer blacklistMu.RUnlock()
	now := time.Now().Unix()

	if exp, ok := blacklistedTokens[tokenString]; ok {
		if now < exp {
			return true
		}
	}
	if revokedAtNs, ok := blacklistedUsers[claims.UserID]; ok {
		issuedNs := claims.IssuedAtNs
		if issuedNs == 0 {
			issuedNs = claims.IssuedAt * 1e9
		}
		if issuedNs <= revokedAtNs {
			return true
		}
	}
	return false
}

// ValidateJWTSecret fails closed when JWT_SECRET is missing or shorter than 32 characters.
func ValidateJWTSecret() error {
	s := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if len(s) < 32 {
		return errors.New("JWT_SECRET environment variable must be set and at least 32 characters long")
	}
	return nil
}

// getJWTSecret returns the configured signing secret and fails closed if unset or too short.
func getJWTSecret() []byte {
	s := strings.TrimSpace(os.Getenv("JWT_SECRET"))
	if len(s) < 32 {
		log.Fatal("FATAL: JWT_SECRET environment variable must be set and at least 32 characters long")
	}
	return []byte(s)
}

// TokenClaims represents standard cryptographically verified JWT payload
type TokenClaims struct {
	UserID     string `json:"sub"`
	Role       string `json:"role"`
	Email      string `json:"email"`
	IssuedAt   int64  `json:"iat"`
	IssuedAtNs int64  `json:"iat_ns,omitempty"`
	ExpiresAt  int64  `json:"exp"`
}

// IssueStatelessJWT generates a signed, self-contained JWT token valid for 7 days.
// Eliminates in-memory token leak and OOM crash at 10,000+ scale.
func IssueStatelessJWT(u User) string {
	header := base64.RawURLEncoding.EncodeToString([]byte(`{"alg":"HS256","typ":"JWT"}`))

	now := time.Now()
	claims := TokenClaims{
		UserID:     u.ID,
		Role:       u.Role,
		Email:      u.Email,
		IssuedAt:   now.Unix(),
		IssuedAtNs: now.UnixNano(),
		ExpiresAt:  now.Add(7 * 24 * time.Hour).Unix(), // 7 days expiration
	}
	payloadBytes, _ := json.Marshal(claims)
	payload := base64.RawURLEncoding.EncodeToString(payloadBytes)

	data := fmt.Sprintf("%s.%s", header, payload)
	mac := hmac.New(sha256.New, getJWTSecret())
	mac.Write([]byte(data))
	sig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))

	return fmt.Sprintf("%s.%s", data, sig)
}

// 14.4 Role-Based Access Control (RBAC) Permission Enforcement Helper
// Verifies whether verified token claims have the authorization level required for endpoint
func CheckRolePermission(claims *TokenClaims, allowedRoles ...string) bool {
	if claims == nil {
		return false
	}
	// Super Admin always has blanket root clearance across all endpoints
	if claims.Role == "admin" {
		return true
	}
	for _, r := range allowedRoles {
		if claims.Role == r {
			return true
		}
	}
	return false
}

// VerifyStatelessJWT validates cryptographic HMAC-SHA256 signature and expiration
func VerifyStatelessJWT(tokenString string) (*TokenClaims, error) {
	parts := strings.Split(tokenString, ".")
	if len(parts) != 3 {
		return nil, errors.New("malformed token structure")
	}

	data := fmt.Sprintf("%s.%s", parts[0], parts[1])
	mac := hmac.New(sha256.New, getJWTSecret())
	mac.Write([]byte(data))
	expectedSig := base64.RawURLEncoding.EncodeToString(mac.Sum(nil))

	if !hmac.Equal([]byte(parts[2]), []byte(expectedSig)) {
		return nil, errors.New("invalid cryptographic token signature")
	}

	payloadBytes, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return nil, errors.New("invalid payload encoding")
	}

	var claims TokenClaims
	if err := json.Unmarshal(payloadBytes, &claims); err != nil {
		return nil, errors.New("invalid claims format")
	}

	if time.Now().Unix() > claims.ExpiresAt {
		return nil, errors.New("token expired")
	}

	if IsTokenRevoked(tokenString, &claims) {
		return nil, errors.New("token revoked or session invalidated")
	}

	return &claims, nil
}
