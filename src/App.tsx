import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Users,
  FlaskConical,
  ShoppingBag,
  Receipt,
  Settings,
  Compass,
  Menu,
  X,
  Check,
  Cloud,
  CloudOff,
  RefreshCw,
  LogOut,
  CalendarDays,
} from 'lucide-react';
import {
  AccessRole,
  AccessStatus,
  AccessUserRecord,
  AppointmentStatus,
  AppView,
  CartItem,
  CatalogItem,
  EyeExamAppointment,
  LabOrder,
  LabOrderStatus,
  OpticalSettings,
  Patient,
  PaymentMethod,
  Prescription,
  SaleNote,
} from './types/optical';
import { DEFAULT_SETTINGS } from './data/seedData';
import {
  CloudSyncStatus,
  UnauthorizedCloudAccessError,
  opticalRepository,
} from './services/repository';
import {
  AuthSessionUser,
  signOutSession,
  subscribeAuthState,
} from './services/auth';
import {
  ensureAndFetchUserAccess,
  listAccessUsers,
  removeAccessUser,
  updateUserAccessStatus,
  upsertAuthorizedEmail,
} from './services/accessControl';
import {
  deleteAppointment,
  listAppointments,
  updateAppointmentStatus,
} from './services/publicStorefront';
import { createId, formatMXN } from './utils/formatters';
import { PatientsView } from './components/PatientsView';
import { LabOrdersView } from './components/LabOrdersView';
import { PosView } from './components/PosView';
import { SalesNotesView } from './components/SalesNotesView';
import { SettingsView } from './components/SettingsView';
import { TranspositorView } from './components/TranspositorView';
import { BrandLogo } from './components/BrandLogo';
import { LoginView } from './components/LoginView';
import { OrderTrackingView } from './components/OrderTrackingView';
import { PendingAccessView } from './components/PendingAccessView';
import { PublicStorefrontView } from './components/PublicStorefrontView';
import { AppointmentsView } from './components/AppointmentsView';

type AppRouteMode = 'storefront' | 'tracking' | 'system';

const NAV_ITEMS: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'pacientes', label: 'Pacientes', icon: Users },
  { id: 'laboratorio', label: 'Laboratorio', icon: FlaskConical },
  { id: 'pos', label: 'Punto de Venta', icon: ShoppingBag },
  { id: 'notas', label: 'Notas de Venta', icon: Receipt },
  { id: 'citas', label: 'Citas', icon: CalendarDays },
  { id: 'transpositor', label: 'Transpositor Óptico', icon: Compass },
  { id: 'ajustes', label: 'Ajustes', icon: Settings },
];

function readRouteFromWindow(): { mode: AppRouteMode; folio: string } {
  if (typeof window === 'undefined') return { mode: 'storefront', folio: '' };
  const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const folioParam = params.get('folio')?.trim() ?? '';
  const rastreoParam = params.get('rastreo');
  const hash = window.location.hash.toLowerCase();

  if (pathname === '/sistema' || pathname.startsWith('/sistema/')) {
    return { mode: 'system', folio: '' };
  }
  if (
    folioParam ||
    rastreoParam !== null ||
    pathname === '/rastreo' ||
    hash.includes('rastreo')
  ) {
    return { mode: 'tracking', folio: folioParam };
  }
  return { mode: 'storefront', folio: '' };
}

