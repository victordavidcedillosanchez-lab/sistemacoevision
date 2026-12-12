import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Eye,
  Home,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import heroOpticaImg from '../assets/images/hero_optica_lux_1797102327798.jpg';
import catalogoArmazonesImg from '../assets/images/catalogo_armazones_1797102327300.jpg';
import catalogoMicasImg from '../assets/images/catalogo_micas_1797102327543.jpg';
import examenOptometriaImg from '../assets/images/examen_optometria_1797102328496.jpg';
import { DEFAULT_SETTINGS } from '../data/seedData';
import {
  buildPublicWhatsAppUrl,
  fetchPublicActiveCatalog,
  submitPublicAppointment,
} from '../services/publicStorefront';
import {
  CatalogCategory,
  EyeExamAppointment,
  PublicCatalogItem,
} from '../types/optical';
import { formatShortDate } from '../utils/formatters';
import { BrandLogo } from './BrandLogo';

interface PublicStorefrontViewProps {
  onOpenSystem: () => void;
  onOpenTracking: () => void;
}

type PublicFilter = 'Todos' | CatalogCategory | 'Micas y Tratamientos';

const FILTER_TABS: { id: PublicFilter; label: string }[] = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Armazón', label: 'Armazones' },
  { id: 'Mica', label: 'Micas' },
  { id: 'Tratamiento', label: 'Tratamientos' },
  { id: 'Servicio', label: 'Servicios' },
];

const TIME_SLOTS = [
  '10:00 - 11:00 h',
  '11:00 - 12:00 h',
  '12:00 - 13:00 h',
  '13:00 - 14:00 h',
  '16:00 - 17:00 h',
  '17:00 - 18:00 h',
  '18:00 - 19:00 h',
];

const EXAM_REASONS = [
  'Examen visual completo',
  'Renovación de lentes / graduación',
  'Lentes progresivos o multifocales',
  'Lentes de contacto',
  'Revisión visual infantil',
  'Ajuste o servicio de armazón',
];

function getCategoryImage(category: CatalogCategory): {
  src: string;
  alt: string;
} {
  switch (category) {
    case 'Armazón':
      return {
        src: catalogoArmazonesImg,
        alt: 'Selección de armazones ópticos COE Visión Lux',
      };
    case 'Mica':
    case 'Tratamiento':
      return {
        src: catalogoMicasImg,
        alt: 'Micas oftálmicas y tratamientos antirreflejantes COE Visión Lux',
      };
    case 'Servicio':
      return {
        src: examenOptometriaImg,
        alt: 'Consultorio de optometría y servicios visuales COE Visión Lux',
      };
  }
}

