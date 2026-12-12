import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  Plus,
  Edit3,
  Trash2,
  RotateCcw,
  X,
  Database,
  ShieldCheck,
  UserPlus,
  RefreshCw,
} from 'lucide-react';
import {
  AccessRole,
  AccessStatus,
  AccessUserRecord,
  CatalogCategory,
  CatalogItem,
  OpticalSettings,
} from '../types/optical';
import { PRIMARY_ADMIN_EMAIL, normalizeAccessEmail } from '../services/accessControl';
import { createId, formatMXN } from '../utils/formatters';

interface SettingsViewProps {
  settings: OpticalSettings;
  catalog: CatalogItem[];
  onSaveSettings: (settings: OpticalSettings) => void;
  onSaveCatalog: (catalog: CatalogItem[]) => void;
  onResetDemoData: () => void;
  currentUserEmail?: string;
  isAdmin?: boolean;
  accessUsers?: AccessUserRecord[];
  loadingAccessUsers?: boolean;
  onRefreshAccessUsers?: () => Promise<void> | void;
  onPreauthorizeUser?: (
    email: string,
    role: AccessRole,
    displayName?: string
  ) => Promise<void>;
  onUpdateAccessUser?: (
    emailId: string,
    status: AccessStatus,
    role: AccessRole
  ) => Promise<void>;
  onDeleteAccessUser?: (emailId: string) => Promise<void>;
}

