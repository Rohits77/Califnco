import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useAuth } from '@/context/auth-context';
import { getProductPrice, isApprovedDealer } from '@/lib/pricing';
import type { CartItem, Product } from '@/types/product';

const CART_STORAGE_PREFIX = '@califnco/cart/';
const RETAIL_MAX_TOTAL_UNITS = 10;
const DEALER_MAX_PRODUCT_UNITS = 100;

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  maxProductQuantity: number;
  addItem: (product: Product) => void;
  increaseQuantity: (productId: string) => void;
  canIncreaseQuantity: (productId: string) => boolean;
  decreaseQuantity: (productId: string) => void;
  removeItem: (productId: string) => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CartItem>;
  return Boolean(item.product && typeof item.product.id === 'string'
    && Number.isInteger(item.quantity) && (item.quantity ?? 0) > 0
    && typeof item.unitPrice === 'number');
}

function parseCart(raw: string | null): CartItem[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isCartItem) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, profile, loading: authLoading, dealerPrices } = useAuth();
  const [storedItems, setStoredItems] = useState<CartItem[]>([]);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const storageKey = !authLoading && user ? `${CART_STORAGE_PREFIX}${user.uid}` : null;
  const cartReady = !authLoading && loadedStorageKey === storageKey;
  const approvedDealer = !authLoading && Boolean(user) && isApprovedDealer(profile);
  const maxProductQuantity = approvedDealer ? DEALER_MAX_PRODUCT_UNITS : RETAIL_MAX_TOTAL_UNITS;

  useEffect(() => {
    let active = true;
    setStoredItems([]);
    setLoadedStorageKey(null);
    if (authLoading || !user) return () => { active = false; };

    const key = `${CART_STORAGE_PREFIX}${user.uid}`;
    AsyncStorage.getItem(key).then((raw) => {
      if (!active) return;
      setStoredItems(parseCart(raw));
      setLoadedStorageKey(key);
    }).catch(() => {
      if (!active) return;
      setStoredItems([]);
      setLoadedStorageKey(key);
    });
    return () => { active = false; };
  }, [user?.uid, authLoading]);

  useEffect(() => {
    if (!user || authLoading || !storageKey || loadedStorageKey !== storageKey) return;
    void AsyncStorage.setItem(storageKey, JSON.stringify(storedItems)).catch(() => undefined);
  }, [user?.uid, authLoading, storageKey, loadedStorageKey, storedItems]);

  const items = useMemo(() => cartReady
    ? storedItems.map((item) => ({
      ...item,
      unitPrice: getProductPrice(item.product, approvedDealer ? profile : null, dealerPrices),
    }))
    : [], [cartReady, storedItems, approvedDealer, profile, dealerPrices]);

  const value = useMemo<CartContextValue>(() => {
    const itemCount = items.reduce((total, item) => total + item.quantity, 0);
    const subtotal = items.reduce((total, item) => total + item.unitPrice * item.quantity, 0);
    const canIncreaseQuantity = (productId: string) => {
      const existing = items.find((item) => item.product.id === productId);
      if (!existing || !cartReady) return false;
      return approvedDealer
        ? existing.quantity < DEALER_MAX_PRODUCT_UNITS
        : itemCount < RETAIL_MAX_TOTAL_UNITS;
    };

    return {
      items,
      itemCount,
      subtotal,
      maxProductQuantity,
      addItem: (product) => setStoredItems((current) => {
        if (!cartReady) return current;
        const existing = current.find((item) => item.product.id === product.id);
        const totalUnits = current.reduce((total, item) => total + item.quantity, 0);
        if (approvedDealer
          ? (existing?.quantity ?? 0) >= DEALER_MAX_PRODUCT_UNITS
          : totalUnits >= RETAIL_MAX_TOTAL_UNITS) return current;
        const unitPrice = getProductPrice(product, approvedDealer ? profile : null, dealerPrices);
        return existing
          ? current.map((item) => item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1, unitPrice }
            : item)
          : [...current, { product, quantity: 1, unitPrice }];
      }),
      increaseQuantity: (productId) => setStoredItems((current) => {
        if (!cartReady) return current;
        const existing = current.find((item) => item.product.id === productId);
        const totalUnits = current.reduce((total, item) => total + item.quantity, 0);
        const canIncrease = approvedDealer
          ? Boolean(existing && existing.quantity < DEALER_MAX_PRODUCT_UNITS)
          : Boolean(existing && totalUnits < RETAIL_MAX_TOTAL_UNITS);
        return canIncrease
          ? current.map((item) => item.product.id === productId ? { ...item, quantity: item.quantity + 1 } : item)
          : current;
      }),
      canIncreaseQuantity,
      decreaseQuantity: (productId) => setStoredItems((current) => !cartReady ? current : current.flatMap((item) =>
        item.product.id !== productId ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [])),
      removeItem: (productId) => setStoredItems((current) => !cartReady ? current : current.filter((item) => item.product.id !== productId)),
    };
  }, [items, cartReady, approvedDealer, profile, dealerPrices, maxProductQuantity]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
