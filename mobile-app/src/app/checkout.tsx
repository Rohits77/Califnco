import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatPrice } from '@/components/product-card';
import { useAuth } from '@/context/auth-context';
import { useCart } from '@/context/cart-context';
import { useSafeBack } from '@/hooks/use-safe-back';
import { db, firebaseConfigured } from '@/lib/firebase';

type CheckoutRequest = { requestId: string; items: Array<{ productId: string; quantity: number }>; address: { name: string; phone: string; line: string; city: string; postalCode: string } };
type CheckoutResponse = { orderId: string; paymentUrl: string; total: number; items: Array<{ productId: string; quantity: number; unitPrice: number }> };
type CheckoutApiResponse = CheckoutResponse & { error?: string };

const checkoutApiUrl = process.env.EXPO_PUBLIC_CHECKOUT_API_URL;

export default function CheckoutScreen() {
  const router = useRouter();
  const goBack = useSafeBack('/cart');
  const { user, profile } = useAuth();
  const { items, subtotal, removeItem } = useCart();
  const [name, setName] = useState(profile?.displayName ?? '');
  const [phone, setPhone] = useState('');
  const [line, setLine] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderId, setOrderId] = useState<string | null>(null);
  const [serverTotal, setServerTotal] = useState<number | null>(null);
  const [serverPrices, setServerPrices] = useState<Record<string, number>>({});
  const handledOrder = useRef(false);

  useEffect(() => { if (profile?.displayName) setName(profile.displayName); }, [profile?.displayName]);
  useEffect(() => {
    if (!orderId || !db) return;
    handledOrder.current = false;
    return onSnapshot(doc(db, 'orders', orderId), (snapshot) => {
      if (!snapshot.exists()) return;
      const order = snapshot.data();
      if (order.status === 'confirmed' && !handledOrder.current) {
        handledOrder.current = true;
        items.forEach(({ product }) => removeItem(product.id));
        Alert.alert('Payment verified', 'Your order is confirmed and is now in Order History.');
        router.replace('/(tabs)/orders');
      } else if (order.status === 'cancelled' && !handledOrder.current) {
        handledOrder.current = true;
        Alert.alert('Payment link closed', 'No order was confirmed. Your cart is still saved.');
        setOrderId(null);
        setServerTotal(null);
        setServerPrices({});
      }
    });
  }, [orderId, db]);

  const submit = async () => {
    if (!user) { router.push('/login'); return; }
    if (!firebaseConfigured || !db) { Alert.alert('Firebase setup required', 'Configure the Califnco Firebase project before checkout.'); return; }
    if (!checkoutApiUrl) { Alert.alert('Checkout setup required', 'Configure the trusted Render checkout API URL and restart Expo.'); return; }
    if (!items.length) { Alert.alert('Your cart is empty', 'Add a product before checkout.'); return; }
    if (!name.trim() || !/^\d{10}$/.test(phone.trim()) || !line.trim() || !city.trim() || !/^\d{6}$/.test(postalCode.trim())) {
      Alert.alert('Check delivery details', 'Enter a recipient, 10-digit phone number, street address, city and 6-digit PIN code.'); return;
    }
    setSubmitting(true);
    try {
      const requestId = orderId ?? doc(collection(db, 'orders')).id;
      const token = await user.getIdToken();
      const response = await fetch(`${checkoutApiUrl.replace(/\/+$/, '')}/api/checkout/create`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
        requestId,
        items: items.map(({ product, quantity }) => ({ productId: product.id, quantity })),
        address: { name: name.trim(), phone: phone.trim(), line: line.trim(), city: city.trim(), postalCode: postalCode.trim() },
        } satisfies CheckoutRequest),
      });
      const result = await response.json().catch(() => null) as CheckoutApiResponse | null;
      if (!response.ok) throw new Error(result?.error || `Checkout service returned ${response.status}.`);
      if (!result || typeof result.orderId !== 'string' || !result.orderId
        || typeof result.paymentUrl !== 'string' || !Number.isFinite(result.total) || !Array.isArray(result.items)) {
        throw new Error('Checkout service returned an invalid response. Please try again.');
      }
      let paymentUrl: URL;
      try { paymentUrl = new URL(result.paymentUrl); }
      catch { throw new Error('Checkout service returned an invalid payment URL.'); }
      if (paymentUrl.protocol !== 'https:') throw new Error('Checkout returned an invalid payment URL.');
      setOrderId(result.orderId);
      setServerTotal(result.total);
      setServerPrices(Object.fromEntries(result.items.map((item) => [item.productId, item.unitPrice])));
      await Linking.openURL(paymentUrl.toString());
    } catch (error) {
      const message = error instanceof TypeError
        ? 'Could not reach the checkout service. Check your connection and try again.'
        : error instanceof Error ? error.message : 'Secure checkout could not be started. Please try again.';
      Alert.alert('Checkout unavailable', message.replace('Firebase: ', ''));
    } finally { setSubmitting(false); }
  };

  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
    <Text style={styles.kicker}>SECURE CHECKOUT</Text><Text style={styles.title}>Delivery details</Text>
    {!firebaseConfigured ? <Text style={styles.note}>Firebase is not configured. Add app environment values before placing an order.</Text> : !checkoutApiUrl ? <Text style={styles.note}>The trusted checkout service URL is not configured yet.</Text> : !user ? <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={styles.noteBox}><Text style={styles.noteText}>Sign in to continue with secure checkout.</Text></Pressable> : null}
    {items.map(({ product, quantity, unitPrice }) => <View key={product.id} style={styles.summaryRow}><Text numberOfLines={1} style={styles.product}>{quantity} × {product.name}</Text><Text style={styles.amount}>{formatPrice((serverPrices[product.id] ?? unitPrice) * quantity)}</Text></View>)}
    <View style={styles.totalRow}><Text style={styles.totalLabel}>Total</Text><Text style={styles.totalValue}>{formatPrice(serverTotal ?? subtotal)}</Text></View>
    <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Recipient name" autoCapitalize="words" />
    <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="10-digit phone number" keyboardType="phone-pad" maxLength={10} />
    <TextInput style={[styles.input, styles.multiline]} value={line} onChangeText={setLine} placeholder="Flat, street and area" multiline />
    <TextInput style={styles.input} value={city} onChangeText={setCity} placeholder="City" />
    <TextInput style={styles.input} value={postalCode} onChangeText={setPostalCode} placeholder="6-digit PIN code" keyboardType="number-pad" maxLength={6} />
    {orderId ? <Text style={styles.note}>Waiting for Razorpay to verify payment. This order appears in history only after the signed webhook confirms payment.</Text> : null}
    <Pressable accessibilityRole="button" disabled={submitting || !items.length} onPress={submit} style={[styles.button, (submitting || !items.length) && styles.disabled]}><Text style={styles.buttonText}>{submitting ? 'Connecting to checkout…' : orderId ? 'Open secure payment link' : 'Continue to secure payment'}</Text></Pressable>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#fff' }, content: { padding: 22, paddingBottom: 30 }, back: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center', marginBottom: 22 }, backText: { color: '#102D50', fontSize: 30 }, kicker: { color: '#1677D2', fontSize: 9, fontWeight: '800', letterSpacing: 1.2 }, title: { color: '#102D50', fontSize: 25, fontWeight: '800', marginTop: 7, marginBottom: 15 }, note: { color: '#63778C', backgroundColor: '#F3F7FA', padding: 12, borderRadius: 12, fontSize: 11, lineHeight: 17, marginVertical: 8 }, noteBox: { backgroundColor: '#EAF5FD', padding: 12, borderRadius: 12 }, noteText: { color: '#225783', fontSize: 11 }, summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#EEF2F6' }, product: { color: '#52667A', fontSize: 11, flex: 1, marginRight: 12 }, amount: { color: '#102D50', fontSize: 11, fontWeight: '700' }, totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, marginBottom: 5 }, totalLabel: { color: '#102D50', fontSize: 14, fontWeight: '800' }, totalValue: { color: '#102D50', fontSize: 16, fontWeight: '800' }, input: { height: 48, borderRadius: 12, backgroundColor: '#F4F7FA', paddingHorizontal: 14, color: '#102D50', fontSize: 12, marginTop: 10 }, multiline: { height: 72, paddingTop: 12, textAlignVertical: 'top' }, button: { height: 50, borderRadius: 14, backgroundColor: '#1677D2', alignItems: 'center', justifyContent: 'center', marginTop: 18 }, disabled: { opacity: 0.6 }, buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' } });
