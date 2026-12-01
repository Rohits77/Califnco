import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';

import { db } from './firebase';
import type { Product } from '../types';

function requireDb() {
  if (!db) throw new Error('Firebase is not configured. Add the admin VITE_FIREBASE_* values.');
  return db;
}

export async function setOrderStatus(orderId: string, status: string) {
  await updateDoc(doc(requireDb(), 'orders', orderId), { status, updatedAt: serverTimestamp() });
}

export async function reviewDealer(uid: string, status: 'approved' | 'rejected', adminUid: string) {
  const database = requireDb();
  const batch = writeBatch(database);
  batch.update(doc(database, 'dealerApplications', uid), { status, reviewedAt: serverTimestamp(), reviewedBy: adminUid });
  batch.update(doc(database, 'users', uid), { role: 'dealer', dealerStatus: status });
  await batch.commit();
}

export async function setServiceStatus(bookingId: string, status: string) {
  await updateDoc(doc(requireDb(), 'serviceBookings', bookingId), { status, updatedAt: serverTimestamp() });
}

export async function saveProduct(product: Product, dealerPrice: number | null, isNew: boolean) {
  const database = requireDb();
  const batch = writeBatch(database);
  const productRef = doc(database, 'products', product.id);
  batch.set(productRef, product);
  const dealerPriceRef = doc(database, 'dealerPrices', product.id);
  if (dealerPrice === null) {
    batch.delete(dealerPriceRef);
  } else {
    batch.set(dealerPriceRef, { price: dealerPrice, updatedAt: serverTimestamp() });
  }
  await batch.commit();
  return isNew;
}
