import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Mail,
  MessageCircle,
  Share2,
  X,
} from 'lucide-react';
import {
  LabOrder,
  OpticalSettings,
  Patient,
  PrintFormat,
  SaleNote,
} from '../types/optical';
import {
  buildGmailComposeUrl,
  buildMailtoUrl,
  buildSaleEmailSubject,
  buildSaleShareText,
  buildWhatsAppShareUrl,
  canSharePngFile,
  copyPngBlobToClipboard,
  downloadBlobAsFile,
  renderSaleNotePng,
  sharePngWithNavigator,
} from '../utils/saleShare';

interface SaleShareModalProps {
  sale: SaleNote;
  settings: OpticalSettings;
  patient?: Patient | null;
  linkedLabOrder?: LabOrder | null;
  format: PrintFormat;
  onChangeFormat: (fmt: PrintFormat) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const SaleShareModal: React.FC<SaleShareModalProps> = ({
  sale,
  settings,
  patient,
  linkedLabOrder,
  format,
  onChangeFormat,
  onClose,
  onNotify,
}) => {
  const initialPhone = sale.patientPhone || patient?.telefono || '';
  const initialEmail = sale.patientEmail || patient?.correo || '';

  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState(initialEmail);
  const [messageText, setMessageText] = useState(() =>
    buildSaleShareText(sale, settings, linkedLabOrder)
  );
  const [copiedText, setCopiedText] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);

  const [pngState, setPngState] = useState<{
    loading: boolean;
    dataUrl: string | null;
    blob: Blob | null;
    filename: string;
    error: string | null;
  }>({
    loading: true,
    dataUrl: null,
    blob: null,
    filename: `Nota-${sale.folio}-${format}.png`,
    error: null,
  });

  useEffect(() => {
    setPhone(sale.patientPhone || patient?.telefono || '');
    setEmail(sale.patientEmail || patient?.correo || '');
    setMessageText(buildSaleShareText(sale, settings, linkedLabOrder));
  }, [sale, patient, settings, linkedLabOrder]);

  useEffect(() => {
    let active = true;
    setPngState((prev) => ({ ...prev, loading: true, error: null }));

    renderSaleNotePng(sale, settings, format, linkedLabOrder)
      .then((res) => {
        if (!active) return;
        setPngState({
          loading: false,
          dataUrl: res.dataUrl,
          blob: res.blob,
          filename: res.filename,
          error: null,
        });
      })
      .catch(() => {
        if (!active) return;
        setPngState({
          loading: false,
          dataUrl: null,
          blob: null,
          filename: `Nota-${sale.folio}-${format}.png`,
          error: 'No se pudo generar la imagen PNG en este navegador.',
        });
      });

    return () => {
      active = false;
    };
  }, [sale, settings, format, linkedLabOrder]);

  const emailSubject = useMemo(
    () => buildSaleEmailSubject(sale, settings),
    [sale, settings]
  );

  const whatsappUrl = useMemo(
    () => buildWhatsAppShareUrl(phone, messageText),
    [phone, messageText]
  );

  const mailtoUrl = useMemo(
    () => buildMailtoUrl(email, emailSubject, messageText),
    [email, emailSubject, messageText]
  );

  const gmailUrl = useMemo(
    () => buildGmailComposeUrl(email, emailSubject, messageText),
    [email, emailSubject, messageText]
  );

  const supportsFileShare = useMemo(
    () =>
      pngState.blob !== null &&
      canSharePngFile(pngState.blob, pngState.filename),
    [pngState.blob, pngState.filename]
  );

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(messageText);
      setCopiedText(true);
      onNotify('Texto de la nota copiado al portapapeles');
      window.setTimeout(() => setCopiedText(false), 2000);
    } catch {
      onNotify('No se pudo copiar automáticamente; selecciona el texto manualmente');
    }
  };

  const handleDownloadPng = () => {
    if (!pngState.blob) return;
    downloadBlobAsFile(pngState.blob, pngState.filename);
    onNotify(`Imagen ${pngState.filename} descargada`);
  };

  const handleCopyPng = async () => {
    if (!pngState.blob) return;
    const ok = await copyPngBlobToClipboard(pngState.blob);
    if (ok) {
      setCopiedImage(true);
      onNotify('Imagen PNG copiada (puedes pegarla en WhatsApp o correo)');
      window.setTimeout(() => setCopiedImage(false), 2200);
    } else {
      handleDownloadPng();
    }
  };

  const handleNativeShare = async () => {
    if (!pngState.blob) return;
    await sharePngWithNavigator(
      pngState.blob,
      pngState.filename,
      emailSubject,
      messageText
    );
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        {/* Cabecera */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">
              Enviar Nota de Venta al Cliente
            </h3>
            <p className="text-xs text-slate-500">
              {sale.folio} · {sale.patientName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Cerrar ventana de envío"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Contenido */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Columna izquierda: Contacto, texto y canales */}
            <div className="lg:col-span-6 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="share-phone"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    WhatsApp del cliente
                  </label>
                  <input
                    id="share-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Ej. 221 974 6450"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="share-email"
                    className="mb-1 block text-xs font-medium text-slate-700"
                  >
                    Correo del cliente
                  </label>
                  <input
                    id="share-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="cliente@correo.com"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="share-message"
                    className="text-xs font-medium text-slate-700"
                  >
                    Mensaje con formato para enviar
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedText ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        Texto copiado
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copiar texto
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  id="share-message"
                  rows={11}
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs font-mono leading-relaxed text-slate-800 focus:border-teal-700 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Botones directos por canal */}
              <div className="space-y-2 pt-1">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" />
                    Enviar por WhatsApp
                  </a>
                  <a
                    href={gmailUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
                  >
                    <Mail className="h-4 w-4 shrink-0" />
                    Enviar por Gmail
                  </a>
                </div>
                <a
                  href={mailtoUrl}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                >
                  <Mail className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  Abrir aplicación de correo predeterminada
                </a>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Para adjuntar la imagen, usa <span className="font-medium text-slate-700">Copiar imagen</span> y pégala directamente en el chat de WhatsApp o correo, o descárgala en PNG.
                </p>
              </div>
            </div>

            {/* Columna derecha: Vista previa PNG y descarga */}
            <div className="lg:col-span-6 flex flex-col space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700">
                  Imagen PNG de la nota
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => onChangeFormat('80mm')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      format === '80mm'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ticket 80mm
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeFormat('carta')}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      format === 'carta'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Carta
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-[300px] max-h-[380px] overflow-auto rounded-lg border border-slate-200 bg-slate-100/80 p-4 flex items-start justify-center">
                {pngState.loading ? (
                  <div className="my-auto text-xs text-slate-500">
                    Generando vista previa PNG...
                  </div>
                ) : pngState.error ? (
                  <div className="my-auto text-xs text-red-700">{pngState.error}</div>
                ) : pngState.dataUrl ? (
                  <img
                    src={pngState.dataUrl}
                    alt={`Vista previa PNG ${sale.folio}`}
                    className={`h-auto rounded border border-slate-200 bg-white shadow-xs ${
                      format === '80mm' ? 'max-w-[260px] w-full' : 'w-full'
                    }`}
                  />
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={!pngState.blob}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-teal-700" />
                  Descargar PNG
                </button>
                <button
                  type="button"
                  onClick={handleCopyPng}
                  disabled={!pngState.blob}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedImage ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-700" />
                      Imagen copiada
                    </>
                  ) : (
                    <>
                      <ImageIcon className="h-3.5 w-3.5 text-teal-700" />
                      Copiar imagen
                    </>
                  )}
                </button>
                {supportsFileShare && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    Compartir
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
