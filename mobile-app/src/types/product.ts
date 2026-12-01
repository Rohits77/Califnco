export const productCategories = [
  'Water Purifiers',
  'Dispensers',
  'Pumps',
  'Filters',
  'Spare Parts',
] as const;

export type ProductCategory = (typeof productCategories)[number];
export type CatalogCategory = ProductCategory;
export type StockStatus = 'in-stock' | 'out-of-stock' | 'check-availability';

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: CatalogCategory;
  detail: string;
  description: string;
  /** Current consumer price from the linked manufacturer or authorized retailer listing. */
  price: number;
  /** Not published in the client catalogue. Requires an authorized dealer price feed. */
  dealerPrice: null;
  rating: number | null;
  ratingCount: number;
  stockStatus: StockStatus;
  specifications: Record<string, string>;
  imageUrl: string | null;
  sourceUrl: string;
};

export type CartItem = {
  product: Product;
  quantity: number;
  unitPrice: number;
};
