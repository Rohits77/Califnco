import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { createUserWithEmailAndPassword, deleteUser, signInWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';

import { auth, db, firebaseConfigured } from '@/lib/firebase';
import { useSafeBack } from '@/hooks/use-safe-back';

export function AccountForm({ mode, accountType = 'customer' }: { mode: 'login' | 'register'; accountType?: 'customer' | 'dealer' }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const registering = mode === 'register';
  const goBack = useSafeBack('/(tabs)/profile');

  const submit = async () => {
    if (registering && !name.trim()) {
      Alert.alert('Name required', 'Enter your name to continue.');
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      Alert.alert('Check your email', 'Enter a valid email address to continue.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Password required', 'Enter a password with at least 6 characters.');
      return;
    }
    if (!auth || !db) {
      Alert.alert('Firebase setup required', 'Authentication is ready to connect. Add the EXPO_PUBLIC_FIREBASE_* values to mobile-app/.env.local and restart Expo.');
      return;
    }
    setSubmitting(true);
    let newlyCreatedUser: Awaited<ReturnType<typeof createUserWithEmailAndPassword>>['user'] | null = null;
    let sessionCreatedByLogin = false;
    try {
      if (registering) {
        const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);
        newlyCreatedUser = credential.user;
        await updateProfile(credential.user, { displayName: name.trim() });
        const batch = writeBatch(db);
        batch.set(doc(db, 'users', credential.user.uid), {
          displayName: name.trim(), email: credential.user.email, role: accountType,
          ...(accountType === 'dealer' ? { dealerStatus: 'pending' } : {}), createdAt: serverTimestamp(),
        });
        if (accountType === 'dealer') {
          batch.set(doc(db, 'dealerApplications', credential.user.uid), {
            uid: credential.user.uid, email: credential.user.email, displayName: name.trim(), status: 'pending', createdAt: serverTimestamp(),
          });
        }
        await batch.commit();
        newlyCreatedUser = null;
        if (accountType === 'dealer') {
          await auth.signOut();
          Alert.alert('Application submitted', 'Your dealer application is pending review. You can sign in after approval.');
          router.replace('/dealer-login');
        } else {
          Alert.alert('Account created', 'Your Califnco account is ready.');
          router.replace('/(tabs)/profile');
        }
      } else {
        const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
        sessionCreatedByLogin = true;
        const profile = await getDoc(doc(db, 'users', credential.user.uid));
        if (!profile.exists()) {
          await auth.signOut();
          throw new Error('This account profile is missing. Contact Califnco support to restore account access.');
        }
        const profileData = profile.data();
        const role = profileData.role;
        if (accountType === 'dealer' && role !== 'dealer') {
          await auth.signOut();
          throw new Error('This account is not registered as a dealer. Use customer sign-in instead.');
        }
        if (accountType === 'customer' && role !== 'customer') {
          await auth.signOut();
          throw new Error('This account is not registered as a customer. Use the dealer portal or admin dashboard instead.');
        }
        if (accountType === 'dealer' && profileData.dealerStatus !== 'approved') {
          await auth.signOut();
          throw new Error(profileData.dealerStatus === 'rejected' ? 'Your dealer application was not approved. Contact Califnco support for help.' : 'Your dealer application is awaiting approval.');
        }
        router.replace('/(tabs)/profile');
        sessionCreatedByLogin = false;
      }
    } catch (error) {
      if (sessionCreatedByLogin) await auth.signOut();
      if (newlyCreatedUser) {
        try {
          await deleteUser(newlyCreatedUser);
        } catch {
          Alert.alert('Account setup incomplete', 'Firebase Authentication created the account, but its profile could not be saved or cleaned up. Contact Califnco support before trying to register again.');
          return;
        }
      }
      Alert.alert(registering ? 'Could not create account' : 'Could not sign in', getAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={styles.header}><Pressable accessibilityRole="button" onPress={goBack} style={styles.back}><Text style={styles.backText}>‹</Text></Pressable><Text style={styles.brand}>CALIFNCO</Text></View>
    <View style={styles.form}>
      <Text style={styles.kicker}>{accountType === 'dealer' ? 'CALIFNCO DEALER PORTAL' : 'YOUR CALIFNCO ACCOUNT'}</Text>
      <Text style={styles.title}>{registering ? 'Create account' : 'Welcome back'}</Text>
      <Text style={styles.subtitle}>{registering ? 'A few details to get started.' : 'Sign in to manage your account.'}</Text>
      {registering ? <TextInput accessibilityLabel="Full name" value={name} onChangeText={setName} placeholder="Full name" placeholderTextColor="#8A99A9" style={styles.input} autoCapitalize="words" /> : null}
      <TextInput accessibilityLabel="Email address" value={email} onChangeText={setEmail} placeholder="Email address" placeholderTextColor="#8A99A9" style={styles.input} autoCapitalize="none" keyboardType="email-address" />
      <TextInput accessibilityLabel="Password" value={password} onChangeText={setPassword} placeholder="Password" placeholderTextColor="#8A99A9" style={styles.input} secureTextEntry />
      <Pressable accessibilityRole="button" disabled={submitting} onPress={submit} style={[styles.submit, submitting && styles.disabled]}><Text style={styles.submitText}>{submitting ? 'Please wait…' : registering ? 'Create account' : 'Sign in'}</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.replace(accountType === 'dealer' ? (registering ? '/dealer-login' : '/dealer-register') : (registering ? '/login' : '/register'))} style={styles.switch}><Text style={styles.switchText}>{registering ? 'Already have an account? Sign in' : 'New to Califnco? Create an account'}</Text></Pressable>
      <Text style={styles.notice}>{firebaseConfigured ? (accountType === 'dealer' ? 'Dealer access is enabled after admin approval.' : 'Your account is protected by Firebase Authentication.') : 'Firebase project configuration is needed to create or sign in to an account.'}</Text>
    </View>
  </KeyboardAvoidingView>;
}

function getAuthErrorMessage(error: unknown): string {
  const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string' ? error.code : '';
  const messages: Record<string, string> = {
    'auth/email-already-in-use': 'An account already exists for this email. Sign in or use a different email address.',
    'auth/weak-password': 'Choose a stronger password that meets your Firebase password policy (at least 6 characters).',
    'auth/invalid-email': 'Enter a valid email address.',
    'auth/invalid-credential': 'The email or password is incorrect.',
    'auth/user-not-found': 'No account was found for this email. Check the address or create an account.',
    'auth/wrong-password': 'The email or password is incorrect.',
    'auth/too-many-requests': 'Too many attempts. Wait a while and try again.',
    'auth/network-request-failed': 'Could not reach Firebase. Check your internet connection and try again.',
    'auth/operation-not-allowed': 'Email and password sign-in is disabled. Enable it in Firebase Console under Authentication > Sign-in method.',
    'permission-denied': 'Firebase rejected the profile write. Deploy the Califnco Firestore rules and try again.',
  };
  if (messages[code]) return messages[code];
  const message = error instanceof Error ? error.message.replace(/^Firebase:\s*/, '') : '';
  return message || 'Please check your connection and Firebase setup, then try again.';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#fff' }, header: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  back: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#F3F7FB', alignItems: 'center', justifyContent: 'center' },
  backText: { color: '#102D50', fontSize: 30, lineHeight: 34 }, brand: { flex: 1, textAlign: 'center', marginRight: 38, color: '#102D50', fontSize: 13, fontWeight: '800', letterSpacing: 1.5 },
  form: { paddingHorizontal: 24, paddingTop: 30 }, kicker: { color: '#1677D2', fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: '#102D50', fontSize: 27, fontWeight: '800', marginTop: 8 }, subtitle: { color: '#718297', fontSize: 13, marginTop: 6, marginBottom: 22 },
  input: { height: 50, backgroundColor: '#F4F7FA', borderRadius: 13, paddingHorizontal: 15, color: '#102D50', marginBottom: 12, fontSize: 13 },
  submit: { height: 50, backgroundColor: '#1677D2', borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 7 },
  submitText: { color: '#fff', fontSize: 14, fontWeight: '800' }, switch: { alignItems: 'center', paddingVertical: 18 },
  disabled: { opacity: 0.65 },
  switchText: { color: '#1677D2', fontSize: 12, fontWeight: '700' }, notice: { color: '#98A4B0', fontSize: 10, lineHeight: 15, textAlign: 'center' },
});
