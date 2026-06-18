import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOPS_FILE = path.join(__dirname, '..', 'src', 'data', 'shops.ts');
const MAPPING_FILE = path.join(__dirname, 'image-mapping.json');

const mapping = JSON.parse(fs.readFileSync(MAPPING_FILE, 'utf-8'));
let shopsContent = fs.readFileSync(SHOPS_FILE, 'utf-8');

// Group images by city
const imagesByCity = {};
for (const img of mapping) {
  if (!imagesByCity[img.city]) imagesByCity[img.city] = [];
  imagesByCity[img.city].push(img.filename);
}

// Map shop city fields to image city keys
const cityMapping = {
  'sydney': 'sydney',
  'melbourne': 'melbourne',
  'brisbane': 'brisbane',
  'perth': 'perth',
  'adelaide': 'adelaide',
  'gold-coast': 'gold-coast',
  'canberra': 'canberra',
  'hobart': 'hobart',
  'darwin': 'darwin',
  'newcastle': 'newcastle',
  'wollongong': 'wollongong',
  'geelong': 'geelong',
  'townsville': 'townsville',
  'cairns': 'cairns',
  'sunshine-coast': 'sunshine-coast',
  'toowoomba': 'toowoomba',
};

// Track usage per city
const usageIndex = {};
for (const city of Object.keys(imagesByCity)) {
  usageIndex[city] = 0;
}

// Find all photos: [] entries and replace them with assigned images
// We need to figure out the city for each shop entry
// Parse the file to find city and photos fields in sequence

const lines = shopsContent.split('\n');
let currentCity = null;
let modified = 0;

for (let i = 0; i < lines.length; i++) {
  const cityMatch = lines[i].match(/city:\s*['"]([^'"]+)['"]/);
  if (cityMatch) {
    currentCity = cityMatch[1];
  }

  if (lines[i].match(/photos:\s*\[\s*\]/) && currentCity) {
    // Find the image city key
    let imgCity = cityMapping[currentCity];

    // For suburbs, map to parent city
    if (!imgCity) {
      // Check if this city is a suburb of a known city
      // suburbs use city slug of the parent city in the data
      // Actually in shops.ts, city field is the city slug, so it should match
      // For any unmapped city, use a fallback
      imgCity = 'sydney'; // fallback
    }

    const images = imagesByCity[imgCity];
    if (images && images.length > 0) {
      const idx = usageIndex[imgCity] % images.length;
      const filename = images[idx];
      usageIndex[imgCity] = idx + 1;
      lines[i] = lines[i].replace('photos: []', `photos: ['/images/shops/${filename}']`);
      modified++;
    }
  }
}

fs.writeFileSync(SHOPS_FILE, lines.join('\n'));
console.log(`Updated ${modified} shop entries with photos.`);
console.log('Image usage per city:');
for (const [city, count] of Object.entries(usageIndex)) {
  console.log(`  ${city}: ${count} shops assigned`);
}
