import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { AlertTriangle, X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ConfirmDialogProps {
  show: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  type?: 'danger' | 'warning' | 'info';
}

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({ 
  show, title, message, onConfirm, onCancel, 
  confirmLabel = 'Hapus Sekarang', cancelLabel = 'Batalkan',
  type = 'danger'
}) => {
  return (
    <AnimatePresence>
      {show && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCancel}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-md bg-white dark:bg-neutral-900 rounded-[32px] shadow-2xl overflow-hidden border border-white/20"
          >
            <div className="p-8">
              <div className="flex justify-between items-start mb-6">
                <div className={cn(
                  "w-14 h-14 rounded-2xl flex items-center justify-center",
                  type === 'danger' ? "bg-red-500/10 text-red-500" : "bg-amber-500/10 text-amber-500"
                )}>
                  <AlertTriangle size={32} />
                </div>
                <button onClick={onCancel} className="p-2 hover:bg-slate-100 dark:hover:bg-neutral-800 rounded-full transition-colors text-slate-400">
                  <X size={20} />
                </button>
              </div>

              <h3 className="text-2xl font-black mb-2 text-slate-900 dark:text-white">{title}</h3>
              <p className="text-slate-500 dark:text-neutral-400 leading-relaxed mb-8">
                {message}
              </p>

              <div className="flex flex-col gap-3">
                <button
                  onClick={onConfirm}
                  className={cn(
                    "w-full py-4 rounded-2xl font-black text-white transition-all active:scale-95 shadow-lg",
                    type === 'danger' ? "bg-red-500 hover:bg-red-600 shadow-red-500/20" : "bg-brand-500 hover:bg-brand-600 shadow-brand-500/20"
                  )}
                >
                  {confirmLabel}
                </button>
                <button
                  onClick={onCancel}
                  className="w-full py-4 rounded-2xl font-bold text-slate-500 dark:text-neutral-400 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-all active:scale-95"
                >
                  {cancelLabel}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default ConfirmDialog;
