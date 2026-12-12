import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
} from 'firebase/firestore';
import { AccessRole, AccessStatus, AccessUserRecord } from '../types/optical';
import { AuthSessionUser } from './auth';
import { db } from './firebase';

export const PRIMARY_ADMIN_EMAIL = 'davidcedillo.126@gmail.com';
export const ACCESS_USERS_COLLECTION = 'access_users';

export interface AccessVerificationResult {
  record: AccessUserRecord;
  syncWarning: boolean;
}

export function normalizeAccessEmail(email: string): string {
  return email.trim().toLowerCase();
}

function stripUndefinedFields<T extends object>(obj: T): Partial<T> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      cleaned[key] = value;
    }
  }
  return cleaned as Partial<T>;
}

function sortAccessUsers(users: AccessUserRecord[]): AccessUserRecord[] {
  const statusRank: Record<AccessStatus, number> = {
    pending: 0,
    approved: 1,
    rejected: 2,
  };

  return [...users].sort((a, b) => {
    const aIsOwner = normalizeAccessEmail(a.email) === PRIMARY_ADMIN_EMAIL;
    const bIsOwner = normalizeAccessEmail(b.email) === PRIMARY_ADMIN_EMAIL;
    if (a.status !== b.status) {
      return statusRank[a.status] - statusRank[b.status];
    }
    if (aIsOwner !== bIsOwner) {
      return aIsOwner ? -1 : 1;
    }
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });
}

/**
 * Verifica si la cuenta Google autenticada está autorizada en `access_users/{email}`.
 * - El propietario principal (`PRIMARY_ADMIN_EMAIL`) siempre conserva rol `admin` y estatus `approved`.
 * - Cualquier cuenta nueva desconocida se registra como `pending` (rol `staff`) sin acceso al sistema clínico.
 */
export async function ensureAndFetchUserAccess(
  user: AuthSessionUser
): Promise<AccessVerificationResult> {
  const email = normalizeAccessEmail(user.email || '');
  const nowIso = new Date().toISOString();

  if (!email) {
    return {
      record: {
        id: user.uid,
        email: '',
        displayName: user.displayName || 'Cuenta sin correo',
        uid: user.uid,
        role: 'staff',
        status: 'rejected',
        requestedAt: nowIso,
        updatedAt: nowIso,
      },
      syncWarning: true,
    };
  }

  const isOwner = email === PRIMARY_ADMIN_EMAIL;
  const userRef = doc(db, ACCESS_USERS_COLLECTION, email);

  try {
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as Partial<AccessUserRecord>;
      if (isOwner) {
        const ownerRecord: AccessUserRecord = {
          id: email,
          email,
          displayName: user.displayName || data.displayName || 'Administrador',
          uid: user.uid,
          role: 'admin',
          status: 'approved',
          requestedAt: data.requestedAt || nowIso,
          updatedAt: nowIso,
          approvedBy: data.approvedBy || PRIMARY_ADMIN_EMAIL,
        };

        if (data.status !== 'approved' || data.role !== 'admin' || !data.uid) {
          try {
            await setDoc(userRef, stripUndefinedFields(ownerRecord), { merge: true });
          } catch {
            // El propietario nunca queda bloqueado si las reglas aún no se actualizan
          }
        }
        return { record: ownerRecord, syncWarning: false };
      }

      const existingRecord: AccessUserRecord = {
        id: email,
        email,
        displayName: data.displayName || user.displayName || email.split('@')[0],
        uid: data.uid || user.uid,
        role: data.role === 'admin' ? 'admin' : 'staff',
        status:
          data.status === 'approved' || data.status === 'rejected'
            ? data.status
            : 'pending',
        requestedAt: data.requestedAt || nowIso,
        updatedAt: data.updatedAt || nowIso,
        approvedBy: data.approvedBy,
      };

      return { record: existingRecord, syncWarning: false };
    }

    if (isOwner) {
      const ownerRecord: AccessUserRecord = {
        id: email,
        email,
        displayName: user.displayName || 'Administrador',
        uid: user.uid,
        role: 'admin',
        status: 'approved',
        requestedAt: nowIso,
        updatedAt: nowIso,
        approvedBy: PRIMARY_ADMIN_EMAIL,
      };
      try {
        await setDoc(userRef, stripUndefinedFields(ownerRecord));
      } catch {
        // Silenciar si aún no existen reglas de escritura para access_users
      }
      return { record: ownerRecord, syncWarning: false };
    }

    const pendingRecord: AccessUserRecord = {
      id: email,
      email,
      displayName: user.displayName || email.split('@')[0],
      uid: user.uid,
      role: 'staff',
      status: 'pending',
      requestedAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await setDoc(userRef, stripUndefinedFields(pendingRecord));
      return { record: pendingRecord, syncWarning: false };
    } catch {
      return { record: pendingRecord, syncWarning: true };
    }
  } catch {
    if (isOwner) {
      return {
        record: {
          id: email,
          email,
          displayName: user.displayName || 'Administrador',
          uid: user.uid,
          role: 'admin',
          status: 'approved',
          requestedAt: nowIso,
          updatedAt: nowIso,
          approvedBy: PRIMARY_ADMIN_EMAIL,
        },
        syncWarning: true,
      };
    }

    return {
      record: {
        id: email,
        email,
        displayName: user.displayName || email.split('@')[0],
        uid: user.uid,
        role: 'staff',
        status: 'pending',
        requestedAt: nowIso,
        updatedAt: nowIso,
      },
      syncWarning: true,
    };
  }
}

