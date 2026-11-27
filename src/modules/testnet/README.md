# Modul Testnet — TERPISAH

Modul ini **hanya** urusan testnet (FLOP / Polyester / DarkHorse), read-only.

- File: `testnet.mjs` saja. Tidak import modul bounty atau judol.
- Tidak pegang wallet, tidak signing, tidak klaim, tidak baca data bounty/judol.
- API sendiri: `GET /api/testnet`.
