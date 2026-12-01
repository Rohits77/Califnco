import type { Product } from '@/types/product';

type PricingProfile = { role?: string; dealerStatus?: string } | null | undefined;

export function isApprovedDealer(profile: PricingProfile): boolean {
  return profile?.role === 'dealer' && profile.dealerStatus === 'approved';
}

export function getProductPrice(
  product: Pick<Product, 'id' | 'price'>,
  profile: PricingProfile,
  dealerPrices: Record<string, number>,
): number {
  const dealerPrice = isApprovedDealer(profile) ? dealerPrices[product.id] : undefined;
  return typeof dealerPrice === 'number' && Number.isFinite(dealerPrice) && dealerPrice > 0
    ? dealerPrice
    : product.price;
}
