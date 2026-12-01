import type { CatalogCategory, Product, ProductCategory, StockStatus } from '@/types/product';

type Seed = {
  id: string;
  name: string;
  price: number;
  detail: string;
  source?: string;
  imageUrl?: string;
  rating?: number;
  ratingCount?: number;
  stockStatus?: StockStatus;
  specifications?: Record<string, string>;
};

const aoSmithSource = 'https://www.aosmithindia.com/product-category/water-purifier/';
const aquaguardSource = 'https://www.eurekaforbes.com/c/water-purifiers';
const aquaguardHotSource = 'https://www.eurekaforbes.com/c/aquaguard-water-purifiers/hot-and-ambient-purifier';
const kentSource = 'https://www.kent.co.in/collections/all/smart-water-purifiers';
const vguardSource = 'https://vguard.com/collections/water-purifiers';
const pureitSource = 'https://www.pureitwater.com/in';
const livpureSource = 'https://livpure.com/collections/ro-water-purifier';
const havellsSource = 'https://www.croma.com/havells-water-purifiers-%26-dispensers/bc/b-0717-800';
const kentSpareSource = 'https://www.kent.co.in/pages/kent-spare-parts-price-list';

function purifier(brand: string, seed: Seed): Product {
  return {
    id: seed.id,
    name: seed.name,
    brand,
    category: 'Water Purifiers',
    detail: seed.detail,
    description: seed.detail + '. See the linked manufacturer listing for current specifications, water-source suitability, installation details, warranty, and availability.',
    price: seed.price,
    dealerPrice: null,
    rating: seed.rating ?? null,
    ratingCount: seed.ratingCount ?? 0,
    stockStatus: seed.stockStatus ?? 'check-availability',
    specifications: seed.specifications ?? { 'Purification system': seed.detail },
    imageUrl: seed.imageUrl ?? null,
    sourceUrl: seed.source ?? aoSmithSource,
  };
}

