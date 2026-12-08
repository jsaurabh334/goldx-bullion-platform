#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo "  GoldFX Hostinger KVM2 (2 vCPU / 8 GB) Production Setup"
echo "============================================================"

# 1. Tune Linux kernel sockets & file descriptors for 1000+ concurrent connections
cat <<'EOF' | sudo tee /etc/sysctl.d/99-goldx-concurrency.conf >/dev/null
fs.file-max = 2097152
net.core.somaxconn = 8192
net.core.netdev_max_backlog = 8192
net.ipv4.tcp_max_syn_backlog = 8192
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_tw_reuse = 1
net.ipv4.tcp_fin_timeout = 15
EOF
sudo sysctl --system

# 2. Ensure Docker & Docker Compose v2 are installed
if ! command -v docker >/dev/null 2>&1; then
  echo "Installing Docker Engine + Compose plugin..."
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi

# 3. Open SSH, HTTP, HTTPS firewall ports (keep Postgres 5432 private inside Docker)
if command -v ufw >/dev/null 2>&1; then
  sudo ufw allow OpenSSH
  sudo ufw allow 80/tcp
  sudo ufw allow 443/tcp
  sudo ufw --force enable
fi

# 4. Initialize .env if absent
if [ ! -f .env ]; then
  cp .env.production.example .env
  RAND_JWT=$(openssl rand -hex 32)
  RAND_DB=$(openssl rand -hex 16)
  sed -i.bak "s/replace_with_openssl_rand_hex_32/$RAND_JWT/" .env
  sed -i.bak "s/replace_with_strong_32char_db_password/$RAND_DB/" .env
  rm -f .env.bak
  echo "Generated fresh .env with secure random JWT_SECRET and DB_PASSWORD."
fi

# 5. Build and boot full production stack
echo "Building & starting PostgreSQL 16 + Go API + Nginx..."
docker compose -f docker-compose.prod.yml --env-file .env up -d --build

echo ""
echo "Deployment complete!"
docker compose -f docker-compose.prod.yml ps
echo "Health probe: curl -fsS http://127.0.0.1/api/health"
