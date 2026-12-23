<p align="center">
  <img src="assets/banner.png" alt="bot-wa-chateverything banner" width="100%" />
</p>

# bot-wa-chateverything

Bot WhatsApp modular berbasis **TypeScript (ESM)** dengan arsitektur **MVVM + Plugin + Composition Root** dan state management **Zustand Vanilla**, dirancang ringan agar berjalan stabil di **Android Termux** maupun **PC (Windows / Linux)**.

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20.19.0-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8%20(ESM)-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Baileys](https://img.shields.io/badge/Baileys-7.0.0--rc14-25D366?logo=whatsapp&logoColor=white)](https://github.com/WhiskeySockets/Baileys)
[![Tests](https://img.shields.io/badge/Tests-333%20Passing-brightgreen)](#-pengujian)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

---

## Daftar Isi

- [Sorotan Fitur Utama](#-sorotan-fitur-utama)
- [Arsitektur Proyek](#-arsitektur-proyek)
- [Panduan Instalasi & Menjalankan Bot](#-panduan-instalasi--menjalankan-bot)
- [Konfigurasi `.env`](#-konfigurasi-env)
- [Multi-Sesi WhatsApp & Manajemen Latar Belakang](#-multi-sesi-whatsapp--manajemen-latar-belakang)
- [Tebak Gambar Berlevel & Vault Terenkripsi](#-tebak-gambar-berlevel--vault-terenkripsi)
- [Daftar Perintah Lengkap](#-daftar-perintah-lengkap)
- [Peringatan & Pemecahan Masalah](#-peringatan--pemecahan-masalah)
- [Pengujian](#-pengujian)
- [Lisensi & Atribusi](#-lisensi--atribusi)

---

## ⚡ Sorotan Fitur Utama

| Kategori | Fitur & Perintah Utama | Ringkasan |
|---|---|---|
| **Stiker & Konversi Media** | `.s` / `.stiker` / `.sticker`, `.scrop`, `.toimg`, `.som` / `.ss`, `.pack`, `.audio` / `.mp3` / `.potong` / `.trim`, `.vn`, `.exif` | Konversi gambar, video, GIF, WebM, dan WebP menjadi stiker statis/animasi 512×512 (`< 1 MB`), **sound sticker** (`< 500 KB` WebP + `< 256 KB` Ogg Opus), unduh, refresh, dan unggah sticker pack publik, ekstraksi/potong MP3, Voice Note PTT, efek audio (`bass`, `chipmunk`, `lambat`, `robot`), serta edit/inspeksi metadata pack & author. Semua proses `ffmpeg` berjalan lewat antrean `1` job pada satu waktu agar aman bagi RAM Termux. |
| **Islami & Pengingat Otomatis** | `.islam` / `.muslim` / `.islami`, `.sholat`, `.quran`, `.hadis`, `.arbain`, `.husna`, `.hijriah`, `.kiblat`, `.autosholat` | Panduan ibadah terstruktur via MyQuran API v3 tanpa API key: jadwal sholat & imsakiyah, Al-Qur’an & tafsir, hadis & Arbain Nawawi, Asmaul Husna, kalender Hijriah, arah kiblat, serta pengingat jadwal sholat otomatis grup (`.autosholat`, khusus owner dari `BOT_OWNER_JIDS` di `.env`). |
| **Game Grup & Trivia** | `.tebak`, `.petunjuk`, `.trivia`, `.amongus`, `.c4`, `.suit`, `.susunkata`, `.ttt`, `.hangman`, `.bomb`, `.guess`, `.berburu`, `.mancing`, `.tcg` | **Tebak Gambar (`.tebak`)** dengan progres grup **20 gambar per level**, *disk pre-caching* otomatis (`data/cache/tebak/`), batas waktu **5 menit** + *auto-reveal*, `.petunjuk`, `.tebak skip`, dan klasemen `.tebak top`. Ditambah `.trivia` (timer **3 menit** + *auto-reveal*) serta berbagai mini-game grup & RPG persisten. |
| **Informasi, Hiburan & Utilitas** | `.bola`, `.gempa`, `.cuaca`, `.nowcast`, `.sembako`, `.het`, `.bbm`, `.ojol`, `.ump` / `.umk`, `.kodepos`, `.libur`, `.kurs`, `.crypto`, `.ghstalk`, `.tmdb`, `.anime` / `.manga`, `.cekwaifu` / `.waifu`, `.steam` | Data publik real-time dan ber-cache: klasemen & jadwal bola ESPN, gempa & cuaca BMKG, harga pangan PIHPS/HET/BBM/ojol, UMP/UMK, kode pos, hari libur nasional, kurs valas & kripto, profil GitHub, film/serial TMDB, MyAnimeList, waifu karakter dari AniList, Steam, serta hiburan lokal (`.mandi`, `.cekiman`, `.cekmasadepan`, `.cekmental`, `.cekhoki`, `.cekkhodam`, `.cekjodoh`, `.roast`, `.pantun`, `.siapa`, `.ship`, dll.). |
| **Manajemen Grup & Multi-Sesi** | `.gc-info`, `.gc-link`, `.gc-reset`, `.gc-close`/`.gc-open`, `.gc-lock`/`.gc-unlock`, `.gc-add`/`.gc-kick`, `.gc-promote`/`.gc-demote`, `.del`, `.join`, `.ban`/`.unban`, `.mod`, `.mode`, `.welcome` | Pengelolaan grup & moderasi persisten berbasis SQLite (`data/settings.db`), antrean pesan masuk *fast-path* (terurut per chat dengan concurrency terbatas), *outbound throttle*, serta manajemen multi-akun WhatsApp melalui menu CLI interaktif atau mode headless (`--session`, `--all`). |

---

## 🏗️ Arsitektur Proyek

Proyek ini menerapkan pemisahan tanggung jawab **MVVM + Plugin + Composition Root**:

```text
bot-wa-chateverything/
└── src/
    ├── config/       # Pembacaan .env & konstanta konfigurasi (properti rahasia non-enumerable)
    ├── core/         # Composition Root (container.ts) & CommandRegistry dengan strict DI
    ├── data/         # Dataset statis (pertanyaan trivia & matcher jawaban)
    ├── models/       # Service bisnis, repository, adapter koneksi Baileys, vault & konversi FFmpeg
    ├── plugins/      # Plugin command modular dengan hot-reload & guard (groupOnly, ownerOnly, cooldown)
    ├── stores/       # Zustand Vanilla store & persistensi JSON/SQLite
    ├── types/        # Deklarasi tipe tambahan
    ├── utils/        # Logger sanitasi, FastPathQueue, HttpJsonCache, OutboundThrottle, MediaQueue, helper
    ├── viewmodels/   # Logika fitur, validasi, formatting, & CommandRouter (tanpa impor Baileys)
    ├── views/        # WhatsAppView (pengiriman socket & quoted cache), CliMenuView, banner & SessionRuntime
    └── main.ts       # Bootstrap startup, cek FFmpeg, migrasi sesi, CLI menu / mode non-interaktif
```

**Prinsip Utama Desain:**
- **Strict Dependency Injection di [`src/core/container.ts`](./src/core/container.ts):** Seluruh store, repository, service, dan ViewModel dirangkai lewat `createBotContainer()` tanpa mengandalkan singleton tersembunyi di constructor `CommandRouter`.
- **Isolasi Baileys:** Impor `@whiskeysockets/baileys` hanya berada pada layer koneksi/view/media transport (`whatsapp-connection.ts`, `whatsapp.view.ts`, `message-extractor.ts`, `sound-sticker.service.ts`), tidak pernah masuk ke `viewmodels/`, `stores/`, `plugins/`, atau `core/`.
- **Hemat RAM untuk Multi-Sesi di Termux:** `TebakRepository` (vault soal + LRU image cache) dan `HttpJsonCache` dibagikan lintas sesi di `createBotContainer()`, sementara `MediaQueue` membatasi eksekusi `ffmpeg` menjadi `1` proses aktif di seluruh sesi.

---

## 🚀 Panduan Instalasi & Menjalankan Bot

### Prasyarat
- **Node.js** `>= 20.19.0`
- **FFmpeg** dengan encoder `libwebp`, `libopus`, `libmp3lame`, serta `ffprobe`
- **Git**

### 1. Instalasi di Windows / Linux (PC)

1. Pastikan `ffmpeg`, `ffprobe`, dan `git` sudah terpasang di `PATH` sistem.
2. Clone repositori dan pasang dependensi:
   ```bash
   git clone <URL_REPO_GITHUB_ANDA> bot-wa-chateverything
   cd bot-wa-chateverything
   npm install
   ```
3. Salin template konfigurasi lalu edit sesuai kebutuhan:
   ```bash
   cp .env.example .env
   ```
   *(Di Windows PowerShell, gunakan `Copy-Item .env.example .env`)*
4. Jalankan bot:
   ```bash
   npm start
   ```
   Untuk pengembangan dengan auto-reload:
   ```bash
   npm run dev
   ```

### 2. Instalasi di Android (Termux)

Gunakan skrip otomatis [`setup-termux.sh`](./setup-termux.sh):

```bash
git clone <URL_REPO_GITHUB_ANDA> bot-wa-chateverything
cd bot-wa-chateverything
bash setup-termux.sh
```

Skrip `setup-termux.sh` akan menjalankan:
1. `pkg update && pkg upgrade -y`
2. `pkg install nodejs-lts git ffmpeg libwebp python make clang pkg-config -y`
3. `npm install` serta menyetujui & membangun binding native `sqlite3` untuk Android/Termux
4. Menyalin `.env.example` ke `.env` jika `.env` belum ada

Edit `.env` (`nano .env`), isi `BOT_PHONE_NUMBER` dan `BOT_OWNER_JIDS`, lalu jalankan:
```bash
npm start
```

> [!NOTE]
> Jika muncul error `Could not locate the bindings file` pada `sqlite3` di Termux, jangan menyalin `node_modules` dari PC. Bangun ulang langsung di Termux:
> ```bash
> pkg install python make clang pkg-config -y
> npm install-scripts approve sqlite3
> npm rebuild sqlite3
> node -e "require('sqlite3'); console.log('sqlite3 siap')"
> ```

---

## ⚙️ Konfigurasi `.env`

Seluruh variabel tersedia di [`.env.example`](./.env.example). Variabel penting yang perlu diperhatikan:

| Variabel | Default | Keterangan |
|---|---|---|
| `BOT_PHONE_NUMBER` | `6281234567890` | Nomor WhatsApp bot untuk pairing code (kode negara tanpa `+`/spasi) |
| `BOT_PREFIX` | `.` | Awalan perintah bot |
| `BOT_OWNER_JIDS` | *(kosong)* | Daftar JID owner dipisah koma (mis. `6281234567890@s.whatsapp.net`) untuk akses owner seperti `.mod`, `.mode`, `.join`, `.autosholat` |
| `ALLOWED_CHATS` | *(kosong)* | Daftar JID chat/grup yang diizinkan (kosong = semua chat diizinkan). Gunakan `.id` untuk melihat ID chat |
| `SETTINGS_DB_PATH` | `data/settings.db` | Lokasi database SQLite persisten (`ban`, `mod`, `mode`, `welcome`) |
| `PAIRING_TIMEOUT_SEC` | `180` | Batas waktu menunggu konfirmasi pairing code (detik) |
| `MAX_IMAGE_SIZE_MB` | `10` | Batas ukuran gambar masuk (MB) |
| `MAX_VIDEO_SIZE_MB` | `15` | Batas ukuran video/GIF masuk (MB) |
| `MAX_AUDIO_SIZE_MB` | `10` | Batas ukuran audio masuk (MB) |
| `MAX_STICKER_VIDEO_DURATION_SEC` | `10` | Durasi maksimal video/GIF untuk stiker animasi (detik) |
| `STICKER_PACK_NAME` / `STICKER_AUTHOR_NAME` | `Bot Stiker Termux` / `Antigravity` | Metadata default pack & pembuat stiker |
| `TRIVIA_TIMEOUT_SEC` | `180` | Batas waktu menjawab `.trivia` (detik; default 3 menit) |
| `TEBAK_VAULT_FILE` | `data/pkg.dat` | Path file vault soal Tebak Gambar terenkripsi |
| `TEBAK_VAULT_PASSWORD` | *(kosong)* | Password pembuka vault soal Tebak Gambar |
| `TEBAK_IMAGE_URL_TEMPLATE` | `https://<akun>.github.io/<repo>/level/{level}/{file}.webp` | Template URL gambar soal (wajib diawali `https://` dan memuat `{file}`) |
| `TEBAK_IMAGE_CACHE_MB` | `50` | Batas cache gambar `.tebak` (RAM LRU & cache disk `data/cache/tebak/`) |
| `TEBAK_ANSWER_WINDOW_SEC` | `300` | Batas waktu menjawab soal `.tebak` (detik; default 5 menit) |
| `SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_HOK_BUCKET` | *(kosong)* | Konfigurasi Supabase Storage untuk `.cekmbg` dan `.pack`; bucket `.pack` adalah `assets-stickers` |
| `SUPABASE_SERVICE_ROLE_KEY` | *(kosong)* | Kunci rahasia untuk `.pack refresh` dan `.pack upload`; jangan dibagikan atau dicatat di log |
| `SUPABASE_HOK_PREFIX` | `heroes` | Prefix folder hero di dalam bucket `.cekmbg` |
| `MAL_CLIENT_ID`, `APITCG_API_KEY`, `TMDB_API_KEY` | *(kosong)* | API key opsional untuk MyAnimeList, API TCG, dan TMDB |

---

## 👥 Multi-Sesi WhatsApp & Manajemen Latar Belakang

Saat `npm start` dijalankan secara interaktif, CLI menampilkan menu bernomor:
1. **Hubungkan perangkat WhatsApp baru** (pairing code 8 digit).
2. **Sesi tersimpan** — jalankan ulang (`<nomor>`), hentikan sesi aktif tanpa menghapus data (`x<nomor>`), atau hapus permanen (`h<nomor>`).
3. **Keluar** — menutup seluruh socket dan container dengan rapi.

Setiap sesi disimpan di `auth/<id>/` (`creds.json` + `meta.json`). Sesi single-session lama di root `auth/creds.json` akan otomatis dimigrasikan ke `auth/default/` saat pertama kali dijalankan.

**Mode Non-Interaktif (PM2 / Script / Headless):**
```bash
# Jalankan satu sesi tertentu
npm start -- --session default

# Jalankan semua sesi tersimpan sekaligus
npm start -- --all
# atau
npm run start:all
```

**Menjaga Bot Tetap Hidup di Termux:**
- Jalankan `termux-wake-lock` dan nonaktifkan optimasi baterai Android untuk aplikasi Termux.
- Gunakan `pm2` atau `tmux`:
  ```bash
  npm install -g pm2
  pm2 start "npm run start:all" --name bot-wa
  pm2 logs bot-wa
  ```

---

## 🖼️ Tebak Gambar Berlevel & Vault Terenkripsi

Fitur `.tebak` membaca soal dari file vault AES-256-GCM ([`data/pkg.dat`](./data/pkg.dat)), mengunduh gambar dari URL statis yang dikonfigurasi pada `TEBAK_IMAGE_URL_TEMPLATE`, dan melakukan pre-cache ke `data/cache/tebak/level-<n>/`.

Taruh file JSON mentah di folder `secrets/` (sudah diabaikan oleh `.gitignore`), lalu kelola vault lewat CLI bawaan:
```bash
# Enkripsi secrets/tebak.json menjadi data/pkg.dat (password diminta tersembunyi)
npm run vault -- encrypt secrets/tebak.json

# Periksa password dan jumlah soal valid
npm run vault -- check data/pkg.dat

# Dekripsi kembali ke secrets/tebak.json
npm run vault -- decrypt data/pkg.dat
```

---

## 📖 Daftar Perintah Lengkap

Gunakan `.menu` di WhatsApp untuk melihat daftar kategori, `.menu all` untuk semua command, atau `.menu alldetail` untuk ringkasan lengkap.

<details>
<summary><strong>1. Stiker, Audio & Utilitas Bot</strong></summary>

| Perintah | Deskripsi |
|---|---|
| `.s` / `.stiker` / `.sticker` | Ubah gambar/video/GIF/WebM/WebP jadi stiker (opsional: `.s Pack \| Author` atau waktu mulai) |
| `.scrop` / `.stikercrop` | Sama seperti `.s`, dengan crop penuh 1:1 |
| `.toimg` / `.img` | Ubah stiker statis menjadi gambar PNG |
| `.exif` | Lihat metadata pack, author, dan emoji dari stiker yang dibalas |
| `.som` / `.ss` / `.soundsticker` | Ubah video/GIF/WebM menjadi stiker bersuara (otomatis fallback ke stiker biasa jika tanpa audio) |
| `.pack` / `.pack list` | Lihat daftar pack publik dan contoh perintah berdasarkan slug |
| `.pack <slug>` | Kirim seluruh isi sticker/sound sticker pack berdasarkan slug |
| `.pack refresh` | Ambil ulang daftar folder dan manifest dari Supabase Storage (owner/admin grup) |
| `.pack upload <slug>` | Lampirkan atau reply stiker WebP atau video/GIF; owner/admin grup dapat menambahkannya ke pack. Sound sticker dibatasi WebP ≤ 500.000 byte dan Ogg ≤ 256.000 byte |
| `.audio` / `.mp3` / `.potong` / `.trim` | Ekstrak MP3 atau potong audio (`<mulai> <durasi>` dan efek opsional) |
| `.vn` / `.voicenote` / `.ptt` | Konversi audio/video ke Voice Note PTT (`bass`, `chipmunk`, `lambat`, `robot`) |
| `.menu` / `.help` / `.bantuan` | Tampilkan kategori fitur, semua command (`.menu all`), atau detail lengkap (`.menu alldetail`) |
| `.status` | Cek uptime, pemakaian RAM, status antrean FFmpeg, dan sesi aktif |
| `.id` | Tampilkan JID chat saat ini untuk konfigurasi `ALLOWED_CHATS` |

</details>

<details>
<summary><strong>2. Islami & Ibadah (MyQuran API v3)</strong></summary>

| Perintah | Deskripsi |
|---|---|
| `.islam` / `.muslim` / `.islami` | Buka panduan terstruktur seluruh fitur Islami |
| `.sholat` / `.jadwalsholat` / `.imsak` | Jadwal sholat kabupaten/kota & zona waktu (`wib`/`wita`/`wit`) |
| `.autosholat` / `.autoadzan` | Pengingat sholat otomatis di grup (`on`, `status`, `test`, `off`, `list`; khusus owner) |
| `.quran` / `.alquran` / `.ayat` / `.surat` / `.surah` | Baca ayat Al-Qur’an, terjemahan, tafsir, & pencarian |
| `.hadis` / `.hadits` | Cari hadis dan tampilkan teks lengkapnya |
| `.arbain` | Baca kumpulan Hadis Arbain Nawawi |
| `.husna` / `.asmaulhusna` | Lihat Asmaul Husna beserta maknanya |
| `.hijriah` / `.kalender` / `.hijri` | Lihat atau konversi tanggal kalender Hijriah |
| `.kiblat` / `.qibla` | Cek arah kiblat berdasarkan kota atau koordinat |

</details>

<details>
<summary><strong>3. Game Grup, Trivia & RPG</strong></summary>

| Perintah | Deskripsi |
|---|---|
| `.tebak` | Menu & progres Tebak Gambar grup (`mulai`, `level [n]`, `skip`, `nyerah`/`stop`, `reset [all]`, `status`, `top`) |
| `.petunjuk` / `.tebak hint` | Tampilkan petunjuk kata (maksimal 2 kali per soal) |
| `.trivia` | Trivia acak berbatas 3 menit dengan auto-reveal (`.trivia stop` / `.trivia nyerah` untuk berhenti) |
| `.amongus` / `.au` / `.impostor` | Deduksi sosial grup (`ikut`, `mulai`, `.vote`, `.tuduh`) |
| `.c4` / `.connect4` / `.empatsebaris` | Duel Connect 4 grup (kolom `1–7` langsung di chat atau `.c4 menyerah`) |
| `.suit` / `.rps` / `.janken` | Duel Batu-Gunting-Kertas lewat pilihan rahasia via DM |
| `.susunkata` / `.acakata` | Tebak susunan kata grup berbatas 60 detik |
| `.ttt` / `.tictactoe` | Tic-Tac-Toe 3×3 di chat |
| `.hangman` / `.guess` / `.tebak-huruf` | Tebak kata Hangman per huruf |
| `.bomb` / `.bom` | Permainan tebak kotak aman 3×3 tanpa mengenai bom |
| `.berburu` | Mini-RPG persisten (`.berburu profil`, `heal`, `upgrade`, `.duel`, `.topberburu`) |
| `.mancing` | Mini-game memancing (`.mancing tas`, `upgrade`, `.topmancing`, `.tasikan`) |
| `.tcg` / `.card` / `.kartu` | Cari kartu, set, detail, dan riwayat harga TCGplayer (`APITCG_API_KEY`) |

</details>

<details>
<summary><strong>4. Informasi Publik, Keuangan, Hiburan & Manajemen Grup</strong></summary>

| Perintah | Deskripsi |
|---|---|
| `.bola` / `.klasemen` / `.jadwalbola` / `.skorbola` | Info sepak bola ESPN Soccer (WIB) |
| `.bmkg` / `.gempa` / `.infogempa` / `.cuaca` / `.prakiraancuaca` / `.nowcast` / `.peringatancuaca` | Info gempa terkini/dirasakan, prakiraan cuaca 3 hari, dan peringatan dini BMKG |
| `.sembako` / `.pangan` / `.hargapangan` / `.het` / `.bbm` / `.ojol` / `.tarifojol` | Harga pangan PIHPS, HET beras/LPG, harga BBM subsidi, dan tarif ojol |
| `.ump` / `.umk` / `.umr` / `.upah` | Daftar & riwayat UMP provinsi serta UMK kabupaten/kota |
| `.kodepos` / `.pos` / `.postal` / `.cekkodepos` | Pencarian kode pos & daftar wilayah Indonesia |
| `.libur` / `.harilibur` / `.tanggalmerah` / `.cuti` | Kalender libur nasional, cuti bersama, dan hari peringatan |
| `.kurs` / `.valas` & `.crypto` / `.koin` / `.coin` | Kurs referensi pasar dan harga/konversi aset kripto |
| `.ghstalk` / `.stalkgithub` / `.githubstalk` / `.cekgh` | Profil publik GitHub |
| `.tmdb` / `.film` / `.movie` / `.series` | Pencarian film, serial, aktor, trending, & jadwal tayang (`TMDB_API_KEY`) |
| `.anime` / `.mal` / `.animeinfo` / `.animedetail` / `.topanime` / `.seasonal` / `.manga` / `.mangainfo` / `.mangadetail` / `.topmanga` | Katalog, detail, & ranking MyAnimeList (`MAL_CLIENT_ID`) |
| `.cekwaifu` / `.waifu` | Cek kecocokan waifu karakter dari AniList, dapat memakai nama, mention, atau reply |
| `.cekmbg` | Kartu detail hero HOK perempuan acak dari Supabase Storage dengan metadata lokal; sinkronkan metadata manual di PC memakai `npm run sync:hok-meta` |
| `.steam` | Info, harga, dan diskon Steam Indonesia |
| `.mandi`, `.cekgila` / `.gila`, `.cekkhodam`, `.cekjodoh`, `.cekbucin`, `.ceksultan`, `.ceksabar`, `.cekiman`, `.cekmasadepan` / `.cekkaya`, `.cekmental` / `.cekstress`, `.cekhoki`, `.apakah`, `.kapan`, `.hilih`, `.mock` / `.spongebob`, `.roast`, `.gombal`, `.pantun` | Kumpulan perintah hiburan ringan |
| `.siapa <pertanyaan>` / `.ship` | Pilih anggota grup atau pasangkan dua anggota secara acak (khusus grup) |
| `.groupinfo` / `.gc-info`, `.getlink` / `.gc-link` / `.grouplink`, `.resetlink` / `.gc-reset`, `.close` / `.gc-close` / `.groupclose`, `.open` / `.gc-open` / `.groupopen`, `.lock` / `.gc-lock`, `.unlock` / `.gc-unlock`, `.setdesc` / `.gc-desc`, `.setname` / `.gc-rename`, `.add` / `.gc-add`, `.kick` / `.gc-kick` / `.tendang`, `.promote` / `.gc-promote`, `.demote` / `.gc-demote`, `.delete` / `.del`, `.join` | Manajemen grup WhatsApp (admin grup + bot admin; `.join` khusus owner lewat DM) |
| `.ban` / `.unban`, `.mod`, `.mode`, `.welcome` | Moderasi pengguna, mode akses bot (`public`/`private`/`self`), dan sapaan grup |

</details>

---

## ⚠️ Peringatan & Pemecahan Masalah

> [!WARNING]
> - **Stiker Bersuara (`.som` / `.ss`):** Menggunakan struktur protobuf `FutureProofMessage` (field 134) hasil rekayasa balik. Fitur dapat berhenti bekerja bila WhatsApp memperbarui klien/protokolnya, dan penggunaan pustaka tidak resmi tetap memiliki risiko pembatasan akun.
> - **Anti-Spam & Multi-Sesi:** Bot sudah dilengkapi *outbound throttle*, *typing indicator*, *fast-path queue*, serta jitter reconnect, namun tidak menjamin bebas banned bila dipakai untuk spam atau menjalankan dua sesi dengan nomor yang sama bersamaan.

- **Cek encoder FFmpeg:** Jalankan `ffmpeg -encoders | grep -E 'libwebp|libopus|libmp3lame'`. Bot memverifikasi encoder ini saat startup dan berhenti dengan pesan jelas jika ada yang kurang.
- **TypeScript di Termux:** Proyek mengunci `typescript` versi `5.8.3` (bukan 7.x native) agar `npm run typecheck` tetap berjalan lancar di Android ARM64 maupun PC.
- **Plugin Hot-Reload (`src/plugins/`):** Perubahan file `.plugin.ts` otomatis dimuat ulang saat bot berjalan (~150 ms debounce). Hanya pasang plugin dari sumber tepercaya karena plugin berjalan dengan akses penuh proses Node.js.

---

## 🧪 Pengujian

```bash
# Verifikasi seluruh tipe TypeScript
npm run typecheck

# Jalankan seluruh rangkaian unit test (333 test)
npm test
```

---

## 📄 Lisensi & Atribusi

Proyek ini dirilis di bawah lisensi **MIT** — lihat berkas [`LICENSE`](./LICENSE) untuk teks lengkapnya.

### Catatan Lisensi Pihak Ketiga & Atribusi
- Dependensi pihak ketiga tunduk pada lisensinya masing-masing, antara lain:
  - [`@whiskeysockets/baileys`](https://github.com/WhiskeySockets/Baileys) — **MIT**
  - `libsignal` — **GPL-3.0**
  - [`node-webpmux`](https://github.com/ApeironTsuki/node-webpmux) — **LGPL-3.0-or-later**
- Fitur stiker bersuara diadaptasi dari [coelhobugado/whatsapp-figurinhas-com-som](https://github.com/coelhobugado/whatsapp-figurinhas-com-som) (MIT).
- Konsep mini-game klasik (Tic-Tac-Toe, Hangman, Bomb, Trivia), persistensi SQLite, dan fitur utilitas grup/stiker terinspirasi secara implementasi ulang dari proyek open-source [CodeWithTayyab96/Optimus-Bot](https://github.com/CodeWithTayyab96/Optimus-Bot) (ISC), [FantoX/Atlas-MD](https://github.com/FantoX/Atlas-MD) (MIT), dan [ShirokamiRyzen/Ryzumi-WABot-V2](https://github.com/ShirokamiRyzen/Ryzumi-WABot-V2) (MIT), tanpa menyertakan aset visual repo sumber.