const aoSmith = [
  { id: 'ao-x5-plus', name: 'A. O. Smith X5+', price: 22800, detail: 'Under-counter RO purifier with 6-stage purification.' },
  { id: 'ao-z2-pro-vogue-walnut', name: 'A. O. Smith Z2 Pro Vogue (Walnut)', price: 29990, detail: 'Under-sink RO purifier in walnut finish.' },
  { id: 'ao-p8-pro', name: 'A. O. Smith P8 Pro', price: 30100, detail: 'RO purifier with instant hot water and antioxidant technology.' },
  { id: 'ao-z3-onyx-black', name: 'A. O. Smith Z3 (Onyx Black)', price: 29990, detail: 'Under-sink RO purifier with high water recovery.' },
  { id: 'ao-x9-black', name: 'A. O. Smith X9 Black', price: 21000, detail: 'RO purifier with Silver Shield membrane and copper-fortified mineralizer.' },
  { id: 'ao-proplanet-p4-pro', name: 'A. O. Smith ProPlanet P4 Pro', price: 24900, detail: '8-stage RO purifier with UV LED in-tank.' },
  { id: 'ao-proplanet-p3-pro', name: 'A. O. Smith ProPlanet P3 Pro', price: 23000, detail: '5-star rated 8-stage RO purifier.' },
  { id: 'ao-z2-pro', name: 'A. O. Smith Z2 Pro', price: 27100, detail: 'Under-counter RO purification with mineral technology.', imageUrl: 'https://www.aosmithindia.com/wp-content/uploads/2023/06/My-project-1200x1200.png' },
  { id: 'ao-x2-neo-plus', name: 'A. O. Smith X2 Neo+', price: 12600, detail: 'UV purifier for low-TDS municipal water.' },
  { id: 'ao-x2-neo', name: 'A. O. Smith X2 Neo', price: 11600, detail: '5-stage UV purifier for municipal water.' },
  { id: 'ao-intelli-uv-pro', name: 'A. O. Smith Intelli UV Pro', price: 20200, detail: '6-stage UV water purifier.' },
  { id: 'ao-x6-plus', name: 'A. O. Smith X6+', price: 19000, detail: 'RO purifier with Silver Charged Membrane Technology and alkaline MIN-TECH.' },
  { id: 'ao-intelli-uv', name: 'A. O. Smith Intelli UV', price: 12100, detail: 'UV water purification system.' },
  { id: 'ao-intelli-uv-plus', name: 'A. O. Smith Intelli UV+', price: 13600, detail: 'UV water purification system with enhanced filtration.' },
  { id: 'ao-proplanet-p6', name: 'A. O. Smith ProPlanet P6', price: 31100, detail: '8-stage RO purifier with hot water at 45°C and 80°C.' },
  { id: 'ao-proplanet-p7', name: 'A. O. Smith ProPlanet P7', price: 33100, detail: '8-stage RO purifier with hot water dispensing.' },
  { id: 'ao-proplanet-p5', name: 'A. O. Smith ProPlanet P5', price: 24500, detail: '8-stage RO purifier with 10-litre storage.' },
  { id: 'ao-proplanet-p3', name: 'A. O. Smith ProPlanet P3', price: 22500, detail: '8-stage RO purification.' },
  { id: 'ao-proplanet-p4', name: 'A. O. Smith ProPlanet P4', price: 24400, detail: '8-stage RO purification with UV LED in-tank.' },
  { id: 'ao-z5', name: 'A. O. Smith Z5', price: 20475, detail: 'RO purifier with alkaline MIN-TECH.' },
  { id: 'ao-z2-plus', name: 'A. O. Smith Z2+', price: 25900, detail: 'Under-counter RO purifier with 6-stage purification.' },
  { id: 'ao-z8', name: 'A. O. Smith Z8', price: 30600, detail: '8-stage RO purifier with hot water dispensing.' },
  { id: 'ao-z9', name: 'A. O. Smith Z9', price: 32500, detail: '8-stage RO purifier with selectable hot-water temperatures.' },
  { id: 'ao-z1', name: 'A. O. Smith Z1', price: 19600, detail: 'UV+UF purifier with 5-stage purification.' },
  { id: 'ao-x2', name: 'A. O. Smith X2', price: 12700, detail: 'Compact UV+UF water purifier.' },
  { id: 'ao-x7-plus', name: 'A. O. Smith X7+', price: 21200, detail: '8-stage RO purifier for water up to 3000 ppm TDS.' },
  { id: 'ao-x3', name: 'A. O. Smith X3', price: 13000, detail: 'Compact RO purifier with 6-stage purification.' },
  { id: 'ao-x3-plus', name: 'A. O. Smith X3+', price: 15300, detail: 'Compact RO purifier with 6-stage purification.' },
  { id: 'ao-x5-plus-neo', name: 'A. O. Smith X5+ Neo', price: 22800, detail: 'Under-counter RO purifier with MIN-TECH.' },
  { id: 'ao-z2-pro-vogue-midnight', name: 'A. O. Smith Z2 Pro Vogue (Midnight Black)', price: 28100, detail: 'Under-sink RO purifier in midnight black finish.' },
].map((item) => ({ ...item, source: aoSmithSource }));