export const PublicStorefrontView: React.FC<PublicStorefrontViewProps> = ({
  onOpenSystem,
  onOpenTracking,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Catálogo activo desde Firestore
  const [catalogItems, setCatalogItems] = useState<PublicCatalogItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<PublicFilter>('Todos');

  // Respaldo por si alguna imagen fallara al cargar
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Formulario de Cita para Examen de la Vista
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [apptNombre, setApptNombre] = useState('');
  const [apptTelefono, setApptTelefono] = useState('');
  const [apptFecha, setApptFecha] = useState(todayIso);
  const [apptHorario, setApptHorario] = useState(TIME_SLOTS[0]);
  const [apptMotivo, setApptMotivo] = useState(EXAM_REASONS[0]);
  const [apptModalidad, setApptModalidad] = useState<'sucursal' | 'domicilio'>('sucursal');
  const [apptDomicilio, setApptDomicilio] = useState('');
  const [apptSnte51, setApptSnte51] = useState(false);
  const [apptNotas, setApptNotas] = useState('');
  const [apptSubmitting, setApptSubmitting] = useState(false);
  const [apptError, setApptError] = useState<string | null>(null);
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<EyeExamAppointment | null>(null);

  useEffect(() => {
    let mounted = true;
    fetchPublicActiveCatalog()
      .then((res) => {
        if (!mounted) return;
        setCatalogItems(res.items);
      })
      .finally(() => {
        if (mounted) setCatalogLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalogItems.filter((item) => {
      const matchesFilter =
        activeFilter === 'Todos'
          ? true
          : activeFilter === 'Micas y Tratamientos'
            ? item.categoria === 'Mica' || item.categoria === 'Tratamiento'
            : item.categoria === activeFilter;

      if (!matchesFilter) return false;
      if (!q) return true;
      return (
        item.nombre.toLowerCase().includes(q) ||
        item.detalle.toLowerCase().includes(q) ||
        item.categoria.toLowerCase().includes(q)
      );
    });
  }, [catalogItems, activeFilter, searchQuery]);

  const scrollToSection = (sectionId: string, filter?: PublicFilter) => {
    if (filter) {
      setActiveFilter(filter);
    }
    setMobileNavOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleMarkImageFailed = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const handleAppointmentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApptError(null);
    setApptSubmitting(true);

    const extraNotes: string[] = [
      apptModalidad === 'domicilio'
        ? 'Modalidad: Consulta a domicilio'
        : 'Modalidad: En sucursal',
    ];
    if (apptModalidad === 'domicilio' && apptDomicilio.trim()) {
      extraNotes.push(`Dirección/Zona: ${apptDomicilio.trim()}`);
    }
    if (apptSnte51) {
      extraNotes.push('Convenio: SNTE Sección 51');
    }
    if (apptNotas.trim()) {
      extraNotes.push(apptNotas.trim());
    }

    try {
      const created = await submitPublicAppointment({
        nombre: apptNombre,
        telefono: apptTelefono,
        fechaPreferida: apptFecha,
        horarioPreferido: apptHorario,
        motivo: apptMotivo,
        notas: extraNotes.join(' · '),
      });
      setConfirmedAppointment(created);
      setApptNombre('');
      setApptTelefono('');
      setApptDomicilio('');
      setApptSnte51(false);
      setApptNotas('');
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        setApptError(
          'Aún falta habilitar la creación pública de citas en Firestore. Puedes enviarnos tu solicitud directo por WhatsApp.'
        );
      } else {
        setApptError(
          error instanceof Error
            ? error.message
            : 'No pudimos registrar tu cita en este momento. Intenta nuevamente o contáctanos por WhatsApp.'
        );
      }
    } finally {
      setApptSubmitting(false);
    }
  };

  const directWhatsAppUrl = buildPublicWhatsAppUrl(
    'Hola COE Visión Lux, me gustaría recibir asesoría sobre armazones, micas, consulta a domicilio o beneficios del convenio SNTE Sección 51.'
  );

  const appointmentWhatsAppFallbackUrl = buildPublicWhatsAppUrl(
    `Hola COE Visión Lux, quiero agendar cita (${
      apptModalidad === 'domicilio' ? 'Consulta a domicilio' : 'En sucursal'
    }) para ${apptMotivo}.${
      apptSnte51 ? ' Cuento con convenio SNTE Sección 51.' : ''
    } Nombre: ${apptNombre || 'Paciente'}, Teléfono: ${
      apptTelefono || 'Por confirmar'
    }, Fecha preferida: ${apptFecha} (${apptHorario}).`
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Encabezado estricto de 3 zonas */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 h-16 sm:h-20 flex items-center justify-between gap-8">
          {/* Zona 1: Logotipo oficial */}
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-md"
          >
            <BrandLogo
              alt="COE Visión Lux"
              fallbackText="COE Visión Lux"
              className="h-10 sm:h-12 w-auto object-contain"
            />
          </a>

          {/* Zona 2: Enlaces de navegación por categoría */}
          <nav
            aria-label="Navegación principal"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection('vitrina', 'Armazón')}
              className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Armazones
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('vitrina', 'Micas y Tratamientos')}
              className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Micas y Tratamientos
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('vitrina', 'Servicio')}
              className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Servicios
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('examen-vista')}
              className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Examen de la Vista
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sucursal-puebla')}
              className="hover:text-teal-800 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sucursal Puebla
            </button>
          </nav>

          {/* Zona 3: Acción primaria única */}
          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href="https://wa.me/522219746450"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Cerrar menú' : 'Abrir menú'}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Menú desplegable móvil */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            <button
              type="button"
              onClick={() => scrollToSection('vitrina', 'Armazón')}
              className="block w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Armazones
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('vitrina', 'Micas y Tratamientos')}
              className="block w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Micas y Tratamientos
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('vitrina', 'Servicio')}
              className="block w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Servicios
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('examen-vista')}
              className="block w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Examen de la Vista
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('sucursal-puebla')}
              className="block w-full text-left rounded-lg px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sucursal Puebla
            </button>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Banner principal (Hero) */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 sm:py-16">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-7 flex flex-col justify-center">
                <p className="text-xs sm:text-sm font-medium text-teal-800">
                  COE Visión Lux · Bosques de Santa Anita, Puebla
                </p>
                <h1
                  className="mt-3 font-display font-semibold tracking-tight text-slate-900 leading-[1.12] max-w-2xl"
                  style={{
                    fontSize: 'clamp(2.1rem, 3.8vw, 3.35rem)',
                    textWrap: 'balance',
                  }}
                >
                  Salud visual clínica y armazones pensados para tu rutina diaria.
                </h1>
                <p className="mt-4 text-base text-slate-600 leading-relaxed max-w-xl">
                  Realizamos valoración optométrica en sucursal y consulta a domicilio en Puebla, adaptación de lentes monofocales y progresivos digitales, y atención con convenio vigente para la Sección 51 del SNTE.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection('examen-vista')}
                    className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-3 text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Calendar className="h-4 w-4 shrink-0" />
                    <span>Agendar examen de la vista</span>
                  </button>
                  <a
                    href={directWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    <MessageCircle className="h-4 w-4 text-teal-700 shrink-0" />
                    <span>Cotizar por WhatsApp</span>
                  </a>
                </div>

                <div className="mt-5 flex items-center gap-4 text-xs text-slate-600">
                  <button
                    type="button"
                    onClick={onOpenTracking}
                    className="inline-flex items-center gap-1.5 font-medium text-teal-800 hover:text-teal-900 hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>Consultar el estado de mi pedido por folio</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="relative h-full min-h-[280px] sm:min-h-[340px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                  {!failedImages.hero ? (
                    <img
                      src={heroOpticaImg}
                      alt="Interior clínico y exhibición de armazones en COE Visión Lux"
                      referrerPolicy="no-referrer"
                      onError={() => handleMarkImageFailed('hero')}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full min-h-[300px] flex-col items-center justify-center bg-slate-100 p-8 text-center">
                      <Eye className="h-10 w-10 text-teal-700 mb-3" />
                      <p className="font-display text-base font-semibold text-slate-900">
                        COE Visión Lux
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Corporativo Óptico Empresarial · Puebla
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Franja inferior de 4 pilares (ancho completo debajo del hero) */}
            <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  01. Sucursal y consulta a domicilio
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Examen visual completo en consultorio o en la comodidad de tu hogar en Puebla previa cita.
                </p>
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  02. Convenio SNTE Sección 51
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Beneficios y facilidades preferenciales para agremiados de la Sección 51 del SNTE y sus familias.
                </p>
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  03. Laboratorio y cotización directa
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Monofocales, alto índice, progresivos digitales y filtro azul con asesoría vía WhatsApp.
                </p>
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-slate-900">
                  04. Seguimiento de pedido
                </div>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Consulta en línea cuando tus lentes pasen de taller a sucursal para entrega.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Vitrina dinámica conectada a Firestore `catalog` (sin precios públicos) */}
        <section id="vitrina" className="py-14 sm:py-18 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8 space-y-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div>
                <p className="text-xs font-medium text-teal-800">
                  Catálogo disponible en sucursal
                </p>
                <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                  Armazones, Micas y Servicios
                </h2>
                <p className="mt-1.5 text-sm text-slate-600 max-w-2xl">
                  Explora nuestras opciones vigentes y solicita tu cotización personalizada con tu graduación directamente por WhatsApp.
                </p>
              </div>

              {/* Buscador */}
              <div className="relative w-full lg:w-80 shrink-0">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar modelo, mica o tratamiento..."
                  aria-label="Buscar en el catálogo"
                  className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                />
              </div>
            </div>

            {/* Filtros interactivos por categoría */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div
                role="tablist"
                aria-label="Filtrar catálogo por categoría"
                className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
              >
                {FILTER_TABS.map((tab) => {
                  const isActive = activeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
                {activeFilter === 'Micas y Tratamientos' && (
                  <button
                    type="button"
                    onClick={() => setActiveFilter('Micas y Tratamientos')}
                    className="rounded-md bg-white px-3.5 py-1.5 text-xs font-medium text-teal-800 shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Micas y Tratamientos
                  </button>
                )}
              </div>

              <span className="text-xs text-slate-500 tabular-nums">
                {catalogLoading
                  ? 'Cargando catálogo...'
                  : `${filteredItems.length} opcion${filteredItems.length === 1 ? '' : 'es'} disponible${filteredItems.length === 1 ? '' : 's'}`}
              </span>
            </div>

            {/* Cuadrícula de productos */}
            {catalogLoading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 bg-white overflow-hidden animate-pulse"
                  >
                    <div className="aspect-[4/3] bg-slate-200/70" />
                    <div className="p-5 space-y-3">
                      <div className="h-3 w-20 bg-slate-200 rounded" />
                      <div className="h-5 w-3/4 bg-slate-200 rounded" />
                      <div className="h-3.5 w-full bg-slate-100 rounded" />
                      <div className="h-9 w-full bg-slate-200 rounded-lg mt-4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <p className="font-display text-base font-semibold text-slate-900">
                  No encontramos coincidencias para tu búsqueda
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Prueba con otro término o restablece los filtros para ver todo nuestro catálogo disponible.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilter('Todos');
                  }}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 cursor-pointer"
                >
                  Ver todo el catálogo
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredItems.map((item) => {
                  const media = getCategoryImage(item.categoria);
                  const imageKey = `cat-${item.categoria}`;
                  const quoteHref = buildPublicWhatsAppUrl(
                    `Hola COE Visión Lux, me interesa cotizar (${item.categoria}): ${item.nombre}${
                      item.detalle ? ` — ${item.detalle}` : ''
                    }.`
                  );

                  return (
                    <article
                      key={item.id}
                      className="group flex flex-col rounded-xl border border-slate-200 bg-white overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-100">
                        {!failedImages[imageKey] ? (
                          <img
                            src={media.src}
                            alt={`${item.nombre} — ${media.alt}`}
                            referrerPolicy="no-referrer"
                            onError={() => handleMarkImageFailed(imageKey)}
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-center bg-slate-100 p-6 text-center">
                            <Eye className="h-8 w-8 text-teal-700 mb-2" />
                            <span className="text-xs font-medium text-slate-600">
                              {item.categoria}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-1 flex-col p-5">
                        <div className="text-xs font-medium text-teal-800">
                          {item.categoria}
                        </div>
                        <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                          {item.nombre}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed flex-1">
                          {item.detalle || 'Disponible en sucursal bajo asesoría optométrica.'}
                        </p>

                        <div className="mt-5 pt-4 border-t border-slate-100">
                          <a
                            href={quoteHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-teal-800 transition-colors whitespace-nowrap"
                          >
                            <MessageCircle className="h-4 w-4 shrink-0" />
                            <span>Cotizar por WhatsApp</span>
                          </a>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* Formulario de Cita para Examen de la Vista */}
        <section
          id="examen-vista"
          className="bg-white border-y border-slate-200 py-14 sm:py-18 scroll-mt-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              <div className="lg:col-span-5 flex flex-col justify-between gap-6">
                <div>
                  <p className="text-xs font-medium text-teal-800">
                    Valoración optométrica en Puebla
                  </p>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
                    Agenda tu Examen de la Vista
                  </h2>
                  <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                    Reserva tu horario en sucursal o solicita consulta a domicilio en Puebla. Si perteneces a la Sección 51 del SNTE, indícalo en tu solicitud para aplicar los beneficios del convenio vigente.
                  </p>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 aspect-[4/3]">
                  {!failedImages.exam ? (
                    <img
                      src={examenOptometriaImg}
                      alt="Consultorio de examen visual en COE Visión Lux"
                      referrerPolicy="no-referrer"
                      onError={() => handleMarkImageFailed('exam')}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
                      <Eye className="h-8 w-8 text-teal-700 mb-2" />
                      <p className="text-xs text-slate-600">
                        Consultorio de Optometría · COE Visión Lux
                      </p>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      ¿Ya realizaste tu pedido?
                    </div>
                    <p className="text-xs text-slate-600">
                      Consulta el avance de tu orden con tu número de folio.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenTracking}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Search className="h-3.5 w-3.5 text-teal-700" />
                    <span>Rastrear pedido</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7">
                <div className="h-full rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 flex flex-col justify-center">
                  {confirmedAppointment ? (
                    <div className="bg-white rounded-xl border border-slate-200 p-6 sm:p-8 space-y-5">
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                          <CheckCircle2 className="h-5 w-5" />
                        </div>
                        <div>
                          <h3 className="font-display text-lg font-semibold text-slate-900">
                            Solicitud de cita registrada
                          </h3>
                          <p className="mt-1 text-xs sm:text-sm text-slate-600">
                            Nuestro equipo en COE Visión Lux confirmó tu registro y te contactará para confirmar disponibilidad en el horario elegido.
                          </p>
                        </div>
                      </div>

                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500">Paciente</span>
                          <div className="font-semibold text-slate-900 mt-0.5">
                            {confirmedAppointment.nombre}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Teléfono</span>
                          <div className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                            {confirmedAppointment.telefono}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Fecha preferida</span>
                          <div className="font-medium text-slate-900 tabular-nums mt-0.5">
                            {formatShortDate(confirmedAppointment.fechaPreferida)}
                          </div>
                        </div>
                        <div>
                          <span className="text-slate-500">Horario preferido</span>
                          <div className="font-mono font-medium text-slate-900 tabular-nums mt-0.5">
                            {confirmedAppointment.horarioPreferido}
                          </div>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-slate-500">Motivo</span>
                          <div className="font-medium text-slate-900 mt-0.5">
                            {confirmedAppointment.motivo}
                          </div>
                        </div>
                        {confirmedAppointment.notas && (
                          <div className="sm:col-span-2">
                            <span className="text-slate-500">Detalles de atención</span>
                            <div className="font-medium text-slate-800 mt-0.5">
                              {confirmedAppointment.notas}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <a
                          href={buildPublicWhatsAppUrl(
                            `Hola COE Visión Lux, acabo de agendar una solicitud de cita en la web.\nNombre: ${confirmedAppointment.nombre}\nTeléfono: ${confirmedAppointment.telefono}\nFecha: ${confirmedAppointment.fechaPreferida}\nHorario: ${confirmedAppointment.horarioPreferido}\nMotivo: ${confirmedAppointment.motivo}${
                              confirmedAppointment.notas ? `\n${confirmedAppointment.notas}` : ''
                            }`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-xs sm:text-sm font-medium text-white hover:bg-teal-800 whitespace-nowrap"
                        >
                          <MessageCircle className="h-4 w-4" />
                          <span>Confirmar por WhatsApp</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => setConfirmedAppointment(null)}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                        >
                          Agendar otra cita
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleAppointmentSubmit} className="space-y-4">
                      <div>
                        <h3 className="font-display text-lg font-semibold text-slate-900">
                          Datos para tu cita
                        </h3>
                        <p className="text-xs text-slate-500">
                          Atención en sucursal o a domicilio en Puebla · Convenio SNTE Sección 51 disponible.
                        </p>
                      </div>

                      {apptError && (
                        <div className="rounded-lg border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 space-y-2">
                          <div className="flex items-start gap-2">
                            <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                            <span>{apptError}</span>
                          </div>
                          <div>
                            <a
                              href={appointmentWhatsAppFallbackUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-semibold text-red-900 underline underline-offset-2"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              Enviar cita por WhatsApp
                            </a>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="cita-nombre"
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            Nombre completo *
                          </label>
                          <input
                            id="cita-nombre"
                            type="text"
                            required
                            value={apptNombre}
                            onChange={(e) => setApptNombre(e.target.value)}
                            placeholder="Ej. Ana Laura Morales"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="cita-telefono"
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            Teléfono o WhatsApp *
                          </label>
                          <input
                            id="cita-telefono"
                            type="tel"
                            required
                            value={apptTelefono}
                            onChange={(e) => setApptTelefono(e.target.value)}
                            placeholder="222 000 0000"
                            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="cita-fecha"
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            Fecha preferida *
                          </label>
                          <input
                            id="cita-fecha"
                            type="date"
                            required
                            min={todayIso}
                            value={apptFecha}
                            onChange={(e) => setApptFecha(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="cita-horario"
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            Horario preferido *
                          </label>
                          <select
                            id="cita-horario"
                            value={apptHorario}
                            onChange={(e) => setApptHorario(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          >
                            {TIME_SLOTS.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="cita-motivo"
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            Motivo de la consulta *
                          </label>
                          <select
                            id="cita-motivo"
                            value={apptMotivo}
                            onChange={(e) => setApptMotivo(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          >
                            {EXAM_REASONS.map((reason) => (
                              <option key={reason} value={reason}>
                                {reason}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <span className="mb-1.5 block text-xs font-medium text-slate-700">
                            Modalidad de atención *
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <button
                              type="button"
                              onClick={() => setApptModalidad('sucursal')}
                              className={`rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                                apptModalidad === 'sucursal'
                                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              En sucursal (Bosques de Santa Anita)
                            </button>
                            <button
                              type="button"
                              onClick={() => setApptModalidad('domicilio')}
                              className={`rounded-lg border px-3.5 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                                apptModalidad === 'domicilio'
                                  ? 'border-teal-700 bg-teal-50 text-teal-900'
                                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              Consulta a domicilio (Puebla)
                            </button>
                          </div>
                        </div>

                        {apptModalidad === 'domicilio' && (
                          <div className="sm:col-span-2">
                            <label
                              htmlFor="cita-domicilio"
                              className="mb-1 block text-xs font-medium text-slate-700"
                            >
                              Colonia o dirección en Puebla para consulta a domicilio *
                            </label>
                            <input
                              id="cita-domicilio"
                              type="text"
                              required
                              value={apptDomicilio}
                              onChange={(e) => setApptDomicilio(e.target.value)}
                              placeholder="Calle, número y colonia en Puebla o zona metropolitana"
                              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                            />
                          </div>
                        )}

                        <div className="sm:col-span-2">
                          <label className="flex items-center gap-2.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-700 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={apptSnte51}
                              onChange={(e) => setApptSnte51(e.target.checked)}
                              className="h-4 w-4 rounded border-slate-300 text-teal-700 accent-teal-700"
                            />
                            <span>
                              Cuento con <span className="font-semibold text-slate-900">convenio SNTE Sección 51</span> (agremiado o familiar)
                            </span>
                          </label>
                        </div>

                        <div className="sm:col-span-2">
                          <label
                            htmlFor="cita-notas"
                            className="mb-1 block text-xs font-medium text-slate-700"
                          >
                            Notas o molestias visuales (opcional)
                          </label>
                          <textarea
                            id="cita-notas"
                            rows={2}
                            value={apptNotas}
                            onChange={(e) => setApptNotas(e.target.value)}
                            placeholder="Ej. Visión borrosa de lejos, uso de computadora, renovación anual..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/15"
                          />
                        </div>
                      </div>

                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="submit"
                          disabled={apptSubmitting}
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <Calendar className="h-4 w-4" />
                          <span>
                            {apptSubmitting ? 'Registrando cita...' : 'Solicitar cita'}
                          </span>
                        </button>
                        <a
                          href={directWhatsAppUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-medium text-slate-600 hover:text-teal-800 underline underline-offset-4 whitespace-nowrap"
                        >
                          O agendar directo por WhatsApp
                        </a>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sucursal Puebla, Convenio SNTE Sección 51 y Consulta a Domicilio */}
        <section id="sucursal-puebla" className="py-12 sm:py-16 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-8">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-teal-800">
                    <MapPin className="h-4 w-4 shrink-0" />
                    <span>Sucursal Puebla</span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                    Visítanos en Bosques de Santa Anita
                  </h3>
                  <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                    {DEFAULT_SETTINGS.direccion}
                  </p>
                </div>

                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Clock className="h-4 w-4 shrink-0 text-teal-700" />
                    <span>Horario de atención</span>
                  </div>
                  <div className="mt-2 space-y-1 text-sm text-slate-600 tabular-nums">
                    <p>Lunes a Viernes: 10:00 – 19:00 h</p>
                    <p>Sábados: 10:00 – 15:00 h</p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                      <Phone className="h-4 w-4 shrink-0 text-teal-700" />
                      <span>Teléfono y WhatsApp</span>
                    </div>
                    <a
                      href="tel:2219746450"
                      className="mt-2 block font-mono text-lg font-semibold text-slate-900 tabular-nums hover:text-teal-800"
                    >
                      221 974 6450
                    </a>
                  </div>
                  <div>
                    <a
                      href="https://wa.me/522219746450"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4" />
                      <span>Escribir por WhatsApp</span>
                    </a>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                    <ShieldCheck className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-900">
                      Convenio vigente con la Sección 51 del SNTE
                    </h4>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      Contamos con convenio institucional para agremiados de la Sección 51 del SNTE y sus familiares directos, ofreciendo condiciones preferenciales en examen visual, armazones y micas oftálmicas.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-teal-200 bg-teal-50 text-teal-700">
                    <Home className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-display text-sm font-semibold text-slate-900">
                      Servicio de consulta a domicilio
                    </h4>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                      Llevamos valoración optométrica clínica y muestrario de armazones directamente a tu hogar o centro escolar/laboral en Puebla, ideal para familias, adultos mayores o grupos.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Pie de página limpio */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <BrandLogo
              alt="COE Visión Lux"
              fallbackText="COE Visión Lux"
              className="h-10 w-auto object-contain"
            />
            <div className="text-xs text-slate-500 space-y-0.5">
              <p className="font-medium text-slate-700">
                COE Visión Lux · Corporativo Óptico Empresarial
              </p>
              <p>
                Calle 104 A Oriente No. 44, Col. Bosques de Santa Anita, C.P. 72227, Puebla, Pue. · Tel. 221 974 6450
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <button
              type="button"
              onClick={onOpenTracking}
              className="font-medium text-slate-600 hover:text-teal-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              Rastrear pedido
            </button>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <a
              href="https://wa.me/522219746450"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-slate-600 hover:text-teal-800 transition-colors whitespace-nowrap"
            >
              WhatsApp 221 974 6450
            </a>
            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>
            <button
              type="button"
              onClick={onOpenSystem}
              className="inline-flex items-center gap-1 font-medium text-slate-400 hover:text-slate-700 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Lock className="h-3 w-3" />
              <span>Acceso Óptica</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
