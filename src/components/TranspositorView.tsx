import React, { useMemo, useState } from 'react';
import {
  RefreshCw,
  Copy,
  Printer,
  AlertTriangle,
  Eye,
  Compass,
  SlidersHorizontal,
  ArrowLeftRight,
  RotateCcw,
} from 'lucide-react';
import { OpticalSettings, Patient } from '../types/optical';
import {
  classifyRefractiveError,
  computeCrossedCylinders,
  computePrenticePrism,
  computeSphericalEquivalent,
  computeToricBaseCurve,
  computeVertexCompensation,
  formatDiopter,
  formatDiopterShort,
  normalizeAxis,
  round2,
  roundQuarter,
  transposeSpherocylinder,
} from '../utils/opticsMath';
import { OpticalCross } from './OpticalCross';
import { BrandLogo } from './BrandLogo';
import { formatShortDate, todayISO } from '../utils/formatters';

interface EyeState {
  sphere: number;
  cylinder: number;
  axis: number;
  add: number;
}

interface TranspositorViewProps {
  patients: Patient[];
  settings: OpticalSettings;
  onNotify: (msg: string) => void;
}

const DEFAULT_OD: EyeState = {
  sphere: -2.25,
  cylinder: 1.5,
  axis: 85,
  add: 1.5,
};

const DEFAULT_OI: EyeState = {
  sphere: -1.75,
  cylinder: -1.25,
  axis: 170,
  add: 1.5,
};

function parseRxNum(raw: string, fallback = 0): number {
  const cleaned = raw.replace(/[^0-9+\-.]/g, '');
  const val = Number(cleaned);
  return Number.isFinite(val) ? val : fallback;
}