const aquaguardProducts: Seed[] = [
  { id: 'aquaguard-ritz-pro-2x', name: 'Aquaguard Enrich Ritz Pro 2X RO+UV Smart IoT', price: 19499, detail: '9-stage RO+UV purifier with active copper and smart monitoring.', imageUrl: 'https://www.eurekaforbes.com/cms/assets/prod/1_1d0685a53d.png' },
  { id: 'aquaguard-nova-pro-2x', name: 'Aquaguard Aspire Nova Pro 2X RO+UV', price: 27999, detail: 'RO+UV stainless-steel purifier with active copper and 2X filter life.' },
  { id: 'aquaguard-ritz-pro-ss', name: 'Aquaguard Enrich Ritz Pro 2X RO+UV Stainless Steel IoT', price: 23199, detail: '9-stage smart RO+UV purifier with stainless-steel tank and active copper.' },
  { id: 'aquaguard-jazz-2x', name: 'Aquaguard Enrich Jazz 2X RO+UV Stainless Steel IoT', price: 36500, detail: 'RO+UV stainless-steel smart purifier with active copper.' },
  { id: 'aquaguard-stylo-2x', name: 'Aquaguard Enrich Stylo 2X RO+UV Stainless Steel IoT', price: 25499, detail: 'RO+UV stainless-steel purifier with active copper.' },
  { id: 'aquaguard-glam-2x', name: 'Aquaguard Glam 2X RO+UV Stainless Steel IoT', price: 25499, detail: 'RO+UV stainless-steel purifier with active copper.' },
  { id: 'aquaguard-glam-minerals-4x', name: 'Aquaguard Enrich Glam Minerals 4X RO+UV', price: 38000, detail: 'RO+UV purifier with active copper, alkaline boost, and extended filter life.' },
  { id: 'aquaguard-blaze-2x', name: 'Aquaguard Aspire Blaze 2X RO+UV', price: 28999, detail: '9-stage stainless-steel RO+UV purifier with hot and ambient dispensing.' },
  { id: 'aquaguard-blaze-insta-ws', name: 'Aquaguard Aspire Blaze Insta WS RO+UV', price: 24999, detail: 'Stainless-steel RO+UV purifier with hot and ambient water.' },
  { id: 'aquaguard-blaze-insta-uv-uf', name: 'Aquaguard Aspire Blaze Insta UV+UF', price: 20199, detail: 'UV+UF purifier with hot and ambient water dispensing.' },
  { id: 'aquaguard-blaze-slim', name: 'Aquaguard Aspire Blaze Slim RO+UV', price: 17999, detail: 'Slim stainless-steel RO+UV hot and ambient purifier.' },
  { id: 'aquaguard-halo-uv-hmr', name: 'Aquaguard Aspire Halo 2X UV+HMR', price: 19699, detail: '10-stage UV purifier with heavy-metal removal and water-quality indicator.' },
  { id: 'aquaguard-sure-delight-2x', name: 'Aquaguard Sure Delight 2X UV+UF', price: 9999, detail: '6-stage UV+UF purifier with extended filter life.' },
  { id: 'aquaguard-marvel-2x', name: 'Aquaguard Enrich Marvel 2X UV+UF Stainless Steel Copper', price: 14499, detail: '9-stage UV+UF purifier with stainless-steel tank and active copper.' },
  { id: 'aquaguard-sure-delight-nxt', name: 'Aquaguard Sure Delight NXT RO+UV+UF', price: 10499, detail: 'RO+UV+UF purifier with mineral enrichment.' },
  { id: 'aquaguard-aura', name: 'Aquaguard Enrich Aura UV+UF Copper', price: 9799, detail: 'UV+UF purifier with active copper.' },
  { id: 'aquaguard-nexen-2x', name: 'Aquaguard Enrich Nexen 2X RO+UV', price: 19999, detail: '12-stage RO+UV purifier with active copper and alkaline boost.' },
  { id: 'aquaguard-glow-2x', name: 'Aquaguard Aspire Glow 2X RO+UV', price: 16999, detail: '12-stage RO+UV purifier with active copper and alkaline boost.' },
];

const kentProducts: Seed[] = [
  { id: 'kent-ace-copper', name: 'KENT Ace Copper RO', price: 15599, detail: 'RO+UV+UF with copper and TDS control; 20 L/hr, 9 L storage.', imageUrl: 'https://www.kent.co.in/cdn/shop/files/kent-ace-copper-b-1.webp?v=1774442280', specifications: { Purification: 'RO+UV+UF+Copper+TDS Control', 'Purification rate': '20 L/hr', Storage: '9 L', Warranty: '1 year' } },
  { id: 'kent-grand-iot', name: 'KENT Grand IoT', price: 22199, detail: 'RO+UV+UF with alkaline, copper, TDS control, and UV in tank.', imageUrl: 'https://www.kent.co.in/cdn/shop/files/Info_Web_Grand_iOT-1_17853df5-dded-4091-b548-bc68ce9c83e7.png?v=1775473556&width=2400', specifications: { Purification: 'RO+UV+UF+Alkaline+Copper+TDS Control', Storage: '9 L', 'Purification rate': '20 L/hr' } },
  { id: 'kent-pearl-iot', name: 'KENT Pearl IoT', price: 22199, detail: 'RO+UV+UF with alkaline, copper, and TDS control; detachable 11 L tank.' },
  { id: 'kent-sapphire-iot', name: 'KENT Sapphire IoT', price: 22799, detail: 'RO+UV+UF with alkaline, copper, and digital water-quality monitoring.' },
  { id: 'kent-supreme-iot', name: 'KENT Supreme IoT', price: 18999, detail: 'RO+UF+UV with alkaline, copper, TDS control, and UV in tank.', imageUrl: 'https://www.kent.co.in/cdn/shop/files/kent-supreme-b-1_380e1c67-e807-46b1-bc77-17c5a287823b.webp?v=1784114382&width=1222' },
  { id: 'kent-sterling-iot', name: 'KENT Sterling IoT', price: 22799, detail: 'Under-counter RO+UV+UF purifier with a 6 L hydrostatic tank.' },
  { id: 'kent-supreme-iot-2y', name: 'KENT Supreme IoT 2Y', price: 22999, detail: 'RO+UF+UV with alkaline, copper, TDS control, UV in tank, and 2-year comprehensive warranty.', stockStatus: 'out-of-stock' },
];

