/** Made-up products for the concept shop. Any resemblance to a real brand is accidental. */

export type CategoryId = 'clothing' | 'shoes' | 'accessories' | 'beauty' | 'home' | 'tech';
export type Category = { id: CategoryId; name: string; icon: string };
export type Review = { name: string; stars: number; text: string };
export type Product = {
  id: string;
  name: string;
  brand: string;
  category: CategoryId;
  price: number;
  was?: number; // original price when on sale
  rating: number;
  reviewCount: number;
  icon: string;
  gradient: [string, string];
  colors?: { name: string; hex: string }[];
  sizes?: string[];
  stock: number;
  description: string;
  details: string[];
  reviews: Review[];
  isNew?: boolean;
};

export const categories: Category[] = [
  { id: 'clothing', name: 'Clothing', icon: 'shirt' },
  { id: 'shoes', name: 'Shoes', icon: 'footsteps' },
  { id: 'accessories', name: 'Accessories', icon: 'glasses' },
  { id: 'beauty', name: 'Beauty', icon: 'flower' },
  { id: 'home', name: 'Home', icon: 'home' },
  { id: 'tech', name: 'Tech', icon: 'headset' },
];

const APPAREL = ['XS', 'S', 'M', 'L', 'XL'];

export const products: Product[] = [
  {
    id: 'linen-shirt',
    name: 'Island Linen Shirt',
    brand: 'Cove Basics',
    category: 'clothing',
    price: 6800,
    was: 8500,
    rating: 4.7,
    reviewCount: 214,
    icon: 'shirt',
    gradient: ['#7DD3C0', '#0F766E'],
    sizes: APPAREL,
    stock: 24,
    colors: [
      { name: 'Sea glass', hex: '#9BD8CC' },
      { name: 'Sand', hex: '#E7D7BC' },
      { name: 'White', hex: '#FAFAF7' },
    ],
    description: 'A breathable linen shirt cut for hot days and breezy evenings.',
    details: ['100% linen', 'Relaxed fit', 'Machine wash cold'],
    reviews: [
      { name: 'Jordan P.', stars: 5, text: 'So light. Wore it to a wedding in Ochi and stayed cool.' },
      { name: 'Andre W.', stars: 4, text: 'Runs a little big, size down.' },
    ],
  },
  {
    id: 'sun-dress',
    name: 'Hibiscus Sun Dress',
    brand: 'Palm & Pearl',
    category: 'clothing',
    price: 9200,
    rating: 4.8,
    reviewCount: 168,
    isNew: true,
    icon: 'flower-outline',
    gradient: ['#FDA4AF', '#E11D48'],
    sizes: APPAREL,
    stock: 12,
    colors: [
      { name: 'Hibiscus', hex: '#E11D48' },
      { name: 'Ocean', hex: '#0369A1' },
    ],
    description: 'A floaty midi dress with a hibiscus print and side pockets.',
    details: ['Viscose', 'Midi length', 'Pockets'],
    reviews: [{ name: 'Kimone R.', stars: 5, text: 'Pockets! And the print is even brighter in person.' }],
  },
  {
    id: 'track-jacket',
    name: 'Reggae Road Track Jacket',
    brand: 'Yardline',
    category: 'clothing',
    price: 11500,
    rating: 4.6,
    reviewCount: 92,
    icon: 'shirt-outline',
    gradient: ['#FDE68A', '#15803D'],
    sizes: APPAREL,
    stock: 7,
    colors: [
      { name: 'Green and gold', hex: '#15803D' },
      { name: 'Black', hex: '#111827' },
    ],
    description: 'A retro track jacket with contrast stripes down the sleeves.',
    details: ['Recycled polyester', 'Zip pockets', 'Ribbed cuffs'],
    reviews: [{ name: 'Damion S.', stars: 5, text: 'Fits perfect and the colours pop.' }],
  },
  {
    id: 'runner',
    name: 'Blue Mountain Trail Runner',
    brand: 'Stride',
    category: 'shoes',
    price: 15900,
    was: 18900,
    rating: 4.7,
    reviewCount: 301,
    icon: 'footsteps',
    gradient: ['#93C5FD', '#1D4ED8'],
    sizes: ['7', '8', '9', '10', '11', '12'],
    stock: 18,
    colors: [
      { name: 'Sky', hex: '#3B82F6' },
      { name: 'Charcoal', hex: '#374151' },
    ],
    description: 'Grippy, cushioned trail shoes for hikes and morning runs.',
    details: ['Rubber lug sole', 'Breathable mesh', 'Weighs 280 g'],
    reviews: [{ name: 'Tanya L.', stars: 5, text: 'Did the Blue Mountain hike in these. Not a single blister.' }],
  },
  {
    id: 'slides',
    name: 'Cloud Slides',
    brand: 'Stride',
    category: 'shoes',
    price: 3900,
    rating: 4.5,
    reviewCount: 412,
    icon: 'water',
    gradient: ['#C4B5FD', '#7C3AED'],
    sizes: ['6', '7', '8', '9', '10', '11'],
    stock: 40,
    colors: [
      { name: 'Lilac', hex: '#A78BFA' },
      { name: 'Black', hex: '#111827' },
      { name: 'Bone', hex: '#E7E5E4' },
    ],
    description: 'Soft, squishy slides for the beach and the house.',
    details: ['EVA foam', 'Water friendly'],
    reviews: [{ name: 'Rushane B.', stars: 4, text: 'Comfy, but get a size up.' }],
  },
  {
    id: 'shades',
    name: 'Negril Polarised Sunglasses',
    brand: 'Coastline',
    category: 'accessories',
    price: 5400,
    rating: 4.6,
    reviewCount: 187,
    icon: 'glasses',
    gradient: ['#FCD34D', '#B45309'],
    stock: 30,
    colors: [
      { name: 'Tortoise', hex: '#92400E' },
      { name: 'Matte black', hex: '#1F2937' },
    ],
    description: 'Polarised lenses that cut glare off the water.',
    details: ['UV400', 'Polarised', 'Case included'],
    reviews: [{ name: 'Chris M.', stars: 5, text: 'Great on the boat. Feels solid.' }],
  },
  {
    id: 'tote',
    name: 'Woven Market Tote',
    brand: 'Palm & Pearl',
    category: 'accessories',
    price: 4800,
    rating: 4.9,
    reviewCount: 76,
    isNew: true,
    icon: 'bag-handle',
    gradient: ['#FDBA74', '#C2410C'],
    stock: 15,
    description: 'A hand-woven straw tote, big enough for the market or the beach.',
    details: ['Natural straw', 'Leather handles', 'Inner pocket'],
    reviews: [{ name: 'Sasha-Gaye T.', stars: 5, text: 'Beautiful and roomy.' }],
  },
  {
    id: 'watch',
    name: 'Tide Field Watch',
    brand: 'Harbour',
    category: 'accessories',
    price: 21500,
    rating: 4.7,
    reviewCount: 58,
    icon: 'watch',
    gradient: ['#A7F3D0', '#047857'],
    stock: 5,
    colors: [
      { name: 'Olive strap', hex: '#4D7C0F' },
      { name: 'Tan leather', hex: '#B45309' },
    ],
    description: 'A clean field watch, water resistant to 100 m.',
    details: ['Quartz movement', '38 mm case', '100 m water resistance'],
    reviews: [{ name: 'Kevin H.', stars: 5, text: 'Looks way more expensive than it is.' }],
  },
  {
    id: 'cocoa-butter',
    name: 'Raw Cocoa Body Butter',
    brand: 'Soursop Skin',
    category: 'beauty',
    price: 2600,
    rating: 4.8,
    reviewCount: 520,
    icon: 'flask',
    gradient: ['#D6B38A', '#7C4A1E'],
    stock: 60,
    description: 'Rich cocoa and shea body butter for dry skin.',
    details: ['200 ml', 'Cocoa and shea', 'No added fragrance'],
    reviews: [{ name: 'Monique F.', stars: 5, text: 'My skin drinks this up.' }],
  },
  {
    id: 'sunscreen',
    name: 'Reef-Safe Sunscreen SPF 50',
    brand: 'Soursop Skin',
    category: 'beauty',
    price: 3200,
    was: 3800,
    rating: 4.6,
    reviewCount: 233,
    icon: 'sunny',
    gradient: ['#FDE047', '#F97316'],
    stock: 45,
    description: 'Mineral sunscreen that rubs in clear.',
    details: ['SPF 50', 'Zinc oxide', '100 ml'],
    reviews: [{ name: 'Leah C.', stars: 4, text: 'No white cast on my skin, which is rare.' }],
  },
  {
    id: 'candle',
    name: 'Blue Mahoe Candle',
    brand: 'Hearth & Hill',
    category: 'home',
    price: 3500,
    rating: 4.7,
    reviewCount: 140,
    icon: 'flame',
    gradient: ['#99F6E4', '#0E7490'],
    stock: 22,
    description: 'Soy candle that smells like sea air and cedar.',
    details: ['Soy wax', '45-hour burn', 'Cotton wick'],
    reviews: [{ name: 'Natalie D.', stars: 5, text: 'Smells amazing and burns evenly.' }],
  },
  {
    id: 'hammock',
    name: 'Cotton Rope Hammock',
    brand: 'Hearth & Hill',
    category: 'home',
    price: 14500,
    rating: 4.8,
    reviewCount: 64,
    icon: 'leaf',
    gradient: ['#BBF7D0', '#16A34A'],
    stock: 9,
    colors: [
      { name: 'Natural', hex: '#E7D7BC' },
      { name: 'Teal', hex: '#0F766E' },
    ],
    description: 'A two-person rope hammock for the verandah.',
    details: ['Holds up to 200 kg', 'Hanging kit included'],
    reviews: [{ name: 'Gary N.', stars: 5, text: 'Sunday afternoons sorted.' }],
  },
  {
    id: 'mug',
    name: 'Blue Mountain Coffee Mug Set',
    brand: 'Hearth & Hill',
    category: 'home',
    price: 4200,
    rating: 4.6,
    reviewCount: 88,
    icon: 'cafe',
    gradient: ['#E9D5FF', '#6B21A8'],
    stock: 3,
    description: 'Two stoneware mugs with a glaze inspired by the mountains at dusk.',
    details: ['Set of two', '350 ml each', 'Dishwasher safe'],
    reviews: [{ name: 'Paula E.', stars: 4, text: 'Lovely glaze. Bit heavy.' }],
  },
  {
    id: 'speaker',
    name: 'Sound System Mini Speaker',
    brand: 'Volume',
    category: 'tech',
    price: 12900,
    was: 15900,
    rating: 4.7,
    reviewCount: 356,
    icon: 'musical-notes',
    gradient: ['#FCA5A5', '#B91C1C'],
    stock: 14,
    colors: [
      { name: 'Red', hex: '#DC2626' },
      { name: 'Black', hex: '#111827' },
    ],
    description: 'Splash-proof speaker with big bass for its size.',
    details: ['12-hour battery', 'Splash proof', 'Pairs two for stereo'],
    reviews: [{ name: 'Omari J.', stars: 5, text: 'Took it to the river. Bass is serious.' }],
  },
  {
    id: 'earbuds',
    name: 'Breeze Wireless Earbuds',
    brand: 'Volume',
    category: 'tech',
    price: 9900,
    rating: 4.4,
    reviewCount: 198,
    isNew: true,
    icon: 'headset',
    gradient: ['#CBD5E1', '#334155'],
    stock: 26,
    colors: [
      { name: 'White', hex: '#F8FAFC' },
      { name: 'Graphite', hex: '#334155' },
    ],
    description: 'Light earbuds with a pocket-size charging case.',
    details: ['24 hours with case', 'USB-C', 'Sweat resistant'],
    reviews: [{ name: 'Shanelle K.', stars: 4, text: 'Good sound for the price.' }],
  },
  {
    id: 'powerbank',
    name: 'Outage Power Bank 20,000 mAh',
    brand: 'Volume',
    category: 'tech',
    price: 6900,
    rating: 4.8,
    reviewCount: 274,
    icon: 'battery-charging',
    gradient: ['#86EFAC', '#166534'],
    stock: 33,
    description: 'Keeps two phones going through a long power cut.',
    details: ['20,000 mAh', 'Two USB-C ports', 'Fast charge'],
    reviews: [{ name: 'Devon A.', stars: 5, text: 'Saved me during the last outage.' }],
  },
];

