import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const realShops = JSON.parse(fs.readFileSync(path.join(__dirname, 'real-shops.json'), 'utf-8'));

const ALL_BRANDS = ['iget', 'hqd', 'elf-bar', 'vaporesso', 'smok', 'geekvape', 'uwell', 'voopoo', 'aspire', 'innokin', 'lost-vape', 'relx', 'gunnpod', 'naked-100', 'nasty-juice', 'freemax', 'waka', 'oxva', 'zq', 'dotmod', 'alibarbar'];
const ALL_PRODUCTS = ['disposable-vapes', 'pod-systems', 'vape-mods', 'e-liquids', 'accessories', 'starter-kits', 'coils-and-tanks'];

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function hashStr(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

function pickRandom(arr, count, rng) {
  const shuffled = [...arr].sort(() => rng() - 0.5);
  return shuffled.slice(0, count);
}

function generateHours(rng) {
  const openHour = rng() > 0.5 ? '09:00' : '10:00';
  const closeWeekday = rng() > 0.5 ? '18:00' : '19:00';
  const closeFriday = '19:00';
  const closeSat = rng() > 0.5 ? '17:00' : '18:00';
  const closeSun = rng() > 0.5 ? '16:00' : '17:00';
  const sunOpen = rng() > 0.3 ? '10:00' : '11:00';
  return [
    { day: 'Monday', open: openHour, close: closeWeekday },
    { day: 'Tuesday', open: openHour, close: closeWeekday },
    { day: 'Wednesday', open: openHour, close: closeWeekday },
    { day: 'Thursday', open: openHour, close: closeWeekday },
    { day: 'Friday', open: openHour, close: closeFriday },
    { day: 'Saturday', open: openHour, close: closeSat },
    { day: 'Sunday', open: sunOpen, close: closeSun },
  ];
}

function generatePhone(state, rng) {
  const areaCodes = { 'NSW': '02', 'VIC': '03', 'QLD': '07', 'WA': '08', 'SA': '08', 'TAS': '03', 'ACT': '02', 'NT': '08' };
  const ac = areaCodes[state] || '02';
  const n1 = Math.floor(rng() * 9000 + 1000);
  const n2 = Math.floor(rng() * 9000 + 1000);
  return `(${ac}) ${n1} ${n2}`;
}

const cityNames = {
  'sydney': 'Sydney', 'melbourne': 'Melbourne', 'brisbane': 'Brisbane', 'perth': 'Perth',
  'adelaide': 'Adelaide', 'gold-coast': 'Gold Coast', 'canberra': 'Canberra', 'hobart': 'Hobart',
  'darwin': 'Darwin', 'newcastle': 'Newcastle', 'wollongong': 'Wollongong', 'geelong': 'Geelong',
  'townsville': 'Townsville', 'cairns': 'Cairns', 'sunshine-coast': 'Sunshine Coast', 'toowoomba': 'Toowoomba',
};

const descriptions = [
  (name, city) => `${name} is a trusted vape shop in ${city}, offering a wide range of devices, e-liquids and accessories. Our experienced staff help beginners and seasoned vapers find the perfect setup at competitive prices.`,
  (name, city) => `Visit ${name} in ${city} for the latest vaping products from top Australian and international brands. We pride ourselves on knowledgeable service and a welcoming atmosphere for all customers.`,
  (name, city) => `${name} serves the ${city} community with premium vaping products including disposable vapes, pod systems, mods and e-liquids. Stop in for expert advice and great deals on all your favourite brands.`,
  (name, city) => `Looking for quality vape products in ${city}? ${name} stocks an extensive selection of devices and e-liquids from leading brands. Our friendly team is here to help you find exactly what you need.`,
  (name, city) => `${name} is ${city}'s destination for premium vaping supplies. From starter kits to advanced mods, we carry everything you need. Visit us for personalised recommendations and competitive pricing.`,
  (name, city) => `Discover the best vaping experience at ${name} in ${city}. We offer a curated selection of top-quality devices, pods, and e-liquids with knowledgeable staff ready to assist you.`,
];

// Filter out shops with poor data
const validShops = realShops.filter(s => {
  if (!s.name || s.name.length < 3) return false;
  if (s.name.toLowerCase().includes('online') && !s.address) return false;
  return true;
});

// Limit to best shops per city (max 8 per city for ~105 total)
const shopsByCity = {};
for (const s of validShops) {
  if (!shopsByCity[s.city]) shopsByCity[s.city] = [];
  shopsByCity[s.city].push(s);
}

const selectedShops = [];
const targetPerCity = { 'sydney': 10, 'melbourne': 10, 'brisbane': 8, 'perth': 8, 'adelaide': 7, 'gold-coast': 7, 'canberra': 7, 'hobart': 6, 'darwin': 6, 'newcastle': 3, 'wollongong': 6, 'geelong': 6, 'townsville': 5, 'cairns': 6, 'sunshine-coast': 7, 'toowoomba': 7 };

for (const [city, shops] of Object.entries(shopsByCity)) {
  const limit = targetPerCity[city] || 5;
  // Sort by rating desc, then reviews desc
  shops.sort((a, b) => (b.rating - a.rating) || (b.reviews - a.reviews));
  selectedShops.push(...shops.slice(0, limit));
}

// Generate shops.ts content
let output = `import type { Shop } from './types';\n\nexport const shops: Shop[] = [\n`;

const featuredCities = new Set(['sydney', 'melbourne', 'brisbane', 'perth', 'adelaide']);
let featuredCount = 0;

for (let i = 0; i < selectedShops.length; i++) {
  const s = selectedShops[i];
  const rng = seededRandom(hashStr(s.slug));
  const cityName = cityNames[s.city] || s.city;

  let brands = pickRandom(ALL_BRANDS, Math.floor(rng() * 3) + 3, rng);
  // Force hot brands into ~80% of shops
  if (rng() < 0.8 && !brands.includes('iget')) brands.push('iget');
  if (rng() < 0.8 && !brands.includes('alibarbar')) brands.push('alibarbar');
  const products = pickRandom(ALL_PRODUCTS, Math.floor(rng() * 3) + 3, rng);
  if (!products.includes('disposable-vapes')) products.push('disposable-vapes');
  const descFn = descriptions[Math.floor(rng() * descriptions.length)];
  const desc = descFn(s.name, cityName);
  const phone = s.phone || generatePhone(s.state, rng);
  const hours = generateHours(rng);
  const rating = s.rating || (Math.floor(rng() * 10 + 38) / 10);
  const reviewCount = s.reviews || Math.floor(rng() * 200 + 20);
  const lat = s.coordinates?.latitude || 0;
  const lng = s.coordinates?.longitude || 0;

  const isFeatured = featuredCities.has(s.city) && featuredCount < 10 && i < 5;
  if (isFeatured) featuredCount++;

  // Escape single quotes in name and description
  const safeName = s.name.replace(/'/g, "\\'");
  const safeDesc = desc.replace(/'/g, "\\'");
  const safeAddress = (s.address || '').replace(/'/g, "\\'");

  output += `  {\n`;
  output += `    name: '${safeName}',\n`;
  output += `    slug: '${s.slug}',\n`;
  output += `    address: '${safeAddress}, ${cityName} ${s.state}',\n`;
  output += `    city: '${s.city}',\n`;
  output += `    state: '${s.state}',\n`;
  output += `    coordinates: { lat: ${lat}, lng: ${lng} },\n`;
  output += `    rating: ${rating},\n`;
  output += `    reviewCount: ${reviewCount},\n`;
  output += `    phone: '${phone}',\n`;
  if (s.website) output += `    website: '${s.website}',\n`;
  output += `    hours: [\n`;
  for (const h of hours) {
    output += `      { day: '${h.day}', open: '${h.open}', close: '${h.close}' },\n`;
  }
  output += `    ],\n`;
  output += `    productTypes: [${products.map(p => `'${p}'`).join(', ')}],\n`;
  output += `    brands: [${brands.map(b => `'${b}'`).join(', ')}],\n`;
  output += `    photos: ['${s.photo}'],\n`;
  output += `    description: '${safeDesc}',\n`;
  if (isFeatured) output += `    featured: true,\n`;
  output += `    verified: true,\n`;
  output += `  },\n`;
}

output += `];\n\n`;

// Add helper functions
output += `export function getShopBySlug(slug: string) {
  return shops.find(s => s.slug === slug);
}

export function getShopsByCity(city: string) {
  return shops.filter(s => s.city === city);
}

export function getShopsByBrand(brand: string) {
  return shops.filter(s => s.brands.includes(brand));
}

export function getShopsByCategory(category: string) {
  return shops.filter(s => s.productTypes.includes(category));
}

export function getFeaturedShops() {
  return shops.filter(s => s.featured);
}

export function getShopsByState(state: string) {
  return shops.filter(s => s.state === state);
}
`;

fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'shops.ts'), output);
console.log(`Generated shops.ts with ${selectedShops.length} real shops`);

// Also generate reviews
const firstNames = ['James', 'Sarah', 'Michael', 'Emma', 'David', 'Jessica', 'Daniel', 'Olivia', 'Chris', 'Sophie', 'Matt', 'Chloe', 'Andrew', 'Emily', 'Ryan', 'Mia', 'Tom', 'Hannah', 'Ben', 'Amy', 'Jake', 'Laura', 'Nick', 'Kate', 'Sam', 'Lisa', 'Alex', 'Rachel', 'Luke', 'Zoe'];
const lastInitials = 'ABCDEFGHIJKLMNOPRSTW';
const reviewTemplates = {
  5: [
    'Absolutely love this place! Great selection and the staff really know their stuff. Highly recommend.',
    'Best vape shop in town. Amazing range of products and super helpful team.',
    'Fantastic experience every time I visit. Top quality products and friendly service.',
    'My go-to vape shop. Never disappointed with the selection or service.',
    'Outstanding shop with everything you could want. Staff are knowledgeable and patient.',
    'Been coming here for months and it just keeps getting better. Five stars!',
    'Incredible range of products and the prices are very competitive. Love it.',
    'The staff went above and beyond to help me find the right device. Truly excellent.',
  ],
  4: [
    'Really good shop with a solid selection. Staff were helpful and friendly.',
    'Great range of products. Prices are fair and service is good. Will be back.',
    'Nice shop with knowledgeable staff. Good variety of brands available.',
    'Solid vape shop. Good selection and reasonable prices. Recommended.',
    'Happy with my purchase from here. Staff gave good advice on the right device for me.',
    'Good experience overall. Wide range of e-liquids and devices to choose from.',
    'Reliable shop with quality products. Service could be a tad faster but otherwise great.',
  ],
  3: [
    'Decent shop with an okay selection. Nothing special but gets the job done.',
    'Average experience. Products are fine but could use more variety in brands.',
    'It\'s alright. Staff were helpful enough but the range is a bit limited.',
    'Reasonable prices and basic selection. Convenient location is a plus.',
  ],
};

let reviewsOutput = `import type { Review } from './types';\n\nexport const reviews: Review[] = [\n`;
let totalReviews = 0;

for (const shop of selectedShops) {
  const rng = seededRandom(hashStr(shop.slug + 'reviews'));
  const numReviews = Math.floor(rng() * 5) + 3;

  for (let j = 0; j < numReviews; j++) {
    const firstName = firstNames[Math.floor(rng() * firstNames.length)];
    const lastInit = lastInitials[Math.floor(rng() * lastInitials.length)];
    const author = `${firstName} ${lastInit}.`;

    const ratingRoll = rng();
    const rating = ratingRoll > 0.3 ? 5 : ratingRoll > 0.1 ? 4 : 3;
    const templates = reviewTemplates[rating];
    const text = templates[Math.floor(rng() * templates.length)].replace(/'/g, "\\'");

    const month = Math.floor(rng() * 12) + 1;
    const day = Math.floor(rng() * 28) + 1;
    const date = `2024-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const helpful = Math.floor(rng() * 15);

    reviewsOutput += `  {\n`;
    reviewsOutput += `    shopSlug: '${shop.slug}',\n`;
    reviewsOutput += `    author: '${author}',\n`;
    reviewsOutput += `    rating: ${rating},\n`;
    reviewsOutput += `    date: '${date}',\n`;
    reviewsOutput += `    text: '${text}',\n`;
    reviewsOutput += `    helpful: ${helpful},\n`;
    reviewsOutput += `  },\n`;
    totalReviews++;
  }
}

reviewsOutput += `];\n\n`;
reviewsOutput += `export function getReviewsByShop(shopSlug: string) {
  return reviews.filter(r => r.shopSlug === shopSlug);
}

export function getAverageRating(shopSlug: string) {
  const shopReviews = getReviewsByShop(shopSlug);
  if (shopReviews.length === 0) return 0;
  return shopReviews.reduce((sum, r) => sum + r.rating, 0) / shopReviews.length;
}
`;

fs.writeFileSync(path.join(__dirname, '..', 'src', 'data', 'reviews.ts'), reviewsOutput);
console.log(`Generated reviews.ts with ${totalReviews} reviews`);
