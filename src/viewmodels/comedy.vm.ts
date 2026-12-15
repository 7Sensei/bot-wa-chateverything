export interface ComedyContext {
  rawInput: string;
  quotedText?: string;
  mentionedJids?: readonly string[];
  quotedSenderJid?: string;
  senderJid?: string;
  senderName?: string;
  isGroup?: boolean;
  groupParticipantJids?: readonly string[];
  botJid?: string;
}

export interface ComedyResult {
  text: string;
  mentions?: string[];
}

const ROASTS = [
  'Gayamu sudah seperti Wi-Fi publik: kelihatan meyakinkan, pas dipakai lemot.',
  'Kalau ide bisa ditukar poin, kamu masih mengumpulkan stempel pertama.',
  'Kamu bukan telat, cuma jamnya selalu bergerak lebih cepat darimu.',
  'Semangatmu luar biasa, sayang sering muncul setelah deadline.',
  'Kamu punya bakat unik: masuk ruangan lalu lupa mau ngapain.',
  'Kalau jadi aplikasi, kamu pasti sering minta pembaruan tapi fiturnya sama.',
  'Kamu itu seperti sinyal di basement: dicari-cari, munculnya sebentar.',
  'Katanya multitasking, tapi buka kulkas saja lupa mau ambil apa.',
  'Kamu bukan pemalas, cuma sedang menjalankan mode hemat energi.',
  'Rencana hidupmu rapi, eksekusinya masih menunggu persetujuan admin.',
  'Kalau fokusmu bisa disewa, mungkin tarifnya murah karena jarang tersedia.',
  'Kamu punya aura pemimpin... pemimpin grup yang bertanya, "jadi makan apa?"',
  'Bukan kurang tidur, cuma wajahmu sedang buffering.',
  'Kamu itu seperti sendok di rumah: selalu dicari saat dibutuhkan.',
  'Kalau alasan adalah olahraga, kamu sudah atlet nasional.',
  'Kamu jago menyimpan rahasia, terutama rahasia lokasi barang sendiri.',
  'Kamu bukan bingung, cuma punya terlalu banyak tab terbuka di kepala.',
  'Kalau hidupmu film, bagian paling seru pasti trailer-nya.',
  'Kamu punya potensi besar, sayangnya sedang disimpan di folder arsip.',
  'Ketika kamu bilang "otw", Google Maps ikut minta kepastian.',
  'Kamu itu seperti baterai lama: penuh semangatnya cuma sebentar.',
  'Kalau ada lomba menunda, kamu pasti daftar besok.',
  'Kamu selalu punya jawaban... setelah pertanyaannya ganti topik.',
  'Bukan tidak produktif, kamu sedang menguji kesabaran tugas-tugasmu.',
  'Kamu bikin suasana ramai; terutama saat bertanya hal yang baru dijelaskan.',
] as const;

const GOMBALS = [
  'Kamu itu seperti Wi-Fi, dekat kamu hatiku langsung tersambung.',
  'Kalau kamu jadi kalender, aku mau melewati hari bersamamu setiap hari.',
  'Kamu seperti kopi pagi: bikin aku melek kalau masa depan itu ada.',
  'Boleh pinjam peta? Aku tersesat di senyummu.',
  'Kamu bukan notifikasi, tapi tiap muncul bikin jantung bergetar.',
  'Kalau rindu bisa diukur, meterannya pasti error sejak kenal kamu.',
  'Kamu seperti charger, bikin semangatku terisi lagi.',
  'Bintang di langit banyak, tapi yang bikin malamku terang cuma kamu.',
  'Kamu itu seperti diskon tanggal kembar: selalu kutunggu.',
  'Kalau kamu jadi tugas, aku rela mengerjakannya tanpa menunda.',
  'Aku bukan fotografer, tapi bisa membayangkan kita di masa depan.',
  'Kamu seperti hujan pertama: sederhana, tapi bikin suasana berbeda.',
  'Kalau senyum kamu jadi mata uang, aku rela jadi kolektor.',
  'Kamu itu seperti tombol simpan, bikin momen bagus tidak hilang.',
  'Aku tidak butuh kompas, selama arah pulangku masih ke kamu.',
  'Kamu mirip lagu favorit: diputar berkali-kali tetap bikin senang.',
  'Kalau kamu jadi password, aku tidak akan pernah lupa.',
  'Kamu bukan matahari, tapi hariku ikut cerah saat kamu datang.',
  'Aku mau jadi halte, supaya kamu punya tempat singgah.',
  'Kamu seperti teh manis: sederhana, tapi bikin hari terasa pas.',
  'Boleh jadi playlist-mu? Aku ingin menemani setiap suasana.',
  'Kalau waktu bisa berhenti, aku pilih saat kita sedang tertawa.',
  'Kamu itu seperti rumah, bikin perjalanan jauh terasa layak.',
  'Aku bukan tukang parkir, tapi siap menjaga tempat di hatimu.',
  'Kalau kamu jadi cerita, aku ingin membaca bab berikutnya terus.',
] as const;

