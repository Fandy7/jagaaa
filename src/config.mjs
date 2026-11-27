// JagaAa — config. No secrets here, ever.
// Anything sensitive (a connector) lives in the Fly.io org as a Sprites
// connector and is reached through the gateway. This file only holds
// *public* URLs and *placeholder* gateway URLs the user fills in on the
// Sprite after attaching connectors (see DEPLOY.md). Values are never
// printed in logs or in /connected.
export const config = {
  port: Number(process.env.PORT || 8080),
  agentName: 'JagaAa',
  owner: 'aa',

  // make.fun public API — verified live 28 Nov 2026:
  // GET https://make.fun/api/competitions returns
  // {"items":[{id, slug, title, url, rewardAmount, potUsd, deadline,
  //   submissionCount, sponsor, category, skills, description,
  //   publishedAt, prizeBands, paidPlaces, ...}]}
  // It is unauthenticated, so the server can call it directly.
  makefunApiUrl:
    process.env.MAKEFUN_API_URL || 'https://make.fun/api/competitions',
  // Optional: Custom API connector gateway URL for make.fun, e.g.
  // https://api.sprites.dev/v1/gateway/custom_api/<connection_id>
  // Set it on the Sprite (sprite-env env set) after creating the
  // connector in the dashboard. When set, bounty fetches go through
  // the gateway; when unset, they go direct. Either way no key is
  // stored on disk.
  makefunGatewayUrl: process.env.MAKEFUN_GATEWAY_URL || '',

  // OpenRouter managed connector (the LLM brain). One-click enable in
  // the dashboard; no OpenRouter account or key needed. When set, chat
  // goes through the gateway with NO Authorization header from the
  // Sprite — the gateway attaches the managed credential.
  openrouterGatewayUrl: process.env.OPENROUTER_GATEWAY_URL || '',
  openrouterModel: process.env.OPENROUTER_MODEL || 'openai/gpt-4o-mini',

  // Gateway discovery (works only from inside a running Sprite).
  gatewayListUrl:
    process.env.GATEWAY_LIST_URL ||
    'https://api.sprites.dev/v1/gateway/list',

  dataDir: process.env.DATA_DIR || './data',

  // Bounty Butler — modul terpisah, bisa dimatikan total:
  // BOUNTY_ENABLED=false => server tidak cek make.fun sama sekali.
  bountyEnabled: process.env.BOUNTY_ENABLED !== 'false',
  minPrizeUsd: Number(process.env.MIN_PRIZE_USD || 10),
  bountyCacheMs: Number(process.env.BOUNTY_CACHE_MS || 10 * 60 * 1000),

  // Testnet Babysitter — countdowns only. Fill these in after checking
  // the real pages; until then the status honestly says "unknown".
  // DarkHorse epochs last ~72 blocks / ~12h; unclaimed Horseshoes burn.
  darkhorseEpochHours: Number(process.env.DARKHORSE_EPOCH_HOURS || 12),
  lastEpochStartIso: process.env.DARKHORSE_LAST_EPOCH_START || '',
  // Polyester Checkpoint 2 was Fri 27 Nov 2026 20:00 WIB; next one TBD.
  polyesterNextCheckpointIso:
    process.env.POLYESTER_NEXT_CHECKPOINT || '',
  // FLOP: earning starts only at a future publicly announced activation
  // block. Not announced as of 28 Nov 2026 — leave empty on purpose.
  flopActivationBlock: process.env.FLOP_ACTIVATION_BLOCK || '',
};
