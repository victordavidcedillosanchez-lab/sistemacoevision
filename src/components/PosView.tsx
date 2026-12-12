import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Search,
  ShoppingCart,
  CreditCard,
  Banknote,
  ArrowRightLeft,
  Receipt,
} from 'lucide-react';
import {
  CartItem,
  CatalogCategory,
  CatalogItem,
  LabOrder,
  Patient,
  PaymentMethod,
  SaleNote,
} from '../types/optical';
import { createId, formatMXN } from '../utils/formatters';

interface PosViewProps {
  catalog: CatalogItem[];
  patients: Patient[];
  labOrders: LabOrder[];
  nextFolio: string;
  cart: CartItem[];
  selectedPatientId: string;
  linkedLabOrderId: string;
  onChangeCart: (items: CartItem[]) => void;
  onChangePatientId: (id: string) => void;
  onChangeLabOrderId: (id: string) => void;
  onCompleteSale: (sale: SaleNote) => void;
}

const CATEGORIES: ('Todos' | CatalogCategory)[] = [
  'Todos',
  'Armazón',
  'Mica',
  'Tratamiento',
  'Servicio',
];

export const PosView: React.FC<PosViewProps> = ({
  catalog,
  patients,
  labOrders,
  nextFolio,
  cart,
  selectedPatientId,
  linkedLabOrderId,
  onChangeCart,
  onChangePatientId,
  onChangeLabOrderId,
  onCompleteSale,
}) => {
  const [catFilter, setCatFilter] = useState<'Todos' | CatalogCategory>('Todos');
  const [searchTerm, setSearchTerm] = useState('');

  // Concepto manual
  const [customCat, setCustomCat] = useState<CatalogCategory>('Armazón');
  const [customDesc, setCustomDesc] = useState('');
  const [customPrice, setCustomPrice] = useState('');

  // Pago / Anticipo y contacto rápido para envío
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [anticipoStr, setAnticipoStr] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
  const [observaciones, setObservaciones] = useState('');
  const [checkoutError, setCheckoutError] = useState('');

  useEffect(() => {
    const selected = patients.find((p) => p.id === selectedPatientId);
    setContactPhone(selected?.telefono ?? '');
    setContactEmail(selected?.correo ?? '');
  }, [selectedPatientId, patients]);

  const activeCatalog = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return catalog.filter((item) => {
      if (!item.activo) return false;
      const matchesCat = catFilter === 'Todos' || item.categoria === catFilter;
      const matchesQuery =
        !q ||
        item.nombre.toLowerCase().includes(q) ||
        item.detalle.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [catalog, catFilter, searchTerm]);

  const total = useMemo(
    () => cart.reduce((sum, item) => sum + item.cantidad * item.precioUnitario, 0),
    [cart]
  );

  const parsedAnticipo = useMemo(() => {
    if (!anticipoStr.trim()) return 0;
    const val = Number(anticipoStr);
    return Number.isFinite(val) ? val : 0;
  }, [anticipoStr]);

  const saldoRestante = Math.max(0, total - parsedAnticipo);

  const addCatalogItem = (item: CatalogItem) => {
    setCheckoutError('');
    const existing = cart.find(
      (c) =>
        c.descripcion === item.nombre &&
        c.categoria === item.categoria &&
        c.precioUnitario === item.precio
    );
    if (existing) {
      onChangeCart(
        cart.map((c) =>
          c.id === existing.id ? { ...c, cantidad: c.cantidad + 1 } : c
        )
      );
    } else {
      onChangeCart([
        ...cart,
        {
          id: createId('ci'),
          categoria: item.categoria,
          descripcion: item.nombre,
          cantidad: 1,
          precioUnitario: item.precio,
        },
      ]);
    }
  };

  const handleAddCustomItem = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(customPrice);
    if (!customDesc.trim() || !Number.isFinite(price) || price <= 0) return;
    setCheckoutError('');
    onChangeCart([
      ...cart,
      {
        id: createId('ci'),
        categoria: customCat,
        descripcion: customDesc.trim(),
        cantidad: 1,
        precioUnitario: price,
      },
    ]);
    setCustomDesc('');
    setCustomPrice('');
  };

  const updateQty = (id: string, delta: number) => {
    onChangeCart(
      cart
        .map((c) => (c.id === id ? { ...c, cantidad: c.cantidad + delta } : c))
        .filter((c) => c.cantidad > 0)
    );
  };

  const updateItemPrice = (id: string, rawVal: string) => {
    const val = Number(rawVal);
    if (!Number.isFinite(val) || val < 0) return;
    onChangeCart(cart.map((c) => (c.id === id ? { ...c, precioUnitario: val } : c)));
  };

  const removeItem = (id: string) => {
    onChangeCart(cart.filter((c) => c.id !== id));
  };

  const handleCheckout = () => {
    if (cart.length === 0) {
      setCheckoutError('Agrega al menos un armazón, mica o servicio al carrito.');
      return;
    }
    if (parsedAnticipo < 0) {
      setCheckoutError('El anticipo no puede ser negativo.');
      return;
    }
    if (parsedAnticipo > total) {
      setCheckoutError('El anticipo no puede superar el total de la nota.');
      return;
    }

    const patient = patients.find((p) => p.id === selectedPatientId);
    const linkedLab = labOrders.find((o) => o.id === linkedLabOrderId);
    const nowIso = new Date().toISOString();

    const pagos =
      parsedAnticipo > 0
        ? [
            {
              id: createId('pay'),
              fecha: nowIso,
              monto: parsedAnticipo,
              metodo: paymentMethod,
              nota:
                parsedAnticipo === total ? 'Pago total en mostrador' : 'Anticipo inicial',
            },
          ]
        : [];

    const sale: SaleNote = {
      id: createId('sale'),
      folio: nextFolio,
      fecha: nowIso,
      patientId: patient?.id,
      patientName: patient?.nombre ?? 'Público en general',
      patientPhone: contactPhone.trim() || patient?.telefono || undefined,
      patientEmail: contactEmail.trim() || patient?.correo || undefined,
      labOrderId: linkedLab?.id,
      labOrderFolio: linkedLab?.folio,
      items: cart,
      total,
      pagos,
      anticipoInicial: parsedAnticipo,
      totalPagado: parsedAnticipo,
      saldoRestante: total - parsedAnticipo,
      observaciones: observaciones.trim(),
    };

    onCompleteSale(sale);
    setAnticipoStr('');
    setObservaciones('');
    setCheckoutError('');
  };

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Punto de Venta
          </h2>
          <p className="text-sm text-slate-500">
            Carga armazones, micas o servicios, registra anticipo y emite la nota de venta.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-500 tabular-nums">
          Siguiente folio: <span className="font-semibold text-slate-900">{nextFolio}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Catálogo y concepto libre */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      catFilter === cat
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <div className="relative sm:w-56">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrar catálogo..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {activeCatalog.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No hay conceptos activos que coincidan con tu búsqueda.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {activeCatalog.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addCatalogItem(item)}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-3.5 text-left transition-colors hover:border-teal-700/60 hover:bg-teal-50/30 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">
                          {item.nombre}
                        </span>
                        <Plus className="h-4 w-4 shrink-0 text-teal-700" />
                      </div>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.categoria}
                        {item.detalle ? ` · ${item.detalle}` : ''}
                      </p>
                    </div>
                    <div className="mt-2.5 font-mono text-sm font-semibold text-teal-800 tabular-nums">
                      {formatMXN(item.precio)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Agregar concepto libre */}
          <form
            onSubmit={handleAddCustomItem}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <h3 className="text-sm font-semibold text-slate-900">
              Concepto personalizado
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Agrega un armazón, mica o servicio fuera de catálogo.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-12">
              <div className="sm:col-span-3">
                <select
                  value={customCat}
                  onChange={(e) => setCustomCat(e.target.value as CatalogCategory)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  <option value="Armazón">Armazón</option>
                  <option value="Mica">Mica</option>
                  <option value="Tratamiento">Tratamiento</option>
                  <option value="Servicio">Servicio</option>
                </select>
              </div>
              <div className="sm:col-span-5">
                <input
                  type="text"
                  value={customDesc}
                  onChange={(e) => setCustomDesc(e.target.value)}
                  placeholder="Descripción del concepto..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  placeholder="Precio $"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  className="w-full rounded-lg border border-slate-200 bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 cursor-pointer"
                >
                  Agregar
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Carrito y Cobro */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4 text-teal-700" />
              <h3 className="text-sm font-semibold text-slate-900">Resumen de venta</h3>
            </div>
            {cart.length > 0 && (
              <button
                type="button"
                onClick={() => onChangeCart([])}
                className="text-xs text-slate-500 hover:text-red-600 cursor-pointer"
              >
                Vaciar carrito
              </button>
            )}
          </div>

          {/* Selección de paciente y orden */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Paciente / Cliente
              </label>
              <select
                value={selectedPatientId}
                onChange={(e) => onChangePatientId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="">Público en general</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Orden de lab (opcional)
              </label>
              <select
                value={linkedLabOrderId}
                onChange={(e) => onChangeLabOrderId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              >
                <option value="">Sin orden ligada</option>
                {labOrders.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.folio} · {o.patientName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pos-contact-phone"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                WhatsApp envío (opcional)
              </label>
              <input
                id="pos-contact-phone"
                type="tel"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                placeholder="Ej. 221 974 6450"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="pos-contact-email"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Correo envío (opcional)
              </label>
              <input
                id="pos-contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="cliente@correo.com"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Lista de artículos */}
          {cart.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center">
              <p className="text-xs font-medium text-slate-600">
                El carrito está vacío
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Selecciona artículos del catálogo de la izquierda para comenzar.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 border-t border-b border-slate-100 max-h-64 overflow-y-auto">
              {cart.map((item) => (
                <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-slate-900">
                      {item.descripcion}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      <span>{item.categoria}</span>
                      <span aria-hidden="true">·</span>
                      <label className="inline-flex items-center gap-1">
                        <span>P.U. $</span>
                        <input
                          type="number"
                          min="0"
                          value={item.precioUnitario}
                          onChange={(e) => updateItemPrice(item.id, e.target.value)}
                          className="w-20 rounded border border-slate-200 px-1.5 py-0.5 text-right font-mono tabular-nums text-slate-800 focus:border-teal-700 focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="inline-flex items-center rounded-md border border-slate-200">
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, -1)}
                        className="p-1 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        aria-label="Disminuir cantidad"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-2 font-mono text-xs tabular-nums text-slate-900">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(item.id, 1)}
                        className="p-1 text-slate-600 hover:bg-slate-50 cursor-pointer"
                        aria-label="Aumentar cantidad"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="w-20 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {formatMXN(item.cantidad * item.precioUnitario)}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label="Eliminar artículo"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Cálculo financiero y anticipo */}
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium text-slate-600">Total de la nota</span>
              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                {formatMXN(total)}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="pos-anticipo"
                  className="text-xs font-semibold text-slate-800"
                >
                  Anticipo recibido (MXN)
                </label>
                {total > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAnticipoStr(String(Math.round(total * 0.5)))}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      50%
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnticipoStr(String(total))}
                      className="rounded border border-slate-200 bg-white px-2 py-0.5 text-xs font-mono text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      100%
                    </button>
                  </div>
                )}
              </div>

              <input
                id="pos-anticipo"
                type="number"
                min="0"
                step="1"
                value={anticipoStr}
                onChange={(e) => {
                  setAnticipoStr(e.target.value);
                  setCheckoutError('');
                }}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-right font-mono text-base font-semibold tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
              />

              <div>
                <span className="mb-1.5 block text-xs font-medium text-slate-600">
                  Forma de pago del anticipo
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'Efectivo', icon: Banknote },
                      { id: 'Tarjeta', icon: CreditCard },
                      { id: 'Transferencia', icon: ArrowRightLeft },
                    ] as const
                  ).map(({ id, icon: Icon }) => {
                    const active = paymentMethod === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPaymentMethod(id)}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        {id}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm">
                <span className="font-medium text-slate-700">Saldo restante</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    saldoRestante > 0 ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {formatMXN(saldoRestante)}
                </span>
              </div>
            </div>

            <div>
              <input
                type="text"
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Observaciones de entrega o garantía (opcional)..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            {checkoutError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                {checkoutError}
              </div>
            )}

            <button
              type="button"
              onClick={handleCheckout}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
            >
              <Receipt className="h-4 w-4" />
              Generar Nota de Venta ({nextFolio})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
