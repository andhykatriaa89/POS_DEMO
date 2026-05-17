import { useState, useEffect } from 'react';
import { isCapacitor } from '../lib/platform';

/**
 * Hook to detect mobile/tablet/desktop viewport
 * - Mobile: < 768px (phones)
 * - Tablet: 768px - 1024px
 * - Desktop: > 1024px
 * 
 * PENTING: Di platform Capacitor (Android), selalu return isMobile=true
 * agar layout mobile (bottom nav) digunakan di semua orientasi.
 * Ini TIDAK mempengaruhi desktop (EXE) karena isCapacitor() selalu false di Wails.
 */
export function useIsMobile() {
  const onCapacitor = isCapacitor();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 1024);
  const [isTablet, setIsTablet] = useState(false); // Dihapus karena tablet portrait masuk ke mobile

  useEffect(() => {
    const handleResize = () => {
      const w = window.innerWidth;
      setIsMobile(w < 1024);
      setIsTablet(false);
    };

    window.addEventListener('resize', handleResize);
    // Also listen for orientation changes on mobile
    window.addEventListener('orientationchange', () => {
      setTimeout(handleResize, 100);
    });

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return { isMobile, isTablet, isDesktop: !isMobile };
}
