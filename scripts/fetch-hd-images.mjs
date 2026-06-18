import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERPAPI_KEY = process.env.SERPAPI_KEY || '';
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'shops');

const CITIES = [
  { query: 'vape shop Sydney Australia storefront', city: 'sydney' },
  { query: 'vape shop Melbourne Australia storefront', city: 'melbourne' },
  { query: 'vape shop Brisbane Australia storefront', city: 'brisbane' },
  { query: 'vape shop Perth Australia storefront', city: 'perth' },
  { query: 'vape shop Adelaide Australia storefront', city: 'adelaide' },
  { query: 'vape shop Gold Coast Australia', city: 'gold-coast' },
  { query: 'vape shop Canberra Australia', city: 'canberra' },
  { query: 'vape shop Hobart Australia', city: 'hobart' },
  { query: 'vape shop Darwin Australia', city: 'darwin' },
  { query: 'vape shop Newcastle NSW Australia', city: 'newcastle' },
  { query: 'vape shop Wollongong Australia', city: 'wollongong' },
  { query: 'vape shop Geelong Australia', city: 'geelong' },
  { query: 'vape shop Townsville Australia', city: 'townsville' },
  { query: 'vape shop Cairns Australia', city: 'cairns' },
  { query: 'vape shop Sunshine Coast Australia', city: 'sunshine-coast' },
  { query: 'vape shop Toowoomba Australia', city: 'toowoomba' },
];

function fetchJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error(`JSON parse error: ${e.message}`)); }
      });
    }).on('error', reject);
  });
}

function downloadFile(url, dest, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Download timeout')), timeoutMs);
    const request = (reqUrl, redirectCount = 0) => {
      if (redirectCount > 5) { clearTimeout(timer); return reject(new Error('Too many redirects')); }
      const mod = reqUrl.startsWith('https') ? https : http;
      mod.get(reqUrl, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          let loc = res.headers.location;
          if (loc.startsWith('//')) loc = 'https:' + loc;
          else if (loc.startsWith('/')) loc = new URL(loc, reqUrl).href;
          return request(loc, redirectCount + 1);
        }
        if (res.statusCode !== 200) { clearTimeout(timer); return reject(new Error(`HTTP ${res.statusCode}`)); }
        const contentType = res.headers['content-type'] || '';
        if (!contentType.startsWith('image/')) { clearTimeout(timer); return reject(new Error(`Not an image: ${contentType}`)); }
        const file = fs.createWriteStream(dest);
        res.pipe(file);
        file.on('finish', () => { clearTimeout(timer); file.close(); resolve(); });
        file.on('error', (e) => { clearTimeout(timer); fs.unlink(dest, () => {}); reject(e); });
      }).on('error', (e) => { clearTimeout(timer); reject(e); });
    };
    request(url);
  });
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function main() {
  if (!SERPAPI_KEY) {
    console.error('Set SERPAPI_KEY env var');
    process.exit(1);
  }

  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  let totalDownloaded = 0;
  let totalFailed = 0;

  for (const { query, city } of CITIES) {
    const params = new URLSearchParams({
      engine: 'google_images',
      q: query,
      location: 'Australia',
      google_domain: 'google.com.au',
      hl: 'en',
      num: '20',
      api_key: SERPAPI_KEY,
    });
    const url = `https://serpapi.com/search.json?${params}`;
    console.log(`\nSearching images: ${query}`);

    try {
      const data = await fetchJSON(url);
      const results = data.images_results || [];
      console.log(`  Found ${results.length} image results`);

      let cityCount = 0;
      for (let i = 0; i < results.length && cityCount < 20; i++) {
        const img = results[i];
        const imgUrl = img.original;
        if (!imgUrl) continue;

        // Skip very small images
        if (img.original_width && img.original_width < 300) continue;
        if (img.original_height && img.original_height < 200) continue;

        cityCount++;
        const filename = `${city}-${cityCount}.jpg`;
        const dest = path.join(IMAGES_DIR, filename);

        try {
          await downloadFile(imgUrl, dest);
          const stats = fs.statSync(dest);
          if (stats.size < 5000) {
            fs.unlinkSync(dest);
            console.log(`  Skipped (too small): ${filename}`);
            cityCount--;
            continue;
          }
          console.log(`  Downloaded: ${filename} (${Math.round(stats.size / 1024)}KB)`);
          totalDownloaded++;
        } catch (e) {
          console.log(`  Failed: ${filename}: ${e.message}`);
          if (fs.existsSync(dest)) fs.unlinkSync(dest);
          cityCount--;
          totalFailed++;
        }
      }

      console.log(`  ${city}: ${cityCount} HD images saved`);
      await sleep(1500);
    } catch (e) {
      console.error(`  Error searching ${city}: ${e.message}`);
    }
  }

  console.log(`\nDone. Downloaded: ${totalDownloaded}, Failed: ${totalFailed}`);
}

main().catch(console.error);
