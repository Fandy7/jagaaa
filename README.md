# JagaAa — Butler-nya aa 🤖

**Fly.io Hacksgiving 2026 entry — one personal agent, one Sprite, three jobs.**

JagaAa lives on a single Fly.io Sprite and does three things for its owner
(aa / Fandy) in casual Indonesian:

| Module | What it does |
|---|---|
| **Bounty Butler** | Watches the make.fun API for new bounties, keeps only open ones with a pot ≥ **$10** (aa's rule: below $10, don't bother), remembers which ones were already seen, and summarises them in Indonesian — with a roast for small pots. |
| **Testnet Babysitter** | Countdowns + checklist for FLOP (activation block not announced yet — it says so, honestly), Polyester (daily claim resets 07:00 WIB, next Checkpoint TBD), and DarkHorse Genesis (epochs ~12h, unclaimed Horseshoes **burn**). Read-only: no signing, no claiming, no wallet touches. |
| **Judol Hunter** | Triages candidate illegal Indonesian sites for aa's anti-judol hackathon queue: canonicalises the URL, checks the entry shape, dedupes (first recorded entry holds the link), scores it. Legal only — public GET, no login, no hacking. |

Chat with it at the Sprite URL. Try: `ada bounty baru?` · `status testnet?` · paste a link to check it.

## Why this wins (the pitch)

- **Most useful:** three real, daily jobs aa already does by hand, in one place.
- **Most creative:** nobody else's agent is a bilingual Indonesian butler that guards bounties, testnets *and* a judol-hunting queue.
- **Funniest:** it panics about burning Horseshoes and roasts $7 bounties to aa's face.

## Architecture (MVP)

```
Browser ──► https://<sprite>-<org>.sprites.app  (Sprite URL, port 8080)
                └─ server.mjs (Node 24, ZERO runtime deps)
                   ├─ src/chat.mjs     intent routing + JagaAa persona
                   ├─ src/modules/bounty/bounty.mjs   make.fun watcher (REAL logic, terpisah)
                   ├─ src/modules/testnet/testnet.mjs  countdowns + checklist (read-only, terpisah)
                   ├─ src/modules/judol/judol.mjs    canonicalize + shape + score (terpisah)
                   ├─ src/gateway.mjs  Sprites gateway client
                   └─ src/store.mjs    JSON files on the Sprite disk
                        ▲
                        │  gateway: api.sprites.dev/v1/gateway/…
                        │  (no secrets on disk, no keys in env)
                   ┌────┴─────────────────────────────┐
                   │ OpenRouter (managed connector)   │ LLM brain
                   │ Custom API → make.fun (optional) │ bounty feed
                   │ Box (optional, OAuth)            │ archive
                   └──────────────────────────────────┘
```

**Stack: Node.js (single `server.mjs`, no dependencies).** Why Node, not
Python: the Sprite ships Node preinstalled; `fetch` is built into Node 22+;
the whole agent is one file + small modules with no build step and no
`pip install` — fastest to demo, easiest to debug in the ~55 hours left,
and the same language as aa's make.fun kits. Python would add nothing
except a second runtime to babysit.

**Memory is local JSON** (`data/seen-bounties.json`, `data/judol-queue.json`,
`data/digest.jsonl`) on the Sprite's persistent disk. It survives
hibernation because the disk does; running processes do not. That is the
right MVP trade: Pinecone (vector memory) was deliberately deferred —
it needs a BYOK key + index provisioning + an embedding model, i.e. setup
risk in the final 2 days, for a benefit the demo does not need. Box was
kept as the optional archive connector instead: OAuth in the dashboard,
visible in the demo (`/connected` proves zero keys on disk), and the
judol queue + digests are exactly the kind of files worth archiving.

**Connectors (max 3, need at least 1 for the rules):**

