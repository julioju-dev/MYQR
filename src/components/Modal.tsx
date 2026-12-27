import { ReactNode, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  icon?: ReactNode;
  size?: 'small' | 'large';
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
}

/** Fenêtre : se ferme par la croix, Échap ou un clic à côté. Seul le contenu défile, pas les boutons. */
export function Modal({ title, icon, size = 'small', onClose, children, footer }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = '';
      dialog?.close();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`m-auto p-0 w-[calc(100%-1.5rem)] ${
        size === 'large' ? 'max-w-3xl' : 'max-w-md'
      } max-h-none bg-transparent backdrop:bg-slate-900/50`}
    >
      <div className="flex flex-col max-h-[calc(100dvh-1.5rem)] bg-white rounded-2xl overflow-hidden text-slate-900">
        <div className="shrink-0 pl-5 pr-3 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
          <h2 id="modal-title" className="flex items-center gap-2 text-base font-semibold">
            {icon}
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-11 h-11 shrink-0 inline-flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain p-5">{children}</div>
        <div className="shrink-0 px-5 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-end gap-2.5">
          {footer}
        </div>
      </div>
    </dialog>
  );
}

export const MODAL_PRIMARY =
  'inline-flex items-center justify-center gap-2 min-h-11 px-4 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors cursor-pointer max-sm:flex-1';
export const MODAL_SECONDARY =
  'inline-flex items-center justify-center min-h-11 px-4 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer max-sm:flex-1';
