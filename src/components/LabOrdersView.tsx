import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Clock,
  CheckCircle2,
  PackageCheck,
  ShoppingBag,
  X,
  Eye,
  Printer,
  FileText,
  Receipt,
} from 'lucide-react';
import {
  CatalogItem,
  LabEyeSelection,
  LabOrder,
  LabOrderStatus,
  OpticalSettings,
  Patient,
  Prescription,
  PrintFormat,
} from '../types/optical';
import {
  addDaysISO,
  createId,
  formatDateTime,
  formatMXN,
  formatShortDate,
} from '../utils/formatters';
import { BrandLogo } from './BrandLogo';

interface LabOrdersViewProps {
  orders: LabOrder[];
  patients: Patient[];
  catalog: CatalogItem[];
  settings: OpticalSettings;
  nextLabFolio: number;
  prefillRequest: { patient: Patient; rx?: Prescription } | null;
  onClearPrefill: () => void;
  onCreateOrder: (order: LabOrder) => void;
  onUpdateStatus: (orderId: string, status: LabOrderStatus) => void;
  onSendToPos: (order: LabOrder) => void;
}

const STATUS_OPTIONS: LabOrderStatus[] = [
  'En laboratorio',
  'Listo para entrega',
  'Entregado',
];

const VISION_TYPES = [
  'Monofocal',
  'Bifocal',
  'Progresivo / Multifocal',
  'Ocupacional',
];

function StatusBadge({ status }: { status: LabOrderStatus }) {
  if (status === 'En laboratorio') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 text-sky-600" />
        En laboratorio
      </span>
    );
  }
  if (status === 'Listo para entrega') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
        <PackageCheck className="h-3.5 w-3.5 text-amber-600" />
        Listo para entrega
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
      Entregado
    </span>
  );
}

/**
 * Extrae DNP monocular de lejos a partir de cadenas como "62 mm" o "31 / 31"
 */
