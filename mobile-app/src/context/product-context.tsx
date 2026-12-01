import { collection, onSnapshot } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { db } from '@/lib/firebase';
import { productCategories, type Product, type ProductCategory, type StockStatus } from '@/types/product';

type ProductCatalog = { products: Product[]; loading: boolean; error: string | null };
const ProductContext = createContext<ProductCatalog>({ products: [], loading: true, error: null });

const stockStatuses: StockStatus[] = ['in-stock', 'out-of-stock', 'check-availability'];

function mapProduct(id: string, value: Record<string, unknown>): Product | null {
  if (typeof value.name !== 'string' || typeof value.brand !== 'string'
    || typeof value.price !== 'number' || !Number.isFinite(value.price)
    || typeof value.category !== 'string' || !productCategories.includes(value.category as ProductCategory)
    || typeof value.detail !== 'string' || typeof value.description !== 'string') return null;

  const rawSpecifications = value.specifications;
  const specifications = rawSpecifications && typeof rawSpecifications === 'object' && !Array.isArray(rawSpecifications)
    ? Object.fromEntries(Object.entries(rawSpecifications).filter((entry): entry is [string, string] => typeof entry[1] === 'string'))
    : {};
  const rating = typeof value.rating === 'number' && Number.isFinite(value.rating) ? value.rating : null;

  return {
    id,
    name: value.name,
    brand: value.brand,
    category: value.category as ProductCategory,
    detail: value.detail,
    description: value.description,
    price: value.price,
    dealerPrice: null,
    rating,
    ratingCount: typeof value.ratingCount === 'number' && Number.isFinite(value.ratingCount) ? value.ratingCount : 0,
    stockStatus: stockStatuses.includes(value.stockStatus as StockStatus) ? value.stockStatus as StockStatus : 'check-availability',
    specifications,
    imageUrl: typeof value.imageUrl === 'string' && value.imageUrl.trim() ? value.imageUrl : null,
    sourceUrl: typeof value.sourceUrl === 'string' ? value.sourceUrl : '',
  };
}

export function ProductProvider({ children }: { children: ReactNode }) {
  const [catalog, setCatalog] = useState<ProductCatalog>({ products: [], loading: true, error: null });
  useEffect(() => {
    if (!db) {
      setCatalog({ products: [], loading: false, error: 'Firebase is not configured.' });
      return;
    }
    setCatalog((current) => ({ ...current, loading: true, error: null }));
    return onSnapshot(collection(db, 'products'), (snapshot) => {
      const products = snapshot.docs.flatMap((snapshotDoc) => {
        const product = mapProduct(snapshotDoc.id, snapshotDoc.data());
        return product ? [product] : [];
      });
      setCatalog({ products, loading: false, error: null });
    }, (reason: Error) => setCatalog({ products: [], loading: false, error: reason.message || 'Could not load products.' }));
  }, []);
  return <ProductContext.Provider value={catalog}>{children}</ProductContext.Provider>;
}

export function useProducts() {
  return useContext(ProductContext);
}
