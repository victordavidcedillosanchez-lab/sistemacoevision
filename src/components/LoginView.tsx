import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Search } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { mapAuthErrorMessage, signInWithGoogle } from '../services/auth';

interface LoginViewProps {
  externalError?: string | null;
  onClearExternalError?: () => void;
  onOpenTracking?: () => void;
  onBackToStore?: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  externalError = null,
  onClearExternalError,
  onOpenTracking,
  onBackToStore,
}) => {
  const [rememberSession, setRememberSession] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const visibleError = errorMsg ?? externalError;

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    onClearExternalError?.();
    setSubmitting(true);

    try {
      await signInWithGoogle(rememberSession);
    } catch (error) {
      setErrorMsg(mapAuthErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-10">
      <div className="w-full max-w-md mx-auto">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex flex-col items-center text-center mb-8">
            <BrandLogo
              alt="COE Visión Lux"
              fallbackText="COE Visión Lux"
              className="h-16 w-auto object-contain mb-4"
            />
            <h1 className="font-display text-xl font-semibold text-slate-900">
              Acceso al Sistema Clínico
            </h1>
            <p className="mt-1.5 text-xs text-slate-500">
              Inicia sesión con tu cuenta de Google autorizada para COE Visión Lux
            </p>
          </div>

          {visibleError && (
            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
              <span>{visibleError}</span>
            </div>
          )}

          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 shadow-2xs hover:bg-slate-50 hover:border-slate-400 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
            >
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {submitting ? 'Conectando con Google...' : 'Continuar con Google'}
              </span>
            </button>

            <label className="flex items-center justify-center gap-2 pt-1 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberSession}
                onChange={(e) => setRememberSession(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
              />
              <span>Mantener sesión iniciada en este equipo</span>
            </label>
          </div>
        </div>

        {onOpenTracking && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 text-center">
            <p className="text-xs text-slate-600">
              ¿Eres paciente y quieres saber cómo va tu pedido?
            </p>
            <button
              type="button"
              onClick={onOpenTracking}
              className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/70 px-4 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-100/70 transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" />
              Consultar estado de mi pedido
            </button>
          </div>
        )}

        <div className="mt-4 flex flex-col items-center gap-2 text-center">
          {onBackToStore && (
            <button
              type="button"
              onClick={onBackToStore}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-teal-800 transition-colors cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver a la página pública de COE Visión Lux</span>
            </button>
          )}
          <p className="text-[11px] text-slate-400">
            Acceso exclusivo para personal autorizado · COE Visión Lux
          </p>
        </div>
      </div>
    </div>
  );
};