function inferMonocularDp(dpStr?: string): { od: string; oi: string } {
  if (!dpStr) return { od: '', oi: '' };
  const slashMatch = dpStr.match(/(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (slashMatch) {
    return {
      od: Number(slashMatch[1]).toFixed(2),
      oi: Number(slashMatch[2]).toFixed(2),
    };
  }
  const singleMatch = dpStr.match(/(\d+(?:\.\d+)?)/);
  if (singleMatch) {
    const val = Number(singleMatch[1]);
    if (Number.isFinite(val) && val > 40) {
      const half = (val / 2).toFixed(2);
      return { od: half, oi: half };
    }
    if (Number.isFinite(val)) {
      return { od: val.toFixed(2), oi: val.toFixed(2) };
    }
  }
  return { od: '', oi: '' };
}

function cleanVal(val?: string): string {
  const t = (val ?? '').trim();
  return t || '—';
}

interface OfficialLabSheetProps {
  order: LabOrder;
  patient?: Patient;
  rx?: Prescription;
  settings: OpticalSettings;
  showPickingSlip: boolean;
  compact?: boolean;
}

/**
 * Formato oficial de Orden de Laboratorio replicado fielmente para pantalla e impresión.
 */
const OfficialLabSheet: React.FC<OfficialLabSheetProps> = ({
  order,
  patient,
  rx,
  settings,
  showPickingSlip,
  compact = false,
}) => {
  const autoDp = inferMonocularDp(rx?.dp);
  const dnpLOd = order.dnpLejosOd || autoDp.od;
  const dnpLOi = order.dnpLejosOi || autoDp.oi;
  const dnpCOd = order.dnpCercaOd || '';
  const dnpCOi = order.dnpCercaOi || '';
  const altOd = order.alturaOd || '';
  const altOi = order.alturaOi || '';

  const observacionMaterial =
    order.observacionMaterial ||
    (order.tratamientos.length > 0 ? order.tratamientos.join(' + ') : 'Estándar');

  const tipoVision =
    order.tipoVision ||
    (rx?.od.add || rx?.oi.add ? 'Progresivo / Multifocal' : 'Monofocal');

  const observacionesFormula = [order.armazon, order.notasTaller]
    .filter(Boolean)
    .join(' · ');

  const creationFormatted = order.fechaCreacion.includes('T')
    ? formatDateTime(order.fechaCreacion)
    : formatShortDate(order.fechaCreacion);

  return (
    <div
      className={`bg-white text-slate-950 ${
        compact ? 'text-[11px]' : 'text-xs'
      } leading-snug`}
    >
      {/* Cabecera superior discreta con fecha y logo */}
      <div className="mb-2 flex items-center justify-between text-[11px] text-slate-600">
        <span className="font-mono tabular-nums">
          {formatShortDate(order.fechaCreacion)}
        </span>
        <span className="font-medium">Orden de Laboratorio</span>
        <span className="font-mono tabular-nums">
          Promesa: {formatShortDate(order.fechaPromesa)}
        </span>
      </div>

      {/* TABLA 1: ORDEN DE LABORATORIO */}
      <table className="w-full border-collapse border border-slate-800 text-left">
        <tbody>
          <tr>
            <th
              colSpan={2}
              className="border border-slate-800 bg-slate-50 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-slate-950"
            >
              ORDEN DE LABORATORIO
            </th>
          </tr>
          <tr>
            <td className="w-1/2 border border-slate-800 px-3 py-2 align-middle">
              <div className="flex items-center gap-2.5">
                <BrandLogo
                  alt={settings.nombreOptica}
                  fallbackText={settings.nombreOptica}
                  className="h-8 w-auto shrink-0 object-contain"
                />
                <div>
                  <span className="text-[11px] text-slate-600">Nombre Optica : </span>
                  <span className="font-display text-sm font-bold uppercase text-slate-950">
                    {settings.nombreOptica}
                  </span>
                </div>
              </div>
            </td>
            <td className="w-1/2 border border-slate-800 px-3 py-2 align-middle text-center">
              <span className="font-semibold">ORDEN DE TRABAJO NRO.= </span>
              <span className="font-mono text-sm font-bold tabular-nums">
                {order.folio}
              </span>
            </td>
          </tr>
          <tr>
            <td className="border border-slate-800 px-3 py-1.5">
              <span className="font-semibold">Fecha Creación : </span>
              <span className="font-mono tabular-nums">{creationFormatted}</span>
            </td>
            <td className="border border-slate-800 px-3 py-1.5">
              <span className="font-semibold">Paciente : </span>
              <span className="uppercase">
                {order.patientName}
                {patient?.telefono ? ` / ${patient.telefono}` : ''}
              </span>
            </td>
          </tr>
          <tr>
            <td className="border border-slate-800 px-3 py-1.5">
              <span className="font-semibold">Laboratorio : </span>
              <span className="uppercase">{order.laboratorio || 'TALLER COE'}</span>
            </td>
            <td className="border border-slate-800 px-3 py-1.5">
              <span className="font-semibold">(+) (-) Observacion : </span>
              <span className="font-semibold uppercase">{observacionMaterial}</span>
            </td>
          </tr>
          <tr>
            <td
              colSpan={2}
              className="border border-slate-800 px-3 py-1.5 text-center"
            >
              <span className="font-semibold">Ojo : </span>
              <span className="font-bold uppercase">{order.ojo || 'AMBOS'}</span>
            </td>
          </tr>
        </tbody>
      </table>

      {/* TABLA 2: FORMULA DEFINITIVA */}
      <table className="mt-3 w-full border-collapse border border-slate-800 text-center">
        <tbody>
          <tr>
            <th
              colSpan={8}
              className="border border-slate-800 bg-slate-50 px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-slate-950"
            >
              FORMULA DEFINITIVA
            </th>
          </tr>
          <tr>
            <td
              colSpan={5}
              className="border border-slate-800 px-3 py-1.5 text-left"
            >
              <span className="font-semibold">MATERIAL : </span>
              <span className="font-bold uppercase">{order.tipoLente}</span>
            </td>
            <td
              colSpan={3}
              className="border border-slate-800 px-3 py-1.5 text-left"
            >
              <span className="font-semibold">TIPO DE VISION : </span>
              <span className="font-bold">{tipoVision}</span>
            </td>
          </tr>
          <tr className="bg-slate-50 font-bold text-slate-900">
            <td className="w-14 border border-slate-800 px-2 py-1.5" />
            <td className="border border-slate-800 px-2 py-1.5">ESF</td>
            <td className="border border-slate-800 px-2 py-1.5">CIL</td>
            <td className="border border-slate-800 px-2 py-1.5">EJE</td>
            <td className="border border-slate-800 px-2 py-1.5">ADD</td>
            <td className="border border-slate-800 px-2 py-1.5">DNP(C)</td>
            <td className="border border-slate-800 px-2 py-1.5">DNP(L)</td>
            <td className="border border-slate-800 px-2 py-1.5">ALT</td>
          </tr>
          <tr className="font-mono tabular-nums">
            <td className="border border-slate-800 px-2 py-1.5 font-sans font-bold">
              OD
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.od.esfera) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.od.cilindro) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.od.eje) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.od.add) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">{dnpCOd}</td>
            <td className="border border-slate-800 px-2 py-1.5">{dnpLOd}</td>
            <td className="border border-slate-800 px-2 py-1.5">{altOd}</td>
          </tr>
          <tr className="font-mono tabular-nums">
            <td className="border border-slate-800 px-2 py-1.5 font-sans font-bold">
              OI
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.oi.esfera) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.oi.cilindro) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.oi.eje) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">
              {rx ? cleanVal(rx.oi.add) : '—'}
            </td>
            <td className="border border-slate-800 px-2 py-1.5">{dnpCOi}</td>
            <td className="border border-slate-800 px-2 py-1.5">{dnpLOi}</td>
            <td className="border border-slate-800 px-2 py-1.5">{altOi}</td>
          </tr>
          <tr>
            <td
              colSpan={3}
              className="border border-slate-800 px-3 py-1.5 text-center font-bold"
            >
              Observaciones :
            </td>
            <td
              colSpan={5}
              className="border border-slate-800 px-3 py-1.5 text-left uppercase"
            >
              {observacionesFormula || '—'}
            </td>
          </tr>
        </tbody>
      </table>

      {/* Talón interno de surtido de material y envío a laboratorio */}
      {showPickingSlip && (
        <div className="mt-4 border border-dashed border-slate-400 p-3 text-[11px] text-slate-800">
          <div className="mb-2 flex items-center justify-between font-bold uppercase tracking-wide text-slate-900">
            <span>Control interno: Surtido de material y envío a laboratorio</span>
            <span className="font-mono">
              {settings.nombreOptica} · Tel {settings.telefono}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 sm:grid-cols-4">
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-3.5 shrink-0 border border-slate-700" />
              <span>Armazón surtido</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-3.5 shrink-0 border border-slate-700" />
              <span>Mica / Material surtido</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-3.5 shrink-0 border border-slate-700" />
              <span>Receta confrontada</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-3.5 shrink-0 border border-slate-700" />
              <span>Enviado a laboratorio</span>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-4 pt-2 text-[10px] text-slate-600">
            <div className="border-t border-slate-400 pt-1 text-center">
              Surtió material (Firma)
            </div>
            <div className="border-t border-slate-400 pt-1 text-center">
              Fecha/Hora envío a lab
            </div>
            <div className="border-t border-slate-400 pt-1 text-center">
              Recibió / Control calidad
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const LabOrdersView: React.FC<LabOrdersViewProps> = ({
  orders,
  patients,
  catalog,
  settings,
  nextLabFolio,
  prefillRequest,
  onClearPrefill,
  onCreateOrder,
  onUpdateStatus,
  onSendToPos,
}) => {
  const [statusFilter, setStatusFilter] = useState<'Todos' | LabOrderStatus>('Todos');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [expandedRxOrderId, setExpandedRxOrderId] = useState<string | null>(null);
  const [printingOrder, setPrintingOrder] = useState<LabOrder | null>(null);
  const [printFormat, setPrintFormat] = useState<PrintFormat>('carta');
  const [showPickingSlip, setShowPickingSlip] = useState(true);

  // Campos de nueva orden
  const [patientId, setPatientId] = useState(patients[0]?.id ?? '');
  const [prescriptionId, setPrescriptionId] = useState('');
  const [laboratorio, setLaboratorio] = useState('TALLER COE');
  const [ojo, setOjo] = useState<LabEyeSelection>('AMBOS');
  const [tipoVision, setTipoVision] = useState('Monofocal');
  const [observacionMaterial, setObservacionMaterial] = useState('');
  const [dnpCercaOd, setDnpCercaOd] = useState('');
  const [dnpCercaOi, setDnpCercaOi] = useState('');
  const [dnpLejosOd, setDnpLejosOd] = useState('');
  const [dnpLejosOi, setDnpLejosOi] = useState('');
  const [alturaOd, setAlturaOd] = useState('');
  const [alturaOi, setAlturaOi] = useState('');
  const [armazon, setArmazon] = useState('');
  const [tipoLente, setTipoLente] = useState('');
  const [tratamientos, setTratamientos] = useState<string[]>([]);
  const [fechaPromesa, setFechaPromesa] = useState(addDaysISO(5));
  const [notasTaller, setNotasTaller] = useState('');
  const [formError, setFormError] = useState('');

  const frameCatalog = useMemo(
    () => catalog.filter((c) => c.activo && c.categoria === 'Armazón'),
    [catalog]
  );
  const lensCatalog = useMemo(
    () => catalog.filter((c) => c.activo && c.categoria === 'Mica'),
    [catalog]
  );
  const treatmentCatalog = useMemo(
    () => catalog.filter((c) => c.activo && c.categoria === 'Tratamiento'),
    [catalog]
  );

  const syncFromRx = (p?: Patient, rx?: Prescription) => {
    const targetRx = rx ?? p?.recetas[0];
    setPrescriptionId(targetRx?.id ?? '');
    const dp = inferMonocularDp(targetRx?.dp);
    setDnpLejosOd(dp.od);
    setDnpLejosOi(dp.oi);
    setDnpCercaOd('');
    setDnpCercaOi('');
    setAlturaOd('');
    setAlturaOi('');
    const hasAdd = Boolean(targetRx?.od.add || targetRx?.oi.add);
    setTipoVision(hasAdd ? 'Progresivo / Multifocal' : 'Monofocal');
  };

  // Abrir modal automáticamente si viene desde Expediente de Pacientes
  useEffect(() => {
    if (prefillRequest) {
      setPatientId(prefillRequest.patient.id);
      syncFromRx(prefillRequest.patient, prefillRequest.rx);
      setLaboratorio('TALLER COE');
      setOjo('AMBOS');
      setArmazon(frameCatalog[0]?.nombre ?? '');
      setTipoLente(lensCatalog[0]?.nombre ?? '');
      setTratamientos([]);
      setObservacionMaterial('');
      setFechaPromesa(addDaysISO(5));
      setNotasTaller('');
      setFormError('');
      setModalOpen(true);
      onClearPrefill();
    }
  }, [prefillRequest, frameCatalog, lensCatalog, onClearPrefill]);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === patientId) ?? null,
    [patients, patientId]
  );

  const openNewOrderModal = () => {
    const defaultPatient = patients[0];
    setPatientId(defaultPatient?.id ?? '');
    syncFromRx(defaultPatient);
    setLaboratorio('TALLER COE');
    setOjo('AMBOS');
    setArmazon(frameCatalog[0]?.nombre ?? '');
    setTipoLente(lensCatalog[0]?.nombre ?? '');
    setTratamientos([]);
    setObservacionMaterial('');
    setFechaPromesa(addDaysISO(5));
    setNotasTaller('');
    setFormError('');
    setModalOpen(true);
  };

  const handlePatientChange = (newId: string) => {
    setPatientId(newId);
    const p = patients.find((item) => item.id === newId);
    syncFromRx(p);
  };

  const handleRxSelectChange = (rxId: string) => {
    const rx = selectedPatient?.recetas.find((r) => r.id === rxId);
    syncFromRx(selectedPatient ?? undefined, rx);
  };

  const toggleTreatment = (name: string) => {
    setTratamientos((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const estimatedTotal = useMemo(() => {
    const framePrice = frameCatalog.find((f) => f.nombre === armazon)?.precio ?? 0;
    const lensPrice = lensCatalog.find((l) => l.nombre === tipoLente)?.precio ?? 0;
    const treatmentsPrice = tratamientos.reduce((sum, trName) => {
      const found = treatmentCatalog.find((t) => t.nombre === trName);
      return sum + (found?.precio ?? 0);
    }, 0);
    return framePrice + lensPrice + treatmentsPrice;
  }, [armazon, tipoLente, tratamientos, frameCatalog, lensCatalog, treatmentCatalog]);

  const saveOrder = (openPrintPreview: boolean) => {
    if (!selectedPatient) {
      setFormError('Selecciona un paciente para ligar la orden de laboratorio.');
      return;
    }
    if (!armazon.trim() || !tipoLente.trim()) {
      setFormError('Especifica el armazón y el tipo de lente.');
      return;
    }

    const newOrder: LabOrder = {
      id: createId('lab'),
      folio: `LAB-${nextLabFolio}`,
      patientId: selectedPatient.id,
      patientName: selectedPatient.nombre,
      prescriptionId: prescriptionId || undefined,
      laboratorio: laboratorio.trim() || 'TALLER COE',
      ojo,
      tipoVision,
      observacionMaterial:
        observacionMaterial.trim() ||
        (tratamientos.length > 0 ? tratamientos.join(' + ') : ''),
      dnpCercaOd: dnpCercaOd.trim(),
      dnpCercaOi: dnpCercaOi.trim(),
      dnpLejosOd: dnpLejosOd.trim(),
      dnpLejosOi: dnpLejosOi.trim(),
      alturaOd: alturaOd.trim(),
      alturaOi: alturaOi.trim(),
      armazon: armazon.trim(),
      tipoLente: tipoLente.trim(),
      tratamientos,
      fechaCreacion: new Date().toISOString(),
      fechaPromesa: fechaPromesa || addDaysISO(5),
      estatus: 'En laboratorio',
      notasTaller: notasTaller.trim(),
      precioEstimado: estimatedTotal,
    };

    onCreateOrder(newOrder);
    setModalOpen(false);
    if (openPrintPreview) {
      setPrintingOrder(newOrder);
    }
  };

  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    saveOrder(false);
  };

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = statusFilter === 'Todos' || order.estatus === statusFilter;
      const matchesQuery =
        !q ||
        order.folio.toLowerCase().includes(q) ||
        order.patientName.toLowerCase().includes(q) ||
        order.armazon.toLowerCase().includes(q) ||
        order.tipoLente.toLowerCase().includes(q) ||
        (order.laboratorio ?? '').toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [orders, statusFilter, searchQuery]);

  const counts = useMemo(
    () => ({
      Todos: orders.length,
      'En laboratorio': orders.filter((o) => o.estatus === 'En laboratorio').length,
      'Listo para entrega': orders.filter((o) => o.estatus === 'Listo para entrega').length,
      Entregado: orders.filter((o) => o.estatus === 'Entregado').length,
    }),
    [orders]
  );

  const findPrescription = (pId: string, rxId?: string): Prescription | undefined => {
    if (!rxId) return undefined;
    const p = patients.find((item) => item.id === pId);
    return p?.recetas.find((r) => r.id === rxId);
  };

  const findPatient = (pId: string): Patient | undefined =>
    patients.find((item) => item.id === pId);

  const printingPatient = printingOrder ? findPatient(printingOrder.patientId) : undefined;
  const printingRx = printingOrder
    ? findPrescription(printingOrder.patientId, printingOrder.prescriptionId)
    : undefined;

  return (
    <div className="space-y-6">
      <div className="no-print space-y-6">
        {/* Encabezado */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Órdenes de Laboratorio
            </h2>
            <p className="text-sm text-slate-500">
              Formato oficial de orden de trabajo, fórmula definitiva, surtido de material y seguimiento.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewOrderModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nueva orden
          </button>
        </div>

        {/* Filtros y búsqueda */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['Todos', ...STATUS_OPTIONS] as const).map((tab) => {
              const active = statusFilter === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}{' '}
                  <span className="ml-1 font-mono tabular-nums text-slate-400">
                    {counts[tab]}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar folio, paciente, lab o lente..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </div>
        </div>

        {/* Tabla de órdenes */}
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {filteredOrders.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                No hay órdenes de laboratorio en esta vista
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Crea una nueva orden ligada a un paciente para surtir material y enviarla a taller.
              </p>
              <button
                type="button"
                onClick={openNewOrderModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Crear orden de laboratorio
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Orden Nro.</th>
                    <th className="px-4 py-3">Paciente</th>
                    <th className="px-4 py-3">Material / Especificación</th>
                    <th className="px-4 py-3">Promesa</th>
                    <th className="px-4 py-3">Estatus</th>
                    <th className="px-4 py-3 text-right">Estimado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((order) => {
                    const linkedRx = findPrescription(order.patientId, order.prescriptionId);
                    const linkedPatient = findPatient(order.patientId);
                    const isExpanded = expandedRxOrderId === order.id;

                    return (
                      <React.Fragment key={order.id}>
                        <tr className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-mono text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                              {order.folio}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              {order.laboratorio || 'TALLER COE'}
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-medium text-slate-900">{order.patientName}</div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedRxOrderId(isExpanded ? null : order.id)
                              }
                              className="mt-1 inline-flex items-center gap-1 text-xs text-teal-700 hover:underline cursor-pointer"
                            >
                              <Eye className="h-3 w-3" />
                              {isExpanded ? 'Ocultar orden completa' : 'Ver formato de orden'}
                            </button>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <div className="font-medium text-slate-800">{order.tipoLente}</div>
                            <div className="mt-0.5 text-xs text-slate-600">
                              {order.armazon}
                              {order.tipoVision ? ` · ${order.tipoVision}` : ''}
                            </div>
                            {order.tratamientos.length > 0 && (
                              <div className="mt-0.5 text-xs text-slate-500">
                                {order.tratamientos.join(', ')}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3.5 align-top font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                            {formatShortDate(order.fechaPromesa)}
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <div className="space-y-1.5">
                              <StatusBadge status={order.estatus} />
                              <div>
                                <select
                                  aria-label={`Cambiar estatus de ${order.folio}`}
                                  value={order.estatus}
                                  onChange={(e) =>
                                    onUpdateStatus(order.id, e.target.value as LabOrderStatus)
                                  }
                                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700 focus:border-teal-700 focus:outline-none cursor-pointer"
                                >
                                  {STATUS_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 align-top text-right font-mono text-xs font-medium text-slate-900 tabular-nums whitespace-nowrap">
                            {order.precioEstimado > 0 ? formatMXN(order.precioEstimado) : '—'}
                          </td>
                          <td className="px-4 py-3.5 align-top text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setPrintingOrder(order)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <Printer className="h-3.5 w-3.5 text-slate-600" />
                                Imprimir
                              </button>
                              <button
                                type="button"
                                onClick={() => onSendToPos(order)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                              >
                                <ShoppingBag className="h-3.5 w-3.5 text-teal-700" />
                                Cargar en POS
                              </button>
                            </div>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50">
                            <td colSpan={7} className="p-4 sm:p-6">
                              <div className="rounded-lg border border-slate-300 bg-white p-4 sm:p-5">
                                <OfficialLabSheet
                                  order={order}
                                  patient={linkedPatient}
                                  rx={linkedRx}
                                  settings={settings}
                                  showPickingSlip={false}
                                  compact
                                />
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Modal Nueva Orden de Laboratorio */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white shadow-xl max-h-[92vh] overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Nueva orden de laboratorio
                  </h3>
                  <p className="text-xs font-mono text-slate-500">
                    Orden de trabajo Nro. LAB-{nextLabFolio}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  aria-label="Cerrar"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitOrder} className="space-y-4 p-6">
                {formError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Paciente *
                    </label>
                    <select
                      value={patientId}
                      onChange={(e) => handlePatientChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.nombre}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Receta vinculada (Fórmula Definitiva)
                    </label>
                    <select
                      value={prescriptionId}
                      onChange={(e) => handleRxSelectChange(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="">Sin receta vinculada</option>
                      {(selectedPatient?.recetas ?? []).map((rx) => (
                        <option key={rx.id} value={rx.id}>
                          {formatShortDate(rx.fecha)} · OD {rx.od.esfera || '0.00'} / OI{' '}
                          {rx.oi.esfera || '0.00'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Datos del encabezado del formato oficial */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Laboratorio destino
                    </label>
                    <input
                      list="lab-providers"
                      value={laboratorio}
                      onChange={(e) => setLaboratorio(e.target.value)}
                      placeholder="TALLER COE, VALCAST, ESSILOR..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <datalist id="lab-providers">
                      <option value="TALLER COE" />
                      <option value="VALCAST" />
                      <option value="ESSILOR" />
                      <option value="ZEISS" />
                      <option value="AUGEN" />
                    </datalist>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Ojo
                    </label>
                    <select
                      value={ojo}
                      onChange={(e) => setOjo(e.target.value as LabEyeSelection)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="AMBOS">AMBOS</option>
                      <option value="OD">OD (Solo Derecho)</option>
                      <option value="OI">OI (Solo Izquierdo)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tipo de visión
                    </label>
                    <select
                      value={tipoVision}
                      onChange={(e) => setTipoVision(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      {VISION_TYPES.map((vt) => (
                        <option key={vt} value={vt}>
                          {vt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Material / Tipo de lente *
                    </label>
                    <input
                      list="catalog-lenses"
                      value={tipoLente}
                      onChange={(e) => setTipoLente(e.target.value)}
                      placeholder="Monofocal, Policarbonato, Progresivo..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <datalist id="catalog-lenses">
                      {lensCatalog.map((item) => (
                        <option key={item.id} value={item.nombre}>
                          {formatMXN(item.precio)}
                        </option>
                      ))}
                    </datalist>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Armazón *
                    </label>
                    <input
                      list="catalog-frames"
                      value={armazon}
                      onChange={(e) => setArmazon(e.target.value)}
                      placeholder="Selecciona o escribe el modelo..."
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    <datalist id="catalog-frames">
                      {frameCatalog.map((item) => (
                        <option key={item.id} value={item.nombre}>
                          {formatMXN(item.precio)}
                        </option>
                      ))}
                    </datalist>
                  </div>
                </div>

                {/* DNP(C), DNP(L) y ALT por ojo */}
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-slate-700">
                    Centrado y medidas por ojo — DNP(C), DNP(L) y ALT
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-xs items-center">
                    <div className="font-medium text-slate-500">Ojo</div>
                    <div className="font-medium text-slate-500">DNP(C)</div>
                    <div className="font-medium text-slate-500">DNP(L)</div>
                    <div className="font-medium text-slate-500">ALT (mm)</div>

                    <div className="font-semibold text-slate-800">OD</div>
                    <input
                      type="text"
                      value={dnpCercaOd}
                      onChange={(e) => setDnpCercaOd(e.target.value)}
                      placeholder="29.50"
                      className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={dnpLejosOd}
                      onChange={(e) => setDnpLejosOd(e.target.value)}
                      placeholder="31.00"
                      className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={alturaOd}
                      onChange={(e) => setAlturaOd(e.target.value)}
                      placeholder="26"
                      className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                    />

                    <div className="font-semibold text-slate-800">OI</div>
                    <input
                      type="text"
                      value={dnpCercaOi}
                      onChange={(e) => setDnpCercaOi(e.target.value)}
                      placeholder="29.50"
                      className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={dnpLejosOi}
                      onChange={(e) => setDnpLejosOi(e.target.value)}
                      placeholder="31.00"
                      className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={alturaOi}
                      onChange={(e) => setAlturaOi(e.target.value)}
                      placeholder="26"
                      className="rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-xs font-medium text-slate-700">
                    Tratamientos adicionales
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {treatmentCatalog.map((tr) => {
                      const checked = tratamientos.includes(tr.nombre);
                      return (
                        <label
                          key={tr.id}
                          className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer transition-colors ${
                            checked
                              ? 'border-teal-700 bg-teal-50/70 text-teal-950'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTreatment(tr.nombre)}
                              className="h-3.5 w-3.5 accent-teal-700"
                            />
                            {tr.nombre}
                          </span>
                          <span className="font-mono tabular-nums text-slate-500">
                            +{formatMXN(tr.precio)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      (+) (-) Observación de lente
                    </label>
                    <input
                      type="text"
                      value={observacionMaterial}
                      onChange={(e) => setObservacionMaterial(e.target.value)}
                      placeholder="Ej. NOVAK FIRST CR39 / AR"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Fecha promesa de entrega *
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaPromesa}
                      onChange={(e) => setFechaPromesa(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 flex items-center justify-between">
                      <span className="text-xs text-slate-600">Estimado</span>
                      <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {formatMXN(estimatedTotal)}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Observaciones / Medidas de montura (H / V / P)
                  </label>
                  <textarea
                    rows={2}
                    value={notasTaller}
                    onChange={(e) => setNotasTaller(e.target.value)}
                    placeholder="Ej. MONTURA PROPIA DE PASTA ARO COMPLETO H 54 V 38 P"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg border border-teal-700 bg-white px-4 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50 cursor-pointer"
                  >
                    Guardar orden
                  </button>
                  <button
                    type="button"
                    onClick={() => saveOrder(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    Guardar e imprimir
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>

      {/* Modal Vista Previa e Impresión de Orden de Laboratorio */}
      {printingOrder && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/50 p-4 sm:p-6 print:static print:inset-auto print:overflow-visible print:bg-transparent print:p-0">
          <div className="w-full max-w-4xl space-y-4 print:max-w-none print:space-y-0">
            {/* Barra de herramientas del modal (oculta al imprimir) */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-lg">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono text-sm font-bold text-slate-900">
                  {printingOrder.folio}
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setPrintFormat('carta')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      printFormat === 'carta'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Formato Laboratorio (Carta)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintFormat('80mm')}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      printFormat === '80mm'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Ticket 80mm
                  </button>
                </div>

                {printFormat === 'carta' && (
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showPickingSlip}
                      onChange={(e) => setShowPickingSlip(e.target.checked)}
                      className="h-3.5 w-3.5 accent-teal-700"
                    />
                    Incluir talón de surtido
                  </label>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  Imprimir / Guardar PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingOrder(null)}
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                  aria-label="Cerrar vista previa"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Documento Imprimible */}
            {printFormat === '80mm' ? (
              <div className="print-only-container print-ticket-80mm mx-auto w-full max-w-[340px] rounded-xl border border-slate-200 bg-white p-6 font-mono text-xs text-slate-900 shadow-xl">
                <div className="border-b border-dashed border-slate-300 pb-3 text-center">
                  <div className="mb-2 flex justify-center">
                    <BrandLogo
                      alt={settings.nombreOptica}
                      fallbackText={settings.nombreOptica}
                      className="h-12 w-auto object-contain"
                    />
                  </div>
                  <div className="font-display text-sm font-bold uppercase">
                    ORDEN DE LABORATORIO
                  </div>
                  <div className="mt-0.5 text-[11px] font-sans text-slate-600">
                    {settings.nombreOptica} · Lab: {printingOrder.laboratorio || 'TALLER COE'}
                  </div>
                </div>

                <div className="border-b border-dashed border-slate-300 py-2.5 space-y-1">
                  <div className="flex justify-between">
                    <span>ORDEN NRO.:</span>
                    <span className="font-bold">{printingOrder.folio}</span>
                  </div>
                  <div className="flex justify-between text-[11px]">
                    <span>Creación:</span>
                    <span>
                      {printingOrder.fechaCreacion.includes('T')
                        ? formatDateTime(printingOrder.fechaCreacion)
                        : formatShortDate(printingOrder.fechaCreacion)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] font-bold">
                    <span>Promesa:</span>
                    <span>{formatShortDate(printingOrder.fechaPromesa)}</span>
                  </div>
                  <div className="pt-1 font-sans text-[11px]">
                    <span className="font-semibold">Paciente:</span>{' '}
                    {printingOrder.patientName}
                    {printingPatient?.telefono ? ` / ${printingPatient.telefono}` : ''}
                  </div>
                  <div className="text-[11px]">
                    Ojo: <span className="font-bold">{printingOrder.ojo || 'AMBOS'}</span> ·{' '}
                    {printingOrder.tipoVision || 'Monofocal'}
                  </div>
                </div>

                <div className="border-b border-dashed border-slate-300 py-2.5 space-y-1 font-sans text-[11px]">
                  <div className="font-mono font-bold text-[11px] uppercase">
                    Material y Surtido
                  </div>
                  <div>[ ] Armazón: {printingOrder.armazon}</div>
                  <div>[ ] Material: {printingOrder.tipoLente}</div>
                  <div>
                    [ ] Obs: {printingOrder.observacionMaterial || printingOrder.tratamientos.join(', ') || 'Estándar'}
                  </div>
                  <div>[ ] Confrontado p/ laboratorio</div>
                </div>

                {printingRx && (
                  <div className="border-b border-dashed border-slate-300 py-2.5 space-y-1 text-[11px]">
                    <div className="font-bold uppercase">Fórmula Definitiva</div>
                    <div>
                      OD: {cleanVal(printingRx.od.esfera)} / {cleanVal(printingRx.od.cilindro)} ×{' '}
                      {cleanVal(printingRx.od.eje)}
                      {printingRx.od.add ? ` Add ${printingRx.od.add}` : ''}
                    </div>
                    <div>
                      OI: {cleanVal(printingRx.oi.esfera)} / {cleanVal(printingRx.oi.cilindro)} ×{' '}
                      {cleanVal(printingRx.oi.eje)}
                      {printingRx.oi.add ? ` Add ${printingRx.oi.add}` : ''}
                    </div>
                    <div>
                      DNP(L): {printingOrder.dnpLejosOd || inferMonocularDp(printingRx.dp).od || '—'} /{' '}
                      {printingOrder.dnpLejosOi || inferMonocularDp(printingRx.dp).oi || '—'}
                      {printingOrder.alturaOd || printingOrder.alturaOi
                        ? ` · ALT: ${printingOrder.alturaOd || '—'}/${printingOrder.alturaOi || '—'}`
                        : ''}
                    </div>
                  </div>
                )}

                {printingOrder.notasTaller && (
                  <div className="border-b border-dashed border-slate-300 py-2 font-sans text-[11px]">
                    <span className="font-semibold">Obs:</span> {printingOrder.notasTaller}
                  </div>
                )}

                <div className="pt-3 space-y-2 text-[10px]">
                  <div>Surtido por: ________________________</div>
                  <div>Enviado a lab: ______________________</div>
                </div>
              </div>
            ) : (
              /* FORMATO OFICIAL DE ORDEN DE LABORATORIO (CARTA / PDF) */
              <div className="print-only-container print-carta-pdf rounded-xl border border-slate-200 bg-white p-8 shadow-xl">
                <OfficialLabSheet
                  order={printingOrder}
                  patient={printingPatient}
                  rx={printingRx}
                  settings={settings}
                  showPickingSlip={showPickingSlip}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
