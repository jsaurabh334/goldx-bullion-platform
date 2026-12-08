import asyncio
import json
import os
import statistics
import time
import urllib.request

BASE = os.environ.get("LOAD_TEST_URL", "http://127.0.0.1:8085/api")
CONCURRENCY = int(os.environ.get("CONCURRENCY", "1000"))
REQUESTS_PER_USER = int(os.environ.get("REQ_PER_USER", "3"))


def get_tokens():
    tokens = []
    for creds in [
        {"email": "agent@goldx.io", "password": "agent123"},
        {"email": "user@goldx.io", "password": "user123"},
        {"email": "admin@goldx.io", "password": "admin123"},
    ]:
        req = urllib.request.Request(
            f"{BASE}/auth/login",
            data=json.dumps(creds).encode(),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            tokens.append(json.loads(resp.read().decode())["token"])
    return tokens


async def http_call(host, port, method, path, headers_dict, body_bytes=b""):
    t0 = time.perf_counter()
    reader, writer = await asyncio.open_connection(host, port)
    try:
        lines = [f"{method} {path} HTTP/1.1", f"Host: {host}:{port}", "Connection: close"]
        for k, v in headers_dict.items():
            lines.append(f"{k}: {v}")
        if body_bytes:
            lines.append(f"Content-Length: {len(body_bytes)}")
        req_raw = ("\r\n".join(lines) + "\r\n\r\n").encode() + body_bytes
        writer.write(req_raw)
        await writer.drain()
        raw_resp = await reader.read()
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        status_line = raw_resp.split(b"\r\n", 1)[0].decode(errors="ignore")
        parts = status_line.split(" ")
        status = int(parts[1]) if len(parts) >= 2 and parts[1].isdigit() else 0
        return status, elapsed_ms
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass


async def run_virtual_user(uid, host, port, tokens):
    token = tokens[uid % 2]  # agent & unified member tokens
    latencies = []
    errors = []

    routes = [
        ("GET", "/api/cms", {}),
        ("GET", "/api/plans", {"Authorization": f"Bearer {token}"}),
        ("GET", "/api/user/stats", {"Authorization": f"Bearer {token}"}),
        ("GET", "/api/bootstrap", {"Authorization": f"Bearer {token}"}),
    ]
    for step in range(REQUESTS_PER_USER):
        method, path, hdrs = routes[(uid + step) % len(routes)]
        try:
            status, ms = await http_call(host, port, method, path, hdrs)
            latencies.append(ms)
            if status not in (200, 304):
                errors.append((path, status))
        except Exception as exc:
            errors.append((path, str(exc)))
    return latencies, errors


async def run_login_burst(host, port, count=200):
    body = json.dumps({"email": "agent@goldx.io", "password": "agent123"}).encode()
    hdrs = {"Content-Type": "application/json"}
    t0 = time.perf_counter()
    results = await asyncio.gather(
        *[http_call(host, port, "POST", "/api/auth/login", hdrs, body) for _ in range(count)],
        return_exceptions=True,
    )
    elapsed = time.perf_counter() - t0
    ok_lat, errs = [], []
    for r in results:
        if isinstance(r, Exception):
            errs.append(str(r))
        elif r[0] != 200:
            errs.append(f"HTTP {r[0]}")
        else:
            ok_lat.append(r[1])
    return ok_lat, errs, elapsed


async def main():
    from urllib.parse import urlparse

    parsed = urlparse(BASE)
    host = parsed.hostname or "127.0.0.1"
    port = parsed.port or 8085
    tokens = get_tokens()

    print(f"=== Phase A: {CONCURRENCY} Concurrent Users Mixed Traffic Burst (KVM2 2-vCPU Simulation) ===")
    t0 = time.perf_counter()
    res = await asyncio.gather(*[run_virtual_user(i, host, port, tokens) for i in range(CONCURRENCY)])
    total_time = time.perf_counter() - t0

    all_lat = []
    all_err = []
    for lat, err in res:
        all_lat.extend(lat)
        all_err.extend(err)

    all_lat.sort()
    p50 = all_lat[int(len(all_lat) * 0.50)] if all_lat else 0
    p95 = all_lat[int(len(all_lat) * 0.95)] if all_lat else 0
    p99 = all_lat[int(len(all_lat) * 0.99)] if all_lat else 0
    total_req = len(all_lat) + len(all_err)
    rps = total_req / max(total_time, 0.001)
    print(f"  Concurrent Users : {CONCURRENCY}")
    print(f"  Total Requests   : {total_req} in {total_time:.2f}s ({rps:.1f} req/s)")
    print(f"  Success / Errors : {len(all_lat)} OK / {len(all_err)} Errors")
    print(f"  Latency          : avg={statistics.mean(all_lat):.1f}ms  p50={p50:.1f}ms  p95={p95:.1f}ms  p99={p99:.1f}ms")
    if all_err:
        print("  Sample Errors    :", all_err[:5])
        raise SystemExit(1)

    print("\n=== Phase B: Concurrent Bcrypt Login Burst (150 Simultaneous Logins) ===")
    l_lat, l_err, l_time = await run_login_burst(host, port, 150)
    l_lat.sort()
    lp95 = l_lat[int(len(l_lat) * 0.95)] if l_lat else 0
    print(f"  Simultaneous Logins: 150 in {l_time:.2f}s ({150/max(l_time,0.001):.1f} logins/s)")
    print(f"  Success / Errors   : {len(l_lat)} OK / {len(l_err)} Errors  p95={lp95:.1f}ms")
    if l_err:
        print("  Login Errors       :", l_err[:5])
        raise SystemExit(1)

    print("\nPASSED: 1000-Concurrent-User KVM2 Load Benchmark (0 Errors)!")


if __name__ == "__main__":
    asyncio.run(main())
