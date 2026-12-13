import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMenuMessages } from './menu.catalog.js';

test('default menu lists features without command details', () => {
  const result = buildMenuMessages(undefined, '.', [
    'ff', 'freefire', 'cekff', 'mandi', 'cekgila', 'mancing', 'amongus',
    'sembako', 'het', 'bbm', 'ojol', 'plat', 'paspor', 'kbli',
    'c4', 'connect4', 'suit', 'rps', 'berburu', 'adventure',
    'cekkhodam', 'khodam', 'jodoh', 'cekjodoh', 'cekbucin',
    'ceksultan', 'ceksabar', 'apakah', 'kapan',
    'hilih', 'mock', 'spongebob', 'roast', 'gombal', 'pantun', 'siapa',
    'susunkata', 'acakata',
    'bola', 'klasemen', 'jadwalbola', 'skorbola',
  ]);

  assert.ok(result);
  assert.equal(result.messages.length, 1);
  assert.match(result.messages[0]!, /Stiker dan media/);
  assert.match(result.messages[0]!, /Game dan trivia/);
  assert.match(result.messages[0]!, /Hiburan & Fun/);
  assert.match(result.messages[0]!, /Layanan Publik & Wilayah/);
  assert.doesNotMatch(result.messages[0]!, /\.s\b|Ubah gambar/i);
  assert.doesNotMatch(result.messages[0]!, /Free Fire|freefire/i);
});

