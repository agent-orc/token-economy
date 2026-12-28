# Token Economy static server

Build from the repository root with Docker BuildKit. The image uses the pinned
Caddy 2.11.4 Alpine image, its working directory `/srv` and its standard start
command. The build copies the published site under `/srv/token-economy/` and
excludes the deployment notes, README and shared source include.

```sh
docker build -f deploy/site/Dockerfile -t te-site:test .
docker run --rm --name te-site --read-only --memory=64m -p 127.0.0.1:8080:8080 te-site:test
```

The image runs as UID and GID 1000. Set the read-only root filesystem flag at
runtime. Caddy uses a 40 MiB Go soft memory target. The 64 MiB container limit
also allows for resident code and other memory outside the Go heap.

## HTTP contract

- Route HTTP port 8080 with the prefix intact. The home page is
  `/token-economy/`. Caddy serves existing files and directory indexes and
  redirects directories to their trailing slash. Missing pages return HTTP 404
  with the site's `404.html`, including for nested paths.
- Missing files under `/token-economy/data/` and `/token-economy/api/v1/` return
  HTTP 404 with `application/json` and `{"error":"not_found","status":404}`.
  All responses under `/token-economy/data/` include
  `Access-Control-Allow-Origin: *` and `Cache-Control: public, max-age=300`.
- `GET /health` on 8080 returns 200 with `OK` and skips the access log.
- Scrape `GET /metrics` on port 9180 over a private network only. Keep 9180
  out of public routes. Port 8080 returns the HTML 404 for `/metrics`.
  The admin endpoint is disabled.

## Daily numbers

Each access on 8080 except the health check writes one JSON line to stdout.
Caddy sends startup and operational messages to stderr. Pipe the access log
into Node.js 22 or later. For a running container, use
`docker logs te-site | node deploy/site/numbers.mjs`. For saved stdout use
`node deploy/site/numbers.mjs < access.jsonl`.

The log contains Caddy's Unix timestamp in seconds (`ts`), `method`, original
`path`, HTTP `status`, `duration` in seconds, `bytes_read`, response `size` and
log metadata (`level`, `logger`, `msg`). The server derives two more fields
before discarding the request and response headers.

- `client` is `bot` for crawler and automation markers in the user agent and
  `browser` otherwise. This is a heuristic.
- `source` is the referring HTTP(S) hostname. Absent, malformed and IP-literal
  referrers become `direct`. Same-site referrals count under their hostname.

The server drops client addresses and ports, request host, headers, cookies,
user agent, query string and referring URL. It sets no tracking cookies and
assigns no visitor identifier. The requested path, including a missing path,
is visible in the log. Counts describe requests and page views, not unique visitors.

The script emits one JSON object per UTC date, oldest first. `requests` counts
all logged requests. `bots`, `4xx` and `5xx` are independent counts.
`pageViews`, `byPage` and `bySource` count browser GETs with status 200 for
paths ending in `/` or `.html`. An explicit `index.html` groups with its
directory. `p50Ms` and `p95Ms` use the nearest rank across all requests in
milliseconds. The script keeps one duration per request in memory for exact
percentiles. Use bounded log exports. It ignores Caddy operational records
and fails on invalid JSON or incompatible access records.

## Acceptance test

With the image built and both local ports free, run `node deploy/site/test.mjs`.
It starts the read-only container and binds both ports to loopback for the
test. On a Linux host without an accessible container runtime, run
`CADDY_BIN=/absolute/path/to/caddy node deploy/site/test.mjs` with Caddy 2.11.4.
This mode uses the same Caddyfile, a temporary site copy and the same Go
memory target. It reports process RSS without enforcing a container limit.
Both modes send 3,000 requests, check the responses, scan the logs for
private values and compare the daily report to exact expected counts.
