import React from 'react';
import { cn, formatRupiah, parseRupiah } from '../lib/utils';

interface CurrencyInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange' | 'value'> {
  value: string | number;
  onChange: (value: string) => void;
  className?: string;
}

const CurrencyInput: React.FC<CurrencyInputProps> = ({ 
  value, 
  onChange, 
  className,
  ...props 
}) => {
  
  // Format the value for display
  const displayValue = formatRupiah(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawValue = e.target.value.replace(/[^0-9]/g, "");
    
    // If empty or "0", just pass empty string to allow clearing
    if (rawValue === "" || rawValue === "0") {
      onChange("0");
      return;
    }

    onChange(rawValue);
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    if (value.toString() === '0') {
      onChange('');
    }
    props.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (value.toString() === '') {
      onChange('0');
    }
    props.onBlur?.(e);
  };

  return (
    <input
      {...props}
      type="text"
      inputMode="numeric"
      value={displayValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      className={cn(
        "w-full bg-slate-50/50 dark:bg-neutral-950/50 technical:bg-slate-100 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none transition-all focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white technical:text-black font-mono",
        className
      )}
    />
  );
};

export default CurrencyInput;