test('all menu lists registered commands without summaries', () => {
  const result = buildMenuMessages('all', '.', [
    'anime',
    'mandi',
    'cekgila',
    'gila',
    'cekkhodam',
    'khodam',
    'jodoh',
    'cekjodoh',
    'cekbucin',
    'ceksultan',
    'ceksabar',
    'apakah',
    'kapan',
    'hilih',
    'mock',
    'spongebob',
    'roast',
    'gombal',
    'pantun',
    'siapa',
    'susunkata',
    'acakata',
    'bola',
    'klasemen',
    'jadwalbola',
    'skorbola',
    'mancing',
    'pancing',
    'fishing',
    'topmancing',
    'tasikan',
    'amongus',
    'au',
    'impostor',
    'vote',
    'tuduh',
    'kurs',
    'valas',
    'crypto',
    'koin',
    'coin',
    'steam',
    'tcg',
    'card',
    'kartu',
    'tmdb',
    'film',
    'movie',
    'series',
    'islam',
    'sholat',
    'quran',
    'hadis',
    'arbain',
    'husna',
    'hijriah',
    'kiblat',
    'autosholat',
    'autoadzan',
    'libur',
    'harilibur',
    'tanggalmerah',
    'cuti',
    'bmkg',
    'gempa',
    'infogempa',
    'cuaca',
    'prakiraancuaca',
    'nowcast',
    'peringatancuaca',
    'kodepos',
    'pos',
    'postal',
    'cekkodepos',
    'ump',
    'umk',
    'umr',
    'upah',
    'sembako',
    'pangan',
    'hargapangan',
    'het',
    'bbm',
    'ojol',
    'tarifojol',
    'plat',
    'cekplat',
    'nopol',
    'paspor',
    'imigrasi',
    'visa',
    'kbli',
    'c4',
    'connect4',
    'empatsebaris',
    'suit',
    'rps',
    'janken',
    'berburu',
    'adventure',
    'hunt',
    'duel',
    'topberburu',
    'ff',
    'freefire',
    'cekff',
    'custom-plugin-command',
  ]);

  assert.ok(result);
  assert.equal(result.messages.length, 1);
  assert.match(result.messages[0]!, /\.s\b/);
  assert.match(result.messages[0]!, /\.anime\b/);
  assert.match(result.messages[0]!, /\.mandi\b/);
  assert.match(result.messages[0]!, /\.cekgila\b/);
  assert.match(result.messages[0]!, /\.gila\b/);
  assert.match(result.messages[0]!, /\.cekkhodam\b/);
  assert.match(result.messages[0]!, /\.khodam\b/);
  assert.match(result.messages[0]!, /\.jodoh\b/);
  assert.match(result.messages[0]!, /\.cekjodoh\b/);
  assert.match(result.messages[0]!, /\.cekbucin\b/);
  assert.match(result.messages[0]!, /\.ceksultan\b/);
  assert.match(result.messages[0]!, /\.ceksabar\b/);
  assert.match(result.messages[0]!, /\.apakah\b/);
  assert.match(result.messages[0]!, /\.kapan\b/);
  assert.match(result.messages[0]!, /\.hilih\b/);
  assert.match(result.messages[0]!, /\.mock\b/);
  assert.match(result.messages[0]!, /\.spongebob\b/);
  assert.match(result.messages[0]!, /\.roast\b/);
  assert.match(result.messages[0]!, /\.gombal\b/);
  assert.match(result.messages[0]!, /\.pantun\b/);
  assert.match(result.messages[0]!, /\.siapa\b/);
  assert.match(result.messages[0]!, /\.susunkata\b/);
  assert.match(result.messages[0]!, /\.acakata\b/);
  assert.match(result.messages[0]!, /\.bola\b/);
  assert.match(result.messages[0]!, /\.klasemen\b/);
  assert.match(result.messages[0]!, /\.jadwalbola\b/);
  assert.match(result.messages[0]!, /\.skorbola\b/);
  assert.match(result.messages[0]!, /\.mancing\b/);
  assert.match(result.messages[0]!, /\.pancing\b/);
  assert.match(result.messages[0]!, /\.fishing\b/);
  assert.match(result.messages[0]!, /\.topmancing\b/);
  assert.match(result.messages[0]!, /\.tasikan\b/);
  assert.match(result.messages[0]!, /\.amongus\b/);
  assert.match(result.messages[0]!, /\.au\b/);
  assert.match(result.messages[0]!, /\.impostor\b/);
  assert.match(result.messages[0]!, /\.vote\b/);
  assert.match(result.messages[0]!, /\.tuduh\b/);
  assert.match(result.messages[0]!, /\.kurs\b/);
  assert.match(result.messages[0]!, /\.valas\b/);
  assert.match(result.messages[0]!, /\.crypto\b/);
  assert.match(result.messages[0]!, /\.koin\b/);
  assert.match(result.messages[0]!, /\.coin\b/);
  assert.match(result.messages[0]!, /\.steam\b/);
  assert.match(result.messages[0]!, /\.tcg\b/);
  assert.match(result.messages[0]!, /\.card\b/);
  assert.match(result.messages[0]!, /\.kartu\b/);
  assert.match(result.messages[0]!, /\.tmdb\b/);
  assert.match(result.messages[0]!, /\.film\b/);
  assert.match(result.messages[0]!, /\.movie\b/);
  assert.match(result.messages[0]!, /\.series\b/);
  assert.match(result.messages[0]!, /\.islam\b/);
  assert.match(result.messages[0]!, /\.sholat\b/);
  assert.match(result.messages[0]!, /\.quran\b/);
  assert.match(result.messages[0]!, /\.hadis\b/);
  assert.match(result.messages[0]!, /\.arbain\b/);
  assert.match(result.messages[0]!, /\.husna\b/);
  assert.match(result.messages[0]!, /\.hijriah\b/);
  assert.match(result.messages[0]!, /\.kiblat\b/);
  assert.match(result.messages[0]!, /\.autosholat\b/);
  assert.match(result.messages[0]!, /\.autoadzan\b/);
  assert.match(result.messages[0]!, /\.libur\b/);
  assert.match(result.messages[0]!, /\.harilibur\b/);
  assert.match(result.messages[0]!, /\.tanggalmerah\b/);
  assert.match(result.messages[0]!, /\.cuti\b/);
  assert.match(result.messages[0]!, /\.bmkg\b/);
  assert.match(result.messages[0]!, /\.gempa\b/);
  assert.match(result.messages[0]!, /\.infogempa\b/);
  assert.match(result.messages[0]!, /\.cuaca\b/);
  assert.match(result.messages[0]!, /\.prakiraancuaca\b/);
  assert.match(result.messages[0]!, /\.nowcast\b/);
  assert.match(result.messages[0]!, /\.peringatancuaca\b/);
  assert.match(result.messages[0]!, /\.kodepos\b/);
  assert.match(result.messages[0]!, /\.pos\b/);
  assert.match(result.messages[0]!, /\.postal\b/);
  assert.match(result.messages[0]!, /\.cekkodepos\b/);
  assert.match(result.messages[0]!, /\.ump\b/);
  assert.match(result.messages[0]!, /\.umk\b/);
  assert.match(result.messages[0]!, /\.umr\b/);
  assert.match(result.messages[0]!, /\.upah\b/);
  assert.match(result.messages[0]!, /\.sembako\b/);
  assert.match(result.messages[0]!, /\.het\b/);
  assert.match(result.messages[0]!, /\.bbm\b/);
  assert.match(result.messages[0]!, /\.ojol\b/);
  assert.match(result.messages[0]!, /\.plat\b/);
  assert.match(result.messages[0]!, /\.paspor\b/);
  assert.match(result.messages[0]!, /\.kbli\b/);
  assert.match(result.messages[0]!, /\.c4\b/);
  assert.match(result.messages[0]!, /\.connect4\b/);
  assert.match(result.messages[0]!, /\.empatsebaris\b/);
  assert.match(result.messages[0]!, /\.suit\b/);
  assert.match(result.messages[0]!, /\.rps\b/);
  assert.match(result.messages[0]!, /\.janken\b/);
  assert.match(result.messages[0]!, /\.berburu\b/);
  assert.match(result.messages[0]!, /\.adventure\b/);
  assert.match(result.messages[0]!, /\.hunt\b/);
  assert.match(result.messages[0]!, /\.duel\b/);
  assert.match(result.messages[0]!, /\.topberburu\b/);
  assert.doesNotMatch(result.messages[0]!, /\.ff\b|\.freefire\b|\.cekff\b/i);
  assert.match(result.messages[0]!, /\.custom-plugin-command\b/);
  assert.doesNotMatch(result.messages[0]!, /Ubah gambar|Tampilkan ranking/);
});

