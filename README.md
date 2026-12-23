# Scythe landing page

A static page (on GitHub Pages; any static host can serve `site/`) that collects emails and lets a visitor try cutting a card. It reuses the type and card styles from `scythe-web/frontend/src/index.css`.

| Path | What it is |
| --- | --- |
| `site/` | The page: plain HTML, CSS and JS, no build step. GitHub Pages serves this folder. |
| `site/demo.js` | The "Try it" demo: fetches a Wikipedia article (or any page that allows cross-origin reads, or pasted text), cuts a card of at most 100 words snapped to whole words, marks it with keys 1–3, shows the read-aloud version and copies it for Word. It runs only in the browser and sends nothing to Scythe. |
| `relay/` | A small Node server in a container, on any host (Fly.io today). It holds a GitHub token and writes each signup into the private repo `joegr/scythe-signups`. |
| `.github/workflows/pages.yml` | Deploys `site/` on every push to `main` that touches it. |

This repo is public, so it contains no secrets and no emails. A static page can't keep a secret, so the token lives only in the relay host's secret store and the relay is the only thing that uses it.

## Preview locally

```bash
python3 -m http.server 8137 -d site
```

## How signups are stored

Each signup becomes `signups/<sha256(email)>.json` in `joegr/scythe-signups`:

```json
{ "email": "you@school.edu", "source": "landing", "campaign": "utm_source=reddit", "created_at": "2026-10-24T23:40:00.000Z" }
```

Because the file is named after the hashed email, a repeat signup tries to create a file that already exists. It's treated as a success, so there are no duplicates. `source` is always `landing`: every signup the relay takes came from this page's form. `campaign` keeps only the `utm_*` tags from the page's link (or is null); anything else on it is dropped, so the email is the only personal data stored. Signups from before October 24, 2026 have no `campaign`, and their `source` holds the utm tags instead. The relay lowercases emails, ignores submissions that fill the hidden honeypot field, allows 5 requests per IP per minute, accepts only the origins in `ALLOWED_ORIGINS` (`relay/service.toml`), and answers the same way for new and repeat emails.

To export the list:

```bash
gh repo clone joegr/scythe-signups && jq -r '[.email, (.source // ""), (.campaign // ""), .created_at] | @csv' scythe-signups/signups/*.json > signups.csv
```

## Deploy the relay

Create a fine-grained personal access token (GitHub → Settings → Developer settings → Fine-grained tokens) with access to **only** `joegr/scythe-signups` and the single permission **Contents: read and write**. Then:

`cd relay && npm test` checks what a signup record holds. Then:

```bash
read -rs GITHUB_TOKEN && export GITHUB_TOKEN     # paste the token
../scythe-server/deploy/scythe-deploy service relay
```

`relay/service.toml` says what the relay needs and names no host; scythe-server's (private) deploy tool runs it wherever `SCYTHE_HOST` says, `fly` by default. Without the tool, any host that runs a container will do: build `relay/Dockerfile`, give it `GITHUB_TOKEN`, `SIGNUPS_REPO` and `ALLOWED_ORIGINS`, send port 8080 HTTPS traffic, and set `SCYTHE_CLIENT_IP_HEADER` to the header that host's proxy puts the caller's address in (the rate limit goes by it; Fly needs no setting). If the relay's address changes, change the page's `signup-endpoint` in `site/index.html`.

On Fly the relay sleeps when idle, so the first signup after a quiet period can take a second or two.

## Deploy the page

Pages is set to build from GitHub Actions. Every push to `main` that touches `site/` redeploys it to https://joegr.github.io/scythe-landing/.