export const TranspositorView: React.FC<TranspositorViewProps> = ({
  patients,
  settings,
  onNotify,
}) => {
  const [mode, setMode] = useState<'individual' | 'binocular'>('binocular');
  const [activeEye, setActiveEye] = useState<'OD' | 'OI'>('OD');

  const [od, setOd] = useState<EyeState>(DEFAULT_OD);
  const [oi, setOi] = useState<EyeState>(DEFAULT_OI);
  const [dp, setDp] = useState('62 mm');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState(
    'Se recomienda lente con tratamiento antirreflejante multicapa.'
  );

  // Parámetros de herramientas clínicas
  const [vertexMm, setVertexMm] = useState(12);
  const [baseCurve, setBaseCurve] = useState(6.0);
  const [toricDesign, setToricDesign] = useState<'posterior' | 'anterior'>('posterior');
  const [decH, setDecH] = useState(3);
  const [dirH, setDirH] = useState<'Nasal' | 'Temporal'>('Nasal');
  const [decV, setDecV] = useState(1.5);
  const [dirV, setDirV] = useState<'Superior' | 'Inferior'>('Inferior');

  const currentEyeState = activeEye === 'OD' ? od : oi;
  const setCurrentEyeState = (updater: (prev: EyeState) => EyeState) => {
    if (activeEye === 'OD') {
      setOd(updater);
    } else {
      setOi(updater);
    }
  };

  // Cálculos ópticos del ojo activo
  const transOd = useMemo(
    () => transposeSpherocylinder(od.sphere, od.cylinder, od.axis),
    [od]
  );
  const transOi = useMemo(
    () => transposeSpherocylinder(oi.sphere, oi.cylinder, oi.axis),
    [oi]
  );
  const activeTrans = activeEye === 'OD' ? transOd : transOi;

  const sphericalEq = useMemo(
    () => computeSphericalEquivalent(currentEyeState.sphere, currentEyeState.cylinder),
    [currentEyeState]
  );

  const refractiveClass = useMemo(
    () => classifyRefractiveError(currentEyeState.sphere, currentEyeState.cylinder),
    [currentEyeState]
  );

  const crossedCyl = useMemo(
    () =>
      computeCrossedCylinders(
        currentEyeState.sphere,
        currentEyeState.cylinder,
        currentEyeState.axis
      ),
    [currentEyeState]
  );

  const vertexResult = useMemo(
    () =>
      computeVertexCompensation(
        currentEyeState.sphere,
        currentEyeState.cylinder,
        currentEyeState.axis,
        vertexMm
      ),
    [currentEyeState, vertexMm]
  );

  const toricResult = useMemo(
    () =>
      computeToricBaseCurve(
        currentEyeState.sphere,
        currentEyeState.cylinder,
        currentEyeState.axis,
        baseCurve,
        toricDesign
      ),
    [currentEyeState, baseCurve, toricDesign]
  );

  const prenticeResult = useMemo(
    () =>
      computePrenticePrism(
        currentEyeState.sphere,
        currentEyeState.cylinder,
        currentEyeState.axis,
        decH,
        dirH,
        decV,
        dirV
      ),
    [currentEyeState, decH, dirH, decV, dirV]
  );

  // Visión de cerca (Add) para ambos ojos en formato estándar de laboratorio (-)
  const nearOd = useMemo(() => {
    if (od.add <= 0) return null;
    const neg = transOd.negativeForm;
    return {
      sphere: round2(neg.sphere + od.add),
      cylinder: neg.cylinder,
      axis: neg.axis,
    };
  }, [od.add, transOd]);

  const nearOi = useMemo(() => {
    if (oi.add <= 0) return null;
    const neg = transOi.negativeForm;
    return {
      sphere: round2(neg.sphere + oi.add),
      cylinder: neg.cylinder,
      axis: neg.axis,
    };
  }, [oi.add, transOi]);

  const handleLoadFromPatient = (patientId: string) => {
    setSelectedPatientId(patientId);
    if (!patientId) return;
    const p = patients.find((item) => item.id === patientId);
    const latest = p?.recetas[0];
    if (!latest) {
      onNotify(`${p?.nombre ?? 'Paciente'} no tiene recetas registradas aún`);
      return;
    }
    setOd({
      sphere: parseRxNum(latest.od.esfera, 0),
      cylinder: parseRxNum(latest.od.cilindro, 0),
      axis: normalizeAxis(parseRxNum(latest.od.eje, 180)),
      add: Math.max(0, parseRxNum(latest.od.add, 0)),
    });
    setOi({
      sphere: parseRxNum(latest.oi.esfera, 0),
      cylinder: parseRxNum(latest.oi.cilindro, 0),
      axis: normalizeAxis(parseRxNum(latest.oi.eje, 180)),
      add: Math.max(0, parseRxNum(latest.oi.add, 0)),
    });
    if (latest.dp) setDp(latest.dp);
    if (latest.observaciones) setClinicalNotes(latest.observaciones);
    onNotify(`Receta de ${p?.nombre} cargada en el transpositor`);
  };

  const adjustSphere = (delta: number) => {
    setCurrentEyeState((prev) => ({
      ...prev,
      sphere: roundQuarter(prev.sphere + delta),
    }));
  };

  const adjustCylinder = (delta: number) => {
    setCurrentEyeState((prev) => ({
      ...prev,
      cylinder: roundQuarter(prev.cylinder + delta),
    }));
  };

  const flipSphereSign = () => {
    setCurrentEyeState((prev) => ({
      ...prev,
      sphere: round2(-prev.sphere),
    }));
  };

  const flipCylinderSign = () => {
    setCurrentEyeState((prev) => ({
      ...prev,
      cylinder: round2(-prev.cylinder),
    }));
  };

  const transposeActiveEyeInPlace = () => {
    setCurrentEyeState((prev) => {
      const t = transposeSpherocylinder(prev.sphere, prev.cylinder, prev.axis).transposed;
      return {
        ...prev,
        sphere: t.sphere,
        cylinder: t.cylinder,
        axis: t.axis,
      };
    });
  };

  const adjustAxis = (delta: number) => {
    setCurrentEyeState((prev) => ({
      ...prev,
      axis: normalizeAxis(prev.axis + delta),
    }));
  };

  const handleResetValues = () => {
    setOd(DEFAULT_OD);
    setOi(DEFAULT_OI);
    setDp('62 mm');
    setVertexMm(12);
    setBaseCurve(6.0);
    setDecH(3);
    setDecV(1.5);
    onNotify('Valores restablecidos');
  };

  const formatRxLine = (rx: { sphere: number; cylinder: number; axis: number }) =>
    `${formatDiopterShort(rx.sphere)}  ${formatDiopterShort(rx.cylinder)}  × ${rx.axis}°`;

  const selectedPatientObj = patients.find((p) => p.id === selectedPatientId);

  const handleCopyPrescription = async () => {
    const lines = [
      `${settings.nombreOptica} — Receta Optométrica`,
      `Fecha: ${formatShortDate(todayISO())}`,
      selectedPatientObj ? `Paciente: ${selectedPatientObj.nombre}` : null,
      '',
      'GRADUACIÓN ESTÁNDAR DE LABORATORIO (Cilindro -):',
      `OD: ${formatRxLine(transOd.negativeForm)}${od.add > 0 ? `  | Add +${od.add.toFixed(2)}` : ''}`,
      `OI: ${formatRxLine(transOi.negativeForm)}${oi.add > 0 ? `  | Add +${oi.add.toFixed(2)}` : ''}`,
      '',
      'EQUIVALENTE EN FORÓPTERO (Cilindro +):',
      `OD: ${formatRxLine(transOd.positiveForm)}`,
      `OI: ${formatRxLine(transOi.positiveForm)}`,
      '',
      nearOd || nearOi ? 'VISIÓN DE CERCA (Lectura):' : null,
      nearOd ? `OD Cerca: ${formatRxLine(nearOd)}` : null,
      nearOi ? `OI Cerca: ${formatRxLine(nearOi)}` : null,
      `DP: ${dp}`,
      clinicalNotes ? `Notas clínicas: ${clinicalNotes}` : null,
    ].filter((l): l is string => l !== null);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      onNotify('Receta formateada copiada al portapapeles');
    } catch {
      onNotify('No se pudo copiar automáticamente; usa el botón Imprimir');
    }
  };

  const handlePrintPrescription = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Encabezado (oculto al imprimir) */}
      <div className="no-print flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Transpositor Óptico Clínico
          </h2>
          <p className="text-sm text-slate-500">
            Transposición esferocilíndrica en tiempo real, cruz óptica TABO, distometría y óptica de taller.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('individual')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'individual'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Ojo Individual
            </button>
            <button
              type="button"
              onClick={() => setMode('binocular')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'binocular'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Modo Binocular (OD + OI)
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetValues}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reiniciar
          </button>
        </div>
      </div>

      {/* Selector rápido de paciente y ojo activo (oculto al imprimir) */}
      <div className="no-print flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-600">Ojo en análisis:</span>
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['OD', 'OI'] as const).map((eye) => (
              <button
                key={eye}
                type="button"
                onClick={() => setActiveEye(eye)}
                className={`rounded-md px-3.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  activeEye === eye
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {eye === 'OD' ? 'OD (Derecho)' : 'OI (Izquierdo)'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 sm:w-80">
          <label htmlFor="transp-patient" className="text-xs text-slate-500 shrink-0">
            Cargar paciente:
          </label>
          <select
            id="transp-patient"
            value={selectedPatientId}
            onChange={(e) => handleLoadFromPatient(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
          >
            <option value="">Entrada libre / manual</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} ({p.recetas.length} Rx)
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Bloque principal: Controles + Resultados de Transposición + Cruz Óptica */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Columna izquierda: Controles Dióptricos y Transposición Bidireccional */}
        <div className="lg:col-span-7 space-y-5">
          {/* Panel de captura con steppers */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {activeEye === 'OD' ? 'Ojo Derecho (OD)' : 'Ojo Izquierdo (OI)'} — Controles Dióptricos
                </h3>
                <p className="text-xs text-slate-500">
                  Ajusta en pasos clínicos de 0.25 D o 1.00 D e invierte signos en tiempo real.
                </p>
              </div>
              <button
                type="button"
                onClick={transposeActiveEyeInPlace}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Transponer signo ({currentEyeState.cylinder >= 0 ? '+ → -' : '- → +'})
              </button>
            </div>

            {/* Esfera */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Esfera (ESF)
                </label>
                <button
                  type="button"
                  onClick={flipSphereSign}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Invertir signo (±)
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[-1, -0.25].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => adjustSphere(step)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {step.toFixed(2)}
                  </button>
                ))}
                <input
                  type="number"
                  step="0.25"
                  value={currentEyeState.sphere}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      setCurrentEyeState((prev) => ({ ...prev, sphere: v }));
                    }
                  }}
                  className="w-28 flex-1 min-w-[100px] rounded-lg border border-slate-200 px-3 py-2 text-center font-mono text-base font-bold tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {[0.25, 1].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => adjustSphere(step)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    +{step.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>

            {/* Cilindro */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Cilindro (CIL){' '}
                  <span className="font-normal text-slate-500">
                    · {currentEyeState.cylinder >= 0 ? 'Notación Foróptero (+)' : 'Notación Laboratorio (-)'}
                  </span>
                </label>
                <button
                  type="button"
                  onClick={flipCylinderSign}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeftRight className="h-3 w-3" />
                  Solo signo (±)
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[-1, -0.25].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => adjustCylinder(step)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {step.toFixed(2)}
                  </button>
                ))}
                <input
                  type="number"
                  step="0.25"
                  value={currentEyeState.cylinder}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      setCurrentEyeState((prev) => ({ ...prev, cylinder: v }));
                    }
                  }}
                  className="w-28 flex-1 min-w-[100px] rounded-lg border border-slate-200 px-3 py-2 text-center font-mono text-base font-bold tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {[0.25, 1].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => adjustCylinder(step)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    +{step.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>

            {/* Eje */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Eje (1° a 180° TABO)
                </label>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  Contra-eje: {activeTrans.counterAxis}°
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[-5, -1].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => adjustAxis(step)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    {step}°
                  </button>
                ))}
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={currentEyeState.axis}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v)) {
                      setCurrentEyeState((prev) => ({
                        ...prev,
                        axis: normalizeAxis(v),
                      }));
                    }
                  }}
                  className="w-24 flex-1 min-w-[90px] rounded-lg border border-slate-200 px-3 py-2 text-center font-mono text-base font-bold tabular-nums text-slate-900 focus:border-teal-700 focus:outline-none"
                />
                {[1, 5].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => adjustAxis(step)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                  >
                    +{step}°
                  </button>
                ))}
              </div>
              <input
                type="range"
                min={1}
                max={180}
                value={currentEyeState.axis}
                onChange={(e) =>
                  setCurrentEyeState((prev) => ({
                    ...prev,
                    axis: normalizeAxis(Number(e.target.value)),
                  }))
                }
                aria-label="Deslizador de eje en grados"
                className="w-full accent-teal-700 cursor-pointer"
              />
            </div>

            {/* Resultado Comparativo Bidireccional */}
            <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-medium text-slate-500">
                  Cilindro Positivo (+) · Foróptero
                </div>
                <div className="mt-1.5 font-mono text-lg font-bold text-slate-900 tabular-nums">
                  {formatRxLine(activeTrans.positiveForm)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  Esf {formatDiopterShort(activeTrans.positiveForm.sphere)} · Cil{' '}
                  {formatDiopterShort(activeTrans.positiveForm.cylinder)} · Eje{' '}
                  {activeTrans.positiveForm.axis}°
                </div>
              </div>

              <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-4">
                <div className="text-xs font-medium text-teal-800">
                  Cilindro Negativo (-) · Laboratorio / Tallado
                </div>
                <div className="mt-1.5 font-mono text-lg font-bold text-teal-950 tabular-nums">
                  {formatRxLine(activeTrans.negativeForm)}
                </div>
                <div className="mt-1 text-[11px] text-teal-800">
                  Esf {formatDiopterShort(activeTrans.negativeForm.sphere)} · Cil{' '}
                  {formatDiopterShort(activeTrans.negativeForm.cylinder)} · Eje{' '}
                  {activeTrans.negativeForm.axis}°
                </div>
              </div>
            </div>
          </div>

          {/* Equivalente Esférico & Cilindros Cruzados */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Equivalente Esférico (EE)
                </h4>
                <span className="font-mono text-xs text-slate-400">Esf + Cil/2</span>
              </div>
              <div className="font-mono text-2xl font-bold text-teal-800 tabular-nums">
                {formatDiopter(sphericalEq)}
              </div>
              <div className="border-t border-slate-100 pt-2.5">
                <div className="text-xs font-semibold text-slate-800">
                  {refractiveClass.label}
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  {refractiveClass.detail}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-slate-900">
                  Notación de Cilindros Cruzados
                </h4>
                <Compass className="h-4 w-4 text-slate-400" />
              </div>
              <p className="text-xs text-slate-500">
                Desglose en dos cilindros puros perpendiculares:
              </p>
              <div className="space-y-1.5 pt-1 font-mono text-xs tabular-nums">
                <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="font-semibold text-slate-900">
                    {formatDiopterShort(crossedCyl.cyl1.power)} D cil × {crossedCyl.cyl1.axis}°
                  </span>
                  <span className="font-sans text-[11px] text-slate-500">
                    Actúa en {crossedCyl.cyl1.actsAtMeridian}°
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                  <span className="font-semibold text-slate-900">
                    {formatDiopterShort(crossedCyl.cyl2.power)} D cil × {crossedCyl.cyl2.axis}°
                  </span>
                  <span className="font-sans text-[11px] text-slate-500">
                    Actúa en {crossedCyl.cyl2.actsAtMeridian}°
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Columna derecha: Cruz Óptica Dióptrica Interactiva */}
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Cruz Óptica Dióptrica
              </h3>
              <p className="text-xs text-slate-500">
                Potencias en meridianos ortogonales ({activeEye})
              </p>
            </div>
            <Eye className="h-4 w-4 text-teal-700" />
          </div>

          <OpticalCross
            sphere={currentEyeState.sphere}
            cylinder={currentEyeState.cylinder}
            axis={currentEyeState.axis}
            eyeLabel={activeEye}
            onChangeAxis={(newAxis) =>
              setCurrentEyeState((prev) => ({ ...prev, axis: newAxis }))
            }
          />
        </div>
      </div>

      {/* Herramientas Clínicas Avanzadas (Distometría, Curva Base Tórica, Ley de Prentice) */}
      <div className="no-print grid grid-cols-1 gap-6 lg:grid-cols-3 items-stretch">
        {/* 1. Distometría / Compensación al Vértice */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Distometría (Lente de Contacto)
              </h4>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                d = {vertexMm} mm
              </span>
            </div>

            {vertexResult.needsAlert && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                <span>
                  Alerta clínica: potencia ≥ ±4.00 D requiere compensación al vértice obligatoria.
                </span>
              </div>
            )}

            <div>
              <div className="mb-1 flex justify-between text-xs text-slate-600">
                <span>Distancia al vértice (mm)</span>
                <span className="font-mono font-semibold text-slate-900">{vertexMm} mm</span>
              </div>
              <input
                type="range"
                min={8}
                max={18}
                step={1}
                value={vertexMm}
                onChange={(e) => setVertexMm(Number(e.target.value))}
                className="w-full accent-teal-700 cursor-pointer"
              />
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <div className="text-slate-500">Rx Lente de Contacto (pasos 0.25 D)</div>
                <div className="mt-0.5 font-mono text-base font-bold text-teal-900 tabular-nums">
                  {formatRxLine(vertexResult.clinicalRx)}
                </div>
              </div>
              <div className="border-t border-slate-200 pt-2 flex justify-between text-[11px] text-slate-600 font-mono tabular-nums">
                <span>Exacto:</span>
                <span>{formatRxLine(vertexResult.exactRx)}</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 tabular-nums">
            Meridianos compensados: {formatDiopterShort(vertexResult.meridian1Contact)} D /{' '}
            {formatDiopterShort(vertexResult.meridian2Contact)} D
          </div>
        </div>

        {/* 2. Transposición Tórica & Curva Base */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Transposición Tórica y Curva Base
              </h4>
              <SlidersHorizontal className="h-4 w-4 text-slate-400" />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Curva Base (D)
                </label>
                <select
                  value={baseCurve}
                  onChange={(e) => setBaseCurve(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                >
                  {[2, 4, 5, 6, 7, 8, 9, 10].map((cb) => (
                    <option key={cb} value={cb}>
                      +{cb.toFixed(2)} D
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-600">
                  Diseño de tallado
                </label>
                <select
                  value={toricDesign}
                  onChange={(e) =>
                    setToricDesign(e.target.value as 'posterior' | 'anterior')
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                >
                  <option value="posterior">Cara posterior tórica</option>
                  <option value="anterior">Cara anterior tórica</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <span className="text-slate-500">Curva anterior (F₁):</span>
                <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                  {toricResult.anteriorSpec}
                </div>
              </div>
              <div className="border-t border-slate-200 pt-2">
                <span className="text-slate-500">Curva posterior (F₂):</span>
                <div className="mt-0.5 font-mono font-semibold text-teal-900 tabular-nums">
                  {toricResult.posteriorSpec}
                </div>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500">
            Referencia de taller para verificación con esferómetro / reloj de lentes.
          </div>
        </div>

        {/* 3. Ley de Prentice (Prisma Inducido) */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-slate-900">
                Ley de Prentice (Prisma Inducido)
              </h4>
              <span className="font-mono text-xs text-slate-400">Δ = c(cm) × F</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] text-slate-600">
                  Desc. Horizontal (mm)
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.5}
                    value={decH}
                    onChange={(e) => setDecH(Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                  <select
                    value={dirH}
                    onChange={(e) => setDirH(e.target.value as 'Nasal' | 'Temporal')}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Nasal">Nasal</option>
                    <option value="Temporal">Temporal</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-600">
                  Desc. Vertical (mm)
                </label>
                <div className="flex gap-1">
                  <input
                    type="number"
                    min={0}
                    max={25}
                    step={0.5}
                    value={decV}
                    onChange={(e) => setDecV(Math.max(0, Number(e.target.value) || 0))}
                    className="w-16 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-xs tabular-nums focus:border-teal-700 focus:outline-none"
                  />
                  <select
                    value={dirV}
                    onChange={(e) => setDirV(e.target.value as 'Superior' | 'Inferior')}
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs focus:border-teal-700 focus:outline-none"
                  >
                    <option value="Superior">Superior</option>
                    <option value="Inferior">Inferior</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-600">
                  H (180°, {formatDiopterShort(prenticeResult.powerHorizontal)} D):
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {prenticeResult.prismH.toFixed(2)}Δ · {prenticeResult.baseH}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">
                  V (90°, {formatDiopterShort(prenticeResult.powerVertical)} D):
                </span>
                <span className="font-mono font-semibold text-slate-900">
                  {prenticeResult.prismV.toFixed(2)}Δ · {prenticeResult.baseV}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold">
                <span className="text-slate-700">Prisma resultante:</span>
                <span className="font-mono text-teal-800">
                  {prenticeResult.prismResultant.toFixed(2)} Δ
                </span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-slate-500">
            Calculado según el desplazamiento del centro óptico respecto al eje visual.
          </div>
        </div>
      </div>

      {/* Modo Binocular (OD y OI) + Visión de Cerca + Receta Imprimible */}
      {mode === 'binocular' && (
        <div className="space-y-4">
          <div className="no-print rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Modo Binocular Completo (OD / OI) y Visión de Cerca
                </h3>
                <p className="text-xs text-slate-500">
                  Edita ambos ojos, calcula lectura mediante Adición (Add) y exporta o imprime la receta médica.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCopyPrescription}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copiar receta
                </button>
                <button
                  type="button"
                  onClick={handlePrintPrescription}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Imprimir receta
                </button>
              </div>
            </div>

            {/* Tabla editable binocular */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Ojo</th>
                    <th className="px-3 py-2.5 font-medium">Esfera</th>
                    <th className="px-3 py-2.5 font-medium">Cilindro</th>
                    <th className="px-3 py-2.5 font-medium">Eje (°)</th>
                    <th className="px-3 py-2.5 font-medium">Adición (Add)</th>
                    <th className="px-4 py-2.5 font-medium">Equiv. Laboratorio (-)</th>
                    <th className="px-4 py-2.5 font-medium">Visión de Cerca (-)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(
                    [
                      {
                        code: 'OD' as const,
                        state: od,
                        setter: setOd,
                        trans: transOd,
                        near: nearOd,
                      },
                      {
                        code: 'OI' as const,
                        state: oi,
                        setter: setOi,
                        trans: transOi,
                        near: nearOi,
                      },
                    ] as const
                  ).map(({ code, state, setter, trans, near }) => (
                    <tr
                      key={code}
                      className={activeEye === code ? 'bg-teal-50/30' : 'bg-white'}
                    >
                      <td className="px-4 py-3 font-semibold text-slate-900">
                        <button
                          type="button"
                          onClick={() => setActiveEye(code)}
                          className="hover:text-teal-700 cursor-pointer"
                        >
                          {code}
                        </button>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          step="0.25"
                          value={state.sphere}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v)) setter((p) => ({ ...p, sphere: v }));
                          }}
                          className="w-20 rounded border border-slate-200 px-2 py-1 text-right font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          step="0.25"
                          value={state.cylinder}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v)) setter((p) => ({ ...p, cylinder: v }));
                          }}
                          className="w-20 rounded border border-slate-200 px-2 py-1 text-right font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={1}
                          max={180}
                          value={state.axis}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v))
                              setter((p) => ({ ...p, axis: normalizeAxis(v) }));
                          }}
                          className="w-16 rounded border border-slate-200 px-2 py-1 text-right font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          type="number"
                          min={0}
                          max={4}
                          step="0.25"
                          value={state.add}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (Number.isFinite(v))
                              setter((p) => ({ ...p, add: Math.max(0, v) }));
                          }}
                          className="w-20 rounded border border-slate-200 px-2 py-1 text-right font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-teal-900 tabular-nums whitespace-nowrap">
                        {formatRxLine(trans.negativeForm)}
                      </td>
                      <td className="px-4 py-3 font-mono font-medium text-slate-800 tabular-nums whitespace-nowrap">
                        {near ? formatRxLine(near) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Distancia Pupilar (DP)
                </label>
                <input
                  type="text"
                  value={dp}
                  onChange={(e) => setDp(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Notas clínicas de la receta
                </label>
                <input
                  type="text"
                  value={clinicalNotes}
                  onChange={(e) => setClinicalNotes(e.target.value)}
                  placeholder="Indicaciones de diseño, altura pupilar o uso..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Hoja de Receta Médica Imprimible (visible en impresión, vista compacta en pantalla) */}
          <div className="print-only-container print-carta-pdf rounded-xl border border-slate-200 bg-white p-8 text-slate-900">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-start">
              <div className="flex items-start gap-4">
                <BrandLogo
                  alt={settings.nombreOptica}
                  fallbackText={settings.nombreOptica}
                  className="h-14 w-auto shrink-0 object-contain"
                />
                <div>
                  <h3 className="font-display text-lg font-bold text-slate-900">
                    {settings.nombreOptica}
                  </h3>
                  <p className="text-xs text-slate-500">{settings.eslogan}</p>
                  <p className="mt-1 text-xs text-slate-600">{settings.direccion}</p>
                  <p className="text-xs text-slate-600">
                    Tel. y WhatsApp: {settings.telefono}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <div className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                  Receta Optométrica
                </div>
                <div className="mt-1 font-mono text-xs text-slate-600 tabular-nums">
                  Fecha: {formatShortDate(todayISO())}
                </div>
                {selectedPatientObj && (
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    Paciente: {selectedPatientObj.nombre}
                  </div>
                )}
              </div>
            </div>

            <div className="py-5 space-y-4">
              <div>
                <div className="mb-2 text-xs font-semibold text-slate-700">
                  Graduación Visión Lejana (Notación Estándar de Laboratorio)
                </div>
                <table className="w-full border border-slate-200 text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="border-b border-slate-200 px-3 py-2">Ojo</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-right">Esfera</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-right">Cilindro</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-right">Eje</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-right">Add</th>
                      <th className="border-b border-slate-200 px-3 py-2 text-right">EE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    <tr>
                      <td className="px-3 py-2.5 font-sans font-semibold">OD (Derecho)</td>
                      <td className="px-3 py-2.5 text-right">
                        {formatDiopterShort(transOd.negativeForm.sphere)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatDiopterShort(transOd.negativeForm.cylinder)}
                      </td>
                      <td className="px-3 py-2.5 text-right">{transOd.negativeForm.axis}°</td>
                      <td className="px-3 py-2.5 text-right">
                        {od.add > 0 ? `+${od.add.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatDiopterShort(computeSphericalEquivalent(od.sphere, od.cylinder))}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-2.5 font-sans font-semibold">OI (Izquierdo)</td>
                      <td className="px-3 py-2.5 text-right">
                        {formatDiopterShort(transOi.negativeForm.sphere)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatDiopterShort(transOi.negativeForm.cylinder)}
                      </td>
                      <td className="px-3 py-2.5 text-right">{transOi.negativeForm.axis}°</td>
                      <td className="px-3 py-2.5 text-right">
                        {oi.add > 0 ? `+${oi.add.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {formatDiopterShort(computeSphericalEquivalent(oi.sphere, oi.cylinder))}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {(nearOd || nearOi) && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-mono tabular-nums">
                  <span className="font-sans font-semibold text-slate-700 mr-4">
                    Visión de Cerca (Lectura):
                  </span>
                  {nearOd && <span className="mr-5">OD: {formatRxLine(nearOd)}</span>}
                  {nearOi && <span>OI: {formatRxLine(nearOi)}</span>}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-slate-700">
                <div>
                  <span className="font-semibold">Distancia Pupilar (DP):</span>{' '}
                  <span className="font-mono">{dp}</span>
                </div>
                {clinicalNotes && (
                  <div>
                    <span className="font-semibold">Indicaciones:</span> {clinicalNotes}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
