import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Product } from '@/types/product';

const categoryGlyph: Record<Product['category'], string> = {
  'Water Purifiers': '\u{1F4A7}',
  Dispensers: '\u{1F6B0}',
  Pumps: '\u2699',
  Filters: '\u{1FAE7}',
  'Spare Parts': '\u{1F527}',
};

function ProductIllustration({ product }: { product: Product }) {
  const isAccessory = product.category === 'Filters' || product.category === 'Spare Parts';
  return (
    <View style={styles.illustration}>
      <View style={styles.glow} />
      {isAccessory ? (
        <View style={styles.accessoryShape}><Text style={styles.accessoryGlyph}>{categoryGlyph[product.category]}</Text></View>
      ) : (
        <View style={product.category === 'Dispensers' ? styles.tallBody : styles.body}>
          <View style={styles.brandStripe}><Text style={styles.brandText}>{product.brand.toUpperCase()}</Text></View>
          <View style={styles.display}><Text style={styles.displayGlyph}>{categoryGlyph[product.category]}</Text></View>
          <View style={styles.tap}><View style={styles.tapSpout} /></View>
        </View>
      )}
      <Text numberOfLines={1} style={styles.model}>{product.name}</Text>
    </View>
  );
}

export function ProductImage({
  product,
  style,
}: {
  product: Product;
  style?: StyleProp<ViewStyle>;
}) {
  const [failed, setFailed] = useState(!product.imageUrl);
  const [loading, setLoading] = useState(Boolean(product.imageUrl));
  useEffect(() => {
    setFailed(!product.imageUrl);
    setLoading(Boolean(product.imageUrl));
  }, [product.id, product.imageUrl]);
  let content: ReactNode;
  if (product.imageUrl && !failed) {
    content = (
      <>
        {loading ? <View style={styles.loading} /> : null}
        <Image
          source={{ uri: product.imageUrl }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={160}
          onLoad={() => setLoading(false)}
          onError={() => { setLoading(false); setFailed(true); }}
        />
      </>
    );
  } else {
    content = <ProductIllustration product={product} />;
  }
  return <View style={[styles.frame, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden', borderRadius: 12, backgroundColor: '#EAF4FA' },
  loading: { ...StyleSheet.absoluteFill, backgroundColor: '#EAF4FA' },
  illustration: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EAF4FA' },
  glow: { position: 'absolute', width: 118, height: 118, borderRadius: 59, backgroundColor: '#D9ECF8', top: -20, right: -18 },
  body: { width: 76, height: 88, backgroundColor: '#fff', borderRadius: 15, borderWidth: 1, borderColor: '#D6E5EF', alignItems: 'center', paddingTop: 7, shadowColor: '#1A4163', shadowOpacity: 0.12, shadowRadius: 8, elevation: 3 },
  tallBody: { width: 65, height: 102, backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#D6E5EF', alignItems: 'center', paddingTop: 7, shadowColor: '#1A4163', shadowOpacity: 0.12, shadowRadius: 8, elevation: 3 },
  brandStripe: { width: '80%', height: 9, borderRadius: 5, backgroundColor: '#102D50', alignItems: 'center', justifyContent: 'center' },
  brandText: { color: '#fff', fontSize: 4, fontWeight: '800', letterSpacing: 0.5 },
  display: { width: 24, height: 24, borderRadius: 8, backgroundColor: '#E8F4FF', alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  displayGlyph: { color: '#1677D2', fontSize: 12 },
  tap: { width: 24, height: 12, borderTopWidth: 2, borderRightWidth: 2, borderColor: '#92AFC3', position: 'absolute', bottom: 12, right: -9 },
  tapSpout: { width: 8, height: 4, backgroundColor: '#92AFC3', position: 'absolute', right: -3, bottom: -2 },
  accessoryShape: { width: 42, height: 76, borderRadius: 20, backgroundColor: '#fff', borderWidth: 1, borderColor: '#C9DBE8', alignItems: 'center', justifyContent: 'center', shadowColor: '#1A4163', shadowOpacity: 0.1, shadowRadius: 7, elevation: 2 },
  accessoryGlyph: { color: '#1677D2', fontSize: 18 },
  model: { color: '#5F7589', fontSize: 8, fontWeight: '700', position: 'absolute', bottom: 7, left: 7, right: 7, textAlign: 'center' },
});
