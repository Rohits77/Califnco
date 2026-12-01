import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, Alert } from 'react-native';
import { doc, getDoc } from 'firebase/firestore';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPrice } from '@/components/product-card';
import { ProductImage } from '@/components/product-image';
import { useCart } from '@/context/cart-context';
import { useAuth } from '@/context/auth-context';
import { useProducts } from '@/context/product-context';
import { getProductPrice, isApprovedDealer } from '@/lib/pricing';
import { useSafeBack } from '@/hooks/use-safe-back';
import { db } from '@/lib/firebase';
import type { StockStatus } from '@/types/product';

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { addItem, itemCount } = useCart();
  const { dealerPrices, profile } = useAuth();
  const { products, loading, error } = useProducts();
  const goBack = useSafeBack('/(tabs)');
  const product = products.find((item) => item.id === id);
  const [availabilityStatus, setAvailabilityStatus] = useState<StockStatus | 'unavailable' | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  const [availabilityError, setAvailabilityError] = useState<string | null>(null);

  useEffect(() => {
    setAvailabilityStatus(product?.stockStatus ?? null);
    setAvailabilityError(null);
  }, [product?.id, product?.stockStatus]);

  if (loading || error || !product) {
    const message = loading ? 'Loading product…' : error ? 'Product catalogue unavailable' : 'Product not found';
    const detail = error ? 'Please check your connection and try again.' : undefined;
    return <SafeAreaView style={styles.safe}><View style={styles.notFound}><Text style={styles.title}>{message}</Text>{detail ? <Text>{detail}</Text> : null}<Pressable onPress={goBack} style={styles.action}><Text style={styles.actionText}>Back to shop</Text></Pressable></View></SafeAreaView>;
  }

  const unitPrice = getProductPrice(product, profile, dealerPrices);
  const dealerPricing = isApprovedDealer(profile) && dealerPrices[product.id] === unitPrice;
  const openManufacturer = () => Linking.openURL(product.sourceUrl).catch(() => Alert.alert('Link unavailable', 'The manufacturer listing could not be opened.'));
  const checkAvailability = async () => {
    const productId = product.id.trim();
    if (!productId || !db) {
      setAvailabilityStatus('unavailable');
      setAvailabilityError('Availability could not be checked right now.');
      return;
    }
    setCheckingAvailability(true);
    setAvailabilityError(null);
    try {
      const productSnapshot = await getDoc(doc(db, 'products', productId));
      if (!productSnapshot.exists()) {
        setAvailabilityStatus('unavailable');
        return;
      }
      const stockStatus: unknown = productSnapshot.get('stockStatus');
      setAvailabilityStatus(stockStatus === 'in-stock' || stockStatus === 'out-of-stock' || stockStatus === 'check-availability'
        ? stockStatus
        : 'unavailable');
    } catch {
      setAvailabilityStatus('unavailable');
      setAvailabilityError('Could not reach the product catalogue. Please try again.');
    } finally {
      setCheckingAvailability(false);
    }
  };
  const availability = availabilityStatus === 'in-stock' ? 'In Stock'
    : availabilityStatus === 'out-of-stock' ? 'Out of Stock' : 'Unavailable';

  return <SafeAreaView style={styles.safe}>
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.topRow}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><Text style={styles.brand}>CALIFNCO</Text><Pressable accessibilityRole="button" accessibilityLabel="Open cart" onPress={() => router.push('/cart')} style={styles.cart}><Text>🛒</Text>{itemCount > 0 ? <Text style={styles.count}>{itemCount}</Text> : null}</Pressable></View>
      <ProductImage product={product} style={styles.image} />
      <Text style={styles.category}>{product.brand.toUpperCase()}  ·  {product.category.toUpperCase()}</Text>
      <Text style={styles.title}>{product.name}</Text>
      <View style={styles.rating}><Text style={styles.star}>★</Text><Text style={styles.ratingText}>{product.rating === null ? 'No customer rating yet' : product.rating.toFixed(1) + ' (' + product.ratingCount + ' ratings)'}</Text></View>
      <Text style={styles.description}>{product.description}</Text>
      <View style={styles.availabilityRow}><Text style={styles.stock}>{availability}</Text><Pressable accessibilityRole="button" disabled={checkingAvailability} onPress={checkAvailability} style={styles.availabilityButton}><Text style={styles.availabilityButtonText}>{checkingAvailability ? 'Checking…' : 'Check Availability'}</Text></Pressable></View>
      {availabilityError ? <Text style={styles.availabilityError}>{availabilityError}</Text> : null}
      <View style={styles.pricePanel}><Text style={styles.priceLabel}>{dealerPricing ? 'APPROVED DEALER PRICE' : 'RETAIL PRICE'}</Text><Text style={styles.price}>{formatPrice(unitPrice)}</Text><Text style={styles.inclusive}>{dealerPricing ? 'Dealer pricing is shown to approved accounts.' : 'Price shown from the linked product listing. Confirm final price and delivery availability before purchase.'}</Text></View>
      <Text style={styles.specHeading}>Specifications</Text>
      {Object.entries(product.specifications).map(([key, value]) => <View key={key} style={styles.specRow}><Text style={styles.specKey}>{key}</Text><Text style={styles.specValue}>{value}</Text></View>)}
      <Pressable accessibilityRole="link" onPress={openManufacturer} style={styles.source}><Text style={styles.sourceText}>View manufacturer listing  ↗</Text></Pressable>
    </ScrollView>
    <View style={styles.footer}><Pressable accessibilityRole="button" disabled={product.stockStatus === 'out-of-stock'} onPress={() => addItem(product)} style={[styles.add, product.stockStatus === 'out-of-stock' && styles.addDisabled]}><Text style={styles.addText}>{product.stockStatus === 'out-of-stock' ? 'Currently unavailable' : 'Add to Cart  ·  ' + formatPrice(unitPrice)}</Text></Pressable></View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' }, content: { paddingHorizontal: 20, paddingBottom: 24 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 },
  back: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#102D50', fontSize: 30, lineHeight: 34 }, brand: { color: '#102D50', fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
  cart: { flexDirection: 'row', alignItems: 'center', gap: 5, padding: 9, borderRadius: 12, backgroundColor: '#F3F7FB' },
  count: { color: '#1677D2', fontSize: 11, fontWeight: '800' }, image: { width: '100%', height: 270, marginTop: 10 },
  category: { color: '#1677D2', fontSize: 9, fontWeight: '800', letterSpacing: 1, marginTop: 22 },
  title: { color: '#102D50', fontSize: 24, fontWeight: '800', marginTop: 6 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 9 }, star: { color: '#F4A623', fontSize: 15 },
  ratingText: { color: '#687B8D', fontSize: 12, fontWeight: '600' },
  description: { color: '#62768A', fontSize: 14, lineHeight: 22, marginTop: 18 },
  availabilityRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  stock: { color: '#1677D2', fontSize: 11, fontWeight: '700' },
  availabilityButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#EAF5FF' },
  availabilityButtonText: { color: '#1677D2', fontSize: 10, fontWeight: '800' },
  availabilityError: { color: '#A23B3B', fontSize: 10, marginTop: 6 },
  pricePanel: { backgroundColor: '#F5F9FC', borderRadius: 15, padding: 16, marginTop: 18 },
  priceLabel: { color: '#8190A0', fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  price: { color: '#102D50', fontSize: 23, fontWeight: '800', marginTop: 4 },
  inclusive: { color: '#8190A0', fontSize: 10, lineHeight: 15, marginTop: 4 },
  specHeading: { color: '#102D50', fontSize: 16, fontWeight: '800', marginTop: 22, marginBottom: 6 },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 18, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  specKey: { color: '#718297', fontSize: 11, flex: 0.85 }, specValue: { color: '#344E65', fontSize: 11, fontWeight: '600', textAlign: 'right', flex: 1.15 },
  source: { paddingVertical: 15, alignItems: 'center' }, sourceText: { color: '#1677D2', fontSize: 12, fontWeight: '700' },
  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F6' },
  add: { height: 50, backgroundColor: '#1677D2', borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  addDisabled: { backgroundColor: '#9AA8B5' },
  addText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center' }, action: { backgroundColor: '#1677D2', padding: 13, borderRadius: 12, marginTop: 15 }, actionText: { color: '#fff', fontWeight: '700' },
});