export async function listAccessUsers(): Promise<AccessUserRecord[]> {
  const snap = await getDocs(
    query(collection(db, ACCESS_USERS_COLLECTION), limit(200))
  );
  const items: AccessUserRecord[] = snap.docs.map((docSnap) => {
    const data = docSnap.data() as Partial<AccessUserRecord>;
    const email = normalizeAccessEmail(data.email || docSnap.id);
    return {
      id: docSnap.id,
      email,
      displayName: data.displayName || email.split('@')[0] || 'Usuario',
      uid: data.uid,
      role: email === PRIMARY_ADMIN_EMAIL || data.role === 'admin' ? 'admin' : 'staff',
      status:
        email === PRIMARY_ADMIN_EMAIL
          ? 'approved'
          : data.status === 'approved' || data.status === 'rejected'
            ? data.status
            : 'pending',
      requestedAt: data.requestedAt || '',
      updatedAt: data.updatedAt || '',
      approvedBy: data.approvedBy,
    };
  });

  return sortAccessUsers(items);
}

export async function upsertAuthorizedEmail(
  rawEmail: string,
  role: AccessRole,
  approvedBy: string,
  displayName?: string
): Promise<AccessUserRecord> {
  const email = normalizeAccessEmail(rawEmail);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Ingresa un correo de Google válido.');
  }

  const nowIso = new Date().toISOString();
  const userRef = doc(db, ACCESS_USERS_COLLECTION, email);
  const existingSnap = await getDoc(userRef);
  const existing = existingSnap.exists()
    ? (existingSnap.data() as Partial<AccessUserRecord>)
    : null;

  const isOwner = email === PRIMARY_ADMIN_EMAIL;
  const record: AccessUserRecord = {
    id: email,
    email,
    displayName:
      displayName?.trim() ||
      existing?.displayName ||
      email.split('@')[0] ||
      'Usuario',
    uid: existing?.uid,
    role: isOwner ? 'admin' : role,
    status: 'approved',
    requestedAt: existing?.requestedAt || nowIso,
    updatedAt: nowIso,
    approvedBy: normalizeAccessEmail(approvedBy),
  };

  await setDoc(userRef, stripUndefinedFields(record), { merge: true });
  return record;
}

export async function updateUserAccessStatus(
  emailId: string,
  status: AccessStatus,
  role: AccessRole,
  approvedBy: string
): Promise<void> {
  const email = normalizeAccessEmail(emailId);
  if (!email) return;

  const isOwner = email === PRIMARY_ADMIN_EMAIL;
  const nextStatus: AccessStatus = isOwner ? 'approved' : status;
  const nextRole: AccessRole = isOwner ? 'admin' : role;

  await setDoc(
    doc(db, ACCESS_USERS_COLLECTION, email),
    stripUndefinedFields({
      id: email,
      email,
      status: nextStatus,
      role: nextRole,
      updatedAt: new Date().toISOString(),
      approvedBy: normalizeAccessEmail(approvedBy),
    }),
    { merge: true }
  );
}

export async function removeAccessUser(emailId: string): Promise<void> {
  const email = normalizeAccessEmail(emailId);
  if (!email || email === PRIMARY_ADMIN_EMAIL) {
    throw new Error('No se puede eliminar al administrador principal.');
  }
  await deleteDoc(doc(db, ACCESS_USERS_COLLECTION, email));
}
