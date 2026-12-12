import React, { useEffect, useMemo, useState } from 'react';
import {
  Save,
  Plus,
  Edit3,
  Trash2,
  RotateCcw,
  X,
  Database,
} from 'lucide-react';
import {
  CatalogCategory,
  CatalogItem,
  OpticalSettings,
} from '../types/optical';
import { createId, formatMXN } from '../utils/formatters';

interface SettingsViewProps {
  settings: OpticalSettings;
  catalog: CatalogItem[];
  onSaveSettings: (settings: OpticalSettings) => void;
  onSaveCatalog: (catalog: CatalogItem[]) => void;
  onResetDemoData: () => void;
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
