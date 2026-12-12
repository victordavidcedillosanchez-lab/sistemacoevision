import {
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { auth } from './firebase';

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
}

function mapFirebaseUser(user: User): AuthSessionUser {
  const email = user.email ?? '';
  const fallbackName = email.includes('@') ? email.split('@')[0] : 'Usuario COE';
  return {
    uid: user.uid,
    email,
    displayName: user.displayName?.trim() || fallbackName,
  };
}

export function mapAuthErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Se cerró la ventana de Google antes de completar el acceso.';
    case 'auth/popup-blocked':
      return 'El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes e intenta de nuevo.';
    case 'auth/cancelled-popup-request':
      return 'Inicio de sesión cancelado.';
    case 'auth/unauthorized-domain':
      return 'Este dominio aún no está autorizado en Firebase Console (Authentication → Settings → Authorized domains).';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'El acceso con Google aún no está habilitado en Firebase Console (Authentication → Sign-in method → Google).';
    case 'auth/user-disabled':
      return 'Esta cuenta fue deshabilitada por el administrador.';
    case 'auth/network-request-failed':
      return 'Sin conexión a internet. Verifica tu red para iniciar sesión.';
    default:
      return 'No se pudo iniciar sesión con Google. Intenta nuevamente.';
  }
}

export function subscribeAuthState(
  callback: (user: AuthSessionUser | null) => void
): () => void {
  return onAuthStateChanged(auth, (firebaseUser) => {
    callback(firebaseUser ? mapFirebaseUser(firebaseUser) : null);
  });
}

export async function signInWithGoogle(
  rememberSession: boolean
): Promise<AuthSessionUser> {
  await setPersistence(
    auth,
    rememberSession ? browserLocalPersistence : browserSessionPersistence
  );

  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });

  const credential = await signInWithPopup(auth, provider);
  return mapFirebaseUser(credential.user);
}

export async function signOutSession(): Promise<void> {
  await signOut(auth);
}
