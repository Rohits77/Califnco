import { Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';

import { ProductImage } from '@/components/product-image';
import type { Product } from '@/types/product';

export const formatPrice = (price: number) => '₹' + price.toLocaleString('en-IN');

export function ProductCard({
  product,
  price = product.price,
  onOpen,
  onAdd,
}: {
  product: Product;
  price?: number;
  onOpen: () => void;
  onAdd: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onOpen} style={styles.card}>
      <View style={styles.imageWrap}>
        <ProductImage product={product} style={styles.image} />
        <View style={styles.heart}><Text style={styles.heartText}>♡</Text></View>
      </View>
      <View style={styles.rating}><Text style={styles.star}>★</Text><Text style={styles.ratingText}>{product.rating === null ? 'New' : product.rating.toFixed(1)}</Text></View>
      <Text style={styles.name}>{product.name}</Text>
      <Text style={styles.detail}>{product.detail}</Text>
      <View style={styles.priceRow}>
        <Text style={styles.price}>{formatPrice(price)}</Text>
        {product.stockStatus === 'out-of-stock'
          ? <Text style={styles.soldOut}>Sold out</Text>
          : <Pressable accessibilityRole="button" accessibilityLabel={'Add ' + product.name + ' to cart'} onPress={(event: GestureResponderEvent) => { event.stopPropagation(); onAdd(); }} style={styles.addButton}><Text style={styles.addText}>＋</Text></Pressable>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 178, padding: 10, borderRadius: 17, borderWidth: 1, borderColor: '#EAF0F5', backgroundColor: '#FFF' },
  imageWrap: { height: 120, borderRadius: 12, overflow: 'hidden', backgroundColor: '#EFF6FA' },
  image: { flex: 1 },
  heart: { position: 'absolute', right: 7, top: 7, width: 26, height: 26, borderRadius: 13, backgroundColor: '#FFFFFFE8', alignItems: 'center', justifyContent: 'center' },
  heartText: { color: '#718297', fontSize: 17 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 9 },
  star: { color: '#F4A623', fontSize: 11 },
  ratingText: { color: '#687B8D', fontSize: 10, fontWeight: '700' },
  name: { color: '#102D50', fontSize: 13, fontWeight: '800', marginTop: 4 },
  detail: { color: '#8190A0', fontSize: 9, marginTop: 3 },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  price: { color: '#102D50', fontSize: 14, fontWeight: '800' },
  addButton: { backgroundColor: '#1677D2', width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  addText: { color: '#FFF', fontSize: 21, lineHeight: 24 },
  soldOut: { color: '#8190A0', fontSize: 10, fontWeight: '700' },
});
