import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { AppointmentStatus, EyeExamAppointment } from '../types/optical';
import { buildPublicWhatsAppUrl } from '../services/publicStorefront';
import { formatShortDate } from '../utils/formatters';

interface AppointmentsViewProps {
  appointments: EyeExamAppointment[];
  loading: boolean;
  onRefresh: () => void;
  onUpdateStatus: (id: string, status: AppointmentStatus) => Promise<void>;
  onDeleteAppointment: (id: string) => Promise<void>;
}

const STATUS_TABS: { id: 'todas' | AppointmentStatus; label: string }[] = [
  { id: 'todas', label: 'Todas' },
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'confirmada', label: 'Confirmadas' },
  { id: 'completada', label: 'Completadas' },
  { id: 'cancelada', label: 'Canceladas' },
];

const STATUS_LABEL: Record<AppointmentStatus, string> = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

const STATUS_COLOR: Record<AppointmentStatus, string> = {
  pendiente: 'text-amber-700',
  confirmada: 'text-teal-800',
  completada: 'text-emerald-700',
  cancelada: 'text-slate-400',
};

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  appointments,
  loading,
  onRefresh,
  onUpdateStatus,
  onDeleteAppointment,
}) => {
  const [filter, setFilter] = useState<'todas' | AppointmentStatus>('todas');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'todas') return appointments;
    return appointments.filter((a) => a.estatus === filter);
  }, [appointments, filter]);

  const counts = useMemo(() => {
    return {
      pendiente: appointments.filter((a) => a.estatus === 'pendiente').length,
      confirmada: appointments.filter((a) => a.estatus === 'confirmada').length,
      total: appointments.length,
    };
  }, [appointments]);

  const handleStatusChange = async (id: string, nextStatus: AppointmentStatus) => {
    setBusyId(id);
    try {
      await onUpdateStatus(id, nextStatus);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteAppointment(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Citas de Examen Visual
          </h2>
          <p className="text-sm text-slate-500">
            Solicitudes recibidas desde la página pública de COE Visión Lux ({counts.pendiente} pendiente{counts.pendiente === 1 ? '' : 's'} · {counts.confirmada} confirmada{counts.confirmada === 1 ? '' : 's'}).
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualizar citas</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 bg-slate-50/70 px-6 py-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center space-y-2">
            <Calendar className="h-8 w-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-900">
              {loading
                ? 'Cargando solicitudes de citas...'
                : 'No hay citas en esta vista'}
            </div>
            <p className="text-xs text-slate-500">
              Las reservas enviadas desde el formulario público aparecerán aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((appt) => {
              const isBusy = busyId === appt.id;
              const digits = appt.telefono.replace(/\D/g, '');
              const waPhone =
                digits.length === 10
                  ? `52${digits}`
                  : digits.startsWith('52')
                    ? digits
                    : `52${digits}`;
              const confirmMessage = `Hola ${appt.nombre}, te saludamos de COE Visión Lux Puebla para confirmar tu cita de ${appt.motivo} el día ${formatShortDate(appt.fechaPreferida)} en el horario ${appt.horarioPreferido}.`;
              const waUrl =
                digits.length >= 8
                  ? `https://wa.me/${waPhone}?text=${encodeURIComponent(confirmMessage)}`
                  : buildPublicWhatsAppUrl(confirmMessage);

              return (
                <div
                  key={appt.id}
                  className="p-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between hover:bg-slate-50/50"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`font-semibold ${STATUS_COLOR[appt.estatus]}`}>
                        {STATUS_LABEL[appt.estatus]}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-medium text-slate-700">{appt.motivo}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="text-slate-500 tabular-nums">
                        Registrada {formatShortDate(appt.creadoEn)}
                      </span>
                    </div>

                    <div className="text-base font-semibold text-slate-900">
                      {appt.nombre}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-teal-700" />
                        <span>{formatShortDate(appt.fechaPreferida)}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Clock className="h-3.5 w-3.5 text-teal-700" />
                        <span>{appt.horarioPreferido}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-mono">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{appt.telefono}</span>
                      </span>
                    </div>

                    {appt.notas && (
                      <p className="text-xs text-slate-500 pt-0.5">
                        Nota: {appt.notas}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-700" />
                      <span>WhatsApp</span>
                    </a>

                    {appt.estatus === 'pendiente' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleStatusChange(appt.id, 'confirmada')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Confirmar</span>
                      </button>
                    )}

                    <select
                      value={appt.estatus}
                      disabled={isBusy}
                      aria-label={`Cambiar estatus de cita de ${appt.nombre}`}
                      onChange={(e) =>
                        handleStatusChange(appt.id, e.target.value as AppointmentStatus)
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-teal-700 focus:outline-none disabled:opacity-60"
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="confirmada">Confirmada</option>
                      <option value="completada">Completada</option>
                      <option value="cancelada">Cancelada</option>
                    </select>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(appt.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-60 cursor-pointer"
                      aria-label={`Eliminar cita de ${appt.nombre}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