test('detailed menu includes summaries and splits output into multiple messages', () => {
  const result = buildMenuMessages('alldetail', '.', [
    'anime',
    'mandi',
    'cekgila',
    'gila',
    'cekkhodam',
    'khodam',
    'jodoh',
    'cekjodoh',
    'cekbucin',
    'ceksultan',
    'ceksabar',
    'apakah',
    'kapan',
    'hilih',
    'mock',
    'spongebob',
    'roast',
    'gombal',
    'pantun',
    'siapa',
    'susunkata',
    'acakata',
    'bola',
    'klasemen',
    'jadwalbola',
    'skorbola',
    'mancing',
    'pancing',
    'fishing',
    'topmancing',
    'tasikan',
    'amongus',
    'au',
    'impostor',
    'vote',
    'tuduh',
    'kurs',
    'crypto',
    'steam',
    'tcg',
    'tmdb',
    'islam',
    'autosholat',
    'libur',
    'bmkg',
    'kodepos',
    'ump',
    'umk',
    'sembako',
    'pangan',
    'hargapangan',
    'het',
    'bbm',
    'ojol',
    'tarifojol',
    'plat',
    'cekplat',
    'nopol',
    'paspor',
    'imigrasi',
    'visa',
    'kbli',
    'c4',
    'connect4',
    'empatsebaris',
    'suit',
    'rps',
    'janken',
    'berburu',
    'adventure',
    'hunt',
    'duel',
    'topberburu',
    'ff',
    'freefire',
    'cekff',
  ]);

  assert.ok(result);
  assert.ok(result.messages.length > 1);
  assert.match(result.messages[0]!, /Semua command dan ringkasan \(1\//);
  assert.ok(result.messages.some((message) => /\.anime\b/.test(message)));
  assert.ok(result.messages.some((message) => /Cari anime/.test(message)));
  assert.ok(result.messages.some((message) =>
    /Kirim pesan lucu soal mandi \(balas atau sebut seseorang untuk menandai\)/.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cek persentase kegilaan diri sendiri atau orang lain.*\(\.cekgila @tag, \.cekgila \(reply pesan\), \.cekgila Budi\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cek khodam, kecocokan dua orang, kadar bucin\/sultan\/sabar, atau tanya Kerang Ajaib.*\(\.cekkhodam @tag, \.jodoh Budi & Siti, \.cekbucin, \.ceksultan, \.ceksabar, \.apakah besok hujan\?, \.kapan gajian\?\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /gaya hilih \(\.hilih aku suka kamu, balas pesan dengan \.hilih\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /huruf kapital-kecil selang-seling \(\.mock aku suka kamu, \.spongebob\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /roast tongkrongan ringan/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /gombalan receh/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /pantun komedi empat baris/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /peserta grup secara acak.*\.siapa yang paling beban pas mabar/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /game tebak susunan huruf 60 detik.*\.susunkata jawaban.*\.acakata nyerah/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Main Mancing Mania: tangkap ikan, kumpulkan koin, upgrade joran, lihat tas dan papan peringkat.*\(\.mancing, \.mancing tas, \.mancing upgrade, \.topmancing\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Main Among Us grup dengan peran rahasia, petunjuk, dan voting tersangka.*\(\.amongus, ikut, \.amongus mulai, \.amongus vote, \.vote 2\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /simulasi konversi Rupiah \(\.kurs USD 100\)/.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /cek harga kripto atau konversi aset \(\.crypto, \.crypto ETH, \.crypto 1 btc eth\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cari game, cek detail AppID, atau lihat diskon Steam Indonesia \(\.steam Dota 2, \.steam 730, \.steam diskon\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cari kartu, cek detail dan riwayat harga, daftar set atau TCG \(\.tcg one-piece luffy, \.tcg detail 253325, \.tcg sets pokemon, \.tcg list\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cari film, serial, aktor, trending, dan rekomendasi \(\.tmdb Oppenheimer, \.tmdb movie 872585, \.tmdb trending, \.tmdb bioskop\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Jadwal sholat, pengingat otomatis grup.*\(\.autosholat on Kudus, \.islam, \.sholat Kudus, \.quran 2:255/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cek libur nasional dan cuti bersama.*\(\.libur, \.libur 2026, \.libur desember, \.libur 2026-12-25, \.libur cari idul fitri\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cek gempa terbaru dan peta guncangan.*\(\.gempa, \.gempa dirasakan, \.cuaca Kudus, \.nowcast\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cari kode pos berdasarkan kode atau nama wilayah.*\(\.kodepos 10110, \.kodepos Kalirejo, Kudus, \.kodepos provinsi\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cek daftar dan riwayat upah minimum provinsi.*\(\.ump Jawa Tengah, \.ump semua, \.ump riwayat DKI Jakarta, \.umk Kota Bandung\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cek harga pangan per komoditas\/provinsi, HET beras dan LPG, harga BBM subsidi, serta batas tarif ojek online.*\(\.sembako beras jateng, \.het wilayah, \.bbm pertalite, \.ojol zona 2\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Cari referensi asal plat nomor kendaraan, tarif PNBP paspor\/visa, serta kode dan uraian KBLI 2020.*\(\.plat K, \.paspor, \.visa, \.kbli 62019\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Duel Connect 4 di grup.*\(\.c4 @tag, 1, \.c4 4, \.c4 menyerah\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /Duel Batu-Gunting-Kertas di grup.*\(\.suit @tag; balas DM dengan batu, gunting, atau kertas\)/i.test(message)
  ));
  assert.ok(result.messages.some((message) =>
    /RPG petualangan persisten: berburu monster.*\(\.berburu, \.berburu heal, \.berburu upgrade senjata, \.duel @tag, \.topberburu\)/i.test(message)
  ));
  assert.ok(result.messages.every((message) =>
    !/\.ff\b|\.freefire\b|\.cekff\b/i.test(message)
  ));
});

test('unknown menu mode is rejected', () => {
  assert.equal(buildMenuMessages('invalid', '.', []), null);
});

test('plugin menu metadata adds a categorized command without editing the catalog', () => {
  const result = buildMenuMessages('alldetail', '.', ['customfeature'], [{
    commands: ['customfeature'],
    category: 'Fitur baru',
    summary: 'Menjalankan fitur eksternal baru.',
  }]);

  assert.ok(result);
  assert.ok(result.messages.some((message) => /\*Fitur baru\*/.test(message)));
  assert.ok(result.messages.some((message) => /\.customfeature.*Menjalankan fitur eksternal baru/.test(message)));
});
