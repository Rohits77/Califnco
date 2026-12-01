import { getApp, getApps, initializeApp } from '@firebase/app';
import { getFirestore } from 'firebase/firestore';
import type { Auth } from 'firebase/auth';
import { createAuth } from '@/lib/firebase-auth';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

export const firebaseConfigured = Object.values(config).every(Boolean);

// Expo Router SSR runs under Node, whose environment is different from the
// Hermes/browser clients. Don't create Firebase client SDK services during SSR.
const isServerRender = typeof process !== 'undefined' && process.release?.name === 'node';
const canInitializeClientServices = firebaseConfigured && !isServerRender;
const app = canInitializeClientServices
  ? (getApps().find((firebaseApp) => firebaseApp.name === '[DEFAULT]') ?? initializeApp(config))
  : null;
let authInstance: Auth | null = null;

if (app) authInstance = createAuth(app);

export const auth = authInstance;
export const db = app ? getFirestore(app) : null;
