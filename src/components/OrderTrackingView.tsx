import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  FlaskConical,
  MapPin,
  MessageCircle,
  PackageCheck,
  Search,
} from 'lucide-react';
import { DEFAULT_SETTINGS } from '../data/seedData';
import { lookupPublicOrderByFolio } from '../services/repository';
import { PublicOrderTracking } from '../types/optical';
import { formatShortDate } from '../utils/formatters';
import { normalizeWhatsAppPhone } from '../utils/saleShare';
import { BrandLogo } from './BrandLogo';

interface OrderTrackingViewProps {
  initialFolio?: string;
  onBackToStore?: () => void;
}

const LAB_STEPS = [
  {
    id: 'En laboratorio',
    title: 'En laboratorio',
    description: 'Tus micas están en proceso de tallado, tratamiento o montaje.',
    icon: FlaskConical,
  },
  {
    id: 'Listo para entrega',
    title: 'Listo para entrega',
    description: 'Tu trabajo ya pasó control de calidad y puedes recogerlo en sucursal.',
    icon: PackageCheck,
  },
  {
    id: 'Entregado',
    title: 'Entregado',
    description: 'Pedido entregado al paciente en sucursal.',
    icon: CheckCircle2,
  },
] as const;

function getStepIndex(estatus: PublicOrderTracking['estatus']): number {
  if (estatus === 'En laboratorio') return 0;
  if (estatus === 'Listo para entrega') return 1;
  if (estatus === 'Entregado' || estatus === 'Venta registrada') return 2;
  return 0;
}

export const OrderTrackingView: React.FC<OrderTrackingViewProps> = ({
  initialFolio = '',
  onBackToStore,
}) => {
  const [folioInput, setFolioInput] = useState(initialFolio);
  const [loading, setLoading] = useState(false);
  const [searchedFolio, setSearchedFolio] = useState<string | null>(null);
  const [result, setResult] = useState<PublicOrderTracking | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const runLookup = useCallback(async (rawFolio: string) => {
    const cleaned = rawFolio.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleaned) {
      setErrorMsg('Ingresa tu número de folio (por ejemplo COE-1001 o LAB-201).');
      setResult(null);
      setSearchedFolio(null);
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setSearchedFolio(cleaned);

    try {
      const found = await lookupPublicOrderByFolio(cleaned);
      setResult(found);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        setErrorMsg(
          'La consulta pública aún requiere habilitar lectura por folio en Firestore (colección order_tracking).'
        );
      } else {
        setErrorMsg(
          'No se pudo conectar para consultar tu pedido. Verifica tu conexión e intenta nuevamente.'
        );
      }
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialFolio.trim()) {
      void runLookup(initialFolio);
    }
  }, [initialFolio, runLookup]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(folioInput);
  };

  const activeWhatsapp =
    result?.opticaWhatsapp || DEFAULT_SETTINGS.whatsapp || DEFAULT_SETTINGS.telefono;
  const whatsappNumber = normalizeWhatsAppPhone(activeWhatsapp);
  const whatsappHelpUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    `Hola, quiero consultar sobre mi pedido con folio ${
      result?.folio || searchedFolio || ''
    } en ${result?.opticaNombre || DEFAULT_SETTINGS.nombreOptica}.`
  )}`;

  const activeStepIndex = result ? getStepIndex(result.estatus) : -1;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between px-4 py-8">
      <div className="w-full max-w-2xl mx-auto space-y-6 my-auto">
        {/* Encabezado y búsqueda */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <BrandLogo
              alt={DEFAULT_SETTINGS.nombreOptica}
              fallbackText={DEFAULT_SETTINGS.nombreOptica}
              className="h-14 w-auto object-contain mb-4"
            />
            <h1 className="font-display text-xl sm:text-2xl font-semibold text-slate-900">
              Consulta el estado de tu pedido
            </h1>
            <p className="mt-1.5 max-w-md text-xs sm:text-sm text-slate-500">
              Ingresa el folio de tu nota de venta o de tu orden de laboratorio para revisar el avance de tus lentes.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={folioInput}
                onChange={(e) => setFolioInput(e.target.value.toUpperCase())}
                placeholder="Ej. COE-1001 o LAB-201"
                aria-label="Número de folio"
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3.5 py-2.5 font-mono text-sm uppercase tracking-wide text-slate-900 placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? 'Consultando...' : 'Consultar pedido'}
            </button>
          </form>

          {errorMsg && (
            <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Resultado encontrado */}
        {!loading && result && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-teal-800">
                    {result.folio}
                  </span>
                  {result.relatedFolio && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Ref. {result.relatedFolio}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{result.clienteIniciales}</span>
                </div>
                <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
                  {result.estatus}
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {result.resumenTrabajo}
                </p>
              </div>

              <div className="text-left sm:text-right text-xs text-slate-500 space-y-1 tabular-nums shrink-0">
                {result.fechaPromesa && (
                  <div className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                    <Calendar className="h-3.5 w-3.5 text-teal-700" />
                    <span>Entrega estimada: {formatShortDate(result.fechaPromesa)}</span>
                  </div>
                )}
                <div className="flex items-center sm:justify-end gap-1.5 text-slate-500">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>Registrado: {formatShortDate(result.fechaCreacion)}</span>
                </div>
              </div>
            </div>

            {/* Línea de progreso */}
            {result.estatus === 'Venta registrada' ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    Venta registrada en mostrador
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Este folio corresponde a una compra directa sin proceso pendiente de tallado en laboratorio.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {LAB_STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const completed = idx < activeStepIndex;
                  const current = idx === activeStepIndex;
                  return (
                    <div
                      key={step.id}
                      className={`flex items-start gap-3.5 rounded-xl border p-3.5 transition-colors ${
                        current
                          ? 'border-teal-200 bg-teal-50/60'
                          : completed
                            ? 'border-slate-200 bg-white'
                            : 'border-slate-100 bg-slate-50/70 opacity-65'
                      }`}
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                          current
                            ? 'bg-teal-700 text-white'
                            : completed
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-500'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {step.title}
                          </span>
                          <span
                            className={`text-xs font-medium ${
                              current
                                ? 'text-teal-800'
                                : completed
                                  ? 'text-emerald-700'
                                  : 'text-slate-400'
                            }`}
                          >
                            {current
                              ? 'Estado actual'
                              : completed
                                ? 'Completado'
                                : 'Pendiente'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Contacto de sucursal */}
            <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2 text-xs text-slate-500">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                <span>{result.opticaDireccion}</span>
              </div>
              <a
                href={whatsappHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Dudas por WhatsApp
              </a>
            </div>
          </div>
        )}

        {/* Folio no encontrado */}
        {!loading && !errorMsg && searchedFolio && !result && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm space-y-3">
            <div className="text-sm font-semibold text-slate-900">
              No encontramos el folio {searchedFolio}
            </div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Verifica que el número esté escrito tal como aparece en tu ticket o nota de venta (por ejemplo{' '}
              <span className="font-mono text-slate-700">COE-1001</span> o{' '}
              <span className="font-mono text-slate-700">LAB-201</span>).
            </p>
            <div className="pt-1">
              <a
                href={whatsappHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                Preguntar por WhatsApp
              </a>
            </div>
          </div>
        )}
        {onBackToStore && (
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver a la página principal de COE Visión Lux</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
