import React from 'react';
import { Clock, LogOut, RefreshCw, Search, ShieldX } from 'lucide-react';
import { AccessUserRecord } from '../types/optical';
import { BrandLogo } from './BrandLogo';

interface PendingAccessViewProps {
  accessRecord: AccessUserRecord;
  checking: boolean;
  syncWarning?: boolean;
  onRetryCheck: () => void;
  onSignOut: () => void;
  onOpenTracking?: () => void;
}

export const PendingAccessView: React.FC<PendingAccessViewProps> = ({
  accessRecord,
  checking,
  syncWarning = false,
  onRetryCheck,
  onSignOut,
  onOpenTracking,
}) => {
  const isRejected = accessRecord.status === 'rejected';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col items-center text-center">
            <BrandLogo
              alt="COE Visión Lux"
              fallbackText="COE Visión Lux"
              className="h-16 w-auto object-contain mb-5"
            />

            <div
              className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl border ${
                isRejected
                  ? 'border-red-200 bg-red-50 text-red-600'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              {isRejected ? (
                <ShieldX className="h-5 w-5" />
              ) : (
                <Clock className="h-5 w-5" />
              )}
            </div>

            <h1 className="font-display text-xl font-semibold text-slate-900">
              {isRejected
                ? 'Acceso no autorizado'
                : 'Solicitud pendiente de autorización'}
            </h1>

            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              {isRejected
                ? 'Tu cuenta de Google no tiene permiso vigente para ingresar al sistema clínico de COE Visión Lux.'
                : 'Tu solicitud de ingreso quedó registrada. Un administrador de COE Visión Lux debe autorizar tu cuenta antes de acceder a expedientes, laboratorio y punto de venta.'}
            </p>
          </div>

          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
            <div className="font-medium text-slate-900 truncate">
              {accessRecord.displayName || 'Cuenta Google'}
            </div>
            <div className="mt-0.5 font-mono text-slate-600 truncate">
              {accessRecord.email || 'Sin correo disponible'}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-200 pt-2 text-[11px]">
              <span className="text-slate-500">Estatus actual</span>
              <span
                className={`font-semibold ${
                  isRejected ? 'text-red-700' : 'text-amber-700'
                }`}
              >
                {isRejected ? 'Bloqueado / No autorizado' : 'Esperando aprobación'}
              </span>
            </div>
          </div>

          {syncWarning && !isRejected && (
            <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600 leading-relaxed">
              Si tu administrador ya autorizó este correo previamente, presiona{' '}
              <span className="font-semibold text-slate-800">Verificar estado</span>{' '}
              o solicita que agregue tu correo directamente desde Ajustes.
            </p>
          )}

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={onRetryCheck}
              disabled={checking}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`h-4 w-4 ${checking ? 'animate-spin' : ''}`} />
              <span>{checking ? 'Verificando permiso...' : 'Verificar estado'}</span>
            </button>

            <button
              type="button"
              onClick={onSignOut}
              disabled={checking}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-4 w-4" />
              <span>Cerrar sesión / Cambiar cuenta</span>
            </button>
          </div>
        </div>

        {onOpenTracking && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-center">
            <p className="text-xs text-slate-600">
              ¿Eres paciente y quieres consultar tu pedido?
            </p>
            <button
              type="button"
              onClick={onOpenTracking}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100/70 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              Consultar estado de mi pedido
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
