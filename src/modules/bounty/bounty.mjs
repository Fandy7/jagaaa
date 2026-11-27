// Bounty Butler — watch make.fun for new bounties worth chasing.
//
// REAL logic, verified live 28 Nov 2026:
//   GET https://make.fun/api/competitions
//   -> {"items":[{id, slug, title, url, rewardAmount, potUsd, deadline,
//        submissionCount, sponsor:{name}, category, skills[],
//        description, publishedAt, prizeBands, paidPlaces, ...}]}
// The endpoint is public (no auth). potUsd is the total pot as a
// string ("250.00"); rewardAmount is the same number. Either works.
// The response is big (every item carries its submissions), so we
// fetch, normalise, then drop the heavy fields immediately.
import { config } from '../../config.mjs';
import { gatewayGet } from '../../gateway.mjs';
import { readJson, writeJson, appendJsonl } from '../../store.mjs';

const SEEN_FILE = 'seen-bounties.json';

export function normalizeCompetition(item) {
  const pot = Number(item.potUsd ?? item.rewardAmount ?? 0) || 0;
  return {
    slug: item.slug,
    title: item.title,
    url: 'https://make.fun' + (item.url || `/bounty/${item.slug}`),
    potUsd: pot,
    deadline: item.deadline || null,
    publishedAt: item.publishedAt || null,
    category: item.category || null,
    skills: Array.isArray(item.skills) ? item.skills : [],
    sponsor: item.sponsor?.name || null,
    submissionCount: item.submissionCount ?? null,
    paidPlaces: item.paidPlaces ?? null,
  };
}

export function isOpen(c, now = new Date()) {
  if (!c.deadline) return true;
  return new Date(c.deadline) > now;
}

export function worthChasing(c, minUsd = config.minPrizeUsd) {
  return c.potUsd >= minUsd;
}

// The roast: aa's rule is "di bawah $10 mah gak usah" — say it plainly,
// in casual Indonesian. Kept as pure functions so the demo works even
// with no LLM attached.
export function roast(c) {
  if (c.potUsd >= 1000) return 'Gede nih, aa. Gas.';
  if (c.potUsd >= 500) return 'Lumayan, masuk radar.';
  if (c.potUsd >= 100) return 'Boleh dilirik, tapi jangan ngoyo.';
  if (c.potUsd >= 10) return 'Kecil, tapi masih di atas batas receh aa.';
  return 'Receh banget, skip aja — di bawah $10 nggak usah dilaporin.';
}

export function summarizeId(c) {
  const dl = c.deadline
    ? new Date(c.deadline).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })
    : 'tanpa deadline jelas';
  return (
    `💰 ${c.title} — $${c.potUsd} total, top ${c.paidPlaces ?? '?'} dibayar. ` +
    `Deadline ${dl} WIB. ${roast(c)} Link: ${c.url}`
  );
}

let cache = { at: 0, items: [] };

export async function fetchCompetitions({ force = false } = {}) {
  const now = Date.now();
  if (!force && cache.items.length && now - cache.at < config.bountyCacheMs) {
    return cache.items;
  }
  let data;
  if (config.makefunGatewayUrl) {
    // Via the Custom API connector gateway (see DEPLOY.md step 5).
    data = await gatewayGet(config.makefunGatewayUrl, '/api/competitions');
  } else {
    const res = await fetch(config.makefunApiUrl, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`make.fun API HTTP ${res.status}`);
    data = await res.json();
  }
  const items = (Array.isArray(data?.items) ? data.items : []).map(normalizeCompetition);
  cache = { at: now, items };
  return items;
}

export async function getSeenSlugs() {
  const seen = await readJson(SEEN_FILE, { slugs: [] });
  return new Set(seen.slugs || []);
}

export async function markSeen(slugs) {
  const seen = await readJson(SEEN_FILE, { slugs: [] });
  const set = new Set(seen.slugs || []);
  for (const s of slugs) set.add(s);
  await writeJson(SEEN_FILE, { slugs: [...set] });
}

// The check the agent runs on a schedule (and on demand from chat):
// open bounties, pot >= $10, not seen before, newest first.
export async function checkNewBounties({ force = false } = {}) {
  const items = await fetchCompetitions({ force });
  const seen = await getSeenSlugs();
  const open = items.filter((c) => isOpen(c) && worthChasing(c));
  const fresh = open
    .filter((c) => !seen.has(c.slug))
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));
  if (fresh.length) {
    await markSeen(fresh.map((c) => c.slug));
    await appendJsonl('digest.jsonl', {
      module: 'bounty',
      fresh: fresh.map((c) => ({ slug: c.slug, potUsd: c.potUsd })),
    });
  }
  return { total: items.length, open: open.length, fresh };
}
