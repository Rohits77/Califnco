import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signOut } from 'firebase/auth';
import { useAuth } from '@/context/auth-context';
import { auth, firebaseConfigured } from '@/lib/firebase';

const links = [
  { label: 'Sign in', detail: 'Access your Califnco account', icon: '→', path: '/login' as const },
  { label: 'Create an account', detail: 'Register for a new account', icon: '+', path: '/register' as const },
  { label: 'Saved addresses', detail: 'Manage delivery addresses', icon: '⌖', path: '/addresses' as const },
  { label: 'My orders', detail: 'View order history', icon: '▤', path: '/orders' as const },
];

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, loading } = useAuth();
  const handleSignOut = async () => { if (auth) await signOut(auth); };
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <Text style={styles.kicker}>YOUR CALIFNCO ACCOUNT</Text>
    <View style={styles.welcome}><View style={styles.avatar}><Text style={styles.initial}>{profile?.displayName?.[0]?.toUpperCase() ?? 'C'}</Text></View><View><Text style={styles.title}>{loading ? 'Loading account…' : profile?.displayName ?? 'Welcome to Califnco'}</Text><Text style={styles.copy}>{user?.email ?? 'Sign in to manage your account.'}</Text>{profile?.role === 'dealer' ? <Text style={styles.dealerStatus}>Dealer {profile.dealerStatus === 'approved' ? 'approved' : 'application pending'}</Text> : null}</View></View>
    {(user ? links.filter((item) => item.label === 'Saved addresses' || item.label === 'My orders') : links.filter((item) => item.label === 'Sign in' || item.label === 'Create an account')).map((item) => <Pressable accessibilityRole="button" key={item.label} onPress={() => router.push(item.path)} style={styles.row}><View style={styles.linkIcon}><Text style={styles.linkGlyph}>{item.icon}</Text></View><View style={styles.linkText}><Text style={styles.linkTitle}>{item.label}</Text><Text style={styles.detail}>{item.detail}</Text></View><Text style={styles.arrow}>›</Text></Pressable>)}
    <Pressable accessibilityRole="button" onPress={() => router.push('/service')} style={styles.row}><View style={styles.linkIcon}><Text style={styles.linkGlyph}>✦</Text></View><View style={styles.linkText}><Text style={styles.linkTitle}>Book a service</Text><Text style={styles.detail}>Request installation or product support</Text></View><Text style={styles.arrow}>›</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={() => router.push('/dealer-login')} style={styles.row}><View style={styles.linkIcon}><Text style={styles.linkGlyph}>◆</Text></View><View style={styles.linkText}><Text style={styles.linkTitle}>Dealer portal</Text><Text style={styles.detail}>Sign in or apply for dealer access</Text></View><Text style={styles.arrow}>›</Text></Pressable>
    {user ? <Pressable accessibilityRole="button" onPress={handleSignOut} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable> : null}
    {!firebaseConfigured ? <Text style={styles.note}>Set Firebase project values in the app environment to enable accounts.</Text> : null}
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' }, content: { padding: 22, paddingTop: 30 },
  kicker: { color: '#1677D2', fontSize: 9, fontWeight: '800', letterSpacing: 1.3 },
  welcome: { flexDirection: 'row', alignItems: 'center', paddingVertical: 25, borderBottomWidth: 1, borderBottomColor: '#EEF2F6', marginBottom: 10 },
  avatar: { width: 62, height: 62, borderRadius: 22, backgroundColor: '#E8F4FF', alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  initial: { fontSize: 30, fontWeight: '800', color: '#1677D2' }, title: { fontSize: 19, fontWeight: '800', color: '#102D50' },
  copy: { fontSize: 12, color: '#718297', marginTop: 5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15, borderBottomWidth: 1, borderBottomColor: '#F0F3F6' },
  linkIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#F1F7FC', alignItems: 'center', justifyContent: 'center' },
  linkGlyph: { fontSize: 20, color: '#1677D2' }, linkText: { flex: 1, marginLeft: 12 },
  linkTitle: { color: '#102D50', fontSize: 13, fontWeight: '700' }, detail: { color: '#8391A2', fontSize: 10, marginTop: 4 },
  arrow: { color: '#1677D2', fontSize: 25, paddingHorizontal: 5 },
  note: { color: '#98A4B0', textAlign: 'center', fontSize: 10, marginTop: 22, lineHeight: 15 },
  dealerStatus: { color: '#1677D2', fontSize: 10, marginTop: 5, fontWeight: '700' },
  signOut: { marginTop: 15, borderRadius: 12, borderColor: '#E3EAF0', borderWidth: 1, alignItems: 'center', paddingVertical: 13 },
  signOutText: { color: '#102D50', fontWeight: '700', fontSize: 12 },
});
