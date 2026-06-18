export interface State {
  name: string;
  abbreviation: string;
  slug: string;
}

export interface Location {
  name: string;
  slug: string;
  type: 'state' | 'city' | 'suburb';
  state: string; // abbreviation
  parentCity?: string; // slug of parent city, for suburbs
  coordinates: { lat: number; lng: number };
  description: string;
  population?: number;
}

export interface Shop {
  name: string;
  slug: string;
  address: string;
  city: string; // location slug
  state: string; // abbreviation
  suburb?: string; // location slug
  coordinates: { lat: number; lng: number };
  rating: number;
  reviewCount: number;
  phone: string;
  website?: string;
  hours: { day: string; open: string; close: string }[];
  productTypes: string[]; // category slugs
  brands: string[]; // brand slugs
  photos: string[];
  description: string;
  featured?: boolean;
  verified?: boolean;
}

export interface Brand {
  name: string;
  slug: string;
  logo: string;
  description: string;
  longDescription: string;
  productTypes: string[];
  popularProducts: { name: string; puffs?: string; description: string }[];
  origin: string;
  website?: string;
}

export interface Category {
  name: string;
  slug: string;
  description: string;
  icon: string;
  longDescription: string;
}

export interface Review {
  shopSlug: string;
  author: string;
  rating: number;
  date: string;
  text: string;
  helpful: number;
}

export interface BlogPost {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  author: string;
  date: string;
  readingTime: number;
  category: string;
  tags: string[];
  featuredImage: string;
}

export interface FAQ {
  question: string;
  answer: string;
}