export default function App() {
  const initialRoute = useMemo(() => readRouteFromWindow(), []);
  const [routeMode, setRouteMode] = useState<AppRouteMode>(initialRoute.mode);
  const [trackingFolio, setTrackingFolio] = useState(initialRoute.folio);
  const [authLoading, setAuthLoading] = useState(true);
  const [authUser, setAuthUser] = useState<AuthSessionUser | null>(null);
  const [accessChecking, setAccessChecking] = useState(false);
  const [accessRecord, setAccessRecord] = useState<AccessUserRecord | null>(null);
  const [accessSyncWarning, setAccessSyncWarning] = useState(false);
  const [accessUsers, setAccessUsers] = useState<AccessUserRecord[]>([]);
  const [loadingAccessUsers, setLoadingAccessUsers] = useState(false);
  const [appointments, setAppointments] = useState<EyeExamAppointment[]>([]);
  const [loadingAppointments, setLoadingAppointments] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState<AppView>('pacientes');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Estado principal persistido
  const [patients, setPatients] = useState<Patient[]>([]);
  const [labOrders, setLabOrders] = useState<LabOrder[]>([]);
  const [sales, setSales] = useState<SaleNote[]>([]);
  const [catalog, setCatalog] = useState<CatalogItem[]>([]);
  const [settings, setSettings] = useState<OpticalSettings>(DEFAULT_SETTINGS);

  // Estado de trabajo entre módulos
  const [labPrefill, setLabPrefill] = useState<{
    patient: Patient;
    rx?: Prescription;
  } | null>(null);
  const [posCart, setPosCart] = useState<CartItem[]>([]);
  const [posPatientId, setPosPatientId] = useState('');
  const [posLabOrderId, setPosLabOrderId] = useState('');
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [justCreatedSaleId, setJustCreatedSaleId] = useState<string | null>(null);

  // Notificación toast, error de autorización y estado de sincronización con Cloud Firestore
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>(() =>
    opticalRepository.getSyncStatus()
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
  }, []);

  useEffect(() => {
    if (!toastMsg) return;
    const timer = window.setTimeout(() => setToastMsg(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMsg]);

  const navigateToRoute = useCallback((nextMode: AppRouteMode) => {
    setRouteMode(nextMode);
    if (nextMode !== 'tracking') {
      setTrackingFolio('');
    }
    if (typeof window !== 'undefined') {
      const nextPath =
        nextMode === 'system'
          ? '/sistema'
          : nextMode === 'tracking'
            ? '/rastreo'
            : '/';
      if (window.location.pathname !== nextPath || window.location.search) {
        window.history.pushState({}, '', nextPath);
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = readRouteFromWindow();
      setRouteMode(parsed.mode);
      setTrackingFolio(parsed.folio);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const refreshAccessUsers = useCallback(async () => {
    setLoadingAccessUsers(true);
    try {
      const users = await listAccessUsers();
      setAccessUsers(users);
    } catch {
      // Silenciar si aún no existen permisos de listado en Firestore
    } finally {
      setLoadingAccessUsers(false);
    }
  }, []);

  const refreshAppointments = useCallback(async () => {
    setLoadingAppointments(true);
    try {
      const items = await listAppointments();
      setAppointments(items);
    } catch {
      // Silenciar si aún no existen permisos de lectura para appointments
    } finally {
      setLoadingAppointments(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribeAuth = subscribeAuthState((user) => {
      setAuthUser(user);
      setAuthLoading(false);
      if (!user) {
        setAccessChecking(false);
        setAccessRecord(null);
        setAccessSyncWarning(false);
        setAccessUsers([]);
        setAppointments([]);
        setPatients([]);
        setLabOrders([]);
        setSales([]);
        setCatalog([]);
        setSettings(DEFAULT_SETTINGS);
        setLabPrefill(null);
        setPosCart([]);
        setPosPatientId('');
        setPosLabOrderId('');
        setSelectedSaleId(null);
        setJustCreatedSaleId(null);
        setLoading(false);
      }
    });
    return () => unsubscribeAuth();
  }, []);

  const verifyUserAndLoadWorkspace = useCallback(
    async (user: AuthSessionUser, isMounted: () => boolean = () => true) => {
      setAccessChecking(true);
      setAuthError(null);

      const { record, syncWarning } = await ensureAndFetchUserAccess(user);
      if (!isMounted()) return;

      setAccessRecord(record);
      setAccessSyncWarning(syncWarning);
      setAccessChecking(false);

      if (record.status !== 'approved') {
        setPatients([]);
        setLabOrders([]);
        setSales([]);
        setCatalog([]);
        setSettings(DEFAULT_SETTINGS);
        setAccessUsers([]);
        setAppointments([]);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const snapshot = await opticalRepository.loadAll();
        if (!isMounted()) return;
        setPatients(snapshot.patients);
        setLabOrders(snapshot.labOrders);
        setSales(snapshot.sales);
        setCatalog(snapshot.catalog);
        setSettings(snapshot.settings);
        setSelectedSaleId(snapshot.sales[0]?.id ?? null);
        setLoading(false);

        void refreshAppointments();
        if (record.role === 'admin') {
          void refreshAccessUsers();
        }
      } catch (error) {
        if (!isMounted()) return;
        if (error instanceof UnauthorizedCloudAccessError) {
          setAuthError(
            `La cuenta ${user.email || 'seleccionada'} no tiene permisos vigentes en Cloud Firestore.`
          );
          await signOutSession();
          opticalRepository.clearLocalCache();
        }
        setLoading(false);
      }
    },
    [refreshAccessUsers, refreshAppointments]
  );

  useEffect(() => {
    if (routeMode !== 'system' || !authUser) return;
    let active = true;
    const unsubscribeSync = opticalRepository.subscribeSyncStatus(setSyncStatus);
    void verifyUserAndLoadWorkspace(authUser, () => active);

    return () => {
      active = false;
      unsubscribeSync();
    };
  }, [routeMode, authUser, verifyUserAndLoadWorkspace]);

  // Métricas limpias para barra superior
  const summaryStats = useMemo(() => {
    const inLab = labOrders.filter((o) => o.estatus === 'En laboratorio').length;
    const ready = labOrders.filter((o) => o.estatus === 'Listo para entrega').length;
    const pendingBalance = sales.reduce((sum, s) => sum + s.saldoRestante, 0);
    return { inLab, ready, pendingBalance };
  }, [labOrders, sales]);

  const nextSaleFolio = `${settings.prefijoFolio || 'COE'}-${settings.siguienteFolio}`;

  // Manejadores de Pacientes
  const handleSavePatient = (patient: Patient) => {
    setPatients((prev) => {
      const exists = prev.some((p) => p.id === patient.id);
      const next = exists
        ? prev.map((p) => (p.id === patient.id ? patient : p))
        : [patient, ...prev];
      opticalRepository.savePatients(next);
      return next;
    });
    showToast(`Expediente de ${patient.nombre} guardado`);
  };

  const handleAddPrescription = (patientId: string, rx: Prescription) => {
    setPatients((prev) => {
      const next = prev.map((p) =>
        p.id === patientId ? { ...p, recetas: [rx, ...p.recetas] } : p
      );
      opticalRepository.savePatients(next);
      return next;
    });
    showToast('Receta optométrica agregada al historial');
  };

  // Flujo Paciente -> Laboratorio
  const handleCreateLabOrderFromPatient = (patient: Patient, rx?: Prescription) => {
    setLabPrefill({ patient, rx });
    setActiveView('laboratorio');
  };

  // Flujo Paciente -> POS
  const handleStartSaleFromPatient = (patient: Patient) => {
    setPosPatientId(patient.id);
    setPosLabOrderId('');
    setActiveView('pos');
  };

  // Manejadores de Laboratorio
  const handleCreateLabOrder = (order: LabOrder) => {
    setLabOrders((prev) => {
      const next = [order, ...prev];
      opticalRepository.saveLabOrders(next);
      return next;
    });
    setSettings((prev) => {
      const next = { ...prev, siguienteFolioLab: prev.siguienteFolioLab + 1 };
      opticalRepository.saveSettings(next);
      return next;
    });
    showToast(`Orden ${order.folio} enviada a laboratorio`);
  };

  const handleUpdateLabStatus = (orderId: string, status: LabOrderStatus) => {
    setLabOrders((prev) => {
      const next = prev.map((o) => (o.id === orderId ? { ...o, estatus: status } : o));
      opticalRepository.saveLabOrders(next);
      return next;
    });
    showToast(`Estatus actualizado a "${status}"`);
  };

  // Flujo Laboratorio -> POS
  const handleSendOrderToPos = (order: LabOrder) => {
    const items: CartItem[] = [];
    const findPrice = (name: string, fallback = 0) =>
      catalog.find((c) => c.nombre.toLowerCase() === name.toLowerCase())?.precio ?? fallback;

    if (order.armazon) {
      items.push({
        id: createId('ci'),
        categoria: 'Armazón',
        descripcion: order.armazon,
        cantidad: 1,
        precioUnitario: findPrice(order.armazon, 0),
      });
    }
    if (order.tipoLente) {
      items.push({
        id: createId('ci'),
        categoria: 'Mica',
        descripcion: order.tipoLente,
        cantidad: 1,
        precioUnitario: findPrice(order.tipoLente, 0),
      });
    }
    order.tratamientos.forEach((tr) => {
      items.push({
        id: createId('ci'),
        categoria: 'Tratamiento',
        descripcion: tr,
        cantidad: 1,
        precioUnitario: findPrice(tr, 0),
      });
    });

    setPosCart(items);
    setPosPatientId(order.patientId);
    setPosLabOrderId(order.id);
    setActiveView('pos');
    showToast(`Orden ${order.folio} cargada en Punto de Venta`);
  };

  // Manejadores de Ventas y Notas
  const handleCompleteSale = (sale: SaleNote) => {
    setSales((prev) => {
      const next = [sale, ...prev];
      opticalRepository.saveSales(next);
      return next;
    });

    if (sale.labOrderId) {
      setLabOrders((prev) => {
        const next = prev.map((o) =>
          o.id === sale.labOrderId ? { ...o, saleId: sale.id } : o
        );
        opticalRepository.saveLabOrders(next);
        return next;
      });
    }

    setSettings((prev) => {
      const next = { ...prev, siguienteFolio: prev.siguienteFolio + 1 };
      opticalRepository.saveSettings(next);
      return next;
    });

    setPosCart([]);
    setPosPatientId('');
    setPosLabOrderId('');
    setSelectedSaleId(sale.id);
    setJustCreatedSaleId(sale.id);
    setActiveView('notas');
    showToast(`Nota de venta ${sale.folio} generada`);
  };

  const handleRegisterPayment = (
    saleId: string,
    monto: number,
    metodo: PaymentMethod,
    nota?: string
  ) => {
    setSales((prev) => {
      const next = prev.map((sale) => {
        if (sale.id !== saleId) return sale;
        const nuevoPago = {
          id: createId('pay'),
          fecha: new Date().toISOString(),
          monto,
          metodo,
          nota,
        };
        const totalPagado = sale.totalPagado + monto;
        const saldoRestante = Math.max(0, sale.total - totalPagado);
        return {
          ...sale,
          pagos: [...sale.pagos, nuevoPago],
          totalPagado,
          saldoRestante,
        };
      });
      opticalRepository.saveSales(next);
      return next;
    });
    showToast(`Abono de ${formatMXN(monto)} registrado`);
  };

  // Ajustes y Catálogo
  const handleSaveSettings = (nextSettings: OpticalSettings) => {
    setSettings(nextSettings);
    opticalRepository.saveSettings(nextSettings);
    showToast('Configuración de la óptica actualizada');
  };

  const handleSaveCatalog = (nextCatalog: CatalogItem[]) => {
    setCatalog(nextCatalog);
    opticalRepository.saveCatalog(nextCatalog);
    showToast('Catálogo actualizado');
  };

  const handleResetDemoData = async () => {
    const fresh = await opticalRepository.resetDemoData();
    setPatients(fresh.patients);
    setLabOrders(fresh.labOrders);
    setSales(fresh.sales);
    setCatalog(fresh.catalog);
    setSettings(fresh.settings);
    setSelectedSaleId(fresh.sales[0]?.id ?? null);
    setPosCart([]);
    showToast('Datos de demostración restablecidos');
  };

  const handlePreauthorizeUser = async (
    email: string,
    role: AccessRole,
    displayName?: string
  ) => {
    await upsertAuthorizedEmail(
      email,
      role,
      authUser?.email || '',
      displayName
    );
    await refreshAccessUsers();
    showToast(`Acceso autorizado para ${email}`);
  };

  const handleUpdateAccessUser = async (
    emailId: string,
    status: AccessStatus,
    role: AccessRole
  ) => {
    await updateUserAccessStatus(emailId, status, role, authUser?.email || '');
    await refreshAccessUsers();
    showToast(
      status === 'approved'
        ? `Acceso autorizado para ${emailId}`
        : status === 'rejected'
          ? `Acceso revocado para ${emailId}`
          : `Permiso actualizado para ${emailId}`
    );
  };

  const handleDeleteAccessUser = async (emailId: string) => {
    await removeAccessUser(emailId);
    await refreshAccessUsers();
    showToast(`Registro eliminado (${emailId})`);
  };

  const handleUpdateAppointmentStatus = async (
    id: string,
    status: AppointmentStatus
  ) => {
    await updateAppointmentStatus(id, status);
    setAppointments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, estatus: status } : item))
    );
    showToast(`Estatus de cita actualizado a ${status}`);
  };

  const handleDeleteAppointment = async (id: string) => {
    await deleteAppointment(id);
    setAppointments((prev) => prev.filter((item) => item.id !== id));
    showToast('Cita eliminada');
  };

  const pendingAccessCount = useMemo(
    () => accessUsers.filter((u) => u.status === 'pending').length,
    [accessUsers]
  );

  const pendingAppointmentsCount = useMemo(
    () => appointments.filter((a) => a.estatus === 'pendiente').length,
    [appointments]
  );

  const handleNavClick = (view: AppView) => {
    setActiveView(view);
    setMobileMenuOpen(false);
  };

  const handleSignOut = async () => {
    setMobileMenuOpen(false);
    await signOutSession();
    opticalRepository.clearLocalCache();
    setAccessRecord(null);
    setAccessUsers([]);
    setAppointments([]);
    setAccessSyncWarning(false);
  };

  if (routeMode === 'storefront') {
    return (
      <PublicStorefrontView
        onOpenSystem={() => navigateToRoute('system')}
        onOpenTracking={() => navigateToRoute('tracking')}
      />
    );
  }

  if (routeMode === 'tracking') {
    return (
      <OrderTrackingView
        initialFolio={trackingFolio}
        onBackToStore={() => navigateToRoute('storefront')}
      />
    );
  }

  if (authLoading || (authUser && accessChecking && !accessRecord)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Verificando sesión y permisos...</div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <LoginView
        externalError={authError}
        onClearExternalError={() => setAuthError(null)}
        onOpenTracking={() => navigateToRoute('tracking')}
        onBackToStore={() => navigateToRoute('storefront')}
      />
    );
  }

  if (!accessRecord || accessRecord.status !== 'approved') {
    return (
      <PendingAccessView
        accessRecord={
          accessRecord ?? {
            id: authUser.uid,
            email: authUser.email,
            displayName: authUser.displayName,
            uid: authUser.uid,
            role: 'staff',
            status: 'pending',
            requestedAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }
        }
        checking={accessChecking}
        syncWarning={accessSyncWarning}
        onRetryCheck={() => {
          void verifyUserAndLoadWorkspace(authUser);
        }}
        onSignOut={() => {
          void handleSignOut();
        }}
        onOpenTracking={() => navigateToRoute('tracking')}
      />
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Cargando sistema de óptica...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Barra lateral escritorio (oculta al imprimir) */}
      <aside className="no-print hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-20 items-center justify-center border-b border-slate-200 px-4 py-2.5">
          <BrandLogo
            alt={settings.nombreOptica}
            fallbackText={settings.nombreOptica}
            className="max-h-14 w-auto object-contain"
          />
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNavClick(id)}
                className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active ? 'text-teal-700' : 'text-slate-400'
                    }`}
                  />
                  {label}
                </span>
                {id === 'pos' && posCart.length > 0 && (
                  <span className="font-mono text-xs tabular-nums text-teal-700 font-semibold">
                    {posCart.reduce((acc, item) => acc + item.cantidad, 0)}
                  </span>
                )}
                {id === 'citas' && pendingAppointmentsCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-teal-700 font-semibold">
                    {pendingAppointmentsCount}
                  </span>
                )}
                {id === 'ajustes' && accessRecord.role === 'admin' && pendingAccessCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-amber-700 font-semibold">
                    {pendingAccessCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">Resumen del día</div>
          <div className="flex justify-between tabular-nums">
            <span>En laboratorio</span>
            <span className="font-mono text-slate-900">{summaryStats.inLab}</span>
          </div>
          <div className="flex justify-between tabular-nums">
            <span>Listos p/ entrega</span>
            <span className="font-mono text-slate-900">{summaryStats.ready}</span>
          </div>
          <div className="flex justify-between tabular-nums">
            <span>Por cobrar</span>
            <span className="font-mono text-slate-900">
              {formatMXN(summaryStats.pendingBalance)}
            </span>
          </div>
          <div className="pt-3 mt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <span className="truncate text-[11px] text-slate-500" title={authUser.email}>
              {authUser.email}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0 cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="h-3 w-3" />
              Salir
            </button>
          </div>
        </div>
      </aside>

      {/* Menú móvil desplegable */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white border-r border-slate-200 flex flex-col">
            <div className="flex h-20 items-center justify-between border-b border-slate-200 px-4">
              <BrandLogo
                alt={settings.nombreOptica}
                fallbackText={settings.nombreOptica}
                className="max-h-12 w-auto object-contain"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar menú"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleNavClick(id)}
                    className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium ${
                      active
                        ? 'bg-teal-50 text-teal-800'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-slate-200 p-3 flex items-center justify-between gap-2 text-xs">
              <span className="truncate text-slate-500" title={authUser.email}>
                {authUser.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                Salir
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Contenedor principal */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        {/* Barra superior contextual (oculta al imprimir) */}
        <header className="no-print sticky top-0 z-30 h-16 border-b border-slate-200 bg-white/95 backdrop-blur-xs px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Abrir menú"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 truncate">
              <span className="font-medium text-slate-900 truncate">
                {settings.nombreOptica}
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate">
                {NAV_ITEMS.find((n) => n.id === activeView)?.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 tabular-nums">
              <span>{patients.length} pacientes</span>
              <span aria-hidden="true">·</span>
              <span>{summaryStats.ready} listos para entregar</span>
            </div>
            <div
              className="hidden sm:inline-flex items-center gap-1.5 text-xs text-slate-500 whitespace-nowrap"
              title={
                syncStatus === 'syncing'
                  ? 'Sincronizando cambios con Cloud Firestore'
                  : syncStatus === 'synced'
                    ? 'Datos sincronizados con Cloud Firestore'
                    : 'Operando con respaldo local (sin conexión a la nube)'
              }
            >
              {syncStatus === 'syncing' && (
                <>
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-teal-700" />
                  <span>Guardando...</span>
                </>
              )}
              {syncStatus === 'synced' && (
                <>
                  <Cloud className="h-3.5 w-3.5 text-teal-700" />
                  <span>Sincronizado</span>
                </>
              )}
              {syncStatus === 'offline' && (
                <>
                  <CloudOff className="h-3.5 w-3.5 text-amber-600" />
                  <span>Respaldo local</span>
                </>
              )}
            </div>
            {activeView !== 'pos' && (
              <button
                type="button"
                onClick={() => setActiveView('pos')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-teal-700" />
                Abrir POS
              </button>
            )}
          </div>
        </header>

        {/* Área de contenido */}
        <main className="flex-1 px-4 py-6 sm:px-8 max-w-7xl w-full mx-auto">
          {activeView === 'pacientes' && (
            <PatientsView
              patients={patients}
              onSavePatient={handleSavePatient}
              onAddPrescription={handleAddPrescription}
              onCreateLabOrderFromPatient={handleCreateLabOrderFromPatient}
              onStartSaleFromPatient={handleStartSaleFromPatient}
            />
          )}

          {activeView === 'laboratorio' && (
            <LabOrdersView
              orders={labOrders}
              patients={patients}
              catalog={catalog}
              settings={settings}
              nextLabFolio={settings.siguienteFolioLab}
              prefillRequest={labPrefill}
              onClearPrefill={() => setLabPrefill(null)}
              onCreateOrder={handleCreateLabOrder}
              onUpdateStatus={handleUpdateLabStatus}
              onSendToPos={handleSendOrderToPos}
            />
          )}

          {activeView === 'pos' && (
            <PosView
              catalog={catalog}
              patients={patients}
              labOrders={labOrders}
              nextFolio={nextSaleFolio}
              cart={posCart}
              selectedPatientId={posPatientId}
              linkedLabOrderId={posLabOrderId}
              onChangeCart={setPosCart}
              onChangePatientId={setPosPatientId}
              onChangeLabOrderId={setPosLabOrderId}
              onCompleteSale={handleCompleteSale}
            />
          )}

          {activeView === 'notas' && (
            <SalesNotesView
              sales={sales}
              settings={settings}
              patients={patients}
              labOrders={labOrders}
              selectedSaleId={selectedSaleId}
              justCreatedSaleId={justCreatedSaleId}
              onDismissJustCreated={() => setJustCreatedSaleId(null)}
              onSelectSale={(id) => {
                setSelectedSaleId(id);
                if (id !== justCreatedSaleId) {
                  setJustCreatedSaleId(null);
                }
              }}
              onRegisterPayment={handleRegisterPayment}
              onNotify={showToast}
            />
          )}

          {activeView === 'citas' && (
            <AppointmentsView
              appointments={appointments}
              loading={loadingAppointments}
              onRefresh={() => {
                void refreshAppointments();
              }}
              onUpdateStatus={handleUpdateAppointmentStatus}
              onDeleteAppointment={handleDeleteAppointment}
            />
          )}

          {activeView === 'transpositor' && (
            <TranspositorView
              patients={patients}
              settings={settings}
              onNotify={showToast}
            />
          )}

          {activeView === 'ajustes' && (
            <SettingsView
              settings={settings}
              catalog={catalog}
              onSaveSettings={handleSaveSettings}
              onSaveCatalog={handleSaveCatalog}
              onResetDemoData={handleResetDemoData}
              currentUserEmail={authUser.email}
              isAdmin={accessRecord.role === 'admin'}
              accessUsers={accessUsers}
              loadingAccessUsers={loadingAccessUsers}
              onRefreshAccessUsers={refreshAccessUsers}
              onPreauthorizeUser={handlePreauthorizeUser}
              onUpdateAccessUser={handleUpdateAccessUser}
              onDeleteAccessUser={handleDeleteAccessUser}
            />
          )}
        </main>
      </div>

      {/* Toast no intrusivo */}
      {toastMsg && (
        <div className="no-print fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <Check className="h-3.5 w-3.5 text-teal-400" />
          <span>{toastMsg}</span>
        </div>
      )}
    </div>
  );
}
