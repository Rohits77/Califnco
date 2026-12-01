import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, where } from 'firebase/firestore';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth-context';
import { db, firebaseConfigured } from '@/lib/firebase';
import { useSafeBack } from '@/hooks/use-safe-back';

type SavedAddress = { id: string; name: string; phone: string; line: string; city: string; postalCode: string };
export default function AddressesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [line, setLine] = useState(''); const [city, setCity] = useState(''); const [postalCode, setPostalCode] = useState('');
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  useEffect(() => {
    if (!user || !db) { setAddresses([]); return; }
    return onSnapshot(query(collection(db, 'addresses'), where('userId', '==', user.uid)), (snapshot) => {
      setAddresses(snapshot.docs.map((row) => ({ id: row.id, ...row.data() } as SavedAddress)));
    });
  }, [user]);
  const save = async () => {
    if (!user) { router.push('/login'); return; }
    if (!db) { Alert.alert('Firebase setup required', 'Configure Firebase to save addresses.'); return; }
    if (!name.trim() || !/^\d{10}$/.test(phone.trim()) || !line.trim() || !city.trim() || !/^\d{6}$/.test(postalCode.trim())) {
      Alert.alert('Check your details', 'Enter a name, 10-digit phone number, full address, city and 6-digit PIN code.'); return;
    }
    try {
      await addDoc(collection(db, 'addresses'), { userId: user.uid, name: name.trim(), phone: phone.trim(), line: line.trim(), city: city.trim(), postalCode: postalCode.trim(), createdAt: serverTimestamp() });
      setName(''); setPhone(''); setLine(''); setCity(''); setPostalCode('');
    } catch { Alert.alert('Could not save address', 'Please try again.'); }
  };
  const remove = async (addressId: string) => {
    if (!db) return;
    try { await deleteDoc(doc(db, 'addresses', addressId)); } catch { Alert.alert('Could not remove address', 'Please try again.'); }
  };
  const goBack = useSafeBack('/(tabs)/profile');
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><Text style={styles.title}>Saved addresses</Text>
    {!user ? <Text style={styles.copy}>Sign in to save and manage delivery addresses.</Text> : null}
    {!firebaseConfigured ? <Text style={styles.copy}>Connect Firebase to store addresses securely.</Text> : null}
    {addresses.map((item) => <View key={item.id} style={styles.saved}><View style={styles.savedCopy}><Text style={styles.savedName}>{item.name} · {item.phone}</Text><Text style={styles.copy}>{item.line}, {item.city} {item.postalCode}</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Remove address" onPress={() => remove(item.id)}><Text style={styles.remove}>×</Text></Pressable></View>)}
    {user ? <><Text style={styles.heading}>Add a new address</Text><TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Full name" /><TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="10-digit phone number" keyboardType="phone-pad" maxLength={10} /><TextInput style={[styles.input, styles.multiline]} value={line} onChangeText={setLine} placeholder="Flat, street and area" multiline /><TextInput style={styles.input} value={city} onChangeText={setCity} placeholder="City" /><TextInput style={styles.input} value={postalCode} onChangeText={setPostalCode} placeholder="6-digit PIN code" keyboardType="number-pad" maxLength={6} /><Pressable accessibilityRole="button" onPress={save} style={styles.button}><Text style={styles.buttonText}>Save address</Text></Pressable></> : <Pressable accessibilityRole="button" onPress={() => router.push('/login')} style={styles.button}><Text style={styles.buttonText}>Sign in</Text></Pressable>}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({ safe: { flex: 1, backgroundColor: '#fff' }, content: { padding: 22, paddingTop: 14 }, back: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center' }, backText: { color: '#102D50', fontSize: 30, lineHeight: 34 }, title: { color: '#102D50', fontSize: 25, fontWeight: '800', marginTop: 25 }, copy: { color: '#718297', fontSize: 12, lineHeight: 18, marginTop: 8 }, heading: { color: '#102D50', fontSize: 15, fontWeight: '800', marginTop: 24, marginBottom: 4 }, input: { height: 48, borderRadius: 12, backgroundColor: '#F4F7FA', paddingHorizontal: 14, color: '#102D50', fontSize: 12, marginTop: 10 }, multiline: { minHeight: 72, paddingTop: 12, textAlignVertical: 'top' }, button: { alignSelf: 'flex-start', backgroundColor: '#1677D2', borderRadius: 13, paddingHorizontal: 22, paddingVertical: 13, marginTop: 18 }, buttonText: { color: '#fff', fontSize: 13, fontWeight: '800' }, saved: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F6F9FC', borderRadius: 14, padding: 13, marginTop: 11 }, savedCopy: { flex: 1 }, savedName: { color: '#102D50', fontSize: 12, fontWeight: '800' }, remove: { color: '#8A99A9', fontSize: 24, paddingHorizontal: 8 } });
