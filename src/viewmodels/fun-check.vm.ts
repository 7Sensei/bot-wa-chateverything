export interface FunCheckContext {
  rawInput: string;
  mentionedJids?: readonly string[];
  quotedSenderJid?: string;
  senderJid?: string;
  senderName?: string;
}

export interface FunCheckResult {
  text: string;
  mentions?: string[];
}

interface Target {
  name: string;
  jid?: string;
}

const KHODAMS = [
  'Kulkas Dua Pintu',
  'Rawa Rontek Versi Lite',
  'Kucing Oren Preman Pasar',
  'Sandal Jepit Putus Sebelah',
  'Charger HP Kendor',
  'Naga Indosiar',
  'Tuyul Insaf',
  'Galon Kosong',
  'Cicak Dinding',
  'Kipas Angin Bunyi Klotok-Klotok',
  'Rice Cooker Belum Matang',
  'Panci Gosong Warisan',
  'Bebek Hobi Nongkrong',
  'Ular Tangga Lantai Tiga',
  'Bakwan Jagung Terakhir',
  'Kucing Oren Tukang Parkir',
  'Jin Wi-Fi Tetangga',
  'Tutup Botol Misterius',
  'Sapu Lidi Kesepian',
  'Kompor Gas Belum Dibayar',
  'Lele Berkumis Tipis',
  'Odading Anti Galau',
  'Kuntilanak Salah Alamat',
  'Semut Naik Jabatan',
  'Bantal Bau Matahari',
  'Payung Bocor Berkarisma',
  'Mie Instan Rasa Rendang',
  'Burung Gagak Tukang Gosip',
  'Batu Akik Penuh Kenangan',
  'Setrika Lupa Dimatikan',
  'Tahu Bulat Keliling',
  'Sate Taichan Penunggu Kos',
  'Kucing Garong Pensiun',
  'Tempe Mendoan Sakti',
  'Tikus Kantoran',
  'Sendok Hilang Sebelah',
  'Pohon Mangga Banyak Cicilan',
  'Robot Blender Kesurupan',
  'Jenglot Hobi Rebahan',
  'Biawak Penjaga Warung',
] as const;

const ELEMENTS = ['Api', 'Es', 'Listrik', 'Angin', 'Tanah', 'Bayangan', 'Wi-Fi'] as const;

const KHODAM_SIDE_EFFECTS = [
  'Efek samping: kalau lapar, mendadak hafal semua promo mi instan.',
  'Efek samping: setiap masuk ruangan, kipas angin ikut menoleh.',
  'Efek samping: sinyal Wi-Fi naik, tapi cuma di dekat rice cooker.',
  'Efek samping: sering menyapa kucing yang ternyata patung.',
  'Efek samping: langkah kaki berbunyi seperti sandal kena air.',
  'Efek samping: kalau berbohong, kulkas rumah mengeluarkan bunyi "ting".',
  'Efek samping: punya aura kuat untuk menemukan tutup wadah yang hilang.',
  'Efek samping: setiap malam ingin mengecek apakah kompor sudah mati.',
  'Efek samping: bisa membuat obrolan grup ramai dengan stiker yang sama.',
  'Efek samping: mendadak ingin menawar harga cabai di tengah mimpi.',
] as const;

const BUCI_DIAGNOSES = [
  { max: 19, text: 'Masih mandiri; chat dibalas kalau sempat, bukan kalau kangen.' },
  { max: 39, text: 'Mulai bucin tipis; satu centang saja sudah jadi bahan analisis.' },
  { max: 59, text: 'Bucin menengah; nama dia sudah masuk daftar pencarian terbaru.' },
  { max: 79, text: 'Bucin berat; notifikasi darinya mengalahkan alarm pagi.' },
  { max: 100, text: 'Bucin maksimal; kalau dia bilang jadi awan, kamu siap jadi langit.' },
] as const;

const SULTAN_DIAGNOSES = [
  { max: 19, text: 'Dompet sedang mode hemat; saldo melihat tanggal tua langsung tiarap.' },
  { max: 39, text: 'Cukup untuk jajan, asal tidak mengajak satu RT.' },
  { max: 59, text: 'Kelas menengah bahagia; bisa traktir asal patungan parkir.' },
  { max: 79, text: 'Aura sultan mulai tampak; keranjang belanja berani dibuka.' },
  { max: 100, text: 'Sultan lokal! Bahkan uang receh punya manajer investasi.' },
] as const;

