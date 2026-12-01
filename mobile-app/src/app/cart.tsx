import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPrice } from '@/components/product-card';
import { ProductImage } from '@/components/product-image';
import { useCart } from '@/context/cart-context';
import { useSafeBack } from '@/hooks/use-safe-back';

export default function CartScreen() {
  const router = useRouter();
  const { items, itemCount, subtotal, increaseQuantity, canIncreaseQuantity, decreaseQuantity, removeItem } = useCart();
  const goBack = useSafeBack('/(tabs)');

  return <SafeAreaView style={styles.safe}>
    <View style={styles.header}><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><View style={styles.headerText}><Text style={styles.title}>Your cart</Text><Text style={styles.subtitle}>{itemCount} {itemCount === 1 ? 'item' : 'items'}</Text></View></View>
    {items.length === 0 ? <View style={styles.empty}><View style={styles.emptyIcon}><Text style={styles.cartGlyph}>🛒</Text></View><Text style={styles.emptyTitle}>Your cart is empty</Text><Text style={styles.emptyCopy}>Discover genuine water-care products for your home.</Text><Pressable accessibilityRole="button" onPress={() => router.replace('/(tabs)')} style={styles.shopButton}><Text style={styles.shopButtonText}>Explore products</Text></Pressable></View> :
      <><ScrollView contentContainerStyle={styles.list}>
        {items.map(({ product, quantity, unitPrice }) => <View key={product.id} style={styles.item}>
          <ProductImage product={product} style={styles.image} />
          <View style={styles.itemInfo}><Text style={styles.name}>{product.name}</Text><Text style={styles.detail}>{product.brand} · {product.detail}</Text><Text style={styles.price}>{formatPrice(unitPrice)}</Text>
            <View style={styles.controls}><Pressable accessibilityRole="button" accessibilityLabel={'Decrease ' + product.name + ' quantity'} onPress={() => decreaseQuantity(product.id)} style={styles.quantityButton}><Text style={styles.quantityText}>−</Text></Pressable><Text style={styles.quantity}>{quantity}</Text><Pressable accessibilityRole="button" accessibilityLabel={'Increase ' + product.name + ' quantity'} disabled={!canIncreaseQuantity(product.id)} onPress={() => increaseQuantity(product.id)} style={[styles.quantityButton, !canIncreaseQuantity(product.id) && styles.quantityDisabled]}><Text style={styles.quantityText}>＋</Text></Pressable></View>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={'Remove ' + product.name} onPress={() => removeItem(product.id)} style={styles.remove}><Text style={styles.removeText}>×</Text></Pressable>
        </View>)}
      </ScrollView><View style={styles.summary}><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Subtotal</Text><Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text></View><View style={styles.summaryRow}><Text style={styles.summaryLabel}>Delivery</Text><Text style={styles.free}>FREE</Text></View><View style={styles.divider}/><View style={styles.summaryRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{formatPrice(subtotal)}</Text></View><Pressable accessibilityRole="button" onPress={() => router.push('/checkout')} style={styles.checkout}><Text style={styles.checkoutText}>Continue to checkout</Text></Pressable><Text style={styles.checkoutNote}>Payment is confirmed only after Razorpay verifies it.</Text></View></>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#EEF2F6' },
  back: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#102D50', fontSize: 30, lineHeight: 34 }, headerText: { marginLeft: 13 }, title: { color: '#102D50', fontSize: 19, fontWeight: '800' },
  subtitle: { color: '#8391A2', fontSize: 10, marginTop: 2 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  emptyIcon: { width: 86, height: 86, borderRadius: 28, backgroundColor: '#EFF7FD', alignItems: 'center', justifyContent: 'center' },
  cartGlyph: { fontSize: 36 }, emptyTitle: { color: '#102D50', fontSize: 21, fontWeight: '800', marginTop: 20 },
  emptyCopy: { color: '#718297', fontSize: 13, textAlign: 'center', marginTop: 7 },
  shopButton: { backgroundColor: '#1677D2', borderRadius: 13, paddingHorizontal: 20, paddingVertical: 13, marginTop: 20 },
  shopButtonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  list: { padding: 18, paddingBottom: 8 },
  item: { flexDirection: 'row', backgroundColor: '#F8FAFC', borderRadius: 16, padding: 11, marginBottom: 12 },
  image: { width: 88, height: 94, borderRadius: 12 },
  itemInfo: { flex: 1, paddingLeft: 12, paddingTop: 2 }, name: { color: '#102D50', fontSize: 13, fontWeight: '800' },
  detail: { color: '#8391A2', fontSize: 10, marginTop: 3 }, price: { color: '#102D50', fontSize: 13, fontWeight: '800', marginTop: 8 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8 },
  quantityButton: { width: 25, height: 25, borderRadius: 8, backgroundColor: '#E8F4FF', alignItems: 'center', justifyContent: 'center' },
  quantityDisabled: { opacity: 0.45 },
  quantityText: { color: '#1677D2', fontSize: 16, lineHeight: 20, fontWeight: '800' }, quantity: { color: '#102D50', fontSize: 12, fontWeight: '700' },
  remove: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center' }, removeText: { color: '#9AA7B4', fontSize: 22 },
  summary: { padding: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#EEF2F6' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 11 },
  summaryLabel: { color: '#718297', fontSize: 12 }, summaryValue: { color: '#102D50', fontSize: 12, fontWeight: '700' },
  free: { color: '#1677D2', fontSize: 10, fontWeight: '800' }, divider: { height: 1, backgroundColor: '#EEF2F6', marginVertical: 3 },
  totalLabel: { color: '#102D50', fontSize: 14, fontWeight: '800' }, totalValue: { color: '#102D50', fontSize: 17, fontWeight: '800' },
  checkoutNote: { color: '#98A4B0', fontSize: 10, textAlign: 'center', lineHeight: 15, marginTop: 3 },
  checkout: { height: 47, borderRadius: 13, backgroundColor: '#1677D2', alignItems: 'center', justifyContent: 'center', marginTop: 4, marginBottom: 8 },
  checkoutText: { color: '#fff', fontSize: 13, fontWeight: '800' },
});
