import { useEffect, useRef, useCallback } from 'react';

/**
 * useAutoLogout - Custom hook untuk auto-logout jika tidak ada aktivitas.
 * 
 * @param onLogout - Fungsi yang dipanggil saat timeout tercapai.
 * @param timeoutMinutes - Durasi idle dalam menit sebelum logout (default: 10).
 * @param enabled - Apakah fitur ini aktif (false = tidak aktif, misal saat belum login).
 */
export function useAutoLogout(
  onLogout: () => void,
  timeoutMinutes: number = 10,
  enabled: boolean = true
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const warningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onLogoutRef = useRef(onLogout);

  // Keep the callback reference fresh
  onLogoutRef.current = onLogout;

  const timeoutMs = timeoutMinutes * 60 * 1000;
  const warningMs = timeoutMs - 60_000; // Warning 1 menit sebelum logout

  const resetTimer = useCallback(() => {
    if (!enabled) return;

    // Clear existing timers
    if (timerRef.current) clearTimeout(timerRef.current);
    if (warningTimerRef.current) clearTimeout(warningTimerRef.current);

    // Set warning timer (1 menit sebelum logout)
    if (warningMs > 0) {
      warningTimerRef.current = setTimeout(() => {
        // Dispatch custom event agar UI bisa menampilkan peringatan
        window.dispatchEvent(new CustomEvent('auto-logout-warning', { 
          detail: { secondsLeft: 60 } 
        }));
      }, warningMs);
    }

    // Set logout timer
    timerRef.current = setTimeout(() => {
      onLogoutRef.current();
    }, timeoutMs);
  }, [enabled, timeoutMs, warningMs]);

  useEffect(() => {
    if (!enabled) return;

    // Daftar event yang menandakan "ada aktivitas"
    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'scroll',
      'click',
    ];

    // Listener yang mereset timer
    const handleActivity = () => resetTimer();

    // Pasang listener
    events.forEach((event) => {
      window.addEventListener(event, handleActivity, { passive: true });
    });

    // Mulai timer pertama kali
    resetTimer();

    // Bersihkan saat unmount
    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, handleActivity);
      });
      if (timerRef.current) clearTimeout(timerRef.current);
      if (warningTimerRef.current) clearTimeout(warningTimerRef.current);
    };
  }, [enabled, resetTimer]);
}