const vguardProducts: Seed[] = [
  { id: 'vguard-zenora-2x', name: 'V-Guard Zenora 2X RO+UV+UF', price: 14399, detail: '8-stage RO+UV+UF purifier, 7 L storage and up to 40% water recovery.', imageUrl: 'https://cdn.shopify.com/s/files/1/0793/9109/7147/files/2_71d77c22-49e7-498f-9493-759eb9a86e2e.jpg?v=1743957410&width=1445', rating: 4.88, ratingCount: 8 },
  { id: 'vguard-aurina-ro-uv-uf', name: 'V-Guard Aurina RO+UV+UF', price: 10349, detail: '8-stage 7 L purifier with DuoGuard filter technology.', rating: 5, ratingCount: 10 },
  { id: 'vguard-aurina-ro-uf', name: 'V-Guard Aurina RO+UF', price: 9199, detail: '7-stage 7 L purifier with DuoGuard filter technology.', rating: 4.89, ratingCount: 9 },
  { id: 'vguard-zenora-ro-uf', name: 'V-Guard Zenora RO+UF', price: 9599, detail: '7-stage 7 L RO+UF purifier with up to 40% water recovery.', rating: 4.71, ratingCount: 7 },
  { id: 'vguard-zenora-ro-uv-mf', name: 'V-Guard Zenora RO+UV+MF', price: 10799, detail: '8-stage 7 L RO+UV+MF purifier with up to 40% water recovery.', rating: 4.88, ratingCount: 8 },
  { id: 'vguard-zenora-ro-mf', name: 'V-Guard Zenora RO+MF', price: 9399, detail: '7-stage 7 L RO+MF purifier with up to 40% water recovery.', rating: 4, ratingCount: 2 },
  { id: 'vguard-rejive-2x', name: 'V-Guard Rejive 2X RO+UV+UF Alkaline', price: 18199, detail: '9-stage purifier with RO+UV+UF, alkaline health charger, and 5.5 L stainless-steel tank.', rating: 5, ratingCount: 4 },
  { id: 'vguard-aurina-2x', name: 'V-Guard Aurina 2X RO+UF', price: 12849, detail: '7-stage 7 L purifier with 2-year service coverage and DuoGuard filtration.', rating: 5, ratingCount: 5 },
  { id: 'vguard-requpro-hrro', name: 'V-Guard RequPro True High Recovery RO+UV+UF', price: 13499, detail: '8-stage high-recovery RO+UV+UF purifier.' },
];

const pureitProducts: Seed[] = [
  { id: 'pureit-copper-mineral', name: 'Pureit Copper+ Mineral RO+UV+MF 8 L', price: 23000, detail: 'RO+UV+MF purifier with copper-charge technology and dual dispensing.' },
  { id: 'pureit-copper-eco', name: 'Pureit Copper+ Eco Mineral RO+UV+MF 8 L', price: 23990, detail: 'RO+UV+MF purifier with Eco recovery and copper-charge technology.', stockStatus: 'out-of-stock' },
  { id: 'pureit-classic-23l', name: 'Pureit Classic 23 Litres', price: 23650, detail: '23 L storage purifier for larger household requirements.', stockStatus: 'out-of-stock' },
  { id: 'pureit-revito-prime', name: 'Pureit Revito Prime Mineral RO+MF+UV', price: 17999, detail: 'RO+MF+UV purifier with DURAViva technology.' },
  { id: 'pureit-vital-max', name: 'Pureit Vital Max RO+UV+MP 7 L', price: 15990, detail: '7-stage RO+UV+MP purifier with FiltraPower technology.' },
  { id: 'pureit-classic-uv-g2', name: 'Pureit Classic UV+ G2', price: 6799, detail: 'UV purifier with SmartSense indicators.' },
  { id: 'pureit-classic-nxt-ro-mf', name: 'Pureit Classic Nxt RO+MF 7 L', price: 7904, detail: 'RO+MF purifier with 7 L storage.' },
  { id: 'pureit-classic-g2', name: 'Pureit Classic G2 Mineral RO+UV / RO+MF 6 L', price: 13399, detail: 'Mineral RO+UV or RO+MF purification with 6 L storage.' },
  { id: 'pureit-ultima-eco', name: 'Pureit Ultima Eco Mineral RO+UV+MF 10 L', price: 16990, detail: 'RO+UV+MF purifier with 10 L storage and digital display.' },
  { id: 'pureit-marvella-eco', name: 'Pureit Marvella Eco Mineral RO+UV+MF 10 L', price: 15990, detail: 'RO+UV+MF purifier with 10 L storage and Eco recovery.' },
  { id: 'pureit-classic-nxt-ro-uv', name: 'Pureit Classic Nxt RO+UV 7 L', price: 10990, detail: 'RO+UV purifier with 7 L storage.' },
  { id: 'pureit-eco-water-saver', name: 'Pureit Eco Water Saver Mineral RO+UV+MF 10 L', price: 13999, detail: '7-stage RO+UV+MF purifier with Eco Recovery technology and 10 L storage.' },
  { id: 'pureit-lithos-2x', name: 'Pureit Lithos 2X RO+UV+MF+Alkaline', price: 30990, detail: 'RO+UV+MF purifier with alkaline filtration.', stockStatus: 'out-of-stock' },
];

