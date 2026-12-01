# 05 — Nginx configuration and Docker Compose

**Date:** 1 Dec 2026 · **Status:** done

## Goal

Make the container ready for the internet: faster (compression), cheaper on repeat
visits (caching), safer (security headers). Then replace long `docker` commands with
one declarative file (Docker Compose).

## Concepts

### HTTP headers

Every response from Nginx has two parts: **headers** (delivery notes the browser reads)
and the **body** (the file). Headers tell the browser the file type, whether it is
compressed, how long it may be cached and which security rules to follow.

```powershell
curl.exe -I http://localhost:8080/     # -I = headers only
```
(On PowerShell use `curl.exe`; `curl` is an alias for another command.)

### Compression (gzip)

Text files (JS, CSS, HTML, JSON, SVG) have lots of repetition, so they compress well.
Nginx compresses them before sending; the browser decompresses. Already-compressed
formats (woff2 fonts, PNG, MP4) are left alone.

### Caching (`Cache-Control`)

| Files | Header | Meaning |
|---|---|---|
| `libs/`, `fonts/` (rarely change) | `max-age=2592000` | keep for 30 days, don't ask the server |
| everything else (app code) | `no-cache` | keep, but ask the server first; if unchanged it answers *304 Not Modified* (no body) |

The browser asks "is it still the same?" using the file's **ETag** (a fingerprint).

### Security headers

| Header | Protects against |
|---|---|
| `X-Content-Type-Options: nosniff` | the browser guessing a file type (e.g. running an "image" as a script) |
| `X-Frame-Options: DENY` | clickjacking — relic shown invisibly inside another site |
| `Referrer-Policy` | leaking full page addresses to other sites |
| `Permissions-Policy` | access to camera, microphone, location (relic never needs them) |
| `Content-Security-Policy` | XSS — only load scripts, styles, images, fonts from relic itself |

relic's CSP allows `data:` and `blob:` for images, downloads and media, because layer
thumbnails are data URLs and PNG / MP4 exports are blobs. Tested with every feature
(import, example project, effect picker, PNG and MP4 export, save) — no CSP errors.

### Nginx configuration

Made of **directives** (one line, ending with `;`) and **blocks** (`{ }`):
`server { }` = one website, `location { }` = rules for certain addresses inside it.

> Gotcha: an `add_header` inside a `location` stops **all** `add_header` lines from the
> `server` block being inherited there. Caching is set with `expires` (not `add_header`)
> so the security headers still apply everywhere.

### Docker Compose

Instead of remembering `docker run -d --name relic -p 8080:80 relic:dev`, the desired
state is written in `compose.yaml` and applied with one command. This is **declarative**
configuration — describe *what* you want, the tool works out *how* — the same idea as
Kubernetes, Terraform and GitHub Actions. The file is in Git, so how to run relic is
documented and versioned.

**YAML:** structure by indentation, spaces only (2 per level), `-` = list item.

**Healthcheck:** `Up` only means the process is alive. A healthcheck runs a command
inside the container every 30 s; 3 failures in a row → `unhealthy`.

## Steps

### 1. Look at the headers before the change

```powershell
curl.exe -I http://localhost:8080/
```
Before: `Server: nginx/1.30.8`, no `Cache-Control`, no security headers.

### 2. `nginx/default.conf`

```nginx
server {
    listen 80;
    server_name _;
    root /usr/share/nginx/html;
    index index.html;
    server_tokens off;

    # Compression: smaller text files over the network
    gzip on;
    gzip_comp_level 6;
    gzip_min_length 1024;
    gzip_types text/css application/javascript application/json image/svg+xml;

    # Security headers
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-Frame-Options "DENY" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=()" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'" always;

    # App files: always check with the server for a newer version
    location / {
        try_files $uri $uri/ =404;
        expires -1;
    }

    # Libraries and fonts rarely change: keep them for 30 days
    location ~* ^/(libs|fonts)/ {
        expires 30d;
    }
}
```

| Line | Meaning |
|---|---|
| `listen 80` | port inside the container (matches `EXPOSE 80`) |
| `server_name _` | any host name (a real domain goes here later) |
| `server_tokens off` | hide the Nginx version |
| `gzip_min_length 1024` | don't compress files under 1 KB |
| `always` | send the header on error pages too |
| `try_files $uri $uri/ =404` | file, then folder, else 404 |
| `expires -1` / `expires 30d` | `Cache-Control: no-cache` / 30 days |
| `~* ^/(libs\|fonts)/` | case-insensitive regex: paths starting with `/libs/` or `/fonts/` |

### 3. `Dockerfile`

