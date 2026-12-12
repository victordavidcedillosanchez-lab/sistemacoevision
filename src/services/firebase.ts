import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { Analytics, getAnalytics, isSupported } from 'firebase/analytics';
import { Auth, getAuth } from 'firebase/auth';
import {
  Firestore,
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';

function envOrDefault(envValue: unknown, fallback: string): string {
  if (typeof envValue === 'string' && envValue.trim().length > 0) {
    return envValue.trim();
  }
  return fallback;
}

export const firebaseConfig = {
  apiKey: envOrDefault(
    import.meta.env.VITE_FIREBASE_API_KEY,
    'AIzaSyBTKVsohXtwBw8-osy9oE3L3bj_F7EKLzE'
  ),
  authDomain: envOrDefault(
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
    'opticacoevision-e5a85.firebaseapp.com'
  ),
  projectId: envOrDefault(
    import.meta.env.VITE_FIREBASE_PROJECT_ID,
    'opticacoevision-e5a85'
  ),
  storageBucket: envOrDefault(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
    'opticacoevision-e5a85.firebasestorage.app'
  ),
  messagingSenderId: envOrDefault(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    '49146953593'
  ),
  appId: envOrDefault(
    import.meta.env.VITE_FIREBASE_APP_ID,
    '1:49146953593:web:ec96412556463a533839a8'
  ),
  measurementId: envOrDefault(
    import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
    'G-333EWC55RE'
  ),
};

export const isFirebaseConfigured = true;

const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const db: Firestore = getFirestore(app);
export const auth: Auth = getAuth(app);

let analyticsPromise: Promise<Analytics | null> | null = null;

export function getFirebaseApp(): FirebaseApp {
  return app;
}

export function getFirestoreDb(): Firestore {
  return db;
}

export function initBrowserAnalytics(): Promise<Analytics | null> {
  if (typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  if (!analyticsPromise) {
    analyticsPromise = isSupported()
      .then((supported) => (supported ? getAnalytics(app) : null))
      .catch(() => null);
  }
  return analyticsPromise;
}

if (typeof window !== 'undefined') {
  void initBrowserAnalytics();
}

/**
 * Verificación no bloqueante de conectividad hacia Firestore.
 * Nunca lanza excepciones fatales si la red no está disponible.
 */
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'settings', 'main'));
    return true;
  } catch {
    return false;
  }
}

export { app };