const PANTUNS = [
  'Jalan pagi melihat awan,\nSinggah sebentar membeli jamu.\nNiat hati ingin menawan,\nBaru menyapa malah lupa namamu.',
  'Beli pepaya di hari Selasa,\nPulangnya mampir membeli ketan.\nKatanya diet mulai puasa,\nMelihat gorengan langsung berteman.',
  'Naik sepeda menuju taman,\nRantainya lepas dekat jembatan.\nKatanya rindu sepanjang zaman,\nPas ditanya lupa balas pesan.',
  'Burung merpati hinggap di pagar,\nTerbang rendah menuju kali.\nKalau tugas jangan ditawar,\nDikerjakan nanti, nanti sekali.',
  'Pergi ke pasar membeli talas,\nPulangnya membawa buah duku.\nKalau dompet mulai menipis,\nPromo gratis ongkir jadi penolongku.',
  'Pagi-pagi menyiram melati,\nAirnya tumpah kena sepatu.\nKatanya mau olahraga hari ini,\nBaru pemanasan sudah cari bangku.',
  'Jalan-jalan ke kota Blitar,\nJangan lupa membeli sukun.\nKalau kamu suka terlambat,\nMungkin jamnya yang perlu ditegur.',
  'Ke tepi kali membawa jala,\nDapat ikan dibawa pulang.\nSudah berjanji tidak belanja,\nKeranjang daring penuh lagi sekarang.',
  'Bunga kenanga tumbuh berjajar,\nDisiram hujan setiap pagi.\nKalau hatimu sedang lapar,\nBukan gombalan yang dicari, nasi.',
  'Beli ketupat di dekat stasiun,\nPulangnya lewat jalan baru.\nKatanya tidur cuma sebentar,\nBangun-bangun sudah hari Sabtu.',
  'Pohon mangga banyak buahnya,\nJatuh satu dekat halaman.\nKalau rapat panjang ceritanya,\nKesimpulannya: makan siang kapan?',
  'Pergi memancing membawa umpan,\nDuduk santai di tepi kali.\nKalau alarm sudah berbunyi,\nMatikan dulu, tidur lagi.',
  'Ke toko buku membeli pena,\nPena disimpan di atas meja.\nKalau mencari kacamata,\nCoba lihat yang sedang dipakai saja.',
  'Ikan kecil berenang ke hulu,\nBertemu udang membawa pita.\nNiat hati bangun lebih dulu,\nTernyata kasur lebih menggoda.',
  'Ke kebun membawa keranjang,\nMemetik jambu bersama teman.\nKalau sinyal suka menghilang,\nCoba berdiri dekat pepohonan.',
  'Beli semangka di hari Rabu,\nWarnanya merah rasanya manis.\nKatanya pesan "otw" dari tadi,\nTernyata masih memilih baju.',
  'Burung pipit di atas dahan,\nMelihat kucing sedang tertidur.\nKalau lapar jangan ditahan,\nNanti malah marah ke kasur.',
  'Naik perahu ke Pulau Seribu,\nSinggah sebentar membeli roti.\nKalau pesanmu belum dibalas,\nMungkin dia sedang cari sinyal hati.',
  'Pagi cerah menjemur kain,\nAngin bertiup dari selatan.\nNiat hati menghemat hari ini,\nMalah checkout dua pesanan.',
  'Jalan santai menuju kota,\nMampir sebentar membeli jamu.\nKalau kamu ingin tertawa,\nBaca pantun ini sekali lagi dulu.',
  'Beli rambutan di pinggir jalan,\nKulitnya merah jatuh ke tanah.\nKatanya cuma rebahan sebentar,\nTahu-tahu matahari sudah pindah.',
  'Pergi ke sawah memakai topi,\nPulangnya singgah membeli tahu.\nKalau lupa menaruh kunci,\nCoba tanya pintu, siapa tahu.',
  'Kapal berlayar ke tengah laut,\nOmbak kecil menyapa karang.\nKalau pekerjaan menumpuk banyak,\nTarik napas, jangan ikut menghilang.',
  'Daun pandan harum baunya,\nDisimpan rapi dekat lemari.\nKalau kamu sedang bahagia,\nJangan lupa bayar tagihan nanti.',
  'Ke warung membeli kecap,\nSekalian membeli roti tawar.\nKalau hidup terasa gelap,\nMungkin lampunya belum dibayar.',
] as const;