const livpureProducts: Seed[] = [
  { id: 'livpure-allura', name: 'Livpure Allura', price: 17990, detail: '8-stage RO+UV+UF purifier with copper and 7 L storage.', imageUrl: 'https://livpure.com/cdn/shop/files/livpure-allura-37995899060377.jpg?v=1737449779&width=1066', ratingCount: 3 },
  { id: 'livpure-allura-premia', name: 'Livpure Allura Premia', price: 18290, detail: '10-stage RO+UV+UF purifier with copper, mineralizer, and 7 L storage.', ratingCount: 29 },
  { id: 'livpure-sereno-ss', name: 'Livpure Sereno Stainless Steel RO+UV+UF+Copper', price: 22690, detail: '8-stage RO+UV+UF purifier with minerals, copper, and stainless-steel tank.', ratingCount: 4 },
  { id: 'livpure-eterna', name: 'Livpure Eterna RO+UV+Copper', price: 14990, detail: '8-stage RO+UV purifier with copper enrichment.', ratingCount: 13 },
  { id: 'livpure-eterna-premia', name: 'Livpure Eterna Premia RO+UV+UF', price: 16490, detail: '10-stage purifier with UV sterilization and alkaline enhancement.', ratingCount: 128 },
  { id: 'livpure-pep-star-copper', name: 'Livpure Pep Star Copper 7 L', price: 10490, detail: '8-stage RO+UV+UF purifier with minerals and copper.', ratingCount: 26 },
  { id: 'livpure-stealth', name: 'Livpure Stealth Under-Sink RO+UV+Copper', price: 19990, detail: 'Under-sink RO+UV purifier with copper enrichment.' },
];

const havellsProducts: Seed[] = [
  { id: 'havells-gracia-75', name: 'Havells Gracia 7.5 L RO+UV Hot & Cold', price: 23999, detail: '8-stage RO+UV purifier with hot, warm, and ambient settings.', imageUrl: 'https://media-ik.croma.com/Croma%20Assets/Small%20Appliances/Water%20Purifier/Images/245682_0_eAjjl0F4g.png?updatedAt=1758553879229', rating: 4, ratingCount: 3 },
  { id: 'havells-mirak-ro-uv-alkaline', name: 'Havells Mirak RO+UV+Alkaline 6 L', price: 16590, detail: 'RO+UV purifier with alkaline technology and smart alerts.' },
  { id: 'havells-mirak-uv-uf', name: 'Havells Mirak UV+UF 6 L', price: 9999, detail: 'UV+UF purifier with smart indicators.' },
  { id: 'havells-aquas-pro-3x', name: 'Havells Aquas Pro 3X RO+UV', price: 17490, detail: '7 L RO+UV purifier with bacteriostatic taste enhancer.' },
  { id: 'havells-max-utc', name: 'Havells Max UTC Alkaline RO+UV 7 L', price: 23390, detail: 'Under-counter purifier with alkaline technology and advance alerts.' },
  { id: 'havells-delite-kopere', name: "Havells Delite Kop'ere RO+UV 6.5 L", price: 19490, detail: 'RO+UV purifier with stainless-steel tank and LED display.' },
  { id: 'havells-ghwrare025', name: 'Havells GHWRARE025 RO+UV 6.5 L', price: 17599, detail: 'RO+UV purifier with iProtect purification monitoring.' },
  { id: 'havells-gracia-alkaline-max', name: 'Havells Gracia Alkaline Max 6.8 L RO+UV Hot & Ambient', price: 24290, detail: 'Hot and ambient RO+UV purifier with triple protection.' },
  { id: 'havells-uv-plus', name: 'Havells UV Plus 7 L UV+UF', price: 10990, detail: '5-stage UV+UF purifier.' },
];

