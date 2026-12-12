import {
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SETTINGS,
  INITIAL_CATALOG,
  INITIAL_LAB_ORDERS,
  INITIAL_PATIENTS,
  INITIAL_SALES,
} from '../data/seedData';
import {
  CatalogItem,
  LabOrder,
  OpticalSettings,
  Patient,
  SaleNote,
} from '../types/optical';
import { db } from './firebase';

export interface OpticalStoreSnapshot {
  patients: Patient[];
  labOrders: LabOrder[];
  sales: SaleNote[];
  catalog: CatalogItem[];
  settings: OpticalSettings;
}

export type CloudSyncStatus = 'syncing' | 'synced' | 'offline';

export class UnauthorizedCloudAccessError extends Error {
  constructor() {
    super('Cuenta sin permisos de acceso en Cloud Firestore.');
    this.name = 'UnauthorizedCloudAccessError';
  }
}

function isPermissionDeniedError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    String((error as { code?: unknown }).code) === 'permission-denied'
  );
}

/**
 * Interfaz estándar de persistencia para la óptica.
 * Permite intercambiar `localStorage` por Firebase Firestore sin modificar
 * los componentes de React.
 */
export interface OpticalRepository {
  readonly mode: 'localStorage' | 'firestore';
  loadAll(): Promise<OpticalStoreSnapshot>;
  savePatients(patients: Patient[]): Promise<void>;
  saveLabOrders(orders: LabOrder[]): Promise<void>;
  saveSales(sales: SaleNote[]): Promise<void>;
  saveCatalog(catalog: CatalogItem[]): Promise<void>;
  saveSettings(settings: OpticalSettings): Promise<void>;
  resetDemoData(): Promise<OpticalStoreSnapshot>;
  clearLocalCache(): void;
  getSyncStatus(): CloudSyncStatus;
  subscribeSyncStatus(listener: (status: CloudSyncStatus) => void): () => void;
}

export const STORAGE_KEYS = {
  patients: 'claridad_optica_patients_v1',
  labOrders: 'claridad_optica_lab_orders_v1',
  sales: 'claridad_optica_sales_v1',
  catalog: 'claridad_optica_catalog_v1',
  settings: 'claridad_optica_settings_v1',
} as const;

export const FIRESTORE_COLLECTIONS = {
  settings: 'settings',
  settingsDocId: 'main',
  patients: 'patients',
  labOrders: 'lab_orders',
  sales: 'sales',
  catalog: 'catalog',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      window.localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Silenciar errores de cuota en navegadores restringidos
  }
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleaned: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        cleaned[key] = stripUndefined(val);
      }
    }
    return cleaned as T;
  }
  return value;
}

function applyLegacyBrandMigration(
  rawSettings: OpticalSettings,
  rawSales: SaleNote[]
): {
  settings: OpticalSettings;
  sales: SaleNote[];
  migratedSettings: boolean;
  migratedSales: boolean;
} {
  let settings = { ...DEFAULT_SETTINGS, ...rawSettings };
  let migratedSettings = false;
  let migratedSales = false;

  if (settings.nombreOptica === 'Óptica Claridad Visual') {
    settings = {
      ...DEFAULT_SETTINGS,
      siguienteFolio: Math.max(
        DEFAULT_SETTINGS.siguienteFolio,
        Number(settings.siguienteFolio) || DEFAULT_SETTINGS.siguienteFolio
      ),
      siguienteFolioLab: Math.max(
        DEFAULT_SETTINGS.siguienteFolioLab,
        Number(settings.siguienteFolioLab) || DEFAULT_SETTINGS.siguienteFolioLab
      ),
    };
    migratedSettings = true;
  } else if (settings.prefijoFolio === 'OPT') {
    settings = {
      ...settings,
      prefijoFolio: 'COE',
    };
    migratedSettings = true;
  }

  const sales = rawSales.map((sale) => {
    if (sale.folio.startsWith('OPT-')) {
      migratedSales = true;
      return { ...sale, folio: sale.folio.replace(/^OPT-/, 'COE-') };
    }
    return sale;
  });

  return {
    settings,
    sales,
    migratedSettings,
    migratedSales,
  };
}

export class LocalStorageOpticalRepository implements OpticalRepository {
  readonly mode = 'localStorage' as const;

  clearLocalCache(): void {
    try {
      Object.values(STORAGE_KEYS).forEach((key) => {
        window.localStorage.removeItem(key);
      });
    } catch {
      // Silenciar errores en entornos restringidos
    }
  }

  getSyncStatus(): CloudSyncStatus {
    return 'offline';
  }

