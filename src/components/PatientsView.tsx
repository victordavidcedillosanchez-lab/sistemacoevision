import React, { useMemo, useState } from 'react';
import {
  Search,
  UserPlus,
  Edit3,
  Eye,
  FilePlus2,
  ClipboardList,
  ShoppingBag,
  X,
  Phone,
  Mail,
} from 'lucide-react';
import { EyePrescription, Patient, Prescription } from '../types/optical';
import { createId, formatRxVal, formatShortDate, todayISO } from '../utils/formatters';

interface PatientsViewProps {
  patients: Patient[];
  onSavePatient: (patient: Patient) => void;
  onAddPrescription: (patientId: string, rx: Prescription) => void;
  onCreateLabOrderFromPatient: (patient: Patient, rx?: Prescription) => void;
  onStartSaleFromPatient: (patient: Patient) => void;
}

const EMPTY_EYE: EyePrescription = {
  esfera: '',
  cilindro: '',
  eje: '',
  add: '',
};

export const PatientsView: React.FC<PatientsViewProps> = ({
  patients,
  onSavePatient,
  onAddPrescription,
  onCreateLabOrderFromPatient,
  onStartSaleFromPatient,
}) => {
  const [query, setQuery] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    patients[0]?.id ?? null
  );

  // Modal de paciente (alta / edición)
  const [patientModalOpen, setPatientModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [notas, setNotas] = useState('');
  const [patientError, setPatientError] = useState('');

  // Modal de nueva receta
  const [rxModalOpen, setRxModalOpen] = useState(false);
  const [rxFecha, setRxFecha] = useState(todayISO());
  const [rxOptometrista, setRxOptometrista] = useState('Lic. Opt. Sofía Mendoza');
  const [rxOd, setRxOd] = useState<EyePrescription>({ ...EMPTY_EYE });
  const [rxOi, setRxOi] = useState<EyePrescription>({ ...EMPTY_EYE });
  const [rxDp, setRxDp] = useState('62 mm');
  const [rxObservaciones, setRxObservaciones] = useState('');
  const [rxError, setRxError] = useState('');

  const filteredPatients = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return patients;
    return patients.filter(
      (p) =>
        p.nombre.toLowerCase().includes(q) ||
        p.telefono.toLowerCase().includes(q) ||
        p.correo.toLowerCase().includes(q)
    );
  }, [patients, query]);

  const activePatient = useMemo(() => {
    const found = patients.find((p) => p.id === selectedPatientId);
    return found ?? filteredPatients[0] ?? null;
  }, [patients, selectedPatientId, filteredPatients]);

  const openNewPatientModal = () => {
    setEditingPatient(null);
    setNombre('');
    setTelefono('');
    setCorreo('');
    setFechaNacimiento('');
    setNotas('');
    setPatientError('');
    setPatientModalOpen(true);
  };

  const openEditPatientModal = (patient: Patient) => {
    setEditingPatient(patient);
    setNombre(patient.nombre);
    setTelefono(patient.telefono);
    setCorreo(patient.correo);
    setFechaNacimiento(patient.fechaNacimiento);
    setNotas(patient.notas);
    setPatientError('');
    setPatientModalOpen(true);
  };

  const handleSubmitPatient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || !telefono.trim()) {
      setPatientError('El nombre completo y el teléfono son obligatorios.');
      return;
    }

    const updated: Patient = editingPatient
      ? {
          ...editingPatient,
          nombre: nombre.trim(),
          telefono: telefono.trim(),
          correo: correo.trim(),
          fechaNacimiento,
          notas: notas.trim(),
        }
      : {
          id: createId('pat'),
          nombre: nombre.trim(),
          telefono: telefono.trim(),
          correo: correo.trim(),
          fechaNacimiento,
          notas: notas.trim(),
          creadoEn: todayISO(),
          recetas: [],
        };

    onSavePatient(updated);
    setSelectedPatientId(updated.id);
    setPatientModalOpen(false);
  };

  const openNewRxModal = () => {
    setRxFecha(todayISO());
    setRxOptometrista('Lic. Opt. Sofía Mendoza');
    setRxOd({ ...EMPTY_EYE });
    setRxOi({ ...EMPTY_EYE });
    setRxDp('62 mm');
    setRxObservaciones('');
    setRxError('');
    setRxModalOpen(true);
  };

  const handleSubmitRx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePatient) return;

    const hasAnyValue =
      rxOd.esfera.trim() ||
      rxOd.cilindro.trim() ||
      rxOi.esfera.trim() ||
      rxOi.cilindro.trim();

    if (!hasAnyValue) {
      setRxError('Ingresa al menos la esfera o cilindro de OD u OI.');
      return;
    }

    const newRx: Prescription = {
      id: createId('rx'),
      fecha: rxFecha || todayISO(),
      optometrista: rxOptometrista.trim() || 'Optometrista en turno',
      od: {
        esfera: rxOd.esfera.trim(),
        cilindro: rxOd.cilindro.trim(),
        eje: rxOd.eje.trim(),
        add: rxOd.add.trim(),
      },
      oi: {
        esfera: rxOi.esfera.trim(),
        cilindro: rxOi.cilindro.trim(),
        eje: rxOi.eje.trim(),
        add: rxOi.add.trim(),
      },
      dp: rxDp.trim(),
      observaciones: rxObservaciones.trim(),
    };

    onAddPrescription(activePatient.id, newRx);
    setRxModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Encabezado del módulo */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Expediente de Pacientes
          </h2>
          <p className="text-sm text-slate-500">
            Registro clínico, historial de graduaciones OD/OI y acceso directo a laboratorio.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewPatientModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="h-4 w-4" />
          Nuevo paciente
        </button>
      </div>

      {/* Layout maestro-detalle */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        {/* Lista y búsqueda de pacientes */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 p-4">
            <label htmlFor="patient-search" className="sr-only">
              Buscar paciente
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="patient-search"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por nombre o teléfono..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>{filteredPatients.length} pacientes registrados</span>
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="font-medium text-teal-700 hover:underline cursor-pointer"
                >
                  Limpiar filtro
                </button>
              )}
            </div>
          </div>

          {filteredPatients.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                Sin coincidencias para &ldquo;{query}&rdquo;
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Verifica el nombre o registra un nuevo paciente en mostrador.
              </p>
              <button
                type="button"
                onClick={openNewPatientModal}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Registrar paciente
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
              {filteredPatients.map((patient) => {
                const isSelected = activePatient?.id === patient.id;
                const latestRx = patient.recetas[0];
                return (
                  <li key={patient.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedPatientId(patient.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`text-sm font-semibold ${
                            isSelected ? 'text-teal-900' : 'text-slate-900'
                          }`}
                        >
                          {patient.nombre}
                        </span>
                        <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                          {patient.recetas.length} Rx
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                        <span>{patient.telefono}</span>
                        {latestRx && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Últ. examen {formatShortDate(latestRx.fecha)}</span>
                          </>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Detalle del paciente e historial de recetas */}
        <div className="lg:col-span-8">
          {!activePatient ? (
            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
              <Eye className="mx-auto h-8 w-8 text-slate-300" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                Selecciona un paciente
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Elige un expediente de la izquierda o crea un nuevo paciente para ver su historial optométrico.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white">
              {/* Cabecera del expediente */}
              <div className="border-b border-slate-200 p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-slate-900">
                      {activePatient.nombre}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        {activePatient.telefono}
                      </span>
                      {activePatient.correo && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-slate-400" />
                            {activePatient.correo}
                          </span>
                        </>
                      )}
                      {activePatient.fechaNacimiento && (
                        <>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span>Nac. {formatShortDate(activePatient.fechaNacimiento)}</span>
                        </>
                      )}
                    </div>
                    {activePatient.notas && (
                      <p className="mt-2.5 text-sm text-slate-600">{activePatient.notas}</p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditPatientModal(activePatient)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar datos
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartSaleFromPatient(activePatient)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      Ir a caja
                    </button>
                    <button
                      type="button"
                      onClick={openNewRxModal}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 whitespace-nowrap cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Nueva receta
                    </button>
                  </div>
                </div>
              </div>

              {/* Historial de Recetas */}
              <div className="p-6">
                <div className="mb-4 flex items-center justify-between">
                  <h4 className="text-sm font-semibold text-slate-900">
                    Historial de Recetas Optométricas
                  </h4>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {activePatient.recetas.length}{' '}
                    {activePatient.recetas.length === 1 ? 'receta' : 'recetas'}
                  </span>
                </div>

                {activePatient.recetas.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      Este paciente aún no tiene recetas registradas
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Captura su graduación OD/OI para enviarla directamente al laboratorio.
                    </p>
                    <button
                      type="button"
                      onClick={openNewRxModal}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-teal-800 cursor-pointer"
                    >
                      <FilePlus2 className="h-3.5 w-3.5" />
                      Capturar primera receta
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                    {activePatient.recetas.map((rx, idx) => (
                      <div key={rx.id} className="py-5 first:pt-4 last:pb-4">
                        <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 tabular-nums">
                            <span className="font-semibold text-slate-900">
                              {idx === 0 ? 'Receta vigente' : 'Receta anterior'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatShortDate(rx.fecha)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{rx.optometrista}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-slate-700">DP: {rx.dp || '—'}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onCreateLabOrderFromPatient(activePatient, rx)}
                            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-teal-700/30 bg-teal-50/60 px-3 py-1.5 text-xs font-medium text-teal-800 hover:bg-teal-100/70 whitespace-nowrap cursor-pointer"
                          >
                            <ClipboardList className="h-3.5 w-3.5" />
                            Enviar a laboratorio
                          </button>
                        </div>

                        {/* Tabla clínica OD / OI */}
                        <div className="overflow-x-auto rounded-lg border border-slate-200">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-slate-50 text-slate-500">
                              <tr>
                                <th className="px-3.5 py-2 font-medium">Ojo</th>
                                <th className="px-3.5 py-2 font-medium text-right">Esfera</th>
                                <th className="px-3.5 py-2 font-medium text-right">Cilindro</th>
                                <th className="px-3.5 py-2 font-medium text-right">Eje</th>
                                <th className="px-3.5 py-2 font-medium text-right">Add</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 font-mono tabular-nums text-slate-900">
                              <tr>
                                <td className="px-3.5 py-2.5 font-sans font-semibold text-slate-700">
                                  OD (Derecho)
                                </td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.od.esfera)}</td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.od.cilindro)}</td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.od.eje, true)}</td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.od.add)}</td>
                              </tr>
                              <tr>
                                <td className="px-3.5 py-2.5 font-sans font-semibold text-slate-700">
                                  OI (Izquierdo)
                                </td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.oi.esfera)}</td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.oi.cilindro)}</td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.oi.eje, true)}</td>
                                <td className="px-3.5 py-2.5 text-right">{formatRxVal(rx.oi.add)}</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        {rx.observaciones && (
                          <p className="mt-2.5 text-xs text-slate-600">
                            <span className="font-medium text-slate-700">Observaciones:</span>{' '}
                            {rx.observaciones}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal Alta / Edición de Paciente */}
      {patientModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingPatient ? 'Editar paciente' : 'Nuevo paciente'}
              </h3>
              <button
                type="button"
                onClick={() => setPatientModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitPatient} className="space-y-4 p-6">
              {patientError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {patientError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Laura Hernández Morales"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    type="tel"
                    required
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    placeholder="55 1234 5678"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Fecha de nacimiento
                  </label>
                  <input
                    type="date"
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Correo electrónico
                </label>
                <input
                  type="email"
                  value={correo}
                  onChange={(e) => setCorreo(e.target.value)}
                  placeholder="paciente@correo.mx"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Notas generales
                </label>
                <textarea
                  rows={2}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Preferencias de armazón, antecedentes o comentarios..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPatientModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  {editingPatient ? 'Guardar cambios' : 'Registrar paciente'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Nueva Receta Optométrica */}
      {rxModalOpen && activePatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Nueva receta optométrica
                </h3>
                <p className="text-xs text-slate-500">Paciente: {activePatient.nombre}</p>
              </div>
              <button
                type="button"
                onClick={() => setRxModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitRx} className="space-y-5 p-6">
              {rxError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  {rxError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Fecha del examen
                  </label>
                  <input
                    type="date"
                    value={rxFecha}
                    onChange={(e) => setRxFecha(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Optometrista
                  </label>
                  <input
                    type="text"
                    value={rxOptometrista}
                    onChange={(e) => setRxOptometrista(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    DP (Distancia Pupilar)
                  </label>
                  <input
                    type="text"
                    value={rxDp}
                    onChange={(e) => setRxDp(e.target.value)}
                    placeholder="Ej. 62 mm o 31/31"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* Bloque OD */}
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 text-xs font-semibold text-slate-800">
                  Ojo Derecho (OD)
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Esfera</label>
                    <input
                      type="text"
                      value={rxOd.esfera}
                      onChange={(e) => setRxOd({ ...rxOd, esfera: e.target.value })}
                      placeholder="-1.25"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Cilindro</label>
                    <input
                      type="text"
                      value={rxOd.cilindro}
                      onChange={(e) => setRxOd({ ...rxOd, cilindro: e.target.value })}
                      placeholder="-0.50"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Eje (°)</label>
                    <input
                      type="text"
                      value={rxOd.eje}
                      onChange={(e) => setRxOd({ ...rxOd, eje: e.target.value })}
                      placeholder="180"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Add</label>
                    <input
                      type="text"
                      value={rxOd.add}
                      onChange={(e) => setRxOd({ ...rxOd, add: e.target.value })}
                      placeholder="+1.50"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Bloque OI */}
              <div className="rounded-lg border border-slate-200 p-4">
                <div className="mb-3 text-xs font-semibold text-slate-800">
                  Ojo Izquierdo (OI)
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Esfera</label>
                    <input
                      type="text"
                      value={rxOi.esfera}
                      onChange={(e) => setRxOi({ ...rxOi, esfera: e.target.value })}
                      placeholder="-1.00"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Cilindro</label>
                    <input
                      type="text"
                      value={rxOi.cilindro}
                      onChange={(e) => setRxOi({ ...rxOi, cilindro: e.target.value })}
                      placeholder="-0.75"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Eje (°)</label>
                    <input
                      type="text"
                      value={rxOi.eje}
                      onChange={(e) => setRxOi({ ...rxOi, eje: e.target.value })}
                      placeholder="170"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-500">Add</label>
                    <input
                      type="text"
                      value={rxOi.add}
                      onChange={(e) => setRxOi({ ...rxOi, add: e.target.value })}
                      placeholder="+1.50"
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Observaciones clínicas
                </label>
                <textarea
                  rows={2}
                  value={rxObservaciones}
                  onChange={(e) => setRxObservaciones(e.target.value)}
                  placeholder="Altura pupilar, recomendaciones de índice, prismas o comentarios..."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRxModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 cursor-pointer"
                >
                  Guardar receta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
