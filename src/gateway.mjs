// Sprites gateway client.
//
// How connectors work (docs.fly.io/sprites/concepts/connectors):
// - The credential lives once, encrypted, in the Fly.io org — never on
//   the Sprite's disk, never in env, never in this repo.
// - The Sprite calls https://api.sprites.dev/v1/gateway/<provider>/<connection_id>/<path>
//   with NO Authorization header. Fly.io identifies the calling Sprite
//   from its request signature, checks the connector's access policy
//   (deny-by-default — grant it to this Sprite by name prefix / label /
//   allow-all in the dashboard), then forwards to the provider with the
//   stored credential attached.
// - 403 "connection denies all sprites by default" = no access policy
//   yet. 401 from the gateway = the call did not come from inside a
//   running Sprite (e.g. from a laptop) — expected locally.
// - Discovery: GET https://api.sprites.dev/v1/gateway/list from inside
//   the Sprite lists connected providers with gateway_base_url.
import { config } from './config.mjs';

export async function listConnectors() {
  try {
    const res = await fetch(config.gatewayListUrl, {
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return { ok: false, status: res.status };
    return { ok: true, data: await res.json() };
  } catch (err) {
    return { ok: false, error: String(err?.message || err) };
  }
}

// Chat via the OpenRouter *managed* connector. Managed = no account or
// key of your own; usage is billed through the Sprites plan. The model
// id is the OpenRouter model id (e.g. openai/gpt-4o-mini).
// Returns { ok, text } or { ok:false, reason } — the caller must fall
// back to template replies when the gateway is not configured, so the
// agent still works (just less clever) without an LLM.
export async function chatViaOpenRouter(messages) {
  if (!config.openrouterGatewayUrl) {
    return { ok: false, reason: 'no-openrouter-gateway-configured' };
  }
  const url = config.openrouterGatewayUrl.replace(/\/$/, '') +
    '/v1/chat/completions';
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: config.openrouterModel,
        messages,
        temperature: 0.7,
      }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      return { ok: false, reason: `gateway-http-${res.status}`, body: body.slice(0, 200) };
    }
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content || '';
    return { ok: true, text: String(text).trim() };
  } catch (err) {
    return { ok: false, reason: String(err?.message || err) };
  }
}

// Generic gateway GET (used by the bounty module when a Custom API
// connector for make.fun is configured). Path is appended after the
// gateway base URL; the provider path is the part after the
// connection id, e.g. "/api/competitions".
export async function gatewayGet(baseUrl, providerPath) {
  const url = baseUrl.replace(/\/$/, '') + providerPath;
  const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(`gateway GET ${res.status} for ${providerPath}`);
  return res.json();
}
