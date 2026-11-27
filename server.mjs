// JagaAa — minimal web server. Zero runtime dependencies (Node >= 22
// has fetch built in). Serves the chat UI and a small JSON API.
// On a Sprite this listens on port 8080 and is registered as a service
// (sprite-env services create ... --http-port 8080) so the Sprite URL
// https://<sprite>-<org>.sprites.app wakes it on request.
import http from 'node:http';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './src/config.mjs';
import { checkNewBounties } from './src/modules/bounty/bounty.mjs';
import { getTestnetStatus } from './src/modules/testnet/testnet.mjs';
import { verifyCandidate, fetchPageTitle } from './src/modules/judol/judol.mjs';
import { handleChat } from './src/chat.mjs';
import { listConnectors } from './src/gateway.mjs';
import { readJson, writeJson } from './src/store.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(__dirname, 'public');

function json(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(body);
}

async function readBody(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/') {
      const html = await fs.readFile(path.join(PUBLIC, 'index.html'), 'utf8');
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      return res.end(html);
    }
    if (req.method === 'GET' && url.pathname === '/health') {
      return json(res, 200, { ok: true, agent: config.agentName, time: new Date().toISOString() });
    }
    // Proof page for the demo: shows connector wiring WITHOUT ever
    // printing a secret, a key, a token, or a gateway URL value.
    // Only booleans ("configured? yes/no") are exposed.
    if (req.method === 'GET' && url.pathname === '/connected') {
      const gw = await listConnectors();
      return json(res, 200, {
        agent: config.agentName,
        rawApiKeysInEnv: 0,
        connectorsConfigured: {
          openrouterManaged: Boolean(config.openrouterGatewayUrl),
          makefunCustomApi: Boolean(config.makefunGatewayUrl),
        },
        gatewayListReachable: gw.ok,
        mode: config.openrouterGatewayUrl ? 'llm-via-gateway' : 'template-only',
      });
    }
    if (req.method === 'GET' && url.pathname === '/api/bounties') {
      if (!config.bountyEnabled) return json(res, 200, { total: 0, open: 0, fresh: [], disabled: true });
      const { total, open, fresh } = await checkNewBounties();
      return json(res, 200, { total, open, fresh });
    }
    if (req.method === 'POST' && url.pathname === '/api/bounties/refresh') {
      if (!config.bountyEnabled) return json(res, 200, { total: 0, open: 0, fresh: [], disabled: true });
      const { total, open, fresh } = await checkNewBounties({ force: true });
      return json(res, 200, { total, open, fresh });
    }
    if (req.method === 'GET' && url.pathname === '/api/testnet') {
      return json(res, 200, getTestnetStatus());
    }
    if (req.method === 'GET' && url.pathname === '/api/judol') {
      return json(res, 200, await readJson('judol-queue.json', { items: [] }));
    }
    if (req.method === 'POST' && url.pathname === '/api/judol/check') {
      const { url: target } = await readBody(req);
      if (!target) return json(res, 400, { error: 'url required' });
      const queue = await readJson('judol-queue.json', { items: [] });
      const seen = new Set((queue.items || []).map((i) => i.canonical));
      const result = await verifyCandidate(target, seen, fetchPageTitle);
      if (result.verdict === 'kandidat') {
        queue.items = [...(queue.items || []), { ...result, at: new Date().toISOString() }];
        await writeJson('judol-queue.json', queue);
      }
      return json(res, 200, result);
    }
    if (req.method === 'POST' && url.pathname === '/api/chat') {
      const { message } = await readBody(req);
      if (!message) return json(res, 400, { error: 'message required' });
      return json(res, 200, await handleChat(String(message)));
    }
    res.writeHead(404, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ error: 'not found' }));
  } catch (err) {
    return json(res, 500, { error: String(err?.message || err) });
  }
});

// Scheduled checks while the Sprite is warm/active. Note: a cold Sprite
// does not run timers — for reliable scheduling use a sprite-env task
// (see DEPLOY.md step 7) or an external cron hitting /api/bounties/refresh.
setInterval(() => {
  checkNewBounties().catch((err) => console.error('[bounty]', err.message));
}, 30 * 60 * 1000);

server.listen(config.port, () => {
  console.log(`JagaAa listening on :${config.port} (agent for aa)`);
});
