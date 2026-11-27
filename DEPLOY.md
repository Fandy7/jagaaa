# DEPLOY.md — JagaAa on a Fly.io Sprite

Do this in order. Steps 1–3 need **aa's Fly.io login** — the agent cannot
do them (no Fly.io session here, and credentials never go through chat).
Everything after that runs inside the Sprite. Total: ~30–45 minutes
if the connectors behave; the demo video + submit are separate (steps 8–9).

Deadline: **Mon 30 Nov 2026 14:59 WIB**. 1 entry per person.

## 0. Prereqs (already true)

- Fly.io account on the Free plan — aa already has one (confirmed 28 Nov).
  Account: fandiyusuf060@gmail.com, org **Personal** (slug
  `fandiyusuf060-gmail-com`), Free Plan, $1 starter credit, no payment
  method on file. Sprites billing: Initiate Level 10, $0/month, up to
  10 sprites. No Sprite and no connectors yet (checked 28 Nov ~03:07 WIB).
  Expected Sprite URL once created:
  `https://jagaaa-fandiyusuf060-gmail-com.sprites.app`.
- A GitHub account for the public repo (aa's is `fandy7`).

## 1. Create the public repo

1. On GitHub, create a **public** repository named `jagaaa` under `fandy7`.
2. Push this folder's contents to it (from the machine holding this repo):
   ```bash
   cd ~/workspace/hacksgiving/aa-agent
   git init && git add -A && git commit -m "JagaAa — Hacksgiving 2026 entry"
   git remote add origin https://github.com/fandy7/jagaaa.git
   git push -u origin main
   ```
   Check: `git status` shows no `data/*.json` (except `*.example.json`),
   no `.env`. If it does, stop — a secret is about to leak.

## 2. Create the Sprite

Option A — CLI (aa's laptop, logged into Fly.io):
```bash
curl https://sprites.dev/install.sh | bash
sprite login            # browser opens, sign in to Fly.io, approve
sprite create jagaaa --skip-console
sprite list             # confirm jagaaa exists
sprite url -s jagaaa    # note the https://jagaaa-<org>.sprites.app URL
```

Option B — dashboard: fly.io dashboard → your org → **Sprites** →
**Create Sprite**, name `jagaaa`.

Option C — coding agent: `claude mcp add --transport http sprites
https://sprites.dev/mcp`, then `/mcp` → OAuth → "create a Sprite
named jagaaa". Same result.

## 3. Get the code onto the Sprite

```bash
sprite console -s jagaaa
bash scripts/setup-sprite.sh /home/sprite/jagaaa
```
That clones the repo, runs `npm run check`, and registers the service
(`sprite-env services create jagaaa --cmd node --args server.mjs
--http-port 8080`). If the service already exists it updates it instead.

## 4. Make the URL public (for the demo video)

Inside the Sprite console, or from the laptop:
```bash
sprite config update --url-auth public -s jagaaa
# older CLI spelling: sprite url update --auth public -s jagaaa
```
Open `https://jagaaa-<org>.sprites.app/health` — expect
`{"ok":true,"agent":"JagaAa",...}`. The Sprite wakes on request; the
first hit after idle can take 1–2s (cold wake).

## 5. Attach connectors (dashboard — the important part)

Fly.io dashboard → your org → **Connectors**. You'll see "Managed by
Sprites" and "Your connections".

### 5a. OpenRouter (managed) — REQUIRED for LLM chat

1. Click **Add connection** → **OpenRouter** → choose the **managed**
   connector (one click, no key, no OpenRouter account).
2. Open the connector → **Access Configuration** → grant access to this
   Sprite: set **Name Prefix** to `jagaaa` (or add the `jagaaa` label to
   the Sprite and use **Sprite Labels**). Do NOT use "Allow all sprites".
3. Copy the connector's **gateway URL** from its detail page — it looks
   like `https://api.sprites.dev/v1/gateway/openrouter/<connection_id>`.
4. On the Sprite, set it (no key, just the URL):
   ```bash
   sprite-env env set OPENROUTER_GATEWAY_URL=https://api.sprites.dev/v1/gateway/openrouter/<connection_id>
   ```
   Then restart the service: `sprite-env services restart jagaaa`
   (or re-run `scripts/setup-sprite.sh`).
5. Verify: open `https://<sprite>.sprites.app/connected` — expect
   `"openrouterManaged": true, "rawApiKeysInEnv": 0`.
   If chat still answers with the template fallback, the usual cause is
   the access policy: the connector denies all Sprites by default until
   step 2 is done (error `403 — connection denies all sprites`).

### 5b. Custom API → make.fun — OPTIONAL

The make.fun API is public, so this is not required. Add it only if you
want the feed gateway-routed: **Add connection** → **Custom API** →
name `makefun`, base URL `https://make.fun`, token `public` (the
endpoint ignores the header; the connector form requires a value),
auth method `header`. Grant access to `jagaaa` as in 5a, then:
```bash
sprite-env env set MAKEFUN_GATEWAY_URL=https://api.sprites.dev/v1/gateway/custom_api/<connection_id>
```

### 5c. Box — OPTIONAL (archive, post-MVP wiring)

**Add connection** → **Box** → approve the OAuth consent screen.
Grant access to `jagaaa`. The MVP server does not call Box yet — it
stores digests + queue on the Sprite disk; wiring Box upload is a
~30 min follow-up using the same gateway pattern as `src/gateway.mjs`.

## 6. Set the testnet countdowns (optional, 2 minutes)

After checking the real pages, set the two timestamps the Babysitter
honestly reports as "unknown" until then:
```bash
sprite-env env set DARKHORSE_LAST_EPOCH_START=2026-11-28Txx:xx:xx+07:00
sprite-env env set POLYESTER_NEXT_CHECKPOINT=2026-12-xxTxx:xx:xx+07:00
# FLOP: leave FLOP_ACTIVATION_BLOCK empty — not announced yet.
```
Restart the service afterwards. Never put a wallet address, seed, or
private key in env — the Babysitter never needs one.

## 7. Scheduled checks (optional)

Timers in `server.mjs` only run while the Sprite is warm. For a reliable
30-min bounty check, either keep the service warm with a `sprite-env`
task (max 1h, renewable — see docs.fly.io/sprites/concepts/lifecycle)
or hit `POST /api/bounties/refresh` from an external cron. Not required
for the demo; the chat button "Ada bounty baru?" does an on-demand check.

## 8. Demo video (< 3 min) + post

Record the Sprite URL in action: ask "ada bounty baru?", show a fresh
$100+ bounty, ask "status testnet?", show the DarkHorse burn warning,
paste a judol link and show the verdict. Upload to YouTube or Loom.
Post on X / LinkedIn / Bluesky with the code + demo links, tag
**#FlyHacksgiving** and **@flydotio**.

## 9. Submit

Form: https://forms.gle/6yQcQw5N7i9nJw9g7A (linked from
fly.io/hacksgiving). Send the code link + demo link before
**Mon 30 Nov 2026 14:59 WIB**. Winners announced on X, 1 Dec 2026.

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `/connected` says `openrouterManaged: false` | Env var not set on the Sprite, or service not restarted after setting it. |
| Gateway `403 — connection denies all sprites` | Access policy missing — do step 5a.2. |
| Gateway `401` | Call came from outside a Sprite (e.g. laptop). Expected locally; only works inside the Sprite. |
| Sprite URL asks for Fly.io login | URL auth still private — redo step 4. |
| `npm run check` fails | Syntax error — fix locally, push, re-run setup script on the Sprite. |
| Bounty check returns 0 fresh | Normal if nothing new ≥ $10 since the last check — seen slugs persist in `data/seen-bounties.json`. |
