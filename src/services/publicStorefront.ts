import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { INITIAL_CATALOG } from '../data/seedData';
import {
  AppointmentStatus,
  CatalogCategory,
  CatalogItem,
  EyeExamAppointment,
  PublicCatalogItem,
} from '../types/optical';
import { createId } from '../utils/formatters';
import { db } from './firebase';
import { FIRESTORE_COLLECTIONS } from './repository';

export const APPOINTMENTS_COLLECTION = 'appointments';
export const PUBLIC_WHATSAPP_PHONE = '522219746450';

export function buildPublicWhatsAppUrl(message: string): string {
  return `https://wa.me/${PUBLIC_WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
}

const VALID_CATEGORIES = new Set<CatalogCategory>([
  'Armazón',
  'Mica',
  'Tratamiento',
  'Servicio',
]);

function mapCatalogItemToPublic(
  id: string,
  raw: Partial<CatalogItem>
): PublicCatalogItem | null {
  const nombre = typeof raw.nombre === 'string' ? raw.nombre.trim() : '';
  if (!nombre) return null;
  const categoria: CatalogCategory = VALID_CATEGORIES.has(
    raw.categoria as CatalogCategory
  )
    ? (raw.categoria as CatalogCategory)
    : 'Armazón';
  const detalle = typeof raw.detalle === 'string' ? raw.detalle.trim() : '';
  return {
    id,
    categoria,
    nombre,
    detalle,
  };
}

function getFallbackPublicCatalog(): PublicCatalogItem[] {
  return INITIAL_CATALOG.filter((item) => item.activo).map((item) => ({
    id: item.id,
    categoria: item.categoria,
    nombre: item.nombre,
    detalle: item.detalle,
  }));
}

/**
 * Carga únicamente los artículos con `activo === true` desde Firestore `catalog`,
 * proyectando solo categoría, nombre y detalle (sin precios públicos).
 */
export async function fetchPublicActiveCatalog(): Promise<{
  items: PublicCatalogItem[];
  fromCloud: boolean;
}> {
  try {
    const q = query(
      collection(db, FIRESTORE_COLLECTIONS.catalog),
      where('activo', '==', true),
      limit(200)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return {
        items: getFallbackPublicCatalog(),
        fromCloud: false,
      };
    }

    const mapped = snap.docs
      .map((docSnap) =>
        mapCatalogItemToPublic(docSnap.id, docSnap.data() as Partial<CatalogItem>)
      )
      .filter((item): item is PublicCatalogItem => item !== null);

    return {
      items: mapped.length > 0 ? mapped : getFallbackPublicCatalog(),
      fromCloud: true,
    };
  } catch {
    return {
      items: getFallbackPublicCatalog(),
      fromCloud: false,
    };
  }
}

export interface CreatePublicAppointmentInput {
  nombre: string;
  telefono: string;
  fechaPreferida: string;
  horarioPreferido: string;
  motivo: string;
  notas?: string;
}

export async function submitPublicAppointment(
  input: CreatePublicAppointmentInput
): Promise<EyeExamAppointment> {
  const nombre = input.nombre.trim();
  const telefono = input.telefono.trim();
  const fechaPreferida = input.fechaPreferida.trim();
  const horarioPreferido = input.horarioPreferido.trim();
  const motivo = input.motivo.trim();
  const notas = input.notas?.trim() || undefined;

  if (nombre.length < 2) {
    throw new Error('Ingresa tu nombre completo.');
  }
  const phoneDigits = telefono.replace(/\D/g, '');
  if (phoneDigits.length < 8) {
    throw new Error('Ingresa un número de teléfono o WhatsApp válido (mínimo 8 dígitos).');
  }
  if (!fechaPreferida) {
    throw new Error('Selecciona una fecha preferida para tu examen.');
  }
  if (!horarioPreferido) {
    throw new Error('Selecciona un horario preferido.');
  }
  if (!motivo) {
    throw new Error('Selecciona el motivo de tu consulta.');
  }

  const nowIso = new Date().toISOString();
  const id = createId('cita');
  const record: EyeExamAppointment = {
    id,
    nombre,
    telefono,
    fechaPreferida,
    horarioPreferido,
    motivo,
    ...(notas ? { notas } : {}),
    estatus: 'pendiente',
    creadoEn: nowIso,
    actualizadoEn: nowIso,
  };

  await setDoc(doc(db, APPOINTMENTS_COLLECTION, id), record);
  return record;
}

export async function listAppointments(): Promise<EyeExamAppointment[]> {
  const snap = await getDocs(
    query(collection(db, APPOINTMENTS_COLLECTION), limit(200))
  );
  return snap.docs
    .map((docSnap): EyeExamAppointment => {
      const data = docSnap.data() as Partial<EyeExamAppointment>;
      const estatus: AppointmentStatus =
        data.estatus === 'confirmada' ||
        data.estatus === 'completada' ||
        data.estatus === 'cancelada'
          ? data.estatus
          : 'pendiente';
      return {
        id: docSnap.id,
        nombre: data.nombre || 'Paciente',
        telefono: data.telefono || '',
        fechaPreferida: data.fechaPreferida || '',
        horarioPreferido: data.horarioPreferido || '',
        motivo: data.motivo || 'Examen visual',
        notas: data.notas,
        estatus,
        creadoEn: data.creadoEn || '',
        actualizadoEn: data.actualizadoEn || '',
      };
    })
    .sort((a, b) => (b.creadoEn || '').localeCompare(a.creadoEn || ''));
}

export async function updateAppointmentStatus(
  id: string,
  estatus: AppointmentStatus
): Promise<void> {
  await setDoc(
    doc(db, APPOINTMENTS_COLLECTION, id),
    {
      estatus,
      actualizadoEn: new Date().toISOString(),
    },
    { merge: true }
  );
}

export async function deleteAppointment(id: string): Promise<void> {
  await deleteDoc(doc(db, APPOINTMENTS_COLLECTION, id));
}
