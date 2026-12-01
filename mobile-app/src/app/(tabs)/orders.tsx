import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth-context';
import { db, firebaseConfigured } from '@/lib/firebase';

type OrderRecord = { id: string; status?: string; total?: number; createdAt?: { toDate?: () => Date } };

export default function OrdersScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!user || !db) { setOrders([]); return; }
    setLoading(true);
    return onSnapshot(query(collection(db, 'orders'), where('userId', '==', user.uid)), (snapshot) => {
      const rows = snapshot.docs.map((item) => ({ id: item.id, ...item.data() } as OrderRecord));
      rows.sort((a, b) => (b.createdAt?.toDate?.().getTime() ?? 0) - (a.createdAt?.toDate?.().getTime() ?? 0));
      setOrders(rows); setError(''); setLoading(false);
    }, () => { setError('Order history could not be loaded. Check your connection and account access.'); setLoading(false); });
  }, [user]);
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.body}>
    <Text style={styles.icon}>{String.fromCodePoint(0x1f4e6)}</Text><Text style={styles.title}>Your orders</Text>
    {loading ? <ActivityIndicator color="#1677D2" style={styles.loader} /> : error ? <Text style={styles.copy}>{error}</Text> : orders.length ? orders.map((order) => <View key={order.id} style={styles.order}><View style={styles.orderRow}><Text style={styles.orderId}>Order {order.id.slice(0, 8).toUpperCase()}</Text><Text style={styles.orderStatus}>{order.status ?? 'Processing'}</Text></View><Text style={styles.orderTotal}>₹{(order.total ?? 0).toLocaleString('en-IN')}</Text></View>) : <Text style={styles.copy}>{!user && firebaseConfigured ? 'Sign in to see your orders. Your purchases and delivery updates will appear here.' : !firebaseConfigured ? 'Order history will appear here after Firebase is configured.' : 'No orders yet. Your purchases and delivery updates will appear here.'}</Text>}
    <Pressable accessibilityRole="button" onPress={() => router.push('/(tabs)')} style={styles.button}><Text style={styles.buttonText}>Explore products</Text></Pressable>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' }, body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  icon: { fontSize: 44, marginBottom: 15 }, title: { fontSize: 23, fontWeight: '800', color: '#102D50' },
  copy: { fontSize: 13, color: '#718297', textAlign: 'center', lineHeight: 20, marginTop: 8 },
  button: { marginTop: 20, backgroundColor: '#1677D2', borderRadius: 12, paddingHorizontal: 20, paddingVertical: 12 },
  buttonText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  loader: { marginTop: 22 },
  order: { width: '100%', padding: 15, backgroundColor: '#F6F9FC', borderRadius: 14, marginTop: 10 },
  orderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderId: { color: '#102D50', fontSize: 12, fontWeight: '800' }, orderStatus: { color: '#1677D2', fontSize: 11, fontWeight: '700' },
  orderTotal: { color: '#52667A', fontSize: 12, marginTop: 8 },
});
