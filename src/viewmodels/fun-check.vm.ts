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
  'Efeknya: kalau lapar, langsung hafal semua promo mi instan.',
  'Efeknya: tiap masuk ruangan, kipas angin kayak ikut nengok.',
  'Efeknya: Wi-Fi terasa lebih kencang, tapi cuma dekat rice cooker.',
  'Efeknya: suka nyapa kucing yang ternyata patung.',
  'Efeknya: jalan pakai sandal bunyinya kecipak-kecipuk.',
  'Efeknya: tiap bohong, kulkas rumah bunyi "ting".',
  'Efeknya: jago nemuin tutup wadah yang entah ke mana.',
  'Efeknya: tiap malam kepikiran, kompor udah dimatiin belum?',
  'Efeknya: grup jadi rame gara-gara stiker yang itu lagi.',
  'Efeknya: pernah nawar harga cabai pas lagi mimpi.',
] as const;

const BUCI_DIAGNOSES = [
  { max: 19, text: 'Masih santai, chat dibales kalau sempat.' },
  { max: 39, text: 'Mulai kepikiran kalau chat-nya belum dibales.' },
  { max: 59, text: 'Lumayan bucin, namanya sering muncul di pikiran.' },
  { max: 79, text: 'Bucinnya udah berat, notif dari dia paling ditunggu.' },
  { max: 100, text: 'Bucin parah, dia bilang apa aja kamu iyain.' },
] as const;

const SULTAN_DIAGNOSES = [
  { max: 19, text: 'Lagi hemat, tanggal tua bikin dompet ikut puasa.' },
  { max: 39, text: 'Masih bisa jajan, asal jangan sekalian nraktir satu grup.' },
  { max: 59, text: 'Cukup aman, sesekali bisa nraktir asal parkir patungan.' },
  { max: 79, text: 'Lagi lumayan cuan, keranjang belanja mulai berani dibuka.' },
  { max: 100, text: 'Sultan banget, uang receh aja kayak punya rencana sendiri.' },
] as const;

const SABAR_DIAGNOSES = [
  { max: 19, text: 'Sabar lagi tipis, antre sebentar aja udah pengin nyerah.' },
  { max: 39, text: 'Masih lumayan sabar, kecuali ada yang bilang "otw" setengah jam.' },
  { max: 59, text: 'Cukup tenang, masih kuat nunggu tanpa bolak-balik nanya.' },
  { max: 79, text: 'Sabar banget, printer macet pun masih diajak ngomong baik-baik.' },
  { max: 100, text: 'Sabar luas, loading 99% pun masih ditungguin.' },
] as const;

const COMPATIBILITY_STATUSES = [
  { max: 19, text: 'Sering beda pendapat, tapi masih bisa ketawa bareng.' },
  { max: 39, text: 'Lumayan nyambung, walau kadang selera kalian beda jauh.' },
  { max: 59, text: 'Cukup cocok, asal bisa sepakat mau makan apa.' },
  { max: 79, text: 'Cocok banget, tinggal gantian pilih film.' },
  { max: 100, text: 'Serasi banget, ngobrol apa aja kayaknya nyambung.' },
] as const;