```dockerfile
FROM nginx:stable-alpine

# Nginx configuration
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

# App files, rarely-changing first so the layer cache helps the most
WORKDIR /usr/share/nginx/html
COPY libs ./libs
COPY fonts ./fonts
COPY projects ./projects
COPY css ./css
COPY js ./js
COPY index.html ./

EXPOSE 80
```
- The config replaces Nginx's default one.
- `COPY .` was replaced by one `COPY` per folder: only app files reach the web folder
  (the config is not served — `/nginx/default.conf` returns 404), and each folder is its
  own layer, ordered from rarely to often changed, so editing `main.js` rebuilds only
  the last two layers.

### 4. Rebuild and check

```powershell
docker stop relic
docker rm relic
docker build -t relic:dev .
docker run -d --name relic -p 8080:80 relic:dev
curl.exe -I -H "Accept-Encoding: gzip" http://localhost:8080/
curl.exe -I http://localhost:8080/libs/p5.min.js
```
Expected: `Server: nginx` (no version), `Content-Encoding: gzip`, `Cache-Control: no-cache`
for `/` and `max-age=2592000` for `p5.min.js`, and the five security headers.
In the browser: DevTools (F12) → Console has no *Refused to load…* errors;
Network → a file → Response Headers.

### 5. `compose.yaml`

```yaml
services:
  web:
    build: .
    image: relic:dev
    container_name: relic
    ports:
      - "8080:80"
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "-q", "--spider", "http://127.0.0.1/"]
      interval: 30s
      timeout: 3s
      retries: 3
```
- `build: .` = `docker build .` · `image` = `-t` · `container_name` = `--name` · `ports` = `-p`
- `restart: unless-stopped` — start again whenever Docker starts, unless stopped by hand.
- The healthcheck uses `127.0.0.1`, not `localhost`: inside the container `localhost`
  may resolve to IPv6 `::1`, but Nginx listens on IPv4 only.

### 6. Run with Compose

```powershell
docker stop relic        # remove the hand-made container first
docker rm relic
docker compose up -d --build
docker compose ps        # Up … (health: starting) → (healthy) after ~30 s
docker compose logs -f   # live log; Ctrl+C stops watching, not the container
docker compose down      # stop and remove the container (image stays)
```

| Goal | Before | With Compose |
|---|---|---|
| start | `docker run -d --name relic -p 8080:80 relic:dev` | `docker compose up -d` |
| update | stop, rm, build, run | `docker compose up -d --build` |
| status | `docker ps` | `docker compose ps` (+ health) |
| logs | `docker logs relic` | `docker compose logs -f` |
| stop | `docker stop` + `docker rm` | `docker compose down` |

### 7. Restarting after the laptop was off

Containers stop with Docker but are not deleted.

```powershell
# open Docker Desktop first, wait for "Engine running"
docker ps -a             # -a shows stopped containers too (status: Exited)
docker start relic       # start an existing container (run = create a new one)
```
With `restart: unless-stopped` and Docker Desktop → Settings → General →
*Start Docker Desktop when you sign in*, relic comes back by itself.

## Reading the log

```text
127.0.0.1  "GET / HTTP/1.1" 200 4528  "Wget"      ← healthcheck, every 30 s
172.18.0.1 "GET / HTTP/1.1" 200 1559  "…Edg/158"  ← browser, via Docker's network gateway
172.18.0.1 "GET /libs/p5.min.js" 200 252666       ← 1,063,246 bytes before gzip (−76 %)
```
- Browser requests come from `172.18.0.1`, the gateway of the Docker network created by
  Compose — port mapping works like NAT, so Nginx sees the gateway, not the laptop.
- Same `index.html`: 4,528 bytes to Wget (no gzip), 1,559 bytes to the browser (gzip).

## Problems I hit

| Problem | Cause | Fix |
|---|---|---|
| `'docker buildx build' requires 1 argument` | forgot the `.` at the end | `docker build -t relic:dev .` |
| `open Dockerfile: no such file or directory` | terminal was in `D:\Design\Claude`, not in `relic` | `cd relic`; open only the relic folder in VS Code |
| `p5.min.js` sent with `no-cache` | typo `^/(lib\|fonts)/` — `/libs/` doesn't match `/lib/` | `^/(libs\|fonts)/`; always verify with `curl.exe -I`, Nginx accepts the typo silently |
| `docker compose up` took over the terminal | no `-d` (attached mode); Ctrl+C would stop the container | press `d` to detach; use `up -d` and `logs -f` |

## Result

```text
relic/
├── compose.yaml          how to run relic
├── Dockerfile            how to build the image
├── .dockerignore
└── nginx/default.conf    compression, caching, security headers
```
relic runs with `docker compose up -d`, healthy, compressed, cached and with security
headers. Next: CI/CD — GitHub Actions builds the image on every push and publishes it
to GitHub Container Registry (stage 06).
