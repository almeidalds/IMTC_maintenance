import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import type { ToastState } from '../../hooks/useMaintenance';

export function Toast({ toast, onClose }: { toast: ToastState | null; onClose: () => void }) {
  if (!toast) return null;
  const success = toast.kind === 'success';
  return (
    <div className={`fixed bottom-[68px] left-1/2 z-[90] flex w-[calc(100%-1rem)] max-w-md -translate-x-1/2 items-center gap-2 rounded-lg border bg-white px-3 py-2.5 shadow-panel sm:bottom-[82px] sm:w-[calc(100%-1.5rem)] sm:gap-3 sm:px-4 sm:py-3 lg:bottom-5 lg:w-[calc(100%-2rem)] ${success ? 'border-emerald-200' : 'border-red-200'}`} role="status">
      {success ? <CheckCircle2 size={19} className="text-emerald-600" /> : <AlertCircle size={19} className="text-red-600" />}
      <span className="flex-1 text-xs font-medium text-slate-700 sm:text-sm">{toast.message}</span>
      <button onClick={onClose} className="text-slate-400 hover:text-slate-700" aria-label="Fechar notificação"><X size={16} /></button>
    </div>
  );
}
