import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth, db } from '@/lib/firebase';

export type AccountRole = 'customer' | 'dealer' | 'admin';
type AccountProfile = { displayName: string; role: AccountRole; dealerStatus?: 'pending' | 'approved' | 'rejected' };
type AuthState = { user: User | null; profile: AccountProfile | null; loading: boolean; dealerPrices: Record<string, number> };
const AuthContext = createContext<AuthState>({ user: null, profile: null, loading: false, dealerPrices: {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [dealerPrices, setDealerPrices] = useState<Record<string, number>>({});

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setProfile(null);
      setDealerPrices({});
      if (!nextUser) {
        setLoading(false);
      } else {
        setLoading(true);
      }
    });
  }, []);

  useEffect(() => {
    if (!user || !db) {
      setProfile(null);
      if (user && !db) setLoading(false);
      return;
    }
    return onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      setProfile(snapshot.exists() ? snapshot.data() as AccountProfile : null);
      setLoading(false);
    }, () => { setProfile(null); setLoading(false); });
  }, [user]);

  useEffect(() => {
    if (!user || profile?.role !== 'dealer' || profile.dealerStatus !== 'approved' || !db) {
      setDealerPrices({});
      return;
    }
    return onSnapshot(collection(db, 'dealerPrices'), (snapshot) => {
      setDealerPrices(Object.fromEntries(snapshot.docs.flatMap((item) => {
        const price = item.data().price;
        return typeof price === 'number' ? [[item.id, price]] : [];
      })));
    }, () => setDealerPrices({}));
  }, [user, profile]);

  const value = useMemo(() => ({ user, profile, loading, dealerPrices }), [user, profile, loading, dealerPrices]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
