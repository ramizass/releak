# 04 — Docker: run relic in a container

**Date:** 30 Nov – 1 Dec 2026 · **Status:** in progress

## Goal

Package relic and a web server into a Docker image, so it runs the same way on any
machine — my laptop today, a cloud server later.

## Concepts

**Why Docker.** "It works on my machine" happens because machines differ (OS, versions,
settings). Docker packs the app *and everything it needs* into a standard unit, like a
shipping container: ships and cranes don't care what is inside.

**Container vs virtual machine.** A VM emulates a whole computer with its own OS
(gigabytes, minutes to start). A container is a normal process that is isolated — its
own files, network and limits — but it **shares the host's kernel** (megabytes,
seconds to start). Telecom parallel: the move from NFV (network functions in VMs) to
CNF (cloud-native network functions in containers).

**On Windows**, Linux containers need a Linux kernel, so Docker Desktop runs a small
Linux in **WSL 2**. The `docker` command is only a client; Docker Desktop must be
running (*Engine running*) for anything to work.

| Term | Meaning | Analogy |
|---|---|---|
| Dockerfile | text instructions for building an image | recipe / source code |
| Image | read-only package: app + everything it needs | frozen meal / class |
| Container | a running image | served portion / object |
| Registry | where images are stored and shared (Docker Hub, GHCR) | supermarket / npm |

```text
Dockerfile --docker build--> Image --docker run--> Container(s)
                              |  ^
                         push v  | pull
                            Registry
```

**Layers.** An image is a stack of read-only layers, like layers in a PSD file. Every
instruction that changes files (`FROM`, `COPY`, `RUN`) adds one layer. A running
container adds a thin **writable layer** on top (copy-on-write); it is thrown away with
the container. Consequences:

- **Cache:** unchanged layers are reused on rebuild (`CACHED`), but once a layer
  changes, every layer above it is rebuilt → put rarely-changing steps first.
- **Sharing:** images based on the same base share its layers on disk and on download.
- **Disposable:** files written inside a container are lost when it is removed
  (data that must survive goes in a *volume*, a later stage).

**Port mapping.** Nginx listens on port 80 *inside* the container's own network.
`-p 8080:80` forwards port 8080 on the laptop to port 80 in the container
(`host:container`) — the same idea as NAT / port forwarding on a router.

## Steps

### 1. Install WSL 2 and Docker Desktop on drive D:

Drive C: had little free space, so Docker is installed on D:.

```powershell
# PowerShell as Administrator
wsl --install --no-distribution
# restart Windows if asked

cd $HOME\Downloads
Start-Process -Wait -FilePath ".\Docker Desktop Installer.exe" -ArgumentList "install --accept-license --installation-dir=D:\DockerDesktop --wsl-default-data-root=D:\DockerData"
```
- `--installation-dir` — where the program goes.
- `--wsl-default-data-root` — where images and containers are stored (they grow large).
  It must **not** be inside the installation folder.
- In the installer choose **All-users installation** and **WSL 2** (a per-user install
  ignores the installation folder).
- If Docker says you are not allowed to use it: `net localgroup docker-users <user> /add`, then sign out and in.

### 2. Check the installation

Open **Docker Desktop** and wait for **Engine running**, then:

```powershell
docker --version
docker run hello-world
```
`hello-world` proves the full chain: the client talks to the engine, the engine pulls
an image from Docker Hub, creates a container and prints its output.

### 3. `.dockerignore`

In the app folder (next to `index.html`):

```text
.git
docs
README.md
.gitignore
Dockerfile
.dockerignore
```
`docker build` first sends the whole folder (the *build context*) to the engine.
This file leaves out what the running app does not need, so builds are faster and the
image is smaller.

### 4. `Dockerfile`

```dockerfile
FROM nginx:stable-alpine
COPY . /usr/share/nginx/html
EXPOSE 80
```
- `FROM` — start from the official Nginx image on Alpine Linux (a few MB). relic is a
  static site, so a web server that hands out files is all it needs.
- `COPY` — copy the app (minus `.dockerignore`) to the folder Nginx serves by default.
  This is the only layer that is ours.
- `EXPOSE` — documentation only: the container listens on 80. It does not open a port.

### 5. Build the image

```powershell
cd D:\Design\Claude\relic
docker build -t relic:dev .
docker images
```
- `-t relic:dev` — name `relic`, tag `dev` (a version label).
- `.` — the build context: this folder.
- Expected: `[1/2] FROM …nginx:stable-alpine` and `[2/2] COPY …`, then `naming to … relic:dev`.

### 6. Run a container

```powershell
docker run -d --name relic -p 8080:80 relic:dev
docker ps
```
- `-d` — run in the background.
- `--name relic` — a name to use in later commands.
- `-p 8080:80` — laptop port 8080 → container port 80.
- `docker ps` should show `0.0.0.0:8080->80/tcp`.

Open **http://localhost:8080** (with `http`, see problems below).

### 7. Look inside

```powershell
docker logs relic          # every request from the browser
docker exec -it relic sh   # a shell inside the running container
```
Inside the container:
```sh
cat /etc/os-release              # Alpine Linux
ls /usr/share/nginx/html         # the relic files
exit
```

```powershell
docker history relic:dev   # the layers of the image and their sizes
```

### 8. Rebuild after a change (cache)

```powershell
docker stop relic
docker rm relic
docker build -t relic:dev .        # FROM is CACHED, only COPY runs again
docker run -d --name relic -p 8080:80 relic:dev
```
A container is created from the image as it was at that moment; changing files on the
laptop changes neither the image nor a running container. Rebuild, then run again.

### Commands used in this stage

| Command | Does |
|---|---|
| `docker build -t name:tag .` | Dockerfile → image |
| `docker images` | list images |
| `docker run -d --name x -p 8080:80 image` | image → running container |
| `docker ps` / `docker ps -a` | running / all containers |
| `docker logs x` | container output |
| `docker exec -it x sh` | shell inside a container |
| `docker history image` | layers of an image |
| `docker stop x` / `docker rm x` | stop / remove a container |

## Problems I hit

| Error | Cause | Fix |
|---|---|---|
| `The data root 'D:\Docker\WSL' … is inside the installation directory 'D:\Docker'` | data folder inside the program folder | separate folders: `D:\DockerDesktop` and `D:\DockerData` |
| `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine` | Docker Desktop not running | open Docker Desktop, wait for *Engine running* (optional: Settings → General → start on sign-in) |
| `failed to read dockerfile: open Dockerfile: no such file or directory` | `Dockerfile` and `.dockerignore` were created in the parent folder (VS Code had the parent folder open) | move them into the app folder; open only the app folder in VS Code |
| `ERR_SSL_PROTOCOL_ERROR` at `https://localhost:8080` | the browser spoke HTTPS (TLS) but Nginx only speaks plain HTTP | use `http://localhost:8080`; if Edge forces HTTPS, use `http://127.0.0.1:8080` or turn off *Automatic HTTPS* |

## Result (so far)

relic runs from a Docker image at http://localhost:8080, served by Nginx inside a
Linux container. Next: a custom Nginx configuration (caching, compression, security
headers) and Docker Compose (stage 05).
