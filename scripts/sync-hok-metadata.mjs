import { config as loadEnv } from 'dotenv';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(SCRIPT_DIR, '..');
const DATA_FILE = path.join(ROOT_DIR, 'src', 'data', 'hok-heroes.json');
const QQ_HERO_LIST_URL = 'https://pvp.qq.com/web201605/js/herolist.json';
const WIKI_API_URL = 'https://honor-of-kings.fandom.com/api.php';
const PAGE_SIZE = 200;
const REQUEST_TIMEOUT_MS = 15_000;
const WIKI_DELAY_MS = 1_100;
const METADATA_FIELDS = [
  'cnName',
  'role',
  'lanes',
  'focus',
  'specialty',
  'region',
  'location',
  'faction',
  'identity',
  'species',
  'height',
  'heroId',
];

const QQ_ID_NAME_BY_HERO = {
  Agudo: 'aguduo',
  Angela: 'anqila',
  Arli: 'gongsunli',
  Athena: 'yadianna',
  'Cai Yan': 'caiwenji',
  Capheny: 'kafenni',
  "Chang'e": 'change',
  Charlotte: 'xialuote',
  Chicha: 'chicha',
  'Consort Yu': 'yuji',
  'Da Qiao': 'daqiao',
};

loadEnv({ path: path.join(ROOT_DIR, '.env') });

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Isi ${name} di file .env sebelum menjalankan sinkronisasi.`);
  return value;
}

function isRecord(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function cleanText(value) {
  if (typeof value !== 'string') return undefined;
  const text = value
    .replace(/<ref\b[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<ref\b[^>]*\/>/gi, '')
    .replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/<\/?[^>]+>/g, ' ')
    .replace(/''+/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text || /^(?:none|null|undefined|-)$/i.test(text)) return undefined;
  return text;
}

function parseInfobox(wikitext) {
  const start = wikitext.search(/\{\{Infobox hero\b/i);
  if (start < 0) return null;
  let depth = 0;
  let end = -1;
  for (let index = start; index < wikitext.length - 1; index += 1) {
    const token = wikitext.slice(index, index + 2);
    if (token === '{{') {
      depth += 1;
      index += 1;
    } else if (token === '}}') {
      depth -= 1;
      index += 1;
      if (depth === 0) {
        end = index - 1;
        break;
      }
    }
  }
  if (end < 0) return null;
  const infobox = wikitext.slice(start + '{{Infobox hero'.length, end);

  const fields = new Map();
  for (const line of infobox.split(/\r?\n/)) {
    const match = line.match(/^\s*\|\s*([^=]+?)\s*=\s*(.*)$/);
    if (match) fields.set(match[1].trim().toLowerCase(), match[2].trim());
  }

  const metadata = {};
  const role = cleanText(fields.get('class'))?.replace(/\s*\/\s*/g, ' / ');
  if (role) metadata.role = role;
  const lane = cleanText(fields.get('lane'));
  if (lane) {
    metadata.lanes = lane
      .split('/')
      .map((item) => cleanText(item))
      .filter(Boolean);
  }
  for (const [source, target] of [
    ['focus', 'focus'],
    ['specialty', 'specialty'],
    ['region', 'region'],
    ['location', 'location'],
    ['faction', 'faction'],
    ['background', 'identity'],
    ['species', 'species'],
  ]) {
    const value = cleanText(fields.get(source));
    if (value) metadata[target] = value;
  }

  const height = cleanText(fields.get('height'));
  if (height) metadata.height = /cm$/i.test(height) ? height : `${height} cm`;
  return metadata;
}

async function fetchJson(url, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch (error) {
    if (controller.signal.aborted) {
      throw new Error(`timeout setelah ${REQUEST_TIMEOUT_MS} ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function storageHeaders(anonKey) {
  const headers = {
    apikey: anonKey,
    'Content-Type': 'application/json',
  };
  if (/^eyJ[\w-]*\./.test(anonKey)) headers.Authorization = `Bearer ${anonKey}`;
  return headers;
}

async function listHeroFolders(baseUrl, bucket, prefix, anonKey) {
  const endpoint = `${baseUrl}/storage/v1/object/list/${encodeURIComponent(bucket)}`;
  const folders = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const page = await fetchJson(endpoint, {
      method: 'POST',
      headers: storageHeaders(anonKey),
      body: JSON.stringify({
        prefix,
        limit: PAGE_SIZE,
        offset,
        sortBy: { column: 'name', order: 'asc' },
      }),
    });
    if (!Array.isArray(page)) throw new Error('Supabase mengirim daftar folder dengan format tidak valid.');
    folders.push(...page
      .filter((entry) =>
        isRecord(entry) &&
        entry.id === null &&
        typeof entry.name === 'string' &&
        entry.name.trim() !== '' &&
        entry.name !== '.emptyFolderPlaceholder' &&
        !entry.name.includes('/') &&
        entry.name !== '.' &&
        entry.name !== '..'
      )
      .map((entry) => entry.name));
    if (page.length < PAGE_SIZE) return folders;
  }
}

