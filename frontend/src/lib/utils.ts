import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Get YYYY-MM-DD from a Date object in local time (ignoring UTC offset)
export function getLocalISODate(date: Date = new Date()): string {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split('T')[0];
}

/**
 * Format a number to Rupiah string with dot separators
 * Example: 1000000 -> "1.000.000"
 */
export function formatRupiah(value: number | string): string {
  if (value === undefined || value === null) return "";
  let numberString = value.toString().replace(/[^0-9]/g, "");
  
  // Remove leading zeros, but keep a single zero if it's the only digit
  numberString = numberString.replace(/^0+(?=\d)/, "");
  
  if (!numberString) return "";
  
  return numberString.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Parse a Rupiah string back to a clean number
 * Example: "1.000.000" -> 1000000
 */
export function parseRupiah(value: string): number {
  if (!value) return 0;
  return parseInt(value.replace(/\./g, ""), 10) || 0;
}
