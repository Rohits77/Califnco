import { collection, onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';

import { db } from '../lib/firebase';
import type { LiveCollection } from '../types';

export function useLiveCollection<T extends { id: string }>(collectionName: string): LiveCollection<T> {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) {
      setRows([]);
      setError('Firebase environment values are missing.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    return onSnapshot(collection(db, collectionName), (snapshot) => {
      setRows(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }) as T));
      setError(null);
      setLoading(false);
    }, (reason) => {
      setRows([]);
      setError(reason.message || `Could not load ${collectionName}.`);
      setLoading(false);
    });
  }, [collectionName]);

  return { rows, loading, error };
}