const basePurifiers = [
  ...aoSmith,
  ...aquaguardProducts.map((item) => ({ ...item, source: item.id.includes('blaze') || item.id.includes('halo') ? aquaguardHotSource : aquaguardSource })),
  ...kentProducts.map((item) => ({ ...item, source: kentSource })),
  ...vguardProducts.map((item) => ({ ...item, source: vguardSource })),
  ...pureitProducts.map((item) => ({ ...item, source: pureitSource })),
  ...livpureProducts.map((item) => ({ ...item, source: livpureSource })),
  ...havellsProducts.map((item) => ({ ...item, source: havellsSource })),
];

const otherProducts: Product[] = [
  {
    id: 'kent-perk-star-dispenser', name: 'KENT Perk Star Hot & Cold RO Dispenser', brand: 'KENT', category: 'Dispensers',
    detail: 'Floor-standing hot, cold, and ambient dispenser with built-in RO+UF.', description: 'Purifies with RO+UF+TDS Control and UV in tank, then dispenses hot, cold, and ambient water.',
    price: 89999, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'out-of-stock',
    specifications: { Purification: 'RO+UF+TDS Control+UV in Tank', 'Purification rate': 'Up to 40 L/hr', 'Storage': '22 L total (12 L ambient, 8 L cold, 2 L hot)', 'Mounting': 'Floor standing' },
    imageUrl: null, sourceUrl: 'https://www.kent.co.in/products/kent-perk-star-hot-cold-water-dispenser-with-in-built-ro-purifier-digital-display',
  },
  {
    id: 'bluestar-ga-floor-dispenser', name: 'Blue Star GA Series Floor-Standing Dispenser', brand: 'Blue Star', category: 'Dispensers',
    detail: 'Bottled-water dispenser with hot, cold, and normal water.', description: 'Floor-mounted format with food-grade stainless-steel tanks and hot, cold, and normal dispensing.',
    price: 8499, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Tank material': 'Food-grade SS304', 'Dispensing': 'Hot, cold, normal', 'Type': 'Top-loading bottled-water dispenser' },
    imageUrl: null, sourceUrl: 'https://consumer.bluestarindia.com/collections/bottled-water-dispensers',
  },
  {
    id: 'bluestar-ga-tabletop-dispenser', name: 'Blue Star GA Series Table-Top Dispenser', brand: 'Blue Star', category: 'Dispensers',
    detail: 'Table-top bottled-water dispenser with hot, cold, and normal water.', description: 'Compact table-top member of Blue Star’s GA bottled-water dispenser range.',
    price: 8499, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Tank material': 'Food-grade SS304', 'Dispensing': 'Hot, cold, normal', 'Type': 'Table-top bottled-water dispenser' },
    imageUrl: null, sourceUrl: 'https://www.bluestarindia.com/products/water-coolers%26sa/bottled-water-dispensers/top-loading-dispensers',
  },
  {
    id: 'bluestar-ua-series-dispenser', name: 'Blue Star UA Series Top-Loading Dispenser', brand: 'Blue Star', category: 'Dispensers',
    detail: 'Floor-mounted dispenser with SS304 tank and hot, cold, and room-temperature water.', description: 'Blue Star UA Series dispenser for homes and offices with hot, cold, and room-temperature dispensing.',
    price: 9999, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Tank material': 'Food-grade SS304', 'Dispensing': 'Hot, cold, room temperature', 'Type': 'Floor-standing, top-loading' },
    imageUrl: null, sourceUrl: 'https://www.bluestarindia.com/products/commercial-refrigeration/bottled-water-dispensers/top-loading-dispensers/top-loading-water-dispensers-ua-series',
  },
  {
    id: 'kent-pressure-boosting-system', name: 'KENT Pressure Boosting System', brand: 'KENT', category: 'Pumps',
    detail: 'Automatic self-priming water pressure booster for domestic use.', description: 'Maintains a constant 20–40 PSI supply with an 8.5 L hydrostatic tank and thermal overload protection.',
    price: 25000, dealerPrice: null, rating: 5, ratingCount: 2, stockStatus: 'out-of-stock',
    specifications: { 'Pressure range': '20–40 PSI', 'Hydrostatic tank': '8.5 L', 'Maximum flow': '30 LPM', 'Power': '1 HP', 'Product code': '111183' },
    imageUrl: null, sourceUrl: 'https://www.kent.co.in/products/kent-pressure-boosting-system',
  },
  {
    id: 'kent-pump-100psi-600rp', name: 'KENT Pump 100 PSI / 600 RP (200005)', brand: 'KENT', category: 'Pumps',
    detail: 'Replacement purifier pump listed in the KENT genuine spare-parts catalogue.', description: 'Genuine KENT replacement pump; confirm compatibility with the purifier model before ordering.',
    price: 3000, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200005', 'Compatibility': 'Confirm against purifier model' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-diaphragm-pump-e150', name: 'KENT Diaphragm Pump E-150 (200006)', brand: 'KENT', category: 'Pumps',
    detail: 'Replacement diaphragm pump from KENT’s genuine spare-parts list.', description: 'Genuine KENT purifier pump component; check the appliance model and service manual for compatibility.',
    price: 4425, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200006', 'Compatibility': 'Confirm against purifier model' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-pump-dp90', name: 'KENT Pump DP-90 (200007)', brand: 'KENT', category: 'Pumps',
    detail: 'Replacement pump listed in KENT’s genuine spare-parts catalogue.', description: 'Genuine KENT purifier replacement pump; confirm model compatibility with an authorized service technician.',
    price: 2850, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200007', 'Compatibility': 'Confirm against purifier model' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'aquaguard-ro-uv-copper-kit', name: 'Aquaguard RO+UV Kit with Active Copper', brand: 'Aquaguard', category: 'Filters',
    detail: 'Replacement RO+UV filter kit with active copper.', description: 'Genuine Aquaguard replacement kit. Check the manufacturer compatibility list before purchase.',
    price: 7445, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Filter type': 'RO+UV+Active Copper', 'Compatibility': 'See manufacturer listing' }, imageUrl: null, sourceUrl: 'https://www.eurekaforbes.com/c/aquaguard-water-purifiers/genuine-filters',
  },
  {
    id: 'aquaguard-uv-uf-copper-kit', name: 'Aquaguard UV+UF Kit with Active Copper', brand: 'Aquaguard', category: 'Filters',
    detail: 'Replacement UV+UF filter kit with active copper.', description: 'Genuine Aquaguard replacement kit. Check the manufacturer compatibility list before purchase.',
    price: 4805, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Filter type': 'UV+UF+Active Copper', 'Compatibility': 'See manufacturer listing' }, imageUrl: null, sourceUrl: 'https://www.eurekaforbes.com/c/aquaguard-water-purifiers/genuine-filters',
  },
  {
    id: 'aquaguard-pre-filter-ro', name: 'Aquaguard Pre-Filter Assembly RO', brand: 'Aquaguard', category: 'Filters',
    detail: 'Pre-filter assembly for compatible Aquaguard RO purifiers.', description: 'Genuine Aquaguard pre-filter assembly; verify purifier compatibility before purchase.',
    price: 1070, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Filter type': 'RO pre-filter assembly', 'Compatibility': 'See manufacturer listing' }, imageUrl: null, sourceUrl: 'https://www.eurekaforbes.com/c/aquaguard-water-purifiers/genuine-filters',
  },
  {
    id: 'aquaguard-gold-nova-uv-kit', name: 'Aquaguard Gold Nova UV Kit', brand: 'Aquaguard', category: 'Filters',
    detail: 'Replacement UV kit for compatible Aquaguard Gold Nova purifiers.', description: 'Genuine Aquaguard UV kit; verify the device model before ordering.',
    price: 1370, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Filter type': 'UV kit', 'Compatibility': 'Gold Nova series; confirm exact model' }, imageUrl: null, sourceUrl: 'https://www.eurekaforbes.com/c/aquaguard-water-purifiers/genuine-filters',
  },
  {
    id: 'kent-ro-membrane-8', name: 'KENT RO Membrane Welded 8 in (200002)', brand: 'KENT', category: 'Filters',
    detail: 'Replacement 8-inch RO membrane listed by KENT.', description: 'Genuine KENT membrane; verify system compatibility with an authorized service technician.',
    price: 3100, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200002', 'Type': 'RO membrane, welded 8-inch' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-inline-carbon-8', name: 'KENT Inline Carbon Filter 8 in (200009)', brand: 'KENT', category: 'Filters',
    detail: 'Replacement 8-inch inline carbon filter.', description: 'Genuine KENT inline carbon filter; confirm the required part code for your purifier.',
    price: 650, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200009', 'Type': 'Inline carbon filter, 8-inch' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-inline-sediment-8', name: 'KENT Inline Sediment Filter 8 in (200010)', brand: 'KENT', category: 'Filters',
    detail: 'Replacement 8-inch inline sediment filter.', description: 'Genuine KENT inline sediment filter; confirm the required part code for your purifier.',
    price: 650, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200010', 'Type': 'Inline sediment filter, 8-inch' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-hollow-fibre-membrane', name: 'KENT Hollow Fibre Membrane (200003)', brand: 'KENT', category: 'Filters',
    detail: 'Replacement hollow-fibre membrane.', description: 'Genuine KENT filter component; confirm the required part code for the purifier model.',
    price: 750, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200003', 'Type': 'Hollow-fibre membrane' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-smps-24v-2-5a', name: 'KENT SMPS 2.5 A 24 VDC (200016)', brand: 'KENT', category: 'Spare Parts',
    detail: 'Replacement 24 VDC power supply for compatible purifier models.', description: 'Genuine KENT SMPS; verify exact voltage, current, connector, and model compatibility before installation.',
    price: 1175, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200016', Output: '24 VDC, 2.5 A', Compatibility: 'Confirm against purifier model' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-solenoid-valve-24v', name: 'KENT Solenoid Valve 24 VDC (200028)', brand: 'KENT', category: 'Spare Parts',
    detail: 'Replacement 24 VDC solenoid valve.', description: 'Genuine KENT service component; installation should be performed by a qualified technician.',
    price: 375, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200028', 'Voltage': '24 VDC', Compatibility: 'Confirm against purifier model' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-uv-lamp-11w', name: 'KENT UV Lamp 11 W Long (200540)', brand: 'KENT', category: 'Spare Parts',
    detail: 'Replacement 11 W UV lamp for compatible purifier models.', description: 'Genuine KENT UV lamp; verify lamp type and purifier compatibility before ordering.',
    price: 750, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200540', Power: '11 W', Type: 'Long UV lamp' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-tap-gpmro', name: 'KENT GPMRO Tap (200031)', brand: 'KENT', category: 'Spare Parts',
    detail: 'Replacement dispensing tap for compatible KENT purifier models.', description: 'Genuine KENT tap; confirm model compatibility and fitting type before ordering.',
    price: 125, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200031', 'Type': 'GPMRO tap', Compatibility: 'Confirm against purifier model' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
  {
    id: 'kent-float-valve', name: 'KENT Electric Float Valve G (200029)', brand: 'KENT', category: 'Spare Parts',
    detail: 'Replacement electric float valve for compatible purifiers.', description: 'Genuine KENT service component; confirm exact device compatibility before installation.',
    price: 250, dealerPrice: null, rating: null, ratingCount: 0, stockStatus: 'check-availability',
    specifications: { 'Part code': '200029', 'Type': 'Electric float valve' }, imageUrl: null, sourceUrl: kentSpareSource,
  },
];

export const products: Product[] = [
  ...basePurifiers.map((item) => purifier(
    item.id.startsWith('ao-') ? 'A. O. Smith'
      : item.id.startsWith('aquaguard-') ? 'Aquaguard'
        : item.id.startsWith('kent-') ? 'KENT'
          : item.id.startsWith('vguard-') ? 'V-Guard'
            : item.id.startsWith('pureit-') ? 'Pureit'
              : item.id.startsWith('livpure-') ? 'Livpure'
                : 'Havells',
    item,
  )),
  ...otherProducts,
];

export const catalogCategories: readonly CatalogCategory[] = [
  'Water Purifiers', 'Dispensers', 'Pumps', 'Filters', 'Spare Parts',
];

export function productsForCategory(category: CatalogCategory | 'All Products') {
  return category === 'All Products' ? products : products.filter((product) => product.category === category);
}
