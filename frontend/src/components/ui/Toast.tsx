import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ToastProps {
  show: boolean;
  msg: string;
  type: 'success' | 'error';
}

const Toast: React.FC<ToastProps> = ({ show, msg, type }) => {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: -20, x: '-50%' }}
          animate={{ opacity: 1, y: 0, x: '-50%' }}
          exit={{ opacity: 0, y: -20, x: '-50%' }}
          className="fixed top-6 left-1/2 z-[9999] min-w-[350px] pointer-events-none"
        >
          <div className={cn(
            "p-4 rounded-2xl border shadow-2xl flex items-center gap-4 backdrop-blur-md",
            type === 'success' 
              ? "bg-emerald-500/90 border-emerald-400 text-white shadow-emerald-500/20" 
              : "bg-red-500/90 border-red-400 text-white shadow-red-500/20"
          )}>
            <div className="shrink-0 w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
              {type === 'success' ? <CheckCircle2 size={24} /> : <AlertCircle size={24} />}
            </div>
            <div className="flex-1 overflow-hidden">
              <h5 className="font-black text-sm uppercase tracking-wider">
                {type === 'success' ? 'Berhasil' : 'Error'}
              </h5>
              <p className="text-sm font-medium opacity-90 break-words line-clamp-2">{msg}</p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Toast;