const WHO_REVELATIONS = [
  'Bintang-bintang menunjuknya, grup tinggal pura-pura tidak tahu.',
  'Hasil penerawangan: orang ini punya bakat menghilang saat ditagih patungan.',
  'Semesta sudah memberi kode; notifikasi grup ikut mengangguk.',
  'Menurut kartu ramalan, dia paling mungkin bilang "otw" dari rumah.',
  'Jawabannya muncul dari balik stiker terakhir yang dikirim.',
] as const;

const SHIP_COMPATIBILITY = [
  { max: 19, text: 'Chemistry-nya setipis antrean saat hujan; mulai dari berteman dulu.' },
  { max: 39, text: 'Ada potensi, asal tidak rebutan charger.' },
  { max: 59, text: 'Cukup cocok; jadwal makan tampaknya perlu disepakati.' },
  { max: 79, text: 'Serasi! Grup sudah menyiapkan stiker couple.' },
  { max: 100, text: 'Cocok sekali; semesta sampai minta dibuatkan grup sendiri.' },
] as const;

const SHIP_FORECASTS = [
  'Ramalan: hubungan ini akan kuat selama camilan tetap dibagi rata.',
  'Masa depan cerah, kecuali keduanya bilang "terserah" untuk memilih tempat makan.',
  'Kalian berpotensi jadi duo legendaris di grup dan tim rebutan remote.',
  'Semesta menyarankan kencan pertama ditemani Wi-Fi yang stabil.',
] as const;

function randomUnit(randomFn: () => number): number {
  const value = randomFn();
  if (!Number.isFinite(value)) throw new Error('Sumber angka acak tidak valid.');
  return Math.min(0.9999999999999999, Math.max(0, value));
}

function choose<T>(items: readonly T[], randomFn: () => number): T {
  return items[Math.floor(randomUnit(randomFn) * items.length)]!;
}

function jidToNumber(jid: string): string {
  return jid.split('@')[0]?.replace(/:\d+$/, '') || jid;
}

function normalizeJid(jid: string): string {
  const [user = '', server = ''] = jid.split('@');
  return `${user.replace(/:\d+$/, '')}@${server.toLowerCase()}`;
}

function safeName(name: string | undefined): string {
  return name?.replace(/@/g, '').replace(/[\r\n]/g, ' ').trim() || '';
}

function commandInput(command: string, rawInput: string): string {
  const normalized = command.trim().toLowerCase().replace(/^\./, '');
  const prefix = new RegExp(`^\\s*\\.?${normalized}\\b\\s*`, 'i');
  return rawInput.trim().replace(prefix, '').trim();
}

export class ComedyViewModel {
  constructor(private readonly randomFn: () => number = Math.random) {}

  handleCommandResult(command: string, context: ComedyContext): ComedyResult {
    const normalizedCommand = command.trim().toLowerCase().replace(/^\./, '');
    const input = commandInput(command, context.rawInput);

    switch (normalizedCommand) {
      case 'hilih':
        return this.transformText(
          input || context.quotedText?.trim() || '',
          'hilih',
          (text) => text.replace(/[aueoAUEO]/g, (vowel) => vowel === vowel.toUpperCase() ? 'I' : 'i'),
          'Gunakan *.hilih <teks>* atau balas pesan dengan *.hilih*.'
        );
      case 'mock':
      case 'spongebob':
        return this.transformText(
          input || context.quotedText?.trim() || '',
          'mock',
          (text) => {
            let letterIndex = 0;
            return text.replace(/[a-z]/gi, (letter) => {
              const result = letterIndex % 2 === 0
                ? letter.toLowerCase()
                : letter.toUpperCase();
              letterIndex++;
              return result;
            });
          },
          'Gunakan *.mock <teks>* atau balas pesan dengan *.mock*.'
        );
      case 'roast':
        return this.targetJoke('Roast Tongkrongan', ROASTS, context, input);
      case 'gombal':
        return this.targetJoke('Gombalan Receh', GOMBALS, context, input);
      case 'pantun':
        return { text: `🎭 *Pantun Receh*\n\n${choose(PANTUNS, this.randomFn)}` };
      case 'siapa':
        return this.whoIs(context, input);
      case 'ship':
        return this.ship(context);
      default:
        return { text: 'Perintah hiburan tidak dikenal.' };
    }
  }