1. **OpenRouter — managed.** The LLM brain. One-click enable in the
   dashboard, no OpenRouter account/key, billed through the Sprites plan.
   Without it the agent still works: module answers are computed from
   real data, free-form chat falls back to an honest template reply.
2. **Custom API → make.fun — optional.** The make.fun competitions API
   is public and unauthenticated (verified live 28 Nov 2026), so the
   server can call `GET https://make.fun/api/competitions` directly.
   The connector exists so the feed can also be routed through the
   gateway; set `MAKEFUN_GATEWAY_URL` on the Sprite to use it.
3. **Box — optional, OAuth.** Archive for digests + judol queue exports.
   Not wired into the MVP server yet (local disk is the store); the
   connector slot + `/connected` proof are ready, wiring is a post-MVP
   half-hour (see DEPLOY.md §8).

## How a Sprite works (verified against docs.fly.io/sprites)

- A Sprite is a **hardware-isolated Firecracker microVM** with its own
  kernel and a **persistent ext4 filesystem** (100 GB). Disk persists;
  memory does not. It sleeps when idle (no compute charge) and wakes on
  the next HTTP request.
- Every Sprite gets a unique URL `https://<name>-<org>.sprites.app`,
  routed to **port 8080** by default. Private by default; make it public
  with `sprite config update --url-auth public`.
- Services are registered with `sprite-env services create <name> --cmd
  node --args server.mjs --http-port 8080` — auto-start on request,
  restart on crash, survive hibernation. No systemd.
- Create one with the CLI (`sprite create jagaaa`) or the dashboard, or
  drive it from a coding agent via the hosted MCP server
  `https://sprites.dev/mcp` (`claude mcp add --transport http sprites
  https://sprites.dev/mcp`, then OAuth in the browser).
- Connectors never put a token on the Sprite: the Sprite calls
  `https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/<path>`
  with no `Authorization` header; the gateway checks the connector's
  access policy (deny-by-default) and attaches the stored credential.
  `GET https://api.sprites.dev/v1/gateway/list` from inside the Sprite
  lists what's connected.

## Run locally

```bash
node --version   # >= 22
npm run check    # syntax-check every file
npm start        # http://localhost:8080
```

Endpoints: `GET /` (chat UI) · `GET /health` · `GET /connected` (proves
zero keys on disk — booleans only, never values) · `GET /api/bounties` ·
`POST /api/bounties/refresh` · `GET /api/testnet` · `GET /api/judol` ·
`POST /api/judol/check {"url": "..."}` · `POST /api/chat {"message": "..."}`

No secrets are needed to run locally: bounty + judol + testnet work with
no connectors at all; only free-form LLM chat needs the OpenRouter
gateway (and it degrades gracefully without it).

## Deploy

See [DEPLOY.md](DEPLOY.md) — exact dashboard clicks, because creating the
Sprite and attaching connectors needs aa's Fly.io login.

## What still needs aa (not done here)

- [x] Public repo `Fandy7/jagaaa` created + code pushed (28 Nov 2026).
- [ ] Create the Sprite.
- [ ] Enable the OpenRouter managed connector and grant it to the Sprite.
- [ ] (Optional) Custom API connector for make.fun; (optional) Box OAuth.
- [ ] Set `DARKHORSE_LAST_EPOCH_START` / `POLYESTER_NEXT_CHECKPOINT`
      after checking the real pages (status says "unknown" until then).
- [ ] Record the <3 min demo video, post on X with #FlyHacksgiving +
      @flydotio, submit the Google Form — **deadline Mon 30 Nov 2026
      14:59 WIB**. 1 entry per person (verified in the rules).

## Safety

- No private keys, seed phrases, wallet actions, or transactions anywhere
  in this repo. The Testnet Babysitter is read-only on purpose.
- Judol Hunter only GETs public pages. No login, no hacking, no damage.
- `.gitignore` keeps `data/*.json`, `.env`, and logs out of git; only
  `*.example.json` files are committed.

## License

MIT — see [LICENSE](LICENSE).