async function readExistingMetadata() {
  try {
    const parsed = JSON.parse(await readFile(DATA_FILE, 'utf8'));
    return isRecord(parsed) ? parsed : {};
  } catch (error) {
    if (isRecord(error) && error.code === 'ENOENT') return {};
    throw error;
  }
}

function preserveAndMerge(existing, scraped) {
  const result = {};
  for (const field of METADATA_FIELDS) {
    const manualValue = existing[field];
    const scrapedValue = scraped[field];
    if (Array.isArray(manualValue) && manualValue.length > 0) {
      result[field] = manualValue;
    } else if (manualValue !== undefined && manualValue !== null && manualValue !== '') {
      result[field] = manualValue;
    } else if (scrapedValue !== undefined && scrapedValue !== null && scrapedValue !== '') {
      result[field] = scrapedValue;
    }
  }
  return result;
}

async function wikiMetadata(heroName) {
  const url = new URL(WIKI_API_URL);
  url.searchParams.set('action', 'parse');
  url.searchParams.set('page', heroName);
  url.searchParams.set('prop', 'wikitext');
  url.searchParams.set('format', 'json');
  const payload = await fetchJson(url);
  const wikitext = isRecord(payload) &&
    isRecord(payload.parse) &&
    isRecord(payload.parse.wikitext) &&
    typeof payload.parse.wikitext['*'] === 'string'
    ? payload.parse.wikitext['*']
    : null;
  if (!wikitext) {
    const message = isRecord(payload) && isRecord(payload.error) &&
      typeof payload.error.info === 'string'
      ? payload.error.info
      : 'wikitext tidak ditemukan';
    throw new Error(message);
  }
  const metadata = parseInfobox(wikitext);
  if (!metadata) throw new Error('Infobox hero tidak ditemukan.');
  return metadata;
}

async function main() {
  const baseUrl = requiredEnv('SUPABASE_URL').replace(/\/+$/, '');
  const anonKey = requiredEnv('SUPABASE_ANON_KEY');
  const bucket = requiredEnv('SUPABASE_HOK_BUCKET');
  const prefix = (process.env.SUPABASE_HOK_PREFIX || 'heroes').trim().replace(/^\/+|\/+$/g, '') || 'heroes';
  const parsedUrl = new URL(baseUrl);
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('SUPABASE_URL harus menggunakan HTTP atau HTTPS.');
  }

  const existing = await readExistingMetadata();
  const qqPayload = await fetchJson(QQ_HERO_LIST_URL);
  if (!Array.isArray(qqPayload)) throw new Error('Daftar hero resmi dari PVP.qq.com tidak valid.');
  const qqByIdName = new Map(qqPayload
    .filter((hero) =>
      isRecord(hero) &&
      typeof hero.id_name === 'string' &&
      typeof hero.cname === 'string' &&
      Number.isSafeInteger(hero.ename)
    )
    .map((hero) => [hero.id_name, hero]));
  const qqById = new Map(qqPayload
    .filter((hero) =>
      isRecord(hero) &&
      Number.isSafeInteger(hero.ename) &&
      typeof hero.cname === 'string'
    )
    .map((hero) => [hero.ename, hero]));

  const folders = await listHeroFolders(baseUrl, bucket, prefix, anonKey);
  if (folders.length === 0) {
    throw new Error('Folder hero kosong. Periksa policy RLS SELECT pada storage.objects.');
  }

  const merged = {};
  for (const [name, value] of Object.entries(existing)) {
    if (isRecord(value)) merged[name] = preserveAndMerge(value, {});
  }
  const failures = [];

  for (let index = 0; index < folders.length; index += 1) {
    const heroName = folders[index];
    const current = isRecord(merged[heroName]) ? merged[heroName] : {};
    const qqIdName = QQ_HERO_ID_NAME_BY_HERO[heroName];
    const qqHero = (qqIdName ? qqByIdName.get(qqIdName) : undefined) ??
      (Number.isSafeInteger(current.heroId) ? qqById.get(current.heroId) : undefined);
    const scraped = {};
    if (qqHero) {
      scraped.heroId = qqHero.ename;
      scraped.cnName = qqHero.cname;
    } else if (!current.heroId) {
      console.warn(`[HOK metadata] ${heroName}: tidak ada pasangan hero resmi PVP.qq.com yang terverifikasi.`);
    }

    try {
      if (index > 0) await new Promise((resolve) => setTimeout(resolve, WIKI_DELAY_MS));
      Object.assign(scraped, await wikiMetadata(heroName));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push({ heroName, message });
      console.warn(`[HOK metadata] ${heroName}: gagal mengambil detail wiki (${message}).`);
    }

    merged[heroName] = preserveAndMerge(current, scraped);
  }

  const ordered = Object.fromEntries(
    Object.entries(merged).sort(([first], [second]) => first.localeCompare(second))
  );
  await writeFile(DATA_FILE, `${JSON.stringify(ordered, null, 2)}\n`, 'utf8');
  console.log(`Metadata tersimpan untuk ${folders.length} folder hero di src/data/hok-heroes.json.`);
  console.log(`${failures.length} hero memerlukan pemeriksaan atau pelengkapan manual.`);
}

export { parseInfobox };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Sinkronisasi metadata HOK gagal: ${message}`);
    process.exitCode = 1;
  });
}
