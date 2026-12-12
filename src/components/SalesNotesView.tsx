import React, { useMemo, useState } from 'react';
import {
  Printer,
  Search,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  X,
  FileText,
  Receipt,
  Share2,
  MessageCircle,
  Mail,
  Download,
  Image as ImageIcon,
} from 'lucide-react';
import {
  LabOrder,
  OpticalSettings,
  Patient,
  PaymentMethod,
  PrintFormat,
  SaleNote,
} from '../types/optical';
import { formatDateTime, formatMXN } from '../utils/formatters';
import {
  buildGmailComposeUrl,
  buildSaleEmailSubject,
  buildSaleShareText,
  buildWhatsAppShareUrl,
  copyPngBlobToClipboard,
  downloadBlobAsFile,
  renderSaleNotePng,
} from '../utils/saleShare';
import { BrandLogo } from './BrandLogo';
import { SaleShareModal } from './SaleShareModal';

interface SalesNotesViewProps {
  sales: SaleNote[];
  settings: OpticalSettings;
  patients?: Patient[];
  labOrders?: LabOrder[];
  selectedSaleId: string | null;
  justCreatedSaleId?: string | null;
  onDismissJustCreated?: () => void;
  onSelectSale: (id: string) => void;
  onRegisterPayment: (
    saleId: string,
    monto: number,
    metodo: PaymentMethod,
    nota?: string
  ) => void;
  onNotify?: (msg: string) => void;
}