const SABAR_DIAGNOSES = [
  { max: 19, text: 'Sabar setipis tisu kena hujan; antre sebentar sudah cari jalan pintas.' },
  { max: 39, text: 'Lumayan sabar, tapi pesan "otw" 30 menit tetap menguji iman.' },
  { max: 59, text: 'Cukup tenang; masih bisa menunggu sambil mengelus dada.' },
  { max: 79, text: 'Sabar tingkat tinggi; printer macet pun diajak bicara baik-baik.' },
  { max: 100, text: 'Sabar seluas samudra; loading 99% pun tetap dipercaya.' },
] as const;

const COMPATIBILITY_STATUSES = [
  { max: 19, text: 'Teman debat yang kompak; soal jodoh perlu rapat lanjutan.' },
  { max: 39, text: 'Ada chemistry, tapi kadang seperti kopi bertemu kecap.' },
  { max: 59, text: 'Cukup serasi; asal jadwal makan dan pilihan film bisa disepakati.' },
  { max: 79, text: 'Cocok banget; tinggal menentukan siapa yang menyimpan password Wi-Fi.' },
  { max: 100, text: 'Pasangan serasi; semesta saja minta tips komunikasi.' },
] as const;

const COMPATIBILITY_FORECASTS = [
  'Ramalan: hubungan kalian berpotensi langgeng selama tidak rebutan charger.',
  'Ramalan: kencan pertama mungkin berakhir dengan debat menentukan menu.',
  'Ramalan: salah satu akan bilang "terserah", lalu menolak semua pilihan.',
  'Ramalan: masa depan cerah, terutama kalau ada diskon makanan berdua.',
  'Ramalan: jangan lupa komunikasi; telepati belum termasuk paket data.',
  'Ramalan: kalian bisa jadi pasangan hebat atau tim kuis yang berisik.',
] as const;

const MAGIC_SHELL_ANSWERS = [
  'Iya, tapi jangan lupa bawa camilan.',
  'Tidak. Bahkan semesta ikut menggeleng.',
  'Besar kemungkinan, selama baterai tidak habis.',
  'Coba lagi setelah minum air putih.',
  'Tanda-tandanya mengarah ke iya, tipis-tipis.',
  'Jangan berharap banyak, tapi siapa tahu.',
  'Jawabannya ada di balik toples kerupuk.',
  'Iya, asal tidak dikerjakan lima menit sebelum tenggat.',
  'Sepertinya tidak; bintang-bintang sedang mode senyap.',
  'Peluangnya 50:50, seperti memilih sisi bantal.',
  'Tentu saja, kata hati kecil yang belum sarapan.',
  'Belum bisa dipastikan; konsultasikan dengan kucing terdekat.',
  'Iya, kalau semua orang sepakat dan tidak ada yang bilang terserah.',
  'Tidak untuk sekarang, mungkin setelah update berikutnya.',
  'Petunjuknya ada, tetapi tertutup notifikasi grup.',
  'Coba tanyakan lagi setelah tanggal gajian.',
  'Jawaban singkatnya: bisa. Jawaban panjangnya: lihat situasi.',
  'Semesta bilang iya, kalender bilang cek jadwal dulu.',
  'Kemungkinan besar tidak, kecuali ada promo menarik.',
  'Iya, dengan tingkat kepastian setara ramalan cuaca dari lutut.',
] as const;

