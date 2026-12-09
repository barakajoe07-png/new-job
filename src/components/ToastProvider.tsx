import React, { createContext, useCallback, useContext, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  tone: ToastTone;
  title: string;
  detail?: string;
}

interface ToastContextValue {
  notify: (tone: ToastTone, title: string, detail?: string) => void;
}

const ToastContext = createContext<ToastContextValue>({
  notify: () => {},
});

export function useToast(): ToastContextValue {
  return useContext(ToastContext);
}

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (tone: ToastTone, title: string, detail?: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, tone, title, detail }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    [],
  );

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none print:hidden"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const Icon =
              toast.tone === 'error'
                ? AlertTriangle
                : toast.tone === 'success'
                  ? CheckCircle2
                  : Info;
            const styles =
              toast.tone === 'error'
                ? 'bg-[#651515]/95 text-white shadow-[0_20px_44px_-12px_rgba(101,21,21,0.55)]'
                : toast.tone === 'success'
                  ? 'glass-espresso text-white'
                  : 'glass-espresso text-white';

            return (
              <motion.div
                key={toast.id}
                role="status"
                initial={{ opacity: 0, y: 16, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 12, scale: 0.96 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className={`pointer-events-auto rounded-2xl backdrop-blur-xl px-4 py-3.5 flex items-start justify-between gap-3 ${styles}`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      toast.tone === 'error' ? 'text-amber-300' : 'text-[#FACC15]'
                    }`}
                  />
                  <div className="min-w-0 text-xs">
                    <p className="font-semibold leading-snug text-white">{toast.title}</p>
                    {toast.detail && (
                      <p className="text-[#E7D8C5] mt-0.5 leading-snug">
                        {toast.detail}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss notification"
                  className="text-[#D4BFA8] hover:text-white p-0.5 rounded-lg cursor-pointer shrink-0 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};
