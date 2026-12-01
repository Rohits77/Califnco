import { useState } from 'react';
import { useRouter } from 'expo-router';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/context/auth-context';
import { db, firebaseConfigured } from '@/lib/firebase';
import { useSafeBack } from '@/hooks/use-safe-back';

export default function ServiceScreen() {
  const router = useRouter();
  const goBack = useSafeBack('/(tabs)/profile');
  const { user } = useAuth();
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [product, setProduct] = useState('');
  const [issue, setIssue] = useState('');
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    if (!user) { router.push('/login'); return; }
    if (!db) { Alert.alert('Firebase setup required', 'Configure the Firebase environment values to save service requests.'); return; }
    if (!/^\d{10}$/.test(phone.trim()) || !address.trim() || !issue.trim()) {
      Alert.alert('Complete the form', 'Enter a 10-digit phone number, service address and a short description of the issue.'); return;
    }
    setSaving(true);
    try {
      await addDoc(collection(db, 'serviceBookings'), {
        userId: user.uid, phone: phone.trim(), address: address.trim(), product: product.trim(), issue: issue.trim(),
        status: 'requested', createdAt: serverTimestamp(),
      });
      Alert.alert('Request received', 'Your service request is saved. Our team will follow up using the phone number provided.');
      goBack();
    } catch {
      Alert.alert('Could not save request', 'Please check your connection and try again.');
    } finally { setSaving(false); }
  };
  return <SafeAreaView style={styles.safe}><KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}><ScrollView contentContainerStyle={styles.content}>
    <Pressable accessibilityRole="button" onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable>
    <Text style={styles.kicker}>CALIFNCO CARE</Text><Text style={styles.title}>Book a service</Text><Text style={styles.subtitle}>Tell us where you need help and our team will get in touch.</Text>
    {!user ? <Pressable onPress={() => router.push('/login')} style={styles.info}><Text style={styles.infoText}>Sign in to save a service request to your account.</Text></Pressable> : null}
    {!firebaseConfigured ? <Text style={styles.muted}>Firebase setup is needed to submit a service request.</Text> : null}
    <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="10-digit phone number" keyboardType="phone-pad" maxLength={10} />
    <TextInput style={[styles.input, styles.multiline]} value={address} onChangeText={setAddress} placeholder="Service address" multiline />
    <TextInput style={styles.input} value={product} onChangeText={setProduct} placeholder="Product model (optional)" />
    <TextInput style={[styles.input, styles.multiline]} value={issue} onChangeText={setIssue} placeholder="How can we help?" multiline />
    <Pressable accessibilityRole="button" disabled={saving} onPress={submit} style={styles.button}><Text style={styles.buttonText}>{saving ? 'Submitting…' : 'Submit service request'}</Text></Pressable>
  </ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' }, content: { padding: 22 }, back: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center', marginBottom: 23 }, backText: { fontSize: 29, color: '#102D50' },
  kicker: { color: '#1677D2', fontSize: 9, fontWeight: '800', letterSpacing: 1.2 }, title: { color: '#102D50', fontSize: 25, fontWeight: '800', marginTop: 7 }, subtitle: { color: '#718297', fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 17 },
  input: { minHeight: 49, borderRadius: 13, backgroundColor: '#F4F7FA', paddingHorizontal: 14, color: '#102D50', fontSize: 13, marginTop: 11, textAlignVertical: 'center' }, multiline: { minHeight: 82, paddingTop: 13, textAlignVertical: 'top' }, button: { height: 50, borderRadius: 14, backgroundColor: '#1677D2', alignItems: 'center', justifyContent: 'center', marginTop: 18 }, buttonText: { color: '#fff', fontWeight: '800', fontSize: 13 },
  info: { backgroundColor: '#EAF5FD', padding: 13, borderRadius: 12 }, infoText: { color: '#225783', fontSize: 11 }, muted: { color: '#98A4B0', fontSize: 11, marginBottom: 6 },
});