const WHEN_ANSWERS = [
  'Sebentar lagi—menurut jam dinding yang baterainya habis.',
  'Hari Rabu, tapi tidak dijelaskan Rabu yang mana.',
  'Setelah kamu selesai bilang "nanti".',
  'Ketika kucing tetangga berhenti menatap kosong.',
  'Dalam waktu dekat, ukuran dekatnya mengikuti standar kos-kosan.',
  'Tahun depan, atau tahun sebelumnya kalau mesin waktunya ketemu.',
  'Saat notifikasi grup sedang sepi; jadi mungkin tengah malam.',
  'Begitu semua orang berhenti bertanya kapan.',
  'Hari ini, kalau definisi "hari ini" cukup fleksibel.',
  'Setelah satu episode lagi yang ternyata jadi satu musim.',
  'Ketika nasi matang dan lauknya sudah ditemukan.',
  'Pukul 25.00 waktu planet sebelah.',
  'Tidak lama lagi, kecuali ada rapat yang bisa jadi email.',
  'Pada tanggal yang angka-angkanya terlihat meyakinkan.',
  'Setelah kamu membuka kalender, lalu menutupnya lagi.',
  'Sebelum terlambat, tapi sesudah agak telat.',
  'Saat saldo dan keberanian bertemu di satu titik.',
  'Minggu depan—catatan: minggu depan versi siapa belum diketahui.',
  'Ketika ayam berkokok dua kali dan Wi-Fi penuh.',
  'Rahasia alam semesta; admin sedang mengetik jawabannya.',
] as const;

const COMMANDS = [
  'cekkhodam',
  'khodam',
  'jodoh',
  'cekjodoh',
  'cekbucin',
  'ceksultan',
  'ceksabar',
  'apakah',
  'kapan',
] as const;

function randomUnit(randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  return Math.min(0.9999999999999999, Math.max(0, value));
}

function choose<T>(items: readonly T[], randomFn: () => number): T {
  return items[Math.floor(randomUnit(randomFn) * items.length)]!;
}

function score(randomFn: () => number): number {
  return Math.floor(randomUnit(randomFn) * 101);
}

function jidToNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

function safeName(name: string | undefined): string {
  return name?.replace(/@/g, '').replace(/[\r\n]/g, ' ').trim() || '';
}

function cleanInput(rawInput: string): string {
  const commandPattern = new RegExp(`^\\s*\\.?(${COMMANDS.join('|')})\\b\\s*`, 'i');
  return rawInput.trim().replace(commandPattern, '').trim();
}

function scoreBar(value: number): string {
  const filled = Math.round(value / 10);
  return `${'▓'.repeat(filled)}${'░'.repeat(10 - filled)}`;
}

function heartBar(value: number): string {
  const filled = Math.round(value / 10);
  return `${'❤️'.repeat(filled)}${'🖤'.repeat(10 - filled)}`;
}

function diagnosis<T extends { max: number; text: string }>(
  value: number,
  ranges: readonly T[]
): string {
  return ranges.find(({ max }) => value <= max)!.text;
}

function targetFromJid(jid: string): Target {
  return { name: `@${jidToNumber(jid)}`, jid };
}

function selfTarget(context: FunCheckContext): Target {
  if (context.senderJid) return targetFromJid(context.senderJid);
  return { name: safeName(context.senderName) || 'Kamu' };
}

function targetMentions(targets: readonly Target[]): string[] | undefined {
  const mentions = [...new Set(targets.flatMap(({ jid }) => jid ? [jid] : []))];
  return mentions.length > 0 ? mentions : undefined;
}

export class FunCheckViewModel {
  constructor(private readonly randomFn: () => number = Math.random) {}

  handleCommandResult(command: string, context: FunCheckContext): FunCheckResult {
    const normalizedCommand = command.trim().toLowerCase().replace(/^\./, '');
    const input = cleanInput(context.rawInput);

    switch (normalizedCommand) {
      case 'cekkhodam':
      case 'khodam':
        return this.checkKhodam(context, input);
      case 'jodoh':
      case 'cekjodoh':
        return this.checkJodoh(context, input);
      case 'cekbucin':
        return this.checkScore(context, input, 'Kadar Kebucinan', BUCI_DIAGNOSES);
      case 'ceksultan':
        return this.checkScore(context, input, 'Kondisi Kesultanan Dompet', SULTAN_DIAGNOSES);
      case 'ceksabar':
        return this.checkScore(context, input, 'Tingkat Kesabaran', SABAR_DIAGNOSES);
      case 'apakah':
        return this.answerQuestion(input, MAGIC_SHELL_ANSWERS, 'apakah');
      case 'kapan':
        return this.answerQuestion(input, WHEN_ANSWERS, 'kapan');
      default:
        return { text: 'Perintah hiburan tidak dikenal.' };
    }
  }

