import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCart } from '@/context/cart-context';
import { useProducts } from '@/context/product-context';
import { ProductCard } from '@/components/product-card';
import { productCategories, type ProductCategory } from '@/types/product';
import { useAuth } from '@/context/auth-context';
import { getProductPrice } from '@/lib/pricing';

const navy = '#102D50';
const blue = '#1677D2';
const categories = [
  { name: 'Water Purifiers', label: 'Purifiers', icon: '\u{1F4A7}' },
  { name: 'Dispensers', label: 'Dispensers', icon: '\u{1F6B0}' },
  { name: 'Pumps', label: 'Pumps', icon: '\u2699\uFE0F' },
  { name: 'Filters', label: 'Filters', icon: '\u{1FAE7}' },
  { name: 'Spare Parts', label: 'Spare Parts', icon: '\u{1F527}' },
] as const;

function SectionTitle({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>{title}</Text>{action ? <Text onPress={onPress} style={styles.seeAll}>{action}</Text> : null}</View>;
}

export default function HomeScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const { addItem, itemCount } = useCart();
  const { dealerPrices, profile } = useAuth();
  const { products, loading: productsLoading, error: productsError } = useProducts();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory | 'All Products'>('All Products');

  useEffect(() => {
    if (params.category === 'All Products' || productCategories.includes(params.category as ProductCategory)) {
      setSelectedCategory(params.category as ProductCategory | 'All Products');
    }
  }, [params.category]);

  const search = query.trim().toLowerCase();
  const visibleProducts = products.filter((product) =>
    (selectedCategory === 'All Products' || product.category === selectedCategory)
    && (!search || product.name.toLowerCase().includes(search)));

  const openProduct = (id: string) => router.push({ pathname: '/product/[id]', params: { id } });

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.brand}><View style={styles.brandMark}><Text style={styles.drop}>◆</Text></View><View><Text style={styles.brandName}>CALIFNCO</Text><Text style={styles.tagline}>PURE WATER. PURE LIFE.</Text></View></View>
          <View style={styles.location}><Text style={styles.pin}>⌖</Text><View><Text style={styles.locationLabel}>DELIVER TO</Text><Text style={styles.locationValue}>Bengaluru⌄</Text></View></View>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Open cart" onPress={() => router.push('/cart')} style={styles.cart}><Text style={styles.cartIcon}>🛒</Text>{itemCount > 0 ? <View style={styles.badge}><Text style={styles.badgeText}>{itemCount}</Text></View> : null}</TouchableOpacity>
        </View>
        <View style={styles.search}><Text style={styles.searchIcon}>⌕</Text><TextInput value={query} onChangeText={setQuery} placeholder="Search products by name..." placeholderTextColor="#8391A2" style={styles.searchInput} returnKeyType="search"/>{query ? <TouchableOpacity accessibilityRole="button" accessibilityLabel="Clear search" onPress={() => setQuery('')}><Text style={styles.filter}>×</Text></TouchableOpacity> : <Text style={styles.filter}>☷</Text>}</View>
        <View style={styles.banner}>
          <View style={styles.bannerCopy}><Text style={styles.eyebrow}>A BETTER WAY TO DRINK</Text><Text style={styles.bannerTitle}>Pure water,{ '\n' }made simple.</Text><Text style={styles.bannerSub}>Find your perfect purifier today.</Text><TouchableOpacity onPress={() => { setSelectedCategory('Water Purifiers'); setQuery(''); }} style={styles.shopButton}><Text style={styles.shopText}>Shop now  →</Text></TouchableOpacity></View>
          <View style={styles.bannerArt}><View style={styles.ring}><Text style={styles.bannerDrop}>💧</Text></View><View style={styles.bannerCaption}><Text style={styles.captionTop}>UP TO</Text><Text style={styles.captionBig}>30%</Text><Text style={styles.captionBottom}>OFF</Text></View></View>
          <View style={styles.dots}><View style={styles.dotActive}/><View style={styles.dotIdle}/><View style={styles.dotIdle}/></View>
        </View>
        <SectionTitle title="Shop by category" action="See all  ›" onPress={() => router.push('/explore')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          <TouchableOpacity accessibilityRole="button" onPress={() => setSelectedCategory('All Products')} style={styles.category}><View style={[styles.categoryIcon, selectedCategory === 'All Products' && styles.categorySelected]}><Text style={styles.categoryEmoji}>✦</Text></View><Text style={styles.categoryName}>All Products</Text></TouchableOpacity>
          {categories.map((item) => <TouchableOpacity accessibilityRole="button" key={item.name} onPress={() => setSelectedCategory(item.name)} style={styles.category}><View style={[styles.categoryIcon, selectedCategory === item.name && styles.categorySelected]}><Text style={styles.categoryEmoji}>{item.icon}</Text></View><Text style={styles.categoryName}>{item.label}</Text></TouchableOpacity>)}
        </ScrollView>
        <View style={styles.featureHead}><SectionTitle title={search ? 'Search results' : selectedCategory === 'All Products' ? 'Featured products' : selectedCategory} action="View all  ›" onPress={() => router.push('/explore')}/>{!search && selectedCategory === 'All Products' ? <View style={styles.pill}><Text style={styles.pillText}>BESTSELLERS</Text></View> : null}</View>
        {productsLoading ? <View style={styles.emptyResults}><Text style={styles.emptyTitle}>Loading products…</Text></View>
          : productsError ? <View style={styles.emptyResults}><Text style={styles.emptyTitle}>Catalogue unavailable</Text><Text style={styles.emptyText}>Please check your connection and try again.</Text></View>
            : visibleProducts.length > 0 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.productsRow}>
          {visibleProducts.map((product) => <ProductCard key={product.id} product={product} price={getProductPrice(product, profile, dealerPrices)} onOpen={() => openProduct(product.id)} onAdd={() => addItem(product)} />)}
        </ScrollView> : <View style={styles.emptyResults}><Text style={styles.emptyTitle}>{products.length === 0 ? 'No products available' : 'No products found'}</Text><Text style={styles.emptyText}>{products.length === 0 ? 'The catalogue is empty. Please check back soon.' : 'Try another product name or category.'}</Text></View>}
        <View style={styles.serviceNote}><Text style={styles.serviceIcon}>✦</Text><Text style={styles.serviceText}>Free installation  ·  1 year warranty  ·  Easy returns</Text></View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFFFFF' }, content: { paddingHorizontal: 20, paddingBottom: 28 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, paddingBottom: 18 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 }, brandMark: { width: 34, height: 34, borderRadius: 12, backgroundColor: navy, alignItems: 'center', justifyContent: 'center' },
  drop: { color: '#7ED3FF', fontSize: 16, transform: [{ rotate: '45deg' }] }, brandName: { color: navy, fontSize: 15, letterSpacing: 1.7, fontWeight: '800' },
  tagline: { color: '#7A8B9D', fontSize: 7, letterSpacing: 1.15, marginTop: 2, fontWeight: '700' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 'auto', marginRight: 15 }, pin: { color: blue, fontSize: 22 },
  locationLabel: { color: '#8A99A9', fontSize: 8, fontWeight: '700', letterSpacing: 0.8 }, locationValue: { color: navy, fontSize: 11, fontWeight: '700', marginTop: 2 },
  cart: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center' }, cartIcon: { fontSize: 16 },
  badge: { position: 'absolute', top: -4, right: -4, backgroundColor: blue, borderRadius: 8, minWidth: 16, height: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#FFF' }, badgeText: { color: '#FFF', fontSize: 9, fontWeight: '800' },
  search: { height: 48, backgroundColor: '#F3F6F9', borderRadius: 14, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, marginBottom: 18 },
  searchIcon: { color: '#7B8DA0', fontSize: 25, marginRight: 9 }, searchInput: { flex: 1, fontSize: 13, color: navy, paddingVertical: 0 }, filter: { fontSize: 21, color: blue, paddingHorizontal: 2 },
  banner: { height: 192, borderRadius: 20, backgroundColor: navy, overflow: 'hidden', flexDirection: 'row', marginBottom: 25 },
  bannerCopy: { paddingLeft: 18, paddingTop: 19, flex: 1.2 }, eyebrow: { color: '#89C9F4', fontSize: 8, letterSpacing: 1.4, fontWeight: '800' },
  bannerTitle: { color: '#FFF', fontSize: 24, lineHeight: 27, fontWeight: '800', marginTop: 8 }, bannerSub: { color: '#C5D7E7', fontSize: 10, marginTop: 6 },
  shopButton: { backgroundColor: '#FFF', alignSelf: 'flex-start', paddingHorizontal: 13, paddingVertical: 8, borderRadius: 10, marginTop: 13 }, shopText: { color: navy, fontSize: 10, fontWeight: '800' },
  bannerArt: { flex: 0.85, alignItems: 'center', justifyContent: 'center' }, ring: { width: 108, height: 108, borderRadius: 54, borderWidth: 1, borderColor: '#3E719B', backgroundColor: '#19456C', alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  bannerDrop: { fontSize: 45 }, bannerCaption: { position: 'absolute', right: 11, top: 17, width: 51, height: 51, borderRadius: 26, backgroundColor: '#D8F2FF', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '10deg' }] },
  captionTop: { color: navy, fontSize: 6, fontWeight: '800' }, captionBig: { color: blue, fontSize: 16, lineHeight: 17, fontWeight: '900' }, captionBottom: { color: navy, fontSize: 7, fontWeight: '800' },
  dots: { position: 'absolute', bottom: 10, left: 18, flexDirection: 'row', gap: 4 }, dotActive: { width: 14, height: 4, borderRadius: 2, backgroundColor: '#FFF' }, dotIdle: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#68849D' },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }, sectionTitle: { color: navy, fontSize: 17, fontWeight: '800', letterSpacing: -0.3 }, seeAll: { color: blue, fontSize: 11, fontWeight: '700' },
  categoryRow: { gap: 14, paddingBottom: 23 }, category: { alignItems: 'center', width: 62 }, categoryIcon: { width: 56, height: 56, borderRadius: 18, backgroundColor: '#F2F7FC', alignItems: 'center', justifyContent: 'center', marginBottom: 7 },
  categorySelected: { backgroundColor: '#E5F3FF' }, categoryEmoji: { fontSize: 24 }, categoryName: { color: '#41576C', fontSize: 9, fontWeight: '600', textAlign: 'center' },
  featureHead: { marginTop: 1 }, pill: { position: 'absolute', left: 148, top: 0, backgroundColor: '#E8F4FF', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 4 }, pillText: { color: blue, fontSize: 7, fontWeight: '800', letterSpacing: 0.5 },
  productsRow: { gap: 12, paddingBottom: 12 },
  emptyResults: { minHeight: 118, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F7FAFC', borderRadius: 16, marginBottom: 12 },
  emptyTitle: { color: navy, fontSize: 14, fontWeight: '800' }, emptyText: { color: '#8190A0', fontSize: 11, marginTop: 6 },
  serviceNote: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, marginTop: 5, borderTopWidth: 1, borderTopColor: '#EEF2F6' }, serviceIcon: { color: blue, fontSize: 13 }, serviceText: { color: '#74869A', fontSize: 9, fontWeight: '600' },
});