export const byId = (id: string) => products.find((p) => p.id === id);

/**
 * Writes the shop server's live prices and stock over the built-in catalogue (the screens re-read
 * it on their next render). Rows for unknown products or with impossible values are skipped.
 * Returns true when anything changed.
 */
export function applyLiveCatalogue(rows: { id: string; price: number; was: number | null; stock: number }[]) {
  let changed = false;
  for (const r of rows) {
    const p = byId(r.id);
    const valid = Number.isInteger(r.price) && r.price > 0 && Number.isInteger(r.stock) && r.stock >= 0;
    if (!p || !valid) continue;
    const was = r.was && r.was > r.price ? r.was : undefined;
    if (p.price !== r.price || p.was !== was || p.stock !== r.stock) {
      p.price = r.price;
      p.was = was;
      p.stock = r.stock;
      changed = true;
    }
  }
  return changed;
}

export const PROMOS: Record<string, { label: string; pct?: number; freeShip?: boolean }> = {
  COVE10: { label: '10% off', pct: 10 },
  FREESHIP: { label: 'Free delivery', freeShip: true },
};

export const DELIVERY = [
  { id: 'standard', name: 'Standard delivery', note: '2 to 4 days, island-wide', fee: 800, days: 3 },
  { id: 'express', name: 'Express (Kingston)', note: 'Next day before 6 PM', fee: 1800, days: 1 },
  { id: 'pickup', name: 'Pick up in store', note: 'Ready in 2 hours, New Kingston', fee: 0, days: 0 },
] as const;
export type DeliveryId = (typeof DELIVERY)[number]['id'];
export const FREE_SHIP_OVER = 15000;
