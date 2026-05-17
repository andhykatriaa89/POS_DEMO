import React from 'react';

export interface UIContextType {
  showToast: (msg: string, type?: 'success' | 'error') => void;
  confirmAction: (options: { 
    title: string; 
    message: string; 
    onConfirm: () => void; 
    confirmLabel?: string;
    type?: 'danger' | 'warning' | 'info';
  }) => void;
  logSystem: (module: string, action: string) => void;
}

export const UIContext = React.createContext<UIContextType | null>(null);

export const useUI = () => {
  const context = React.useContext(UIContext);
  if (!context) throw new Error('useUI must be used within UIProvider');
  return context;
};