  subscribeSyncStatus(listener: (status: CloudSyncStatus) => void): () => void {
    listener('offline');
    return () => {};
  }

  async loadAll(): Promise<OpticalStoreSnapshot> {
    const patients = readStorage<Patient[]>(STORAGE_KEYS.patients, INITIAL_PATIENTS);
    const labOrders = readStorage<LabOrder[]>(STORAGE_KEYS.labOrders, INITIAL_LAB_ORDERS);
    const rawSales = readStorage<SaleNote[]>(STORAGE_KEYS.sales, INITIAL_SALES);
    const catalog = readStorage<CatalogItem[]>(STORAGE_KEYS.catalog, INITIAL_CATALOG);
    const rawSettings = readStorage<OpticalSettings>(
      STORAGE_KEYS.settings,
      DEFAULT_SETTINGS
    );

    const { settings, sales, migratedSettings, migratedSales } =
      applyLegacyBrandMigration(rawSettings, rawSales);

    if (migratedSettings) {
      writeStorage(STORAGE_KEYS.settings, settings);
    }
    if (migratedSales) {
      writeStorage(STORAGE_KEYS.sales, sales);
    }

    return {
      patients,
      labOrders,
      sales,
      catalog,
      settings,
    };
  }

  async savePatients(patients: Patient[]): Promise<void> {
    writeStorage(STORAGE_KEYS.patients, patients);
  }

  async saveLabOrders(orders: LabOrder[]): Promise<void> {
    writeStorage(STORAGE_KEYS.labOrders, orders);
  }

  async saveSales(sales: SaleNote[]): Promise<void> {
    writeStorage(STORAGE_KEYS.sales, sales);
  }

  async saveCatalog(catalog: CatalogItem[]): Promise<void> {
    writeStorage(STORAGE_KEYS.catalog, catalog);
  }

  async saveSettings(settings: OpticalSettings): Promise<void> {
    writeStorage(STORAGE_KEYS.settings, settings);
  }

  async resetDemoData(): Promise<OpticalStoreSnapshot> {
    writeStorage(STORAGE_KEYS.patients, INITIAL_PATIENTS);
    writeStorage(STORAGE_KEYS.labOrders, INITIAL_LAB_ORDERS);
    writeStorage(STORAGE_KEYS.sales, INITIAL_SALES);
    writeStorage(STORAGE_KEYS.catalog, INITIAL_CATALOG);
    writeStorage(STORAGE_KEYS.settings, DEFAULT_SETTINGS);
    return {
      patients: INITIAL_PATIENTS,
      labOrders: INITIAL_LAB_ORDERS,
      sales: INITIAL_SALES,
      catalog: INITIAL_CATALOG,
      settings: DEFAULT_SETTINGS,
    };
  }
}

/**
 * Sincroniza un arreglo completo con una colección de Cloud Firestore usando lotes
 * acotados (<= 450 operaciones por batch), creando/actualizando elementos activos
 * y eliminando documentos que ya no existen en la lista.
 */
async function syncCollectionToFirestore<T extends { id: string }>(
  firestore: Firestore,
  collectionName: string,
  items: T[]
): Promise<void> {
  const colRef = collection(firestore, collectionName);
  const existingSnap = await getDocs(query(colRef, limit(500)));
  const activeIds = new Set(items.map((item) => item.id));

  type BatchOp =
    | { type: 'set'; id: string; data: T }
    | { type: 'delete'; id: string };

  const ops: BatchOp[] = items.map((item) => ({
    type: 'set',
    id: item.id,
    data: stripUndefined(item),
  }));

  existingSnap.forEach((docSnap) => {
    if (!activeIds.has(docSnap.id)) {
      ops.push({ type: 'delete', id: docSnap.id });
    }
  });

  const CHUNK_SIZE = 450;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(firestore);
    for (const op of chunk) {
      const ref = doc(firestore, collectionName, op.id);
      if (op.type === 'set') {
        batch.set(ref, op.data);
      } else {
        batch.delete(ref);
      }
    }
    await batch.commit();
  }
}

/**
 * Repositorio de Cloud Firestore con caché y respaldo automático en localStorage.
 *
 * - Colecciones en Firestore: `settings/main`, `patients/{id}`, `lab_orders/{id}`,
 *   `sales/{id}` y `catalog/{id}`.
 * - Si hay fallos temporales de red, la operación continúa sin bloqueos usando
 *   `LocalStorageOpticalRepository`.
 */
