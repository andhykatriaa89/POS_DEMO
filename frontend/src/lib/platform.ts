/**
 * Platform detection utilities for cross-platform support
 * Supports: Wails Desktop, Capacitor Mobile, and plain Browser
 */

/** Check if running inside Wails Desktop environment */
export const isWails = (): boolean => {
  return typeof (window as any).go !== 'undefined';
};

/** Check if running inside Capacitor (Android/iOS) */
export const isCapacitor = (): boolean => {
  return typeof (window as any).Capacitor !== 'undefined';
};

/** Check if running in a plain browser (not Wails, not Capacitor) */
export const isBrowser = (): boolean => {
  return !isWails() && !isCapacitor();
};

/** Get current platform name */
export const getPlatform = (): 'wails' | 'capacitor' | 'browser' => {
  if (isWails()) return 'wails';
  if (isCapacitor()) return 'capacitor';
  return 'browser';
};

/**
 * Helper to save a Blob as a file cross-platform.
 * On Android (Capacitor), uses navigator.share() to allow saving/sharing the file.
 * On Desktop/Browser, uses the traditional <a> tag download approach.
 */
export const saveBlob = async (blob: Blob, filename: string): Promise<void> => {
  if (isCapacitor() && navigator.share && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: blob.type });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: filename,
        });
        return;
      }
    } catch (e) {
      console.warn('Web Share API failed, falling back to <a> click:', e);
    }
  }

  // Fallback for Desktop / Browser or if Share API fails
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

/**
 * Helper to download a file from a URL.
 * On Android (Capacitor), opens the URL in the system browser which triggers
 * Android's built-in download manager → file saved to Downloads folder.
 * On Desktop browser, uses the traditional fetch + <a> download approach.
 */
const downloadFile = async (url: string, filename: string): Promise<void> => {
  // Android Capacitor: open in system browser to trigger native download manager
  if (isCapacitor()) {
    // Opens in Chrome/system browser → Android download manager saves to Downloads
    window.open(url, '_system');
    return;
  }

  // Desktop browser: fetch blob and trigger <a> download
  const response = await fetch(url);
  if (!response.ok) {
    const errText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Export gagal (${response.status}): ${errText}`);
  }

  const blob = await response.blob();
  await saveBlob(blob, filename);
};

/**
 * Export Excel file with platform-aware logic:
 * - Wails: Uses IPC binding (downloads locally)
 * - Capacitor: Opens download URL in system browser → saves to Downloads
 * - Browser: Uses HTTP API + <a> download
 *
 * @param apiUrl - Full API base URL including /api prefix, e.g. "http://host:8080/api"
 */
export const exportToExcel = async (startDate: string, endDate: string, apiUrl: string): Promise<string> => {
  if (isWails()) {
    // Dynamic import to avoid breaking non-Wails builds
    try {
      const { ExportToExcel } = await import('../../wailsjs/go/main/App');
      return await ExportToExcel(startDate, endDate);
    } catch (e) {
      console.warn('Wails ExportToExcel not available, falling back to API');
    }
  }

  const url = `${apiUrl}/export/excel?start_date=${startDate}&end_date=${endDate}`;
  const filename = `Laporan_${startDate}_${endDate}.xlsx`;
  await downloadFile(url, filename);

  return filename;
};

/**
 * Export Payroll Excel file with platform-aware logic
 *
 * @param apiUrl - Full API base URL including /api prefix, e.g. "http://host:8080/api"
 */
export const exportPayrollToExcel = async (startDate: string, endDate: string, apiUrl: string): Promise<string> => {
  if (isWails()) {
    try {
      // @ts-ignore - dynamic Wails binding import
      const { ExportPayrollToExcel } = await import('../../wailsjs/go/main/App');
      return await ExportPayrollToExcel(startDate, endDate);
    } catch (e) {
      console.warn('Wails ExportPayrollToExcel not available, falling back to API');
    }
  }

  const url = `${apiUrl}/export/payroll?start_date=${startDate}&end_date=${endDate}`;
  const filename = `Penggajian_${startDate}_${endDate}.xlsx`;
  await downloadFile(url, filename);

  return filename;
};

/**
 * Export Inventory Stock Excel file with platform-aware logic
 *
 * @param apiUrl - Full API base URL including /api prefix, e.g. "http://host:8080/api"
 */
export const exportInventoryToExcel = async (apiUrl: string): Promise<string> => {
  if (isWails()) {
    try {
      // @ts-ignore - dynamic Wails binding import
      const { ExportInventoryToExcel } = await import('../../wailsjs/go/main/App');
      return await ExportInventoryToExcel();
    } catch (e) {
      console.warn('Wails ExportInventoryToExcel not available, falling back to API');
    }
  }

  const url = `${apiUrl}/export/inventory`;
  const filename = `Stock_${new Date().toISOString().split('T')[0]}.xlsx`;
  await downloadFile(url, filename);

  return filename;
};

/**
 * Export Attendance Excel file with platform-aware logic
 */
export const exportAttendanceToExcel = async (apiUrl: string): Promise<string> => {
  if (isWails()) {
    try {
      // @ts-ignore - dynamic Wails binding import
      const { ExportAttendanceToExcel } = await import('../../wailsjs/go/main/App');
      return await ExportAttendanceToExcel();
    } catch (e) {
      console.warn('Wails ExportAttendanceToExcel not available, falling back to API');
    }
  }

  const url = `${apiUrl}/export/attendance`;
  const filename = `Absensi_${new Date().toISOString().split('T')[0]}.xlsx`;
  await downloadFile(url, filename);

  return filename;
};

/**
 * Export System Logs Excel file with platform-aware logic
 */
export const exportSystemLogsToExcel = async (startDate: string, endDate: string, apiUrl: string): Promise<string> => {
  if (isWails()) {
    try {
      // @ts-ignore - dynamic Wails binding import
      const { ExportSystemLogsToExcel } = await import('../../wailsjs/go/main/App');
      return await ExportSystemLogsToExcel(startDate, endDate);
    } catch (e) {
      console.warn('Wails ExportSystemLogsToExcel not available, falling back to API');
    }
  }

  const url = `${apiUrl}/export/logs?start_date=${startDate}&end_date=${endDate}`;
  const filename = `SystemLog_${startDate}_${endDate}.xlsx`;
  await downloadFile(url, filename);

  return filename;
};
