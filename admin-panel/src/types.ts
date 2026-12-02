import type { Timestamp } from 'firebase/firestore';

export const productCategories = ['Water Purifiers', 'Dispensers', 'Pumps', 'Filters', 'Spare Parts'] as const;
export type ProductCategory = (typeof productCategories)[number];
export type StockStatus = 'in-stock' | 'out-of-stock' | 'check-availability';

export type Product = {
  id: string;
  name: string;
  brand: string;
  category: ProductCategory;
  detail: string;
  description: string;
  price: number;
  dealerPrice: null;
  rating: number | null;
  ratingCount: number;
  stockStatus: StockStatus;
  specifications: Record<string, string>;
  imageUrl: string | null;
  sourceUrl: string;
};

export type OrderItem = { productId: string; name: string; brand: string; quantity: number; unitPrice: number };
export type DeliveryAddress = { name: string; phone: string; line: string; city: string; postalCode: string };
export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'completed' | 'cancelled';
export type Order = {
  id: string;
  userId: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  deliveryAddress: DeliveryAddress;
  paymentStatus: 'pending' | 'paid' | 'cancelled' | string;
  status: OrderStatus | string;
  paymentProvider?: string;
  razorpayPaymentLinkId?: string;
  razorpayPaymentId?: string;
  createdAt?: Timestamp;
  paidAt?: Timestamp;
  updatedAt?: Timestamp;
};
export type OrderConfirmationEmail = {
  id: string;
  status: 'pending' | 'sending' | 'sent' | 'failed' | string;
  manualRetryUsed?: boolean;
  failureReason?: string;
  failureHttpStatus?: number;
};

export type UserProfile = { id: string; displayName: string; email: string; role: 'customer' | 'dealer' | 'admin' | string; dealerStatus?: 'pending' | 'approved' | 'rejected'; createdAt?: Timestamp };
export type DealerApplication = { id: string; uid: string; email: string; displayName: string; status: 'pending' | 'approved' | 'rejected'; createdAt?: Timestamp; reviewedAt?: Timestamp; reviewedBy?: string };
export type ServiceBooking = { id: string; userId: string; phone: string; address: string; product: string; issue: string; status: 'requested' | 'scheduled' | 'in-progress' | 'completed' | 'cancelled' | string; createdAt?: Timestamp; updatedAt?: Timestamp };
export type DealerPrice = { id: string; price: number; updatedAt?: Timestamp };

export type LiveCollection<T> = { rows: T[]; loading: boolean; error: string | null };
