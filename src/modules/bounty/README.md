# Modul Bounty — TERPISAH

Modul ini **hanya** urusan make.fun, dan **tidak campur** dengan modul lain.

- File: `bounty.mjs` saja. Tidak import `testnet.mjs` atau `judol.mjs`, tidak baca data mereka.
- Data sendiri: `data/seen-bounties.json` saja. Tidak menyentuh `data/judol-queue.json`.
- API sendiri: `GET /api/bounties`, `POST /api/bounties/refresh`.
- Bisa dimatikan total tanpa mengganggu modul lain: set `BOUNTY_ENABLED=false` di env. Kalau mati, `/api/bounties` jawab `disabled: true` dan chat tidak akan bahas bounty.
- Bisa dicopot total: hapus folder ini + hapus import-nya di `server.mjs` dan `chat.mjs`, server tetap jalan untuk testnet + judol.
