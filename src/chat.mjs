// Chat routing + persona. One agent, three jobs, one voice:
// JagaAa speaks casual Indonesian, calls the user "aa", is direct
// about bad news (nothing earned yet = say so), and never invents
// numbers. If the OpenRouter managed connector is attached, free-form
// chat goes through the LLM; module answers (bounties / testnet /
// judol) are always computed from real data first, LLM only polishes
// the wording.
import { config } from './config.mjs';
import { checkNewBounties, summarizeId } from './modules/bounty/bounty.mjs';
import { getTestnetStatus } from './modules/testnet/testnet.mjs';
import { verifyCandidate, fetchPageTitle } from './modules/judol/judol.mjs';
import { readJson } from './store.mjs';
import { chatViaOpenRouter } from './gateway.mjs';

const SYSTEM = `Kamu JagaAa, asisten pribadi aa (Fandy). Bicara bahasa Indonesia santai, panggil user "aa". Jawab singkat dan jujur. Kalau belum ada cuan / belum ada kabar, bilang terus terang, jangan dibungkus. Jangan pernah mengarang angka, tanggal, atau alamat wallet.`;

export function detectIntent(message) {
  const m = (message || '').toLowerCase();
  if (/(bounty|make\.?fun|hadiah|duit|uang)/.test(m)) return 'bounty';
  if (/(flop|polyester|darkhorse|horseshoe|testnet|checkpoint|klaim)/.test(m)) return 'testnet';
  if (/(judol|situs|link|domain|ilegal|porno|togel|slot)/.test(m)) return 'judol';
  if (/^(halo|hai|hi|pagi|siang|sore|malam)\b/.test(m)) return 'greet';
  return 'chat';
}

export async function handleChat(message) {
  const intent = detectIntent(message);
  if (intent === 'greet') {
    return { intent, reply: 'Halo, aa. Aku JagaAa — jagain bounty, testnet, sama antrean judol kamu. Mau cek yang mana dulu?' };
  }
  if (intent === 'bounty') {
    if (!config.bountyEnabled) {
      return { intent, reply: 'Modul bounty lagi dimatiin, aa — jadi aku nggak cek make.fun sama sekali.' };
    }
    try {
      const { total, open, fresh } = await checkNewBounties();
      if (!fresh.length) {
        return { intent, reply: `Udah aku cek make.fun, aa — ${open} bounty lagi buka (dari ${total} total), tapi nggak ada yang baru di atas $10. Nanti aku kabarin kalau ada yang fresh.` };
      }
      const lines = fresh.slice(0, 5).map(summarizeId).join('\n');
      return { intent, reply: `Ada ${fresh.length} bounty baru di atas $10, aa:\n${lines}` };
    } catch (err) {
      return { intent, reply: `Gagal cek make.fun barusan, aa (${err.message}). Coba lagi bentar lagi ya.` };
    }
  }
  if (intent === 'testnet') {
    const s = getTestnetStatus();
    return {
      intent,
      reply:
        `Status testnet, aa:\n` +
        `• FLOP: ${s.flop.status} — ${s.flop.note}\n` +
        `• Polyester: klaim harian reset 07:00 WIB. ${s.polyester.note}\n` +
        `• DarkHorse: ${s.darkhorse.rule} ${s.darkhorse.warning}\n` +
        `Ingat: ini semua testnet, bukan uang beneran.`,
      data: s,
    };
  }
  if (intent === 'judol') {
    const urls = (message.match(/https?:\/\/[^\s]+|[a-z0-9-]+\.[a-z]{2,}(\/\S*)?/gi) || []);
    if (!urls.length) {
      const queue = await readJson('judol-queue.json', { items: [] });
      return { intent, reply: `Kirim linknya, aa — aku cek bentuk, dedupe kanonis, sama skornya. Antrean sekarang ${queue.items?.length || 0} kandidat. (Cuma GET halaman publik, legal only.)` };
    }
    const seen = new Set((await readJson('judol-queue.json', { items: [] })).items.map((i) => i.canonical));
    const results = [];
    for (const u of urls.slice(0, 5)) {
      results.push(await verifyCandidate(u, seen, fetchPageTitle));
    }
    const lines = results.map((r) => `• ${r.canonical} — ${r.verdict} (skor ${r.score}): ${r.reason}`).join('\n');
    return { intent, reply: `Hasil cek, aa:\n${lines}`, data: results };
  }
  // Free-form: LLM via the managed OpenRouter connector if attached,
  // otherwise an honest fallback — never a fake smart answer.
  const llm = await chatViaOpenRouter([
    { role: 'system', content: SYSTEM },
    { role: 'user', content: message },
  ]);
  if (llm.ok && llm.text) return { intent: 'chat', reply: llm.text };
  return {
    intent: 'chat',
    reply:
      'Aku lagi jalan tanpa otak LLM, aa (connector OpenRouter belum dipasang — lihat DEPLOY.md langkah 5). ' +
      (config.bountyEnabled
        ? 'Yang bisa aku jawab sekarang: tanya soal bounty make.fun, status testnet, atau kirim link buat dicek judol.'
        : 'Yang bisa aku jawab sekarang: status testnet, atau kirim link buat dicek judol. Modul bounty lagi mati.'),
  };
}