  private checkKhodam(context: FunCheckContext, input: string): FunCheckResult {
    const target = this.resolveSingleTarget(context, input);
    const power = 1 + Math.floor(randomUnit(this.randomFn) * 100);
    const element = choose(ELEMENTS, this.randomFn);
    const khodam = choose(KHODAMS, this.randomFn);
    const sideEffect = choose(KHODAM_SIDE_EFFECTS, this.randomFn);
    return {
      text:
        `🔮 *Khodam ${target.name}*\n\n` +
        `Khodam: *${khodam}*\n` +
        `Elemen: *${element}*\n` +
        `Kesaktian: *${power}%*\n\n` +
        sideEffect,
      ...(target.jid ? { mentions: [target.jid] } : {}),
    };
  }

  private checkJodoh(context: FunCheckContext, input: string): FunCheckResult {
    let pair: [Target, Target];
    const mentioned = context.mentionedJids ?? [];

    if (mentioned.length >= 2) {
      pair = [targetFromJid(mentioned[0]!), targetFromJid(mentioned[1]!)];
    } else {
      const mentionedOrQuoted = mentioned[0] || context.quotedSenderJid;
      if (mentionedOrQuoted) {
        pair = [selfTarget(context), targetFromJid(mentionedOrQuoted)];
      } else {
        const names = input.split(/\s+(?:dan)\s+|\s*[&,]\s*/i)
          .map(safeName)
          .filter(Boolean);
        if (names.length >= 2) {
          pair = [{ name: names[0]! }, { name: names[1]! }];
        } else if (names.length === 1) {
          pair = [selfTarget(context), { name: names[0]! }];
        } else {
          return {
            text: 'Gunakan *.jodoh @tag*, balas pesan dengan *.jodoh*, atau tulis *.jodoh Budi & Siti*.',
          };
        }
      }
    }

    const compatibility = score(this.randomFn);
    const status = diagnosis(compatibility, COMPATIBILITY_STATUSES);
    const forecast = choose(COMPATIBILITY_FORECASTS, this.randomFn);
    const mentions = targetMentions(pair);
    return {
      text:
        `💞 *Cek Kecocokan*\n\n` +
        `${pair[0].name} 💘 ${pair[1].name}\n` +
        `Skor: *${compatibility}%*\n` +
        `${heartBar(compatibility)}\n\n` +
        `Status: ${status}\n${forecast}`,
      ...(mentions ? { mentions } : {}),
    };
  }

  private checkScore(
    context: FunCheckContext,
    input: string,
    title: string,
    ranges: readonly { max: number; text: string }[]
  ): FunCheckResult {
    const target = this.resolveSingleTarget(context, input);
    const value = score(this.randomFn);
    return {
      text:
        `🎭 *${title}*\n\n` +
        `Target: ${target.name}\n` +
        `Skor: *${value}%*\n` +
        `[${scoreBar(value)}]\n\n` +
        diagnosis(value, ranges),
      ...(target.jid ? { mentions: [target.jid] } : {}),
    };
  }

  private answerQuestion(
    question: string,
    answers: readonly string[],
    command: 'apakah' | 'kapan'
  ): FunCheckResult {
    if (!question) {
      return {
        text: command === 'apakah'
          ? 'Sertakan pertanyaan, contoh: *.apakah besok hujan?*'
          : 'Sertakan hal yang ingin ditanyakan waktunya, contoh: *.kapan gajian?*',
      };
    }
    const title = command === 'apakah' ? 'Kerang Ajaib Menjawab' : 'Ramalan Waktu';
    return {
      text: `🐚 *${title}*\n\nPertanyaan: ${question}\nJawaban: *${choose(answers, this.randomFn)}*`,
    };
  }

  private resolveSingleTarget(context: FunCheckContext, input: string): Target {
    const mentionedOrQuoted = context.mentionedJids?.[0] || context.quotedSenderJid;
    if (mentionedOrQuoted) return targetFromJid(mentionedOrQuoted);
    if (input) return { name: safeName(input) || 'Kamu' };
    return selfTarget(context);
  }
}

export const funCheckViewModel = new FunCheckViewModel();
