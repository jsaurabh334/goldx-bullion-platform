# GoldFX Hostinger KVM2 Deployment Guide (1,000 Concurrent Users)

Hostinger **KVM2** provides **2 vCPU cores, 8 GB RAM, 100 GB NVMe SSD**.

## 1. Architecture on KVM2
- **Nginx (`frontend`, port `80`):** Serves compiled React SPA (`frontend/dist`) directly with `worker_connections 4096`, `gzip`, `immutable` cache headers for hashed `/assets/*`, and persistent `keepalive 256` proxy connections to `/api/`.
- **Go API (`backend`, port `8085` internal):** Compiled static Go binary (`GOMAXPROCS=2`, `GOMEMLIMIT=2500MiB`) with lock-free bcrypt verification/hashing, O(N) indexed downline graphs, `gzip.BestSpeed`, trusted reverse-proxy IP resolution, and automatic rate-limiter bucket pruning.
- **PostgreSQL 16 (`postgres`, internal):** Tuned for 8 GB RAM + NVMe (`shared_buffers=2GB`, `effective_cache_size=6GB`, `work_mem=16MB`, `max_connections=200`, `random_page_cost=1.1`), using `PrepareStmt=true` and `80` pooled open connections.

## 2. One-Step VPS Deployment
SSH into your Hostinger KVM2 Ubuntu server, clone/upload the project directory, then run:
```bash
chmod +x deploy/setup-kvm2.sh
./deploy/setup-kvm2.sh
```

## 3. Enabling HTTPS (Domain + SSL)
- **Option A (Fastest):** Point your domain A record to the KVM2 IP via **Cloudflare DNS (Proxied / Orange Cloud)** with SSL mode set to **Full** (or Certbot origin cert).
- **Option B (Host Certbot):** Stop container port `80` or add a host Nginx/Caddy SSL terminator proxying HTTPS `:443` -> `http://127.0.0.1:80`.

## 4. Verify & Monitor on KVM2
```bash
docker compose -f docker-compose.prod.yml ps
docker stats --no-stream
curl -fsS http://127.0.0.1/api/health
```
