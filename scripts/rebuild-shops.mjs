import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import https from 'https';
import http from 'http';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERPAPI_KEY = process.env.SERPAPI_KEY || '';
const IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'shops');
const OUTPUT_FILE = path.join(__dirname, 'real-shops.json');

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

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const request = (reqUrl, redirectCount = 0) => {
      if (redirectCount > 5) return reject(new Error('Too many redirects'));
      const mod = reqUrl.startsWith('https') ? https : http;
      mod.get(reqUrl, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return request(res.headers.location, redirectCount + 1);
        }
        if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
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

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

async function main() {
  if (!SERPAPI_KEY) {
    console.error('Set SERPAPI_KEY env var');
    process.exit(1);
  }

  fs.mkdirSync(IMAGES_DIR, { recursive: true });
  const allShops = [];
  const seenSlugs = new Set();

  for (const { query, state, city } of CITIES) {
    const params = new URLSearchParams({
      engine: 'google_local',
      q: query,
      location: 'Australia',
      google_domain: 'google.com.au',
      hl: 'en',
      api_key: SERPAPI_KEY,
    });
    const url = `https://serpapi.com/search.json?${params}`;
    console.log(`Searching: ${query}`);

    try {
      const data = await fetchJSON(url);
      const results = data.local_results || [];
      console.log(`  Found ${results.length} results`);

      for (let i = 0; i < results.length; i++) {
        const r = results[i];
        if (!r.title || !r.thumbnail) continue;

        const cleanName = r.title.replace(/\|.*$/, '').replace(/[-–—].*$/, '').trim();
        if (!cleanName || cleanName.length < 3) continue;

        let baseSlug = slugify(cleanName);
        if (!baseSlug) continue;

        // Make slug unique
        let slug = `${baseSlug}-${city}`;
        if (seenSlugs.has(slug)) {
          slug = `${baseSlug}-${city}-${i}`;
        }
        if (seenSlugs.has(slug)) continue;
        seenSlugs.add(slug);

        // Download image
        const filename = `${city}-${i + 1}.jpg`;
        const imgDest = path.join(IMAGES_DIR, filename);
        if (!fs.existsSync(imgDest)) {
          try {
            await downloadFile(r.thumbnail, imgDest);
            console.log(`  Downloaded: ${filename}`);
          } catch (e) {
            console.log(`  Failed image: ${filename}: ${e.message}`);
            continue;
          }
        }

        allShops.push({
          name: cleanName,
          slug,
          address: r.address || `${cleanName}, ${city}`,
          city,
          state,
          coordinates: r.gps_coordinates || { latitude: 0, longitude: 0 },
          rating: r.rating || 4.0,
          reviews: r.reviews || 0,
          phone: r.phone || '',
          website: r.website || '',
          type: r.type || '',
          thumbnail: r.thumbnail,
          photo: `/images/shops/${filename}`,
          hours: r.operating_hours || null,
        });
      }

      await sleep(1500);
    } catch (e) {
      console.error(`  Error: ${e.message}`);
    }
  }

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(allShops, null, 2));
  console.log(`\nSaved ${allShops.length} real shops to ${OUTPUT_FILE}`);
}

main().catch(console.error);
