const SITE_NAME = 'VapeShopAus';
const SITE_URL = 'https://au.vape-shop-near-me.com';

export { SITE_NAME, SITE_URL };

export function generatePageTitle(...parts: string[]): string {
  return [...parts, SITE_NAME].join(' | ');
}

export function generateCanonicalUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${SITE_URL}${cleanPath}`;
}

export function truncateDescription(text: string, maxLength = 160): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3).replace(/\s+\S*$/, '') + '...';
}