export class FirestoreOpticalRepository implements OpticalRepository {
  readonly mode = 'firestore' as const;
  private readonly localCache = new LocalStorageOpticalRepository();
  private syncStatus: CloudSyncStatus = 'syncing';
  private activeCloudOps = 0;
  private listeners = new Set<(status: CloudSyncStatus) => void>();

  clearLocalCache(): void {
    this.localCache.clearLocalCache();
  }

  getSyncStatus(): CloudSyncStatus {
    return this.syncStatus;
  }

  subscribeSyncStatus(listener: (status: CloudSyncStatus) => void): () => void {
    this.listeners.add(listener);
    listener(this.syncStatus);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setSyncStatus(next: CloudSyncStatus): void {
    if (this.syncStatus === next) return;
    this.syncStatus = next;
    this.listeners.forEach((listener) => listener(next));
  }

  private beginCloudOp(): void {
    this.activeCloudOps += 1;
    this.setSyncStatus('syncing');
  }

  private endCloudOp(success: boolean): void {
    this.activeCloudOps = Math.max(0, this.activeCloudOps - 1);
    if (this.activeCloudOps === 0) {
      this.setSyncStatus(success ? 'synced' : 'offline');
    }
  }

  async loadAll(): Promise<OpticalStoreSnapshot> {
    const localSnapshot = await this.localCache.loadAll();
    this.beginCloudOp();

    try {
      const settingsRef = doc(
        db,
        FIRESTORE_COLLECTIONS.settings,
        FIRESTORE_COLLECTIONS.settingsDocId
      );

      const [settingsSnap, patientsSnap, labOrdersSnap, salesSnap, catalogSnap] =
        await Promise.all([
          getDoc(settingsRef),
          getDocs(query(collection(db, FIRESTORE_COLLECTIONS.patients), limit(500))),
          getDocs(query(collection(db, FIRESTORE_COLLECTIONS.labOrders), limit(500))),
          getDocs(query(collection(db, FIRESTORE_COLLECTIONS.sales), limit(500))),
          getDocs(query(collection(db, FIRESTORE_COLLECTIONS.catalog), limit(500))),
        ]);

      const cloudIsEmpty =
        !settingsSnap.exists() &&
        patientsSnap.empty &&
        labOrdersSnap.empty &&
        salesSnap.empty &&
        catalogSnap.empty;

      // Primer arranque con proyecto Firestore vacío: siembra inicial con datos COE
      if (cloudIsEmpty) {
        await this.pushSnapshotToFirestore(db, localSnapshot);
        this.endCloudOp(true);
        return localSnapshot;
      }

      const rawSettings = settingsSnap.exists()
        ? (settingsSnap.data() as OpticalSettings)
        : localSnapshot.settings;

      const patients = patientsSnap.docs
        .map((d) => ({ ...(d.data() as Patient), id: d.id }))
        .sort((a, b) => (b.creadoEn ?? '').localeCompare(a.creadoEn ?? ''));

      const labOrders = labOrdersSnap.docs
        .map((d) => ({ ...(d.data() as LabOrder), id: d.id }))
        .sort((a, b) => (b.fechaCreacion ?? '').localeCompare(a.fechaCreacion ?? ''));

      const rawSales = salesSnap.docs
        .map((d) => ({ ...(d.data() as SaleNote), id: d.id }))
        .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? ''));

      const catalog = catalogSnap.docs.map((d) => ({
        ...(d.data() as CatalogItem),
        id: d.id,
      }));

      const { settings, sales, migratedSettings, migratedSales } =
        applyLegacyBrandMigration(rawSettings, rawSales);

      if (migratedSettings || !settingsSnap.exists()) {
        await setDoc(settingsRef, stripUndefined(settings));
      }
      if (migratedSales) {
        await syncCollectionToFirestore(db, FIRESTORE_COLLECTIONS.sales, sales);
      }

      const syncedSnapshot: OpticalStoreSnapshot = {
        patients,
        labOrders,
        sales,
        catalog,
        settings,
      };

      await Promise.all([
        this.localCache.savePatients(syncedSnapshot.patients),
        this.localCache.saveLabOrders(syncedSnapshot.labOrders),
        this.localCache.saveSales(syncedSnapshot.sales),
        this.localCache.saveCatalog(syncedSnapshot.catalog),
        this.localCache.saveSettings(syncedSnapshot.settings),
      ]);

      this.endCloudOp(true);
      return syncedSnapshot;
    } catch (error) {
      if (isPermissionDeniedError(error)) {
        this.localCache.clearLocalCache();
        this.endCloudOp(false);
        throw new UnauthorizedCloudAccessError();
      }
      console.warn(
        'Error al sincronizar con Cloud Firestore; usando respaldo localStorage.',
        error
      );
      this.endCloudOp(false);
      return localSnapshot;
    }
  }

  async savePatients(patients: Patient[]): Promise<void> {
    await this.localCache.savePatients(patients);
    this.beginCloudOp();

    try {
      await syncCollectionToFirestore(db, FIRESTORE_COLLECTIONS.patients, patients);
      this.endCloudOp(true);
    } catch (error) {
      console.warn(
        'No se pudo sincronizar patients con Firestore (guardado en localStorage).',
        error
      );
      this.endCloudOp(false);
    }
  }

  async saveLabOrders(orders: LabOrder[]): Promise<void> {
    await this.localCache.saveLabOrders(orders);
    this.beginCloudOp();

    try {
      await syncCollectionToFirestore(db, FIRESTORE_COLLECTIONS.labOrders, orders);
      this.endCloudOp(true);
    } catch (error) {
      console.warn(
        'No se pudo sincronizar lab_orders con Firestore (guardado en localStorage).',
        error
      );
      this.endCloudOp(false);
    }
  }

  async saveSales(sales: SaleNote[]): Promise<void> {
    await this.localCache.saveSales(sales);
    this.beginCloudOp();

    try {
      await syncCollectionToFirestore(db, FIRESTORE_COLLECTIONS.sales, sales);
      this.endCloudOp(true);
    } catch (error) {
      console.warn(
        'No se pudo sincronizar sales con Firestore (guardado en localStorage).',
        error
      );
      this.endCloudOp(false);
    }
  }

  async saveCatalog(catalog: CatalogItem[]): Promise<void> {
    await this.localCache.saveCatalog(catalog);
    this.beginCloudOp();

    try {
      await syncCollectionToFirestore(db, FIRESTORE_COLLECTIONS.catalog, catalog);
      this.endCloudOp(true);
    } catch (error) {
      console.warn(
        'No se pudo sincronizar catalog con Firestore (guardado en localStorage).',
        error
      );
      this.endCloudOp(false);
    }
  }

  async saveSettings(settings: OpticalSettings): Promise<void> {
    const normalizedSettings: OpticalSettings = {
      ...settings,
      siguienteFolio: Math.max(1, Number(settings.siguienteFolio) || 1001),
      siguienteFolioLab: Math.max(1, Number(settings.siguienteFolioLab) || 201),
    };

    await this.localCache.saveSettings(normalizedSettings);
    this.beginCloudOp();

    try {
      await setDoc(
        doc(db, FIRESTORE_COLLECTIONS.settings, FIRESTORE_COLLECTIONS.settingsDocId),
        stripUndefined(normalizedSettings)
      );
      this.endCloudOp(true);
    } catch (error) {
      console.warn(
        'No se pudo sincronizar settings/main con Firestore (guardado en localStorage).',
        error
      );
      this.endCloudOp(false);
    }
  }

  async resetDemoData(): Promise<OpticalStoreSnapshot> {
    const freshSnapshot = await this.localCache.resetDemoData();
    this.beginCloudOp();

    try {
      await this.pushSnapshotToFirestore(db, freshSnapshot);
      this.endCloudOp(true);
    } catch (error) {
      console.warn(
        'No se pudo restablecer Firestore en este momento (respaldo localStorage restablecido).',
        error
      );
      this.endCloudOp(false);
    }
    return freshSnapshot;
  }

  private async pushSnapshotToFirestore(
    firestore: Firestore,
    snapshot: OpticalStoreSnapshot
  ): Promise<void> {
    await Promise.all([
      setDoc(
        doc(
          firestore,
          FIRESTORE_COLLECTIONS.settings,
          FIRESTORE_COLLECTIONS.settingsDocId
        ),
        stripUndefined(snapshot.settings)
      ),
      syncCollectionToFirestore(
        firestore,
        FIRESTORE_COLLECTIONS.patients,
        snapshot.patients
      ),
      syncCollectionToFirestore(
        firestore,
        FIRESTORE_COLLECTIONS.labOrders,
        snapshot.labOrders
      ),
      syncCollectionToFirestore(
        firestore,
        FIRESTORE_COLLECTIONS.sales,
        snapshot.sales
      ),
      syncCollectionToFirestore(
        firestore,
        FIRESTORE_COLLECTIONS.catalog,
        snapshot.catalog
      ),
    ]);
  }
}

export const opticalRepository: OpticalRepository = new FirestoreOpticalRepository();
