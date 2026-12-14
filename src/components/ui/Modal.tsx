import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

interface ModalProps {
  open: boolean;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
}

export function Modal({ open, title, description, children, footer, onClose }: ModalProps) {
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#062A40]/35 p-0 backdrop-blur-[2px] sm:items-center sm:p-5" role="dialog" aria-modal="true">
      <div className="max-h-[94dvh] w-full overflow-hidden rounded-t-[1.2rem] border border-[#DDE6EC] bg-white shadow-[0_24px_60px_rgba(7,42,62,0.2)] sm:max-h-[92vh] sm:max-w-lg sm:rounded-[1.4rem]">
        <div className="flex items-start justify-between border-b border-[#e1e7ea] bg-[#f8fafb] px-3 py-3 sm:px-5 sm:py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 sm:text-lg">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-slate-500 sm:mt-1 sm:text-sm">{description}</p>}
          </div>
          <button className="rounded-md p-2 text-slate-500 hover:bg-slate-100" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>
        <div className="max-h-[68dvh] overflow-y-auto px-3 py-3 sm:max-h-[64vh] sm:px-5 sm:py-4">{children}</div>
        {footer && <div className="flex justify-end gap-1.5 border-t border-[#e1e7ea] bg-[#f8fafb] px-3 py-2.5 [&>button]:flex-1 sm:gap-2 sm:px-5 sm:py-3.5 sm:[&>button]:flex-none">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
