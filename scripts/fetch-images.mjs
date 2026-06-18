import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERPAPI_KEY = process.env.SERPAPI_KEY || '';
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'shops');
const SHOPS_FILE = path.join(__dirname, '..', 'src', 'data', 'shops.ts');

const CITIES = [
  { query: 'vape shop Sydney', state: 'NSW', city: 'sydney' },
  { query: 'vape shop Melbourne', state: 'VIC', city: 'melbourne' },
  { query: 'vape shop Brisbane', state: 'QLD', city: 'brisbane' },
  { query: 'vape shop Perth', state: 'WA', city: 'perth' },
  { query: 'vape shop Adelaide', state: 'SA', city: 'adelaide' },
  { query: 'vape shop Gold Coast', state: 'QLD', city: 'gold-coast' },
  { query: 'vape shop Canberra', state: 'ACT', city: 'canberra' },
  { query: 'vape shop Hobart', state: 'TAS', city: 'hobart' },
  { query: 'vape shop Darwin', state: 'NT', city: 'darwin' },
  { query: 'vape shop Newcastle NSW', state: 'NSW', city: 'newcastle' },
  { query: 'vape shop Wollongong', state: 'NSW', city: 'wollongong' },
  { query: 'vape shop Geelong', state: 'VIC', city: 'geelong' },
  { query: 'vape shop Townsville', state: 'QLD', city: 'townsville' },
  { query: 'vape shop Cairns', state: 'QLD', city: 'cairns' },
  { query: 'vape shop Sunshine Coast', state: 'QLD', city: 'sunshine-coast' },
  { query: 'vape shop Toowoomba', state: 'QLD', city: 'toowoomba' },
];

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    mod.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse error: ${e.message}`)); }
      });
    }).on('error', reject);
  });
}

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const request = (reqUrl, redirectCount = 0) => {
      if (redirectCount > 5) return reject(new Error('Too many redirects'));
      mod.get(reqUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return request(res.headers.location, redirectCount + 1);
        }
        if (res.statusCode !== 200) {
          return reject(new Error(`HTTP ${res.statusCode}`));
        }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on('finish', () => { file.close(); resolve(); });
        file.on('error', (e) => { fs.unlink(dest, () => {}); reject(e); });
      }).on('error', reject);
    };
    request(url);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function searchVapeShops(query) {
  const params = new URLSearchParams({
    engine: 'google_local',
    q: query,
    location: 'Australia',
    google_domain: 'google.com.au',
    hl: 'en',
    api_key: SERPAPI_KEY,
  });
  const url = `https://serpapi.com/search.json?${params}`;
  console.log(`  Searching: ${query}`);
  const data = await fetchJSON(url);
  return data.local_results || [];
}

async function main() {
  fs.mkdirSync(IMAGES_DIR, { recursive: true });

  const allImages = []; // { city, filename, thumbnailUrl }
  let totalDownloaded = 0;

  for (const { query, state, city } of CITIES) {
    try {
      const results = await searchVapeShops(query);
      console.log(`  Found ${results.length} results for ${city}`);

      let cityCount = 0;
      for (const result of results) {
        const thumb = result.thumbnail;
        if (!thumb) continue;

        const idx = cityCount + 1;
        const filename = `${city}-${idx}.jpg`;
        const dest = path.join(IMAGES_DIR, filename);

        if (fs.existsSync(dest)) {
          console.log(`  Skip (exists): ${filename}`);
          allImages.push({ city, state, filename, title: result.title || '' });
          cityCount++;
          continue;
        }

        try {
          await downloadFile(thumb, dest);
          console.log(`  Downloaded: ${filename}`);
          allImages.push({ city, state, filename, title: result.title || '' });
          cityCount++;
          totalDownloaded++;
        } catch (e) {
          console.log(`  Failed to download ${filename}: ${e.message}`);
        }
      }

      await sleep(1500);
    } catch (e) {
      console.error(`  Error searching ${city}: ${e.message}`);
    }
  }

  console.log(`\nTotal images downloaded: ${totalDownloaded}`);
  console.log(`Total images available: ${allImages.length}`);

  // Save mapping
  const mappingPath = path.join(__dirname, 'image-mapping.json');
  fs.writeFileSync(mappingPath, JSON.stringify(allImages, null, 2));
  console.log(`Mapping saved to: ${mappingPath}`);
}

main().catch(console.error);
