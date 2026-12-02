import { doc, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import type { User } from 'firebase/auth';

import { db } from './firebase';
import type { Product } from '../types';

function requireDb() {
  if (!db) throw new Error('Firebase is not configured. Add the admin VITE_FIREBASE_* values.');
  return db;
}

export async function setOrderStatus(orderId: string, status: string) {
  await updateDoc(doc(requireDb(), 'orders', orderId), { status, updatedAt: serverTimestamp() });
}

export async function retryOrderConfirmationEmail(user: User, orderId: string) {
  let token: string;
  try { token = await user.getIdToken(); }
  catch { throw new Error('Could not verify the admin session. Sign in again and retry.'); }
  let response: Response;
  try {
    response = await fetch('https://califnco-3ake.onrender.com/api/admin/order-confirmation/retry', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId }),
    });
  } catch {
    throw new Error('The email retry request was blocked or unreachable. Check the admin site origin configured for CORS in Render.');
  }
  let result: { error?: string; status?: string; reason?: string } = {};
  try { result = await response.json() as typeof result; } catch { /* Use a clear fallback below. */ }
  if (!response.ok) {
    throw new Error(result.error || (result.reason === 'manual_retry_already_used'
      ? 'The one-time email retry has already been used.'
      : 'The confirmation email could not be sent.'));
  }
  if (result.status !== 'sent') throw new Error('The confirmation email was not marked as sent.');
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