  private transformText(
    text: string,
    title: string,
    transform: (value: string) => string,
    usage: string
  ): ComedyResult {
    if (!text) return { text: usage };
    return { text: `🗣️ *${title}*\n\n${transform(text)}` };
  }

  private targetJoke(
    title: string,
    jokes: readonly string[],
    context: ComedyContext,
    input: string
  ): ComedyResult {
    const targetJid = context.mentionedJids?.[0] || context.quotedSenderJid;
    const targetName = targetJid
      ? `@${jidToNumber(targetJid)}`
      : input || (context.senderJid
        ? `@${jidToNumber(context.senderJid)}`
        : safeName(context.senderName) || 'Kamu');
    const joke = choose(jokes, this.randomFn);
    return {
      text: `🎭 *${title} untuk ${targetName}*\n\n${joke}`,
      ...(targetJid
        ? { mentions: [targetJid] }
        : !input && context.senderJid
          ? { mentions: [context.senderJid] }
          : {}),
    };
  }

  private whoIs(context: ComedyContext, question: string): ComedyResult {
    if (!context.isGroup) {
      return { text: 'Perintah *.siapa* hanya bisa digunakan di grup.' };
    }
    if (!question) {
      return { text: 'Sertakan pertanyaan, contoh: *.siapa yang paling beban pas mabar?*' };
    }

    const participants = this.groupParticipants(context);
    if (participants.length === 0) {
      return { text: 'Daftar anggota grup belum tersedia untuk memilih jawaban.' };
    }
    const selected = choose(participants, this.randomFn);
    return {
      text: `🎲 *${question}*\n\nHasil penerawangan jatuh kepada @${jidToNumber(selected)}!\n${choose(WHO_REVELATIONS, this.randomFn)}`,
      mentions: [selected],
    };
  }

  private ship(context: ComedyContext): ComedyResult {
    if (!context.isGroup) {
      return { text: 'Perintah *.ship* hanya bisa digunakan di grup.' };
    }

    const participants = this.groupParticipants(context);
    if (participants.length < 2) {
      return { text: 'Anggota grup tidak cukup untuk membuat pasangan ship (minimal 2 anggota).' };
    }

    const firstIndex = Math.floor(randomUnit(this.randomFn) * participants.length);
    const first = participants[firstIndex]!;
    const remaining = participants.filter((_, index) => index !== firstIndex);
    const second = choose(remaining, this.randomFn);
    const compatibility = Math.floor(randomUnit(this.randomFn) * 101);
    const firstNumber = jidToNumber(first);
    const secondNumber = jidToNumber(second);
    const shipName = `${firstNumber.slice(0, 3)}${secondNumber.slice(-3)}`;
    const status = SHIP_COMPATIBILITY.find(({ max }) => compatibility <= max)!.text;
    const hearts = Math.round(compatibility / 10);

    return {
      text:
        `💞 *Ship grup: @${jidToNumber(first)} × @${jidToNumber(second)}*\n\n` +
        `Nama ship: *${shipName}*\n` +
        `Kecocokan: *${compatibility}%* ${'❤️'.repeat(hearts)}${'🖤'.repeat(10 - hearts)}\n` +
        `${status}\n` +
        choose(SHIP_FORECASTS, this.randomFn),
      mentions: [first, second],
    };
  }

  private groupParticipants(context: ComedyContext): string[] {
    const botJid = context.botJid ? normalizeJid(context.botJid) : undefined;
    return [...new Set(
      (context.groupParticipantJids ?? [])
        .map((jid) => jid.trim())
        .filter((jid) =>
          jid.includes('@') && (!botJid || normalizeJid(jid) !== botJid)
        )
    )];
  }
}
