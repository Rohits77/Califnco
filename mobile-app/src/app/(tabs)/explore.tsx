import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { productCategories } from '@/types/product';

const categoryInfo = [
  { name: productCategories[0], desc: 'RO, UV and alkaline systems', icon: '\u{1F4A7}' },
  { name: productCategories[1], desc: 'Hot, cold and ambient water', icon: '\u{1F6B0}' },
  { name: productCategories[2], desc: 'Reliable water pressure', icon: '\u2699\uFE0F' },
  { name: productCategories[3], desc: 'Replacement cartridges', icon: '\u{1FAE7}' },
  { name: productCategories[4], desc: 'Genuine Califnco parts', icon: '\u{1F527}' },
];

export default function CategoriesScreen() {
  const router = useRouter();
  const showProducts = (category: string) => router.push({ pathname: '/(tabs)', params: { category } });
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.kicker}>CALIFNCO COLLECTION</Text><Text style={styles.title}>Shop categories</Text><Text style={styles.sub}>Everything you need for cleaner, better-tasting water.</Text>
    <Pressable accessibilityRole="button" onPress={() => showProducts('All Products')} style={styles.allCard}><Text style={styles.allIcon}>✦</Text><View style={styles.copy}><Text style={styles.name}>All Products</Text><Text style={styles.desc}>Browse the full Califnco range</Text></View><Text style={styles.arrow}>›</Text></Pressable>
    {categoryInfo.map((item) => <Pressable accessibilityRole="button" key={item.name} onPress={() => showProducts(item.name)} style={styles.card}><View style={styles.icon}><Text style={styles.emoji}>{item.icon}</Text></View><View style={styles.copy}><Text style={styles.name}>{item.name}</Text><Text style={styles.desc}>{item.desc}</Text></View><Text style={styles.arrow}>›</Text></Pressable>)}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' }, content: { padding: 22 },
  kicker: { color: '#1677D2', fontSize: 9, fontWeight: '800', letterSpacing: 1.4, marginTop: 10 },
  title: { color: '#102D50', fontSize: 27, fontWeight: '800', marginTop: 8 },
  sub: { color: '#718297', fontSize: 13, lineHeight: 19, marginTop: 5, marginBottom: 24 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#F7FAFC', borderRadius: 17, marginBottom: 12 },
  allCard: { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: '#EAF5FF', borderRadius: 17, marginBottom: 12 },
  icon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#E8F4FF', alignItems: 'center', justifyContent: 'center' },
  allIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: '#D6EBFF', textAlign: 'center', textAlignVertical: 'center', fontSize: 25, color: '#1677D2' },
  emoji: { fontSize: 25 }, copy: { flex: 1, marginLeft: 13 },
  name: { color: '#102D50', fontSize: 14, fontWeight: '800' }, desc: { color: '#8391A2', fontSize: 11, marginTop: 4 },
  arrow: { fontSize: 26, color: '#1677D2', marginHorizontal: 5 },
});
