# 03 — Git and GitHub

**Dates:** 27–30 Nov 2026 · **Repo:** https://github.com/ramizass/relic

## Goal

Put the project under version control and publish it on GitHub, so every change is
recorded and the code can later be built and deployed automatically (CI/CD).

## Concepts

- **Repository (repo):** a folder whose history Git tracks, stored in a hidden `.git` folder.
- **Commit:** a saved snapshot of the project with a message. History = a chain of commits.
- **Staging area:** the "basket" of changes that will go into the next commit (`git add`).
- **Remote:** a copy of the repo on a server (GitHub), usually named `origin`.
- **Push:** send local commits to the remote.

```text
working folder  --git add-->  staging area  --git commit-->  local repo  --git push-->  GitHub
```

## Steps

### 1. One-time setup

```powershell
git --version
git config --global user.name "Ramiza Sankaradewa"
git config --global user.email "<email used on GitHub>"
```
The name and email are written into every commit.

### 2. Ignore files that should not be in the repo

`.gitignore`:
```text
# export from the app
*.mp4
!docs/*.mp4
relic_*.png
releak_*.png

# OS and editor files
Thumbs.db
desktop.ini
.DS_Store
.vscode/
```
`*.mp4` ignores exported videos; `!docs/*.mp4` makes an exception for the demo video.

### 3. Create the repo and the first commit

```powershell
cd D:\Design\Claude\relic
git init
git add .
git status
git commit -m "Initial commit: releak v1.2"
```
- `git init` creates the `.git` folder.
- `git add .` puts every (not ignored) file in the staging area.
- `git status` shows what will be committed — always check it before committing.

### 4. Connect to GitHub and push

Create an empty repo on github.com (no README), then:

```powershell
git branch -M main
git remote add origin https://github.com/ramizass/relic.git
git push -u origin main
```
- `branch -M main` names the main branch `main`.
- `-u` remembers `origin main`, so later a plain `git push` is enough.
- The first push opens a browser window to sign in to GitHub.

### 5. Everyday workflow

```powershell
git status
git add .
git commit -m "Short description of the change"
git push
```

### 6. Renaming the project (releak → relic)

```powershell
git mv projects\divine-interference.releak.json projects\divine-interference.relic.json
```
`git mv` renames a file and records the rename in one step.

Rename the repo on GitHub: **Settings → General → Repository name → `relic` → Rename**.
Then point the local repo at the new address:

```powershell
git remote set-url origin https://github.com/ramizass/relic.git
git remote -v
```

### 7. Removing a file from GitHub but keeping it on disk

```powershell
git rm --cached docs/releak-demo.mp4
```

## Problems I hit

### The repo was created one folder too high

`git init` had been run in `D:\Design\Claude` instead of the app folder. GitHub showed
old prototype folders (`assets`, `effects`, `.vscode`) at the top level and the app
inside a sub-folder, so the README did not appear on the repo page. Renaming the
folder later made Git think every file had been deleted.

**Fix:** move the `.git` folder into the app folder, so the app folder becomes the repo root.

```powershell
# close VS Code first
Move-Item D:\Design\Claude\.git D:\Design\Claude\relic\.git -Force
cd D:\Design\Claude\relic
git add -A
git rm --cached docs/releak-demo.mp4
git status
git commit -m "Make relic the repo root, new demo video"
git push
```
`git add -A` also records deletions, so Git sees the files as *renamed* (moved to the
root) and the old prototype folders as *deleted* (only from GitHub, not from disk).

**Lesson:** open only the app folder in VS Code, so new files and the terminal are
always in the right place.

### Push failed after `set-url`

The remote URL was changed to `relic.git` before the repo was renamed on GitHub, so
the new address did not exist yet. Rename on GitHub first, then `set-url`.

## Result

```text
e2ec9b2  Make relic the repo root, new demo video
2323962  v2.0: rename to relic, new interface, fade-in splash
83c1f56  Add screenshot and demo video to README
8e04d40  Initial commit: releak v1.2
```
