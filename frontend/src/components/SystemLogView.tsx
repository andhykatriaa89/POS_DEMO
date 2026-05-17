import React, { useState, useEffect } from 'react';
import { Activity, Calendar, Download, RefreshCw, AlertCircle, Trash2, XCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GetSystemLogs, DeleteSystemLog, ClearSystemLogs } from '../apiClient';
import { SystemLog, Employee } from '../types';
import { useUI } from '../UIContext';
import { getLocalISODate } from '../lib/utils';
import ExcelJS from 'exceljs';
import { cn } from '../lib/utils';
import { exportSystemLogsToExcel } from '../lib/platform';
import { API_URL } from '../apiClient';

interface SystemLogViewProps {
  currentUser: Employee | null;
}

const SystemLogView: React.FC<SystemLogViewProps> = ({ currentUser }) => {
  const { showToast, confirmAction } = useUI();
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);

  // Set default view to today
  const [startDate, setStartDate] = useState(() => getLocalISODate(new Date()));
  const [endDate, setEndDate] = useState(() => getLocalISODate(new Date()));
  const [moduleFilter, setModuleFilter] = useState<string>('Semua');

  const availableModules = ['Semua', 'Kasir', 'Inventori', 'Keuangan', 'Penggajian', 'Pengeluaran', 'Absensi', 'Karyawan', 'Shift', 'Jadwal', 'Hak Akses', 'Pengaturan', 'Sistem'];

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await GetSystemLogs(startDate, endDate);
      setLogs(data || []);
    } catch (e: any) {
      console.error(e);
      showToast("Gagal memuat log sistem: " + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  const filteredLogs = logs.filter(log => {
    if (moduleFilter === 'Semua') return true;
    return log.module === moduleFilter;
  });

  const exportToExcel = async () => {
    try {
      await exportSystemLogsToExcel(startDate, endDate, API_URL);
      showToast('Export Excel berhasil', 'success');
    } catch (e: any) {
      showToast('Gagal export: ' + e.message, 'error');
    }
  };

  const handleDelete = (id: number) => {
    confirmAction({
      title: 'Hapus Log',
      message: 'Apakah Anda yakin ingin menghapus catatan aktivitas ini?',
      onConfirm: async () => {
        try {
          await DeleteSystemLog(id);
          showToast('Data log berhasil dihapus', 'success');
          loadData();
        } catch (e: any) {
          showToast('Gagal menghapus log: ' + e.message, 'error');
        }
      }
    });
  };

  const handleClearAll = () => {
    confirmAction({
      title: 'Bersihkan Seluruh Log',
      message: 'Tindakan ini akan menghapus SELURUH riwayat aktivitas sistem secara permanen. Lanjutkan?',
      type: 'danger',
      onConfirm: async () => {
        try {
          await ClearSystemLogs();
          showToast('Seluruh riwayat log berhasil dibersihkan', 'success');
          loadData();
        } catch (e: any) {
          showToast('Gagal membersihkan log: ' + e.message, 'error');
        }
      }
    });
  };

  const getModuleColor = (mod: string) => {
    switch (mod) {
      case 'Kasir': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'Inventori': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400';
      case 'Keuangan': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400';
      case 'Penggajian': return 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400';
      case 'Absensi': return 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400';
      case 'Karyawan': case 'Shift': case 'Jadwal': case 'Hak Akses': return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
      case 'Pengaturan': return 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300';
      case 'Sistem': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400';
      default: return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-400';
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-neutral-950 p-6 overflow-hidden">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
            <Activity className="text-brand-500" size={32} />
            LOG SISTEM & AKTIVITAS
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1 max-w-2xl">
            Audit Trail: Pantau seluruh riwayat aktivitas yang dilakukan oleh karyawan di dalam sistem.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto">
          <button onClick={loadData} className="px-5 py-2.5 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 hover:bg-slate-50 dark:hover:bg-neutral-800/80 text-slate-700 dark:text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95">
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          
          <button onClick={exportToExcel} disabled={filteredLogs.length === 0} className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition-all active:scale-95 disabled:opacity-50">
            <Download size={18} /> Export Excel
          </button>

          {(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
            <button onClick={handleClearAll} className="px-5 py-2.5 bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 font-bold rounded-xl flex items-center justify-center gap-2 hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors">
              <XCircle size={18} /> Bersihkan Log
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 mb-6 relative z-20">
        <div className="flex bg-white dark:bg-neutral-900 p-1.5 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm grow md:grow-0 items-center gap-2">
          <div className="flex items-center gap-3 px-3">
            <Calendar size={18} className="text-brand-500" />
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              className="bg-transparent border-none outline-none font-bold text-slate-700 dark:text-white text-sm w-36"
            />
          </div>
          <div className="w-px h-6 bg-slate-200 dark:bg-neutral-800 mx-1"></div>
          <div className="flex items-center gap-3 px-3">
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              className="bg-transparent border-none outline-none font-bold text-slate-700 dark:text-white text-sm w-36"
            />
          </div>
        </div>

        <div className="relative min-w-[200px]">
          <select 
            value={moduleFilter} 
            onChange={e => setModuleFilter(e.target.value)}
            className="w-full bg-white dark:bg-neutral-900 pl-10 pr-4 py-3 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm font-bold text-slate-700 dark:text-white appearance-none focus:ring-2 focus:ring-brand-500 outline-none transition-all"
          >
            {availableModules.map(mod => (
              <option key={mod} value={mod}>{mod}</option>
            ))}
          </select>
          <div className="absolute left-3 top-1/2 -translate-y-1/2 p-1.5 bg-slate-50 dark:bg-neutral-800 rounded-lg pointer-events-none">
             <Activity size={14} className="text-brand-500" />
          </div>
          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none">
             <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
          </div>
        </div>
      </div>

      <div className="flex-1 bg-white dark:bg-neutral-900 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden flex flex-col relative z-10">
        <div className="overflow-auto flex-1 p-0">
          {loading ? (
            <div className="h-full flex flex-col items-center justify-center p-12 text-slate-400">
              <RefreshCw size={40} className="animate-spin mb-4 text-brand-500" />
              <p className="font-medium animate-pulse">Memuat log sistem...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-12 text-center text-slate-400">
              <Activity size={48} className="mb-4 opacity-50 text-slate-300" />
              <p className="text-lg font-bold text-slate-500">Belum ada aktivitas tercatat</p>
              <p className="text-sm">Log kosong pada rentang waktu atau filter modul yang dipilih.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse relative">
              <thead className="sticky top-0 bg-slate-100 dark:bg-neutral-950/80 backdrop-blur-md z-10 shadow-sm">
                <tr>
                  <th className="px-6 py-4 text-xs font-black tracking-wider text-slate-500 uppercase">Waktu</th>
                  <th className="px-6 py-4 text-xs font-black tracking-wider text-slate-500 uppercase">Karyawan</th>
                  <th className="px-6 py-4 text-xs font-black tracking-wider text-slate-500 uppercase">Modul</th>
                  <th className="px-6 py-4 text-xs font-black tracking-wider text-slate-500 uppercase">Aktivitas</th>
                  {(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
                    <th className="px-6 py-4 text-xs font-black tracking-wider text-slate-500 uppercase text-right">Hapus</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800/50">
                {filteredLogs.map(log => (
                  <motion.tr 
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={log.id} 
                    className="hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors group"
                  >
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-slate-700 dark:text-slate-300 whitespace-nowrap">
                        {new Date(log.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </div>
                      <div className="text-xs font-mono text-slate-500">
                        {new Date(log.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800 dark:text-white">{log.employee_name}</div>
                      <div className="text-xs text-slate-500 p-0.5 rounded px-2 w-fit bg-slate-100 dark:bg-neutral-800 mt-1">{log.role_name}</div>
                    </td>
                    <td className="px-6 py-4">
                       <span className={cn("px-2.5 py-1 text-xs font-bold rounded-lg uppercase tracking-wider", getModuleColor(log.module))}>
                        {log.module}
                       </span>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed font-medium">
                        {log.action}
                      </p>
                    </td>
                    {(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => handleDelete(log.id)}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all opacity-0 group-hover:opacity-100"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    )}
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default SystemLogView;
