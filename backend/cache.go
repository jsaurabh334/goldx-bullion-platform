package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"net/http"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gin-gonic/gin"
)

// CacheEntry holds the serialized JSON payload, ETag, and creation timestamp
type CacheEntry struct {
	Data      []byte
	ETag      string
	ExpiresAt time.Time
	Role      string
}

// FastResponseCache provides lock-free or low-contention read access to frequently accessed API responses.
// When an entity is updated (deposit, withdrawal, plan, etc.), the corresponding cache bucket is invalidated instantly.
type FastResponseCache struct {
	mu      sync.RWMutex
	entries map[string]CacheEntry
	hits    atomic.Uint64
	misses  atomic.Uint64
}

var globalCache = &FastResponseCache{
	entries: make(map[string]CacheEntry),
}

// Get returns the cached data and ETag if present and not expired
func (c *FastResponseCache) Get(key string) ([]byte, string, bool) {
	c.mu.RLock()
	entry, found := c.entries[key]
	c.mu.RUnlock()

	if !found {
		c.misses.Add(1)
		return nil, "", false
	}

	if time.Now().After(entry.ExpiresAt) {
		c.misses.Add(1)
		c.mu.Lock()
		delete(c.entries, key)
		c.mu.Unlock()
		return nil, "", false
	}

	c.hits.Add(1)
	return entry.Data, entry.ETag, true
}

// Set stores the data with an ETag and TTL
func (c *FastResponseCache) Set(key string, data []byte, ttl time.Duration, role string) string {
	hasher := sha256.New()
	hasher.Write(data)
	etag := `W/"` + hex.EncodeToString(hasher.Sum(nil))[:16] + `"`

	c.mu.Lock()
	c.entries[key] = CacheEntry{
		Data:      data,
		ETag:      etag,
		ExpiresAt: time.Now().Add(ttl),
		Role:      role,
	}
	c.mu.Unlock()
	return etag
}

// Invalidate removes exact keys or prefixes from cache instantly
func (c *FastResponseCache) Invalidate(prefixes ...string) {
	c.mu.Lock()
	defer c.mu.Unlock()

	for k := range c.entries {
		for _, prefix := range prefixes {
			if len(k) >= len(prefix) && k[:len(prefix)] == prefix {
				delete(c.entries, k)
				break
			}
		}
	}
}

// InvalidateAll clears the entire cache
func (c *FastResponseCache) InvalidateAll() {
	c.mu.Lock()
	c.entries = make(map[string]CacheEntry)
	c.mu.Unlock()
}

// CachedJSON writes from cache if fresh, otherwise runs handler, caches result and returns it.
func (c *FastResponseCache) CacheOrExecute(ctx *gin.Context, cacheKey string, ttl time.Duration, fetcher func() (interface{}, error)) {
	// Check Client ETag (HTTP 304 Not Modified support for zero bandwidth)
	clientETag := ctx.GetHeader("If-None-Match")

	cachedBytes, etag, hit := c.Get(cacheKey)
	if hit {
		ctx.Header("ETag", etag)
		ctx.Header("X-Cache", "HIT")
		ctx.Header("Cache-Control", fmt.Sprintf("public, max-age=%d, stale-while-revalidate=10", int(ttl.Seconds())))

		if clientETag != "" && clientETag == etag {
			ctx.Status(http.StatusNotModified)
			return
		}

		ctx.Data(http.StatusOK, "application/json; charset=utf-8", cachedBytes)
		return
	}

	// Cache Miss: Generate payload
	data, err := fetcher()
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	bytes, err := json.Marshal(data)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize response"})
		return
	}

	newETag := c.Set(cacheKey, bytes, ttl, ctx.GetString("role"))
	ctx.Header("ETag", newETag)
	ctx.Header("X-Cache", "MISS")
	ctx.Header("Cache-Control", fmt.Sprintf("public, max-age=%d, stale-while-revalidate=10", int(ttl.Seconds())))
	ctx.Data(http.StatusOK, "application/json; charset=utf-8", bytes)
}

// RespondWithETag hashes serialized JSON and returns 304 Not Modified when the
// client's If-None-Match header matches, saving full payload transfer on unchanged reads.
func RespondWithETag(ctx *gin.Context, data interface{}) {
	raw, err := json.Marshal(data)
	if err != nil {
		ctx.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize response"})
		return
	}
	hasher := sha256.New()
	hasher.Write(raw)
	etag := `W/"` + hex.EncodeToString(hasher.Sum(nil))[:16] + `"`
	ctx.Header("ETag", etag)
	ctx.Header("Cache-Control", "private, max-age=0, must-revalidate")

	if clientETag := ctx.GetHeader("If-None-Match"); clientETag != "" && clientETag == etag {
		ctx.Status(http.StatusNotModified)
		return
	}
	ctx.Data(http.StatusOK, "application/json; charset=utf-8", raw)
}