const COMPATIBILITY_FORECASTS = [
  'Kayaknya bakal awet asal nggak rebutan charger.',
  'Kalau pergi bareng, siap-siap lama milih mau makan apa.',
  'Salah satu mungkin bilang "terserah", tapi semua pilihan ditolak.',
  'Makin cocok kalau ada diskon makan berdua.',
  'Jangan cuma saling kode, ngomong langsung aja.',
  'Bisa jadi pasangan seru, atau tim kuis paling berisik.',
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

const IMAN_NOTES = [
  { max: 19, text: 'Alarm Subuh bunyi, tapi bantalnya masih susah dilepas.' },
  { max: 39, text: 'Niat baiknya ada, tinggal jangan ditunda terus.' },
  { max: 59, text: 'Udah lumayan konsisten, walau kadang masih kelewat.' },
  { max: 79, text: 'Makin rajin berbuat baik, pertahanin ya.' },
  { max: 100, text: 'Semangatnya bagus, tetap rendah hati dan jangan lupa istirahat.' },
] as const;

const FUTURE_PROFESSIONS = [
  'Konsultan strategi antrean gorengan',
  'CEO perusahaan penyewaan payung saat cuaca cerah',
  'Arsitek rumah untuk kucing-kucing komplek',
  'Direktur utama tim pencari diskon tanggal kembar',
  'Peneliti hubungan antara rebahan dan produktivitas',
] as const;

const FUTURE_WEALTH = [
  'Rp 8.000.000.000, dibayar dalam bentuk koin seribuan',
  'Rp 42.000 dan satu voucher gratis ongkir yang hampir kedaluwarsa',
  'satu pulau kecil dari tumpukan struk belanja',
  'saldo tak terhingga, selama aplikasi bank sedang error',
  'Rp 203.000.000, sebagian besar berupa uang monopoli',
] as const;

const FUTURE_TRIALS = [
  'bangkrut karena membuka usaha es batu di Antartika',
  'diuji oleh biaya admin yang berkembang biak',
  'lupa membedakan omzet dengan uang jajan',
  'investasi pada mesin pembuat mi yang hanya bisa membuat tali sepatu',
  'terlalu sering mentraktir teman yang bilang "cuma satu lagi"',
] as const;

const MENTAL_STATUSES = [
  { max: 19, text: 'Lagi santai, paling cuma butuh ngemil.' },
  { max: 39, text: 'Masih aman, cuma isi kepala lagi agak rame.' },
  { max: 59, text: 'Lumayan capek, istirahat bentar kayaknya enak.' },
  { max: 79, text: 'Lagi banyak pikiran, coba jeda sebentar.' },
  { max: 100, text: 'Capek banget kayaknya, jangan lupa rehat.' },
] as const;

const MENTAL_DIAGNOSES = [
  'Kebanyakan mikir sampai buka kulkas lupa mau ngapain.',
  'Notif grup kebanyakan, fokusnya kabur duluan.',
  'Isi kepala kebanyakan tab, satu lagi muter lagu yang sama.',
  'Kepikiran balasan chat yang sebenarnya cukup dijawab "oke".',
  'Otak lagi loading, kasih waktu bentar.',
] as const;

const MENTAL_RECIPES = [
  'Minum air, tarik napas, terus istirahat bentar.',
  'Tidur yang cukup dan jangan scroll sampai pagi.',
  'Minum air sama peregangan sebentar, notifnya mute dulu.',
  'Putar lagu santai, jangan dipikirin serius-serius.',
  'Rehat dulu, urusan lain bisa dilanjutin nanti.',
] as const;

const HOKI_COLORS = ['Hijau daun', 'Biru langit', 'Kuning pisang', 'Ungu terong', 'Oranye senja'] as const;
const SIAL_COLORS = ['Abu-abu cucian lupa diangkat', 'Cokelat kardus lembap', 'Merah notifikasi tagihan', 'Beige nasi sudah dingin', 'Hitam layar saat baterai 1%'] as const;

const HOKI_WARNINGS = [
  'Hati-hati, jangan sampai lupa bawa kunci.',
  'Jangan taruh camilan dekat laptop, nanti kerja malah ngemil.',
  'Kalau antre, jangan pindah jalur. Biasanya yang ditinggal malah lebih cepat.',
  'Cek dulu kompor sebelum pergi.',
  'Jangan bilang "sebentar lagi" ke alarm pagi.',
] as const;

const COMMANDS = [
  'cekkhodam',
  'cekjodoh',
  'cekbucin',
  'ceksultan',
  'ceksabar',
  'apakah',
  'kapan',
  'cekiman',
  'cekmasadepan',
  'cekkaya',
  'cekmental',
  'cekstress',
  'cekhoki',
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
        return this.checkKhodam(context, input);
      case 'cekjodoh':
        return this.checkJodoh(context, input);
      case 'cekbucin':
        return this.checkScore(context, input, 'Bucin', BUCI_DIAGNOSES);
      case 'ceksultan':
        return this.checkScore(context, input, 'Sultan', SULTAN_DIAGNOSES);
      case 'ceksabar':
        return this.checkScore(context, input, 'Kesabaran', SABAR_DIAGNOSES);
      case 'apakah':
        return this.answerQuestion(input, MAGIC_SHELL_ANSWERS, 'apakah');
      case 'kapan':
        return this.answerQuestion(input, WHEN_ANSWERS, 'kapan');
      case 'cekiman':
        return this.checkIman(context, input);
      case 'cekmasadepan':
      case 'cekkaya':
        return this.checkFuture(context, input);
      case 'cekmental':
      case 'cekstress':
        return this.checkMental(context, input);
      case 'cekhoki':
        return this.checkHoki(context, input);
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
            text: 'Gunakan *.cekjodoh @tag*, balas pesan dengan *.cekjodoh*, atau tulis *.cekjodoh Budi & Siti*.',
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
        `💞 *Cek Jodoh*\n\n` +
        `${pair[0].name} 💘 ${pair[1].name}\n` +
        `Cocok: *${compatibility}%*\n` +
        `${heartBar(compatibility)}\n\n` +
        `Kelihatannya: ${status}\n${forecast}`,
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
        `🎭 *Cek ${title}*\n\n` +
        `Buat: ${target.name}\n` +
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

  private checkIman(context: FunCheckContext, input: string): FunCheckResult {
    const target = this.resolveNewTarget(context, input);
    const iman = score(this.randomFn);
    return {
      text:
        `🕌 *Cek Iman ${target.name}*\n\n` +
        `Iman: *${iman}%* | Dosa: *${100 - iman}%*\n` +
        `📝 Catatan: ${diagnosis(iman, IMAN_NOTES)}`,
      ...(target.jid ? { mentions: [target.jid] } : {}),
    };
  }

  private checkFuture(context: FunCheckContext, input: string): FunCheckResult {
    const target = this.resolveNewTarget(context, input);
    return {
      text:
        `🔮 *Ramalan Masa Depan ${target.name} — Tahun 2030*\n\n` +
        `💼 Profesi: *${choose(FUTURE_PROFESSIONS, this.randomFn)}*\n` +
        `💰 Estimasi kekayaan: *${choose(FUTURE_WEALTH, this.randomFn)}*\n` +
        `🧾 Ujian hidup: ${choose(FUTURE_TRIALS, this.randomFn)}.`,
      ...(target.jid ? { mentions: [target.jid] } : {}),
    };
  }

  private checkMental(context: FunCheckContext, input: string): FunCheckResult {
    const target = this.resolveNewTarget(context, input);
    const stress = score(this.randomFn);
    return {
      text:
        `🧠 *Cek Mental ${target.name}*\n\n` +
        `Stres: *${stress}%*\n` +
        `Lagi ngerasa: ${diagnosis(stress, MENTAL_STATUSES)}\n` +
        `Kebayangnya: ${choose(MENTAL_DIAGNOSES, this.randomFn)}\n` +
        `💡 Biar enakan: ${choose(MENTAL_RECIPES, this.randomFn)}\n\n` +
        '_Ini hiburan, bukan diagnosis atau saran medis._',
      ...(target.jid ? { mentions: [target.jid] } : {}),
    };
  }

  private checkHoki(context: FunCheckContext, input: string): FunCheckResult {
    const target = this.resolveNewTarget(context, input);
    const luck = score(this.randomFn);
    const luckyNumber = 1 + Math.floor(randomUnit(this.randomFn) * 99);
    return {
      text:
        `🍀 *Cek Hoki ${target.name} Hari Ini*\n\n` +
        `Peluang hoki: *${luck}%*\n` +
        `Angka hoki: *${luckyNumber}*\n` +
        `Warna hoki: *${choose(HOKI_COLORS, this.randomFn)}*\n` +
        `Warna sial: *${choose(SIAL_COLORS, this.randomFn)}*\n` +
        `⚠️ ${choose(HOKI_WARNINGS, this.randomFn)}`,
      ...(target.jid ? { mentions: [target.jid] } : {}),
    };
  }

  private resolveSingleTarget(context: FunCheckContext, input: string): Target {
    const mentionedOrQuoted = context.mentionedJids?.[0] || context.quotedSenderJid;
    if (mentionedOrQuoted) return targetFromJid(mentionedOrQuoted);
    if (input) return { name: safeName(input) || 'Kamu' };
    return selfTarget(context);
  }

  private resolveNewTarget(context: FunCheckContext, input: string): Target {
    const mentionedOrQuoted = context.mentionedJids?.[0] || context.quotedSenderJid;
    if (mentionedOrQuoted) return targetFromJid(mentionedOrQuoted);
    if (input) return { name: safeName(input) || 'Kamu' };
    if (safeName(context.senderName)) return { name: safeName(context.senderName) };
    return selfTarget(context);
  }
}