export const SalesNotesView: React.FC<SalesNotesViewProps> = ({
  sales,
  settings,
  patients = [],
  labOrders = [],
  selectedSaleId,
  justCreatedSaleId = null,
  onDismissJustCreated,
  onSelectSale,
  onRegisterPayment,
  onNotify,
}) => {
  const [statusFilter, setStatusFilter] = useState<'Todas' | 'Pendientes' | 'Liquidadas'>(
    'Todas'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [printFormat, setPrintFormat] = useState<PrintFormat>('80mm');

  // Modal de abono y modal de envío
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [abonoMonto, setAbonoMonto] = useState('');
  const [abonoMetodo, setAbonoMetodo] = useState<PaymentMethod>('Efectivo');
  const [abonoNota, setAbonoNota] = useState('');
  const [abonoError, setAbonoError] = useState('');
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [generatingQuickPng, setGeneratingQuickPng] = useState(false);

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sales.filter((s) => {
      const matchesStatus =
        statusFilter === 'Todas' ||
        (statusFilter === 'Pendientes' && s.saldoRestante > 0) ||
        (statusFilter === 'Liquidadas' && s.saldoRestante <= 0);
      const matchesQuery =
        !q ||
        s.folio.toLowerCase().includes(q) ||
        s.patientName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [sales, statusFilter, searchQuery]);

  const activeSale = useMemo(() => {
    const found = sales.find((s) => s.id === selectedSaleId);
    return found ?? filteredSales[0] ?? sales[0] ?? null;
  }, [sales, selectedSaleId, filteredSales]);

  const activePatient = useMemo(() => {
    if (!activeSale?.patientId) return null;
    return patients.find((p) => p.id === activeSale.patientId) ?? null;
  }, [activeSale, patients]);

  const activeLabOrder = useMemo(() => {
    if (!activeSale?.labOrderId) return null;
    return labOrders.find((o) => o.id === activeSale.labOrderId) ?? null;
  }, [activeSale, labOrders]);

  const quickWhatsAppUrl = useMemo(() => {
    if (!activeSale) return '#';
    const phone = activeSale.patientPhone || activePatient?.telefono || '';
    const text = buildSaleShareText(activeSale, settings, activeLabOrder);
    return buildWhatsAppShareUrl(phone, text);
  }, [activeSale, activePatient, activeLabOrder, settings]);

  const quickGmailUrl = useMemo(() => {
    if (!activeSale) return '#';
    const email = activeSale.patientEmail || activePatient?.correo || '';
    const subject = buildSaleEmailSubject(activeSale, settings);
    const text = buildSaleShareText(activeSale, settings, activeLabOrder);
    return buildGmailComposeUrl(email, subject, text);
  }, [activeSale, activePatient, activeLabOrder, settings]);

  const openAbonoModal = () => {
    if (!activeSale) return;
    setAbonoMonto(String(activeSale.saldoRestante));
    setAbonoMetodo('Efectivo');
    setAbonoNota('Liquidación de saldo');
    setAbonoError('');
    setPaymentModalOpen(true);
  };

  const handleSubmitAbono = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSale) return;
    const val = Number(abonoMonto);
    if (!Number.isFinite(val) || val <= 0) {
      setAbonoError('Ingresa un monto mayor a $0.00 MXN.');
      return;
    }
    if (val > activeSale.saldoRestante) {
      setAbonoError('El abono no puede superar el saldo restante.');
      return;
    }
    onRegisterPayment(
      activeSale.id,
      val,
      abonoMetodo,
      abonoNota.trim() || 'Abono en mostrador'
    );
    setPaymentModalOpen(false);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleQuickDownloadPng = async () => {
    if (!activeSale || generatingQuickPng) return;
    setGeneratingQuickPng(true);
    try {
      const { blob, filename } = await renderSaleNotePng(
        activeSale,
        settings,
        printFormat,
        activeLabOrder
      );
      downloadBlobAsFile(blob, filename);
      onNotify?.(`Imagen ${filename} descargada`);
    } finally {
      setGeneratingQuickPng(false);
    }
  };

  const handleQuickCopyPng = async () => {
    if (!activeSale || generatingQuickPng) return;
    setGeneratingQuickPng(true);
    try {
      const { blob, filename } = await renderSaleNotePng(
        activeSale,
        settings,
        printFormat,
        activeLabOrder
      );
      const copied = await copyPngBlobToClipboard(blob);
      if (copied) {
        onNotify?.('Imagen PNG copiada al portapapeles');
      } else {
        downloadBlobAsFile(blob, filename);
        onNotify?.(`Imagen ${filename} descargada`);
      }
    } finally {
      setGeneratingQuickPng(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Cabecera (oculta al imprimir) */}
      <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Notas de Venta y Recibos
          </h2>
          <p className="text-sm text-slate-500">
            Historial de folios, registro de abonos e impresión en ticket térmico 80mm o carta PDF.
          </p>
        </div>

        {activeSale && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {activeSale.saldoRestante > 0 && (
              <button
                type="button"
                onClick={openAbonoModal}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
              >
                <PlusCircle className="h-4 w-4 text-teal-700" />
                Registrar abono
              </button>
            )}
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
            >
              <Share2 className="h-4 w-4 text-teal-700" />
              Enviar al cliente
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              Imprimir / Guardar PDF
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Lista de folios (oculta al imprimir) */}
        <div className="no-print lg:col-span-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 p-4 space-y-3">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {(['Todas', 'Pendientes', 'Liquidadas'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar folio COE o paciente..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {filteredSales.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              No se encontraron notas de venta con este criterio.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[640px] overflow-y-auto">
              {filteredSales.map((sale) => {
                const isSelected = activeSale?.id === sale.id;
                const isPaid = sale.saldoRestante <= 0;
                return (
                  <li key={sale.id}>
                    <button
                      type="button"
                      onClick={() => onSelectSale(sale.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        isSelected ? 'bg-teal-50/70' : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums">
                          {sale.folio}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-medium ${
                            isPaid ? 'text-emerald-700' : 'text-amber-700'
                          }`}
                        >
                          {isPaid ? (
                            <>
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Liquidada
                            </>
                          ) : (
                            <>
                              <AlertCircle className="h-3.5 w-3.5" />
                              Saldo {formatMXN(sale.saldoRestante)}
                            </>
                          )}
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-medium text-slate-900">
                        {sale.patientName}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                        <span>{formatDateTime(sale.fecha)}</span>
                        <span className="font-mono font-semibold text-slate-800">
                          Total {formatMXN(sale.total)}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Vista previa imprimible */}
        <div className="lg:col-span-7 space-y-4">
          {/* Selector de formato (oculto al imprimir) */}
          <div className="no-print flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3">
            <span className="text-xs font-medium text-slate-600">
              Formato de vista previa e impresión
            </span>
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setPrintFormat('80mm')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  printFormat === '80mm'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Receipt className="h-3.5 w-3.5" />
                Ticket 80mm
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('carta')}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  printFormat === 'carta'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                Carta / PDF
              </button>
            </div>
          </div>

          {activeSale && justCreatedSaleId === activeSale.id && (
            <div className="no-print rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Nota {activeSale.folio} lista para enviar
                  </div>
                  <p className="text-xs text-slate-600">
                    Envía el comprobante con formato por WhatsApp o correo, o descarga la imagen en formato {printFormat === '80mm' ? 'Ticket 80mm' : 'Carta'}.
                  </p>
                </div>
                {onDismissJustCreated && (
                  <button
                    type="button"
                    onClick={onDismissJustCreated}
                    className="rounded-md p-1 text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                    aria-label="Ocultar aviso"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={quickWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
                <a
                  href={quickGmailUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Correo
                </a>
                <button
                  type="button"
                  onClick={handleQuickDownloadPng}
                  disabled={generatingQuickPng}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-teal-700" />
                  Descargar PNG
                </button>
                <button
                  type="button"
                  onClick={handleQuickCopyPng}
                  disabled={generatingQuickPng}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-teal-700" />
                  Copiar imagen
                </button>
                <button
                  type="button"
                  onClick={() => setShareModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  Editar envío
                </button>
              </div>
            </div>
          )}

          {!activeSale ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Aún no hay notas de venta emitidas.
            </div>
          ) : (
            <div className="flex justify-center">
              {printFormat === '80mm' ? (
                /* FORMATO TICKET TÉRMICO 80MM */
                <div className="print-only-container print-ticket-80mm w-full max-w-[340px] rounded-xl border border-slate-200 bg-white p-6 font-mono text-xs text-slate-900">
                  <div className="text-center border-b border-dashed border-slate-300 pb-3">
                    <div className="mb-2 flex justify-center">
                      <BrandLogo
                        alt={settings.nombreOptica}
                        fallbackText={settings.nombreOptica}
                        className="h-14 w-auto object-contain"
                      />
                    </div>
                    <div className="font-display text-sm font-bold uppercase tracking-tight">
                      {settings.nombreOptica}
                    </div>
                    {settings.eslogan && (
                      <div className="mt-0.5 text-[10px] text-slate-600 font-sans">
                        {settings.eslogan}
                      </div>
                    )}
                    {settings.rfc && (
                      <div className="mt-1 text-[11px]">RFC: {settings.rfc}</div>
                    )}
                    <div className="mt-1 text-[11px] text-slate-700 font-sans">
                      {settings.direccion}
                    </div>
                    <div className="mt-0.5 text-[11px]">
                      {settings.whatsapp && settings.whatsapp === settings.telefono
                        ? `Tel / WhatsApp: ${settings.telefono}`
                        : `Tel: ${settings.telefono}${settings.whatsapp ? ` · WA: ${settings.whatsapp}` : ''}`}
                    </div>
                  </div>

                  <div className="border-b border-dashed border-slate-300 py-2.5 space-y-1">
                    <div className="flex justify-between">
                      <span className="font-semibold">NOTA DE VENTA:</span>
                      <span className="font-bold">{activeSale.folio}</span>
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span>Fecha:</span>
                      <span>{formatDateTime(activeSale.fecha)}</span>
                    </div>
                    <div className="text-[11px] font-sans pt-0.5">
                      <span className="font-semibold">Cliente:</span>{' '}
                      {activeSale.patientName}
                      {activeSale.patientPhone ? ` (${activeSale.patientPhone})` : ''}
                    </div>
                    {activeSale.labOrderFolio && (
                      <div className="text-[11px]">
                        Orden Lab: <span className="font-semibold">{activeSale.labOrderFolio}</span>
                      </div>
                    )}
                  </div>

                  <div className="border-b border-dashed border-slate-300 py-2.5">
                    <div className="flex justify-between text-[11px] font-bold border-b border-slate-200 pb-1 mb-1.5">
                      <span>CONCEPTO</span>
                      <span>IMPORTE</span>
                    </div>
                    <div className="space-y-1.5">
                      {activeSale.items.map((item) => (
                        <div key={item.id} className="text-[11px]">
                          <div className="flex justify-between gap-2">
                            <span className="font-sans">
                              {item.cantidad}x {item.descripcion}
                            </span>
                            <span className="tabular-nums shrink-0 font-semibold">
                              {formatMXN(item.cantidad * item.precioUnitario)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-b border-dashed border-slate-300 py-2.5 space-y-1 tabular-nums">
                    <div className="flex justify-between text-sm font-bold">
                      <span>TOTAL MXN:</span>
                      <span>{formatMXN(activeSale.total)}</span>
                    </div>
                    {activeSale.pagos.map((p) => (
                      <div
                        key={p.id}
                        className="flex justify-between text-[11px] text-slate-700"
                      >
                        <span>
                          Pago ({p.metodo}):
                        </span>
                        <span>-{formatMXN(p.monto)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between pt-1 text-xs font-bold border-t border-slate-200">
                      <span>SALDO RESTANTE:</span>
                      <span>{formatMXN(activeSale.saldoRestante)}</span>
                    </div>
                  </div>

                  {activeSale.observaciones && (
                    <div className="border-b border-dashed border-slate-300 py-2 text-[11px] font-sans text-slate-700">
                      <span className="font-semibold">Obs:</span> {activeSale.observaciones}
                    </div>
                  )}

                  <div className="pt-3 text-center font-sans text-[10px] leading-relaxed text-slate-600">
                    <p>{settings.pieTicket}</p>
                    <p className="mt-2 font-mono font-semibold text-slate-800">
                      ¡GRACIAS POR SU PREFERENCIA!
                    </p>
                  </div>
                </div>
              ) : (
                /* FORMATO CARTA / PDF */
                <div className="print-only-container print-carta-pdf w-full rounded-xl border border-slate-200 bg-white p-8 text-slate-900">
                  <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-4">
                      <BrandLogo
                        alt={settings.nombreOptica}
                        fallbackText={settings.nombreOptica}
                        className="h-16 w-auto shrink-0 object-contain"
                      />
                      <div>
                        <h3 className="font-display text-xl font-bold text-slate-900">
                          {settings.nombreOptica}
                        </h3>
                        {settings.eslogan && (
                          <p className="text-xs text-slate-500">{settings.eslogan}</p>
                        )}
                        <div className="mt-2 space-y-0.5 text-xs text-slate-600">
                          {settings.rfc && <div>RFC: {settings.rfc}</div>}
                          <div>{settings.direccion}</div>
                          <div>
                            {settings.whatsapp && settings.whatsapp === settings.telefono
                              ? `Tel. y WhatsApp: ${settings.telefono}`
                              : `Tel. ${settings.telefono}${settings.whatsapp ? ` · WhatsApp ${settings.whatsapp}` : ''}`}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 px-5 py-3 text-left sm:text-right">
                      <div className="text-xs font-medium text-slate-500">
                        Nota de Venta
                      </div>
                      <div className="mt-0.5 font-mono text-xl font-bold text-teal-800 tabular-nums">
                        {activeSale.folio}
                      </div>
                      <div className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                        {formatDateTime(activeSale.fecha)}
                      </div>
                    </div>
                  </div>

                  {/* Datos del paciente */}
                  <div className="grid grid-cols-1 gap-4 border-b border-slate-200 py-4 sm:grid-cols-2 text-sm">
                    <div>
                      <div className="text-xs text-slate-500">Paciente / Cliente</div>
                      <div className="font-semibold text-slate-900">
                        {activeSale.patientName}
                      </div>
                      {activeSale.patientPhone && (
                        <div className="text-xs text-slate-600 tabular-nums">
                          Tel. {activeSale.patientPhone}
                        </div>
                      )}
                    </div>
                    <div className="sm:text-right">
                      <div className="text-xs text-slate-500">Referencia de trabajo</div>
                      <div className="font-mono text-sm font-medium text-slate-800">
                        {activeSale.labOrderFolio
                          ? `Orden de Laboratorio ${activeSale.labOrderFolio}`
                          : 'Venta directa de mostrador'}
                      </div>
                    </div>
                  </div>

                  {/* Tabla de conceptos */}
                  <div className="py-5">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs font-medium text-slate-500">
                        <tr>
                          <th className="pb-2">Categoría</th>
                          <th className="pb-2">Descripción</th>
                          <th className="pb-2 text-right">Cant.</th>
                          <th className="pb-2 text-right">P. Unitario</th>
                          <th className="pb-2 text-right">Importe</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeSale.items.map((item) => (
                          <tr key={item.id}>
                            <td className="py-3 text-xs text-slate-500">
                              {item.categoria}
                            </td>
                            <td className="py-3 font-medium text-slate-900">
                              {item.descripcion}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums">
                              {item.cantidad}
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums text-slate-600">
                              {formatMXN(item.precioUnitario)}
                            </td>
                            <td className="py-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                              {formatMXN(item.cantidad * item.precioUnitario)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pagos y totales */}
                  <div className="grid grid-cols-1 gap-6 border-t border-slate-200 pt-5 sm:grid-cols-2">
                    <div>
                      <div className="text-xs font-semibold text-slate-700 mb-2">
                        Historial de pagos / anticipos
                      </div>
                      {activeSale.pagos.length === 0 ? (
                        <p className="text-xs text-slate-500">Sin anticipo registrado.</p>
                      ) : (
                        <ul className="space-y-1.5 text-xs text-slate-600">
                          {activeSale.pagos.map((p) => (
                            <li
                              key={p.id}
                              className="flex items-center justify-between border-b border-slate-100 pb-1"
                            >
                              <span>
                                {p.metodo}
                                {p.nota ? ` · ${p.nota}` : ''}
                              </span>
                              <span className="font-mono font-medium tabular-nums text-slate-900">
                                {formatMXN(p.monto)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}
                      {activeSale.observaciones && (
                        <p className="mt-3 text-xs text-slate-600">
                          <span className="font-semibold text-slate-700">Observaciones:</span>{' '}
                          {activeSale.observaciones}
                        </p>
                      )}
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2 tabular-nums">
                      <div className="flex justify-between text-sm text-slate-600">
                        <span>Total</span>
                        <span className="font-mono font-semibold text-slate-900">
                          {formatMXN(activeSale.total)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm text-slate-600">
                        <span>Total pagado / anticipo</span>
                        <span className="font-mono font-semibold text-emerald-700">
                          {formatMXN(activeSale.totalPagado)}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-bold text-slate-900">
                        <span>Saldo restante</span>
                        <span
                          className={`font-mono ${
                            activeSale.saldoRestante > 0
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {formatMXN(activeSale.saldoRestante)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-500">
                    {settings.pieTicket}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Modal Registrar Abono */}
      {paymentModalOpen && activeSale && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Registrar abono
                </h3>
                <p className="text-xs font-mono text-slate-500">
                  {activeSale.folio} · Saldo: {formatMXN(activeSale.saldoRestante)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitAbono} className="space-y-4 p-6">
              {abonoError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {abonoError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Monto del abono (MXN) *
                </label>
                <input
                  type="number"
                  min="1"
                  max={activeSale.saldoRestante}
                  step="0.01"
                  required
                  value={abonoMonto}
                  onChange={(e) => setAbonoMonto(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-right font-mono text-base font-semibold tabular-nums focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Método de pago
                </label>
                <select
                  value={abonoMetodo}
                  onChange={(e) => setAbonoMetodo(e.target.value as PaymentMethod)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                >
                  <option value="Efectivo">Efectivo</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Transferencia">Transferencia</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nota
                </label>
                <input
                  type="text"
                  value={abonoNota}
                  onChange={(e) => setAbonoNota(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  Guardar abono
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {shareModalOpen && activeSale && (
        <SaleShareModal
          sale={activeSale}
          settings={settings}
          patient={activePatient}
          linkedLabOrder={activeLabOrder}
          format={printFormat}
          onChangeFormat={setPrintFormat}
          onClose={() => setShareModalOpen(false)}
          onNotify={(msg) => onNotify?.(msg)}
        />
      )}
    </div>
  );
};