const CATEGORIES: ('Todos' | CatalogCategory)[] = [
  'Todos',
  'Armazón',
  'Mica',
  'Tratamiento',
  'Servicio',
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  catalog,
  onSaveSettings,
  onSaveCatalog,
  onResetDemoData,
  currentUserEmail = '',
  isAdmin = false,
  accessUsers = [],
  loadingAccessUsers = false,
  onRefreshAccessUsers,
  onPreauthorizeUser,
  onUpdateAccessUser,
  onDeleteAccessUser,
}) => {
  const [formSettings, setFormSettings] = useState<OpticalSettings>(settings);
  const [catFilter, setCatFilter] = useState<'Todos' | CatalogCategory>('Todos');

  useEffect(() => {
    setFormSettings(settings);
  }, [settings]);

  // Modal catálogo
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogItem | null>(null);
  const [itemCategoria, setItemCategoria] = useState<CatalogCategory>('Armazón');
  const [itemNombre, setItemNombre] = useState('');
  const [itemDetalle, setItemDetalle] = useState('');
  const [itemPrecio, setItemPrecio] = useState('');
  const [itemActivo, setItemActivo] = useState(true);

  // Confirmación de reinicio demo
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Control de acceso
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<AccessRole>('staff');
  const [accessBusyId, setAccessBusyId] = useState<string | null>(null);
  const [accessFormError, setAccessFormError] = useState<string | null>(null);

  const filteredCatalog = useMemo(() => {
    if (catFilter === 'Todos') return catalog;
    return catalog.filter((c) => c.categoria === catFilter);
  }, [catalog, catFilter]);

  const handleSettingsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...formSettings,
      siguienteFolio: Math.max(1, Number(formSettings.siguienteFolio) || 1001),
      siguienteFolioLab: Math.max(1, Number(formSettings.siguienteFolioLab) || 201),
    });
  };

  const openNewCatalogModal = () => {
    setEditingItem(null);
    setItemCategoria(catFilter === 'Todos' ? 'Armazón' : catFilter);
    setItemNombre('');
    setItemDetalle('');
    setItemPrecio('');
    setItemActivo(true);
    setItemModalOpen(true);
  };

  const openEditCatalogModal = (item: CatalogItem) => {
    setEditingItem(item);
    setItemCategoria(item.categoria);
    setItemNombre(item.nombre);
    setItemDetalle(item.detalle);
    setItemPrecio(String(item.precio));
    setItemActivo(item.activo);
    setItemModalOpen(true);
  };

  const handleSaveCatalogItem = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(itemPrecio);
    if (!itemNombre.trim() || !Number.isFinite(price) || price < 0) return;

    if (editingItem) {
      const updated = catalog.map((c) =>
        c.id === editingItem.id
          ? {
              ...c,
              categoria: itemCategoria,
              nombre: itemNombre.trim(),
              detalle: itemDetalle.trim(),
              precio: price,
              activo: itemActivo,
            }
          : c
      );
      onSaveCatalog(updated);
    } else {
      const created: CatalogItem = {
        id: createId('cat'),
        categoria: itemCategoria,
        nombre: itemNombre.trim(),
        detalle: itemDetalle.trim(),
        precio: price,
        activo: itemActivo,
      };
      onSaveCatalog([created, ...catalog]);
    }
    setItemModalOpen(false);
  };

  const toggleItemActive = (id: string) => {
    onSaveCatalog(
      catalog.map((c) => (c.id === id ? { ...c, activo: !c.activo } : c))
    );
  };

  const deleteItem = (id: string) => {
    onSaveCatalog(catalog.filter((c) => c.id !== id));
  };

  const pendingAccessCount = useMemo(
    () => accessUsers.filter((u) => u.status === 'pending').length,
    [accessUsers]
  );

  const handlePreauthorizeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onPreauthorizeUser) return;
    setAccessFormError(null);
    const cleanedEmail = normalizeAccessEmail(inviteEmail);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setAccessFormError('Ingresa un correo de Google válido.');
      return;
    }

    setAccessBusyId('__invite__');
    try {
      await onPreauthorizeUser(cleanedEmail, inviteRole, inviteName.trim() || undefined);
      setInviteEmail('');
      setInviteName('');
      setInviteRole('staff');
    } catch (error) {
      setAccessFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo guardar el usuario autorizado.'
      );
    } finally {
      setAccessBusyId(null);
    }
  };

  const handleUpdateUser = async (
    emailId: string,
    status: AccessStatus,
    role: AccessRole
  ) => {
    if (!onUpdateAccessUser) return;
    setAccessFormError(null);
    setAccessBusyId(emailId);
    try {
      await onUpdateAccessUser(emailId, status, role);
    } catch (error) {
      setAccessFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar el permiso del usuario.'
      );
    } finally {
      setAccessBusyId(null);
    }
  };

  const handleDeleteUser = async (emailId: string) => {
    if (!onDeleteAccessUser) return;
    setAccessFormError(null);
    setAccessBusyId(emailId);
    try {
      await onDeleteAccessUser(emailId);
    } catch (error) {
      setAccessFormError(
        error instanceof Error
          ? error.message
          : 'No se pudo eliminar el registro.'
      );
    } finally {
      setAccessBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Ajustes de la Óptica y Catálogo
          </h2>
          <p className="text-sm text-slate-500">
            Personaliza los datos de impresión de tu sucursal y administra precios base en MXN.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmResetOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restablecer datos demo
        </button>
      </div>

      {/* Datos de la óptica */}
      <form
        onSubmit={handleSettingsSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Datos de sucursal y nota de venta
            </h3>
            <p className="text-xs text-slate-500">
              Esta información aparece en el encabezado y pie de página de tickets 80mm y PDF carta.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            Guardar datos de óptica
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Nombre comercial de la óptica
            </label>
            <input
              type="text"
              required
              value={formSettings.nombreOptica}
              onChange={(e) =>
                setFormSettings({ ...formSettings, nombreOptica: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Eslogan / Subtítulo
            </label>
            <input
              type="text"
              value={formSettings.eslogan}
              onChange={(e) =>
                setFormSettings({ ...formSettings, eslogan: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              RFC (opcional)
            </label>
            <input
              type="text"
              value={formSettings.rfc}
              onChange={(e) =>
                setFormSettings({ ...formSettings, rfc: e.target.value.toUpperCase() })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono uppercase focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Dirección completa
            </label>
            <input
              type="text"
              value={formSettings.direccion}
              onChange={(e) =>
                setFormSettings({ ...formSettings, direccion: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Teléfono mostrador
            </label>
            <input
              type="text"
              value={formSettings.telefono}
              onChange={(e) =>
                setFormSettings({ ...formSettings, telefono: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              WhatsApp entregas
            </label>
            <input
              type="text"
              value={formSettings.whatsapp}
              onChange={(e) =>
                setFormSettings({ ...formSettings, whatsapp: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm tabular-nums focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Prefijo de folio
            </label>
            <input
              type="text"
              value={formSettings.prefijoFolio}
              onChange={(e) =>
                setFormSettings({
                  ...formSettings,
                  prefijoFolio: e.target.value.toUpperCase(),
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono uppercase focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Siguiente folio nota
            </label>
            <input
              type="number"
              min="1"
              value={formSettings.siguienteFolio}
              onChange={(e) =>
                setFormSettings({
                  ...formSettings,
                  siguienteFolio: Number(e.target.value),
                })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Políticas de garantía / mensaje al pie del recibo
            </label>
            <textarea
              rows={2}
              value={formSettings.pieTicket}
              onChange={(e) =>
                setFormSettings({ ...formSettings, pieTicket: e.target.value })
              }
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>
        </div>
      </form>

      {/* Control de Acceso y Usuarios Autorizados (Solo Administradores) */}
      {isAdmin && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Control de Acceso y Cuentas Google
                  {pendingAccessCount > 0 && (
                    <span className="ml-2 text-xs font-semibold text-amber-700">
                      · {pendingAccessCount} pendiente{pendingAccessCount === 1 ? '' : 's'}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500">
                  Cualquier cuenta nueva de Google queda en espera hasta que un administrador la autorice aquí.
                </p>
              </div>
            </div>
            {onRefreshAccessUsers && (
              <button
                type="button"
                onClick={() => onRefreshAccessUsers()}
                disabled={loadingAccessUsers}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${loadingAccessUsers ? 'animate-spin' : ''}`}
                />
                Actualizar lista
              </button>
            )}
          </div>

          <form
            onSubmit={handlePreauthorizeSubmit}
            className="border-b border-slate-200 bg-slate-50/70 px-6 py-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Autorizar correo de Google por adelantado *
                </label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="optometrista@gmail.com"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nombre (opcional)
                </label>
                <input
                  type="text"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  placeholder="Ej. Dra. Sofía"
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Rol
                </label>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as AccessRole)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="staff">Personal</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={accessBusyId === '__invite__'}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Autorizar
                </button>
              </div>
            </div>
            {accessFormError && (
              <p className="mt-2 text-xs text-red-700">{accessFormError}</p>
            )}
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-6 py-3">Cuenta Google</th>
                  <th className="px-6 py-3">Rol</th>
                  <th className="px-6 py-3">Estatus</th>
                  <th className="px-6 py-3">Actualizado</th>
                  <th className="px-6 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accessUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-6 text-center text-xs text-slate-500"
                    >
                      {loadingAccessUsers
                        ? 'Cargando cuentas registradas...'
                        : 'Aún no hay cuentas adicionales registradas.'}
                    </td>
                  </tr>
                ) : (
                  accessUsers.map((user) => {
                    const isOwner =
                      normalizeAccessEmail(user.email) === PRIMARY_ADMIN_EMAIL;
                    const isSelf =
                      normalizeAccessEmail(user.email) ===
                      normalizeAccessEmail(currentUserEmail);
                    const isBusy = accessBusyId === user.id;

                    const statusLabel =
                      user.status === 'approved'
                        ? 'Autorizado'
                        : user.status === 'rejected'
                          ? 'Bloqueado'
                          : 'Pendiente';
                    const statusColor =
                      user.status === 'approved'
                        ? 'text-emerald-700'
                        : user.status === 'rejected'
                          ? 'text-red-700'
                          : 'text-amber-700';

                    const formattedDate = user.updatedAt
                      ? new Date(user.updatedAt).toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })
                      : '—';

                    return (
                      <tr key={user.id} className="hover:bg-slate-50/70">
                        <td className="px-6 py-3">
                          <div className="font-medium text-slate-900">
                            {user.displayName || user.email}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-normal text-slate-500">
                                (tú)
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs text-slate-500">
                            {user.email}
                          </div>
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          {isOwner ? (
                            <span className="text-xs font-medium text-slate-700">
                              Administrador principal
                            </span>
                          ) : (
                            <select
                              value={user.role}
                              disabled={isBusy}
                              onChange={(e) =>
                                handleUpdateUser(
                                  user.id,
                                  user.status,
                                  e.target.value as AccessRole
                                )
                              }
                              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 focus:border-teal-700 focus:outline-none disabled:opacity-60"
                            >
                              <option value="staff">Personal</option>
                              <option value="admin">Administrador</option>
                            </select>
                          )}
                        </td>
                        <td className="px-6 py-3 whitespace-nowrap">
                          <span className={`text-xs font-semibold ${statusColor}`}>
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-6 py-3 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                          {formattedDate}
                        </td>
                        <td className="px-6 py-3 text-right whitespace-nowrap">
                          {isOwner ? (
                            <span className="text-xs text-slate-400">Protegido</span>
                          ) : (
                            <div className="inline-flex items-center gap-2">
                              {user.status !== 'approved' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateUser(user.id, 'approved', user.role)
                                  }
                                  className="rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Autorizar
                                </button>
                              )}
                              {user.status === 'approved' && !isSelf && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateUser(user.id, 'rejected', user.role)
                                  }
                                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Revocar
                                </button>
                              )}
                              {user.status === 'pending' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleUpdateUser(user.id, 'rejected', user.role)
                                  }
                                  className="rounded-md border border-red-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  Rechazar
                                </button>
                              )}
                              {!isSelf && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleDeleteUser(user.id)}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-60 cursor-pointer"
                                  aria-label={`Eliminar acceso de ${user.email}`}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Catálogo editable */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Catálogo de Productos y Servicios (MXN)
            </h3>
            <p className="text-xs text-slate-500">
              Precios base disponibles en Órdenes de Laboratorio y Punto de Venta.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewCatalogModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar al catálogo
          </button>
        </div>

        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  catFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-6 py-3">Categoría</th>
                <th className="px-6 py-3">Nombre</th>
                <th className="px-6 py-3">Detalle</th>
                <th className="px-6 py-3 text-right">Precio MXN</th>
                <th className="px-6 py-3">Estado</th>
                <th className="px-6 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCatalog.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-6 py-3 text-xs text-slate-500 whitespace-nowrap">
                    {item.categoria}
                  </td>
                  <td className="px-6 py-3 font-medium text-slate-900">
                    {item.nombre}
                  </td>
                  <td className="px-6 py-3 text-xs text-slate-500">
                    {item.detalle || '—'}
                  </td>
                  <td className="px-6 py-3 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                    {formatMXN(item.precio)}
                  </td>
                  <td className="px-6 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleItemActive(item.id)}
                      className={`text-xs font-medium cursor-pointer ${
                        item.activo ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {item.activo ? 'Activo' : 'Inactivo'}
                    </button>
                  </td>
                  <td className="px-6 py-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditCatalogModal(item)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        aria-label={`Editar ${item.nombre}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                        aria-label={`Eliminar ${item.nombre}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Nota informativa de persistencia */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-start gap-3">
        <Database className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
        <div className="text-xs text-slate-600 leading-relaxed">
          <span className="font-semibold text-slate-900">
            Almacenamiento activo: LocalStorage (navegador).
          </span>{' '}
          Todos los cambios en pacientes, recetas, órdenes y ventas se guardan localmente de
          forma automática y el servicio de datos está estructurado con la interfaz{' '}
          <span className="font-mono text-slate-800">OpticalRepository</span> lista para
          conectar Firebase Firestore sin modificar las pantallas.
        </div>
      </div>

      {/* Modal Agregar / Editar Catálogo */}
      {itemModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingItem ? 'Editar concepto de catálogo' : 'Nuevo concepto'}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCatalogItem} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Categoría
                  </label>
                  <select
                    value={itemCategoria}
                    onChange={(e) =>
                      setItemCategoria(e.target.value as CatalogCategory)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Armazón">Armazón</option>
                    <option value="Mica">Mica</option>
                    <option value="Tratamiento">Tratamiento</option>
                    <option value="Servicio">Servicio</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Precio (MXN) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={itemPrecio}
                    onChange={(e) => setItemPrecio(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-right font-mono text-sm tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nombre del producto o servicio *
                </label>
                <input
                  type="text"
                  required
                  value={itemNombre}
                  onChange={(e) => setItemNombre(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Detalle / especificaciones
                </label>
                <input
                  type="text"
                  value={itemDetalle}
                  onChange={(e) => setItemDetalle(e.target.value)}
                  placeholder="Material, índice, medida o descripción corta..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemActivo}
                  onChange={(e) => setItemActivo(e.target.checked)}
                  className="h-4 w-4 accent-teal-700"
                />
                Mostrar disponible en Punto de Venta y Laboratorio
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setItemModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  Guardar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal confirmar restablecer datos demo */}
      {confirmResetOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              ¿Restablecer datos de ejemplo?
            </h3>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              Esta acción reemplazará los pacientes, órdenes, notas de venta y ajustes
              actuales en <span className="font-mono">localStorage</span> con los datos
              iniciales de demostración.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemoData();
                  setConfirmResetOpen(false);
                }}
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-red-700 cursor-pointer"
              >
                Sí, restablecer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
