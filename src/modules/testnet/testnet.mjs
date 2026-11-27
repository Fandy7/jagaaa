// Testnet Babysitter — monitor, warn, NEVER touch a wallet.
//
// Read-only by design. This module does no signing, no claiming, no
// faucet calls, no transactions. It only answers: "how long until
// something burns / snapshots / activates, and what should aa check?"
// Live chain reads (FLOP RPC, Polyester API, DarkHorse site) need the
// user's own sessions/keys and are a post-MVP step; the MVP keeps
// honest countdowns + a checklist, and says "unknown" instead of
// inventing a number.
//
// Known facts (from aa's own notes, 25–28 Nov 2026):
// - FLOP testnet: LIVE but UNSCORED. Earning starts ONLY at a future
//   publicly announced activation block — not announced yet, no
//   backfill. Wallet 5CyWN7…4D4S holds 12 FLOP. Faucet grant 10 FLOP/24h.
// - Polyester: Checkpoint 2 was Fri 27 Nov 2026 13:00 UTC (20:00 WIB).
//   Next checkpoint date not published yet. Daily claim resets 07:00 WIB.
// - DarkHorse Genesis: epochs last ~72 blocks / ~12h; unclaimed
//   Horseshoes BURN at epoch end. Mining power 110, ~25/day.
import { config } from '../../config.mjs';

export function countdownTo(iso, now = new Date()) {
  if (!iso) return { known: false };
  const target = new Date(iso);
  const ms = target - now;
  return {
    known: true,
    iso: target.toISOString(),
    ms,
    overdue: ms <= 0,
    hours: Math.floor(Math.abs(ms) / 3_600_000),
    minutes: Math.floor((Math.abs(ms) % 3_600_000) / 60_000),
  };
}

export function darkhorseStatus(now = new Date()) {
  // Without a real epoch-start timestamp we cannot know the exact
  // burn moment — say so, and give the rule instead of a fake time.
  if (!config.lastEpochStartIso) {
    return {
      chain: 'DarkHorse Genesis',
      status: 'unknown-exact-time',
      rule: 'Epoch ~12 jam; Horseshoes yang belum diklaim HANGUS di akhir epoch.',
      warning:
        'Cek genesis.dhorse.fun/mine dan klaim sebelum epoch habis — cron 11 jam cuma bisa nyoba, kalau kena dinding login X, aa yang harus klaim manual.',
      nextBurn: { known: false },
    };
  }
  const start = new Date(config.lastEpochStartIso);
  const end = new Date(start.getTime() + config.darkhorseEpochHours * 3_600_000);
  return {
    chain: 'DarkHorse Genesis',
    status: 'counting',
    rule: 'Epoch ~12 jam; Horseshoes yang belum diklaim HANGUS di akhir epoch.',
    nextBurn: countdownTo(end.toISOString(), now),
    warning:
      countdownTo(end.toISOString(), now).hours <= 1
        ? 'BURU-BURU, aa — epoch mau habis, klaim sekarang!'
        : 'Masih ada waktu, tapi jangan lupa klaim.',
  };
}

export function getTestnetStatus(now = new Date()) {
  return {
    generatedAt: now.toISOString(),
    flop: {
      chain: 'FLOP testnet',
      status: 'live-tapi-belum-dihitung',
      activationBlock: config.flopActivationBlock || null,
      note: config.flopActivationBlock
        ? `Activation block: ${config.flopActivationBlock}`
        : 'Activation block BELUM diumumkan — aktivitas sebelum itu dapat nol, tidak ada backfill. Jangan ngaku-ngaku sudah dapat cuan.',
      balanceNote: 'Wallet agent terakhir tercatat 12 FLOP (25 Nov). Saldo live cuma bisa dicek dari SubWallet / FLOPScan.',
    },
    polyester: {
      chain: 'Polyester testnet',
      status: 'live',
      dailyClaimReset: '07:00 WIB',
      nextCheckpoint: countdownTo(config.polyesterNextCheckpointIso, now),
      note: config.polyesterNextCheckpointIso
        ? 'Semua Paper Assets harus di Trading Account sebelum snapshot.'
        : 'Checkpoint 2 sudah lewat (27 Nov 20:00 WIB). Checkpoint berikutnya belum diumumkan — cek dashboard sebelum snapshot.',
      warning:
        'Ini Paper Assets saja, bukan uang beneran. Jangan panik kalau equity turun.',
    },
    darkhorse: darkhorseStatus(now),
    checklist: [
      'Klaim DarkHorse sebelum epoch habis (hangus = 0).',
      'Klaim harian Polyester setelah 07:00 WIB.',
      'Cek pengumuman activation block FLOP di @flop_labs — belum ada = belum dapat apa-apa.',
    ],
  };
}
