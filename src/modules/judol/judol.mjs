// Judol Hunter — discover / verify / dedupe illegal Indonesian sites
// for aa's "Berantas Web Ilegal di Indo" hackathon queue.
//
// Canonicalisation is ported 1:1 from his existing hunter tool
// (~/workspace/hackathon-anti-judol/canonical.py, built 26 Nov 2026):
//   strip scheme, strip fragment, strip query, lowercase the HOST only
//   (path stays case-sensitive), strip leading www., strip trailing
//   slash. First recorded entry holds a link; a duplicate scores 0;
//   a REJECTED entry does NOT hold the link, so it can be submitted again.
// Entry-shape rules from that hackathon: http/https only, no port,
// no user/password, not an IP or localhost, max 300 chars.
// Legal only: this module only GETs public pages. No login, no hacking,
// no account takeover, no damage — same rule as the original tool.
export function canonicalize(url) {
  let u = String(url || '').trim();
  if (!u) return '';
  // NB: JS split(sep, 1) TRUNCATES to 1 element — unlike Python's
  // maxsplit. Use indexOf/slice, never split(..., 1)[1].
  const schemeIdx = u.indexOf('://');
  if (schemeIdx !== -1) u = u.slice(schemeIdx + 3);
  u = u.split('#', 1)[0];
  u = u.split('?', 1)[0];
  let host;
  let path = '';
  if (u.includes('/')) {
    const i = u.indexOf('/');
    host = u.slice(0, i);
    path = u.slice(i);
  } else {
    host = u;
  }
  host = host.toLowerCase();
  if (host.startsWith('www.')) host = host.slice(4);
  let out = host + path;
  if (out.length > 1) out = out.replace(/\/+$/, '');
  return out;
}

export function isSubmittableShape(url) {
  const u = String(url || '').trim();
  if (u.length > 300) return [false, 'url longer than 300 characters'];
  let rest = u;
  const schemeIdx = u.indexOf('://');
  if (schemeIdx !== -1) {
    const scheme = u.slice(0, schemeIdx);
    if (!['http', 'https'].includes(scheme.toLowerCase())) {
      return [false, `unsupported scheme ${scheme}`];
    }
    rest = u.slice(schemeIdx + 3);
  }
  const host = rest.split('#', 1)[0].split('?', 1)[0].split('/', 1)[0];
  if (!host) return [false, 'empty host'];
  if (host.includes(':')) return [false, 'port not allowed'];
  if (host.includes('@')) return [false, 'user/password not allowed'];
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host === 'localhost') {
    return [false, 'IP / localhost not allowed'];
  }
  return [true, ''];
}

// Heuristic score 0–100 from the URL (and, when fetched, the page
// title). This is a triage signal for the queue, NOT a verdict — the
// hackathon jury decides manually. Keywords are deliberately narrow
// to avoid false positives (the original verifier rejected e.g. a
// real-estate page that merely matched "login").
const SIGNALS = [
  [/togel|toto|slot|gacor|maxwin|scatter/i, 30, 'judi (togel/slot)'],
  [/casino|poker|sbobet|judi|taruhan/i, 30, 'judi (casino/taruhan)'],
  [/bokep|porn|xxx|sex|ngentot/i, 30, 'porno'],
  [/pinjol|pinjaman|dana.?cepat|kredit.?online/i, 20, 'pinjol'],
  [/\.pro$|\.xyz$|\.top$|\.site$|\.online$/i, 5, 'TLD rawan'],
];

export function scoreUrl(url, title = '') {
  let score = 0;
  const hits = [];
  const hay = `${url} ${title}`;
  for (const [re, pts, label] of SIGNALS) {
    if (re.test(hay)) {
      score += pts;
      hits.push(label);
    }
  }
  return { score: Math.min(100, score), hits };
}

// Full triage for one candidate. `seenCanonical` is a Set of canonical
// forms already in the queue. `fetchTitle` is injected so tests can
// stub the network; in production it GETs the public page (8s timeout).
export async function verifyCandidate(url, seenCanonical = new Set(), fetchTitle = null) {
  const canonical = canonicalize(url);
  if (!canonical) return { url, canonical, verdict: 'tolak', reason: 'empty url', score: 0 };
  if (seenCanonical.has(canonical)) {
    return { url, canonical, verdict: 'duplikat', reason: 'sudah ada di antrean (yang pertama yang pegang link)', score: 0 };
  }
  const [shapeOk, shapeReason] = isSubmittableShape(url);
  if (!shapeOk) return { url, canonical, verdict: 'tolak', reason: shapeReason, score: 0 };

  let title = '';
  let fetched = false;
  if (fetchTitle) {
    try {
      title = (await fetchTitle(url)) || '';
      fetched = true;
    } catch {
      fetched = false;
    }
  }
  const { score, hits } = scoreUrl(canonical, title);
  if (score < 20) {
    return {
      url, canonical, verdict: 'tolak',
      reason: fetched
        ? 'skor terlalu rendah — tidak ada sinyal ilegal yang kuat'
        : 'skor terlalu rendah dari URL saja (belum fetch halaman)',
      score, hits, fetched,
    };
  }
  return {
    url, canonical, verdict: 'kandidat',
    reason: `sinyal: ${hits.join(', ')}`,
    score, hits, fetched,
  };
}

// Default public-page title fetcher: plain GET, no login, no cookies.
export async function fetchPageTitle(url) {
  const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  const res = await fetch(target, {
    headers: { 'user-agent': 'JagaAa/0.1 (Hacksgiving demo; public GET only)' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const m = html.match(/<title[^>]*>([^<]{0,200})<\/title>/i);
  return m ? m[1].trim() : '';
}
