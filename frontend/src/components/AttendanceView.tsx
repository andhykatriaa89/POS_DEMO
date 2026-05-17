import React, { useState, useEffect } from 'react';
import { Clock, CheckCircle2, Lock, Delete, Download, Calendar, Activity, Trash2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { AttendanceRecord, Employee, Schedule } from '../types';
import { ClockIn as WailsClockIn, GetAllEmployees, GetSchedulesByDate, DeleteAttendance } from '../apiClient';
import ExcelJS from 'exceljs';
import { useUI } from '../UIContext';
import { getLocalISODate } from '../lib/utils';
import { exportAttendanceToExcel } from '../lib/platform';
import { API_URL } from '../apiClient';

interface AttendanceViewProps {
  attendances: AttendanceRecord[];
  loadData: () => Promise<void>;
  currentUser: Employee | null;
  hasPermission: (permission: string) => boolean;
}

const AttendanceView: React.FC<AttendanceViewProps> = ({ attendances, loadData, currentUser, hasPermission }) => {
  const { showToast, confirmAction, logSystem } = useUI();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');



  useEffect(() => {
    const load = async () => {
      try {
        const emps = await GetAllEmployees();
        setEmployees(emps || []);
        const today = getLocalISODate();
        const sc = await GetSchedulesByDate(today);
        setSchedules(sc || []);
      } catch (e) {
        console.error(e);
      }
    };
    load();
  }, [attendances]);

  const getInitials = (name: string) => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const getAttendanceForEmployee = (staffId: string) => {
    return attendances.find(a => a.staff_id === staffId);
  };

  const getScheduleForEmployee = (empId: number) => {
    return schedules.find(s => s.employee_id === empId);
  };

  const handlePinInput = (digit: string) => {
    if (pin.length >= 4) return;
    const newPin = pin + digit;
    setPin(newPin);
    setError('');

    if (newPin.length === 4 && selectedEmployee) {
      handleClockIn(newPin);
    }
  };

  const handleBackspace = () => {
    setPin(prev => prev.slice(0, -1));
    setError('');
  };

  const handleClockIn = async (pinValue: string) => {
    if (!selectedEmployee) return;
    try {
      await WailsClockIn(selectedEmployee.staff_id, pinValue);
      // Wait, is it appropriate to log attendance? Yes, but usually attendance IS the log. 
      // The user requested: "seluruh role melakukan aktifitas di sisem akan terlog". 
      // We'll log the Clock In. But note we use currentUser here? No, ClockIn is pin-based, so the person clocking in is `selectedEmployee.name`.
      // We don't have logSystem if nobody is logged into POS, but App.tsx guarantees currentUser is present (someone must be logged into desktop to view AttendanceView).
      logSystem('Absensi', `${selectedEmployee.name} melakukan absensi masuk (Clock In)`);
      
      setSelectedEmployee(null);
      setPin('');
      setError('');
      loadData();
    } catch (e: any) {
      setError(e.toString());
      setPin('');
    }
  };

  const handleDeleteLog = async (id: number) => {
    confirmAction({
      title: 'Hapus Log Absensi',
      message: 'Apakah Anda yakin ingin menghapus log absensi ini? Tindakan ini tidak dapat dibatalkan.',
      onConfirm: async () => {
        try {
          const log = attendances.find(a => a.id === id);
          await DeleteAttendance(id);
          if (log) logSystem('Absensi', `Menghapus log absensi milik: ${log.employee_name}`);
          loadData();
          showToast("Log absensi berhasil dihapus", 'success');
        } catch (e: any) {
          showToast("Gagal menghapus log: " + e.toString(), 'error');
        }
      }
    });
  };

  const exportToExcel = async () => {
    try {
      await exportAttendanceToExcel(API_URL);
      showToast(`Log Absensi berhasil diexport!`, 'success');
    } catch (e: any) {
      showToast("Gagal export: " + e.toString(), 'error');
    }
  };

  const todayStr = new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  
  const totalHadir = attendances.length;
  const totalTerlambat = attendances.filter(a => a.late_minutes && a.late_minutes > 0).length;
  const totalTepatWaktu = totalHadir - totalTerlambat;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-3xl font-bold mb-1">Staff Attendance</h2>
          <p className="text-slate-500">Klik foto staf untuk melakukan absen masuk / keluar.</p>
        </div>
        <div className="flex gap-3">
          <div className="bg-white dark:bg-neutral-900 technical:bg-white px-4 py-2 rounded-xl border border-slate-200 dark:border-neutral-800 technical:border-black flex items-center gap-2">
            <Clock size={18} className="text-slate-400" />
            <span className="font-bold">{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        </div>
      </div>

      {/* Staff Grid — Selectable for Clock in */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {employees.map((emp) => {
          const att = getAttendanceForEmployee(emp.staff_id);
          const sch = getScheduleForEmployee(emp.id);
          const isOff = sch?.is_off;

          return (
            <button
              key={emp.id}
              onClick={() => { setSelectedEmployee(emp); setPin(''); setError(''); }}
              className={cn(
                "flex flex-col items-center gap-3 p-6 rounded-3xl border shadow-sm transition-all hover:scale-[1.02] active:scale-95 text-center",
                isOff
                  ? "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800/30 opacity-60"
                  : att?.status === 'working'
                    ? "bg-green-50 dark:bg-green-900/10 border-green-200 dark:border-green-800/30"
                    : att?.status === 'completed'
                      ? "bg-slate-50 dark:bg-neutral-800/50 border-slate-200 dark:border-neutral-700"
                      : "bg-white dark:bg-neutral-900 border-slate-200 dark:border-neutral-800 hover:border-brand-500"
              )}
            >
              <div className="relative">
                {emp.avatar ? (
                  <img src={emp.avatar} className="w-16 h-16 rounded-full object-cover border-4 border-slate-50 dark:border-neutral-800" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-brand-600 flex items-center justify-center text-white text-lg font-black border-4 border-slate-50 dark:border-neutral-800">
                    {getInitials(emp.name)}
                  </div>
                )}
                {att && (
                  <div className={cn(
                    "absolute bottom-0 right-0 w-5 h-5 rounded-full border-3 border-white dark:border-neutral-900",
                    att.status === 'working' ? "bg-green-500" : "bg-slate-400"
                  )} />
                )}
              </div>

              <div>
                <h4 className="font-bold text-sm">{emp.name}</h4>
                <p className="text-xs text-slate-400">{emp.role}</p>
              </div>

              {/* Schedule/Status Label */}
              {isOff ? (
                <span className="px-3 py-1 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 text-[10px] font-bold uppercase rounded-lg">OFF / Libur</span>
              ) : att ? (
                <div className="text-center">
                  <span className={cn(
                    "px-3 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider",
                    att.status === 'working' ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" : "bg-slate-100 text-slate-500 dark:bg-neutral-800 dark:text-neutral-400"
                  )}>{att.status === 'working' ? 'Masuk' : 'Selesai'}</span>
                  <p className="text-[10px] text-slate-400 mt-1 font-mono">
                    {new Date(att.clock_in_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                    {att.clock_out_time ? ` - ${new Date(att.clock_out_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}` : ''}
                  </p>
                  {(att.late_minutes ?? 0) > 0 && (
                    <p className="text-[10px] text-red-500 font-bold mt-1">Telat {att.late_minutes} mnt</p>
                  )}
                </div>
              ) : sch ? (
                <span className="px-3 py-1 bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400 text-[10px] font-bold uppercase rounded-lg">{sch.shift_name}</span>
              ) : (
                <span className="text-[10px] text-slate-400">Belum Absen</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Log Absensi Hari Ini */}
      <div className="mt-8 bg-white dark:bg-neutral-900 technical:bg-white rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black overflow-hidden shadow-sm">
        <div className="p-6 border-b border-slate-100 dark:border-neutral-800 technical:border-black flex justify-between items-center bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-100 dark:bg-brand-900/30 text-brand-600 rounded-xl flex items-center justify-center">
              <Activity size={20} />
            </div>
            <div>
              <h3 className="font-bold text-lg">📋 LOG ABSENSI</h3>
              <p className="text-sm text-slate-500">{todayStr}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button className="px-4 py-2 bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 technical:border technical:border-black rounded-xl text-sm font-bold flex items-center gap-2 transition-colors">
              <Calendar size={16} /> Filter Tanggal
            </button>
            <button onClick={exportToExcel} className="px-4 py-2 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 hover:bg-green-200 transition-colors technical:border technical:border-black rounded-xl text-sm font-bold flex items-center gap-2">
              <Download size={16} /> Export Excel
            </button>
          </div>
        </div>
        
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 border-b border-slate-200 dark:border-neutral-800 technical:border-black">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Nama</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Shift</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Jam Masuk</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                {(currentUser?.role_id === 1) && <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800 technical:divide-black">
              {attendances.map((a, i) => {
                const shiftName = a.shift_name || '-';
                const time = new Date(a.clock_in_time).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                const isLate = (a.late_minutes ?? 0) > 0;
                
                return (
                  <tr key={i} className={cn("hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors", isLate && "bg-red-50/30 dark:bg-red-900/10")}>
                    <td className="px-6 py-4 font-bold text-sm">{a.employee_name}</td>
                    <td className="px-6 py-4 text-slate-500 font-medium text-sm">{shiftName}</td>
                    <td className="px-6 py-4 font-mono font-medium text-sm">{time}</td>
                    <td className="px-6 py-4">
                      {isLate ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 rounded-lg text-xs font-bold uppercase tracking-wider">
                          ⚠️ Terlambat {a.late_minutes} menit
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 rounded-lg text-xs font-bold uppercase tracking-wider">
                          ✅ Tepat Waktu
                        </span>
                      )}
                    </td>
                    {(currentUser?.role_id === 1) && (
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => handleDeleteLog(a.id)}
                          className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-all"
                          title="Hapus Log"
                        >
                          <Trash2 size={16} />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {attendances.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-6 py-8 text-center text-slate-500">
                    Belum ada data absensi hari ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="p-6 bg-slate-50 dark:bg-neutral-950/50 border-t border-slate-200 dark:border-neutral-800 flex gap-8 technical:border-black">
          <div>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-wider mb-1">Total Hadir</p>
            <p className="text-2xl font-black">{totalHadir} <span className="text-sm font-normal text-slate-500">orang</span></p>
          </div>
          <div>
            <p className="text-xs text-green-600 uppercase font-bold tracking-wider mb-1">Tepat Waktu</p>
            <p className="text-2xl font-black text-green-600 flex items-baseline gap-2">
              {totalTepatWaktu} 
              <span className="text-sm font-normal text-green-600/60">({totalHadir ? Math.round((totalTepatWaktu/totalHadir)*100) : 0}%)</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-red-600 uppercase font-bold tracking-wider mb-1">Terlambat</p>
            <p className="text-2xl font-black text-red-600 flex items-baseline gap-2">
              {totalTerlambat} 
              <span className="text-sm font-normal text-red-600/60">({totalHadir ? Math.round((totalTerlambat/totalHadir)*100) : 0}%)</span>
            </p>
          </div>
        </div>
      </div>

      {/* PIN Modal */}
      {selectedEmployee && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
            <div className="p-8 flex flex-col items-center gap-4">
              {/* Employee info */}
              {selectedEmployee.avatar ? (
                <img src={selectedEmployee.avatar} className="w-20 h-20 rounded-full object-cover border-4 border-slate-100 dark:border-neutral-800" referrerPolicy="no-referrer" />
              ) : (
                <div className="w-20 h-20 rounded-full bg-brand-600 flex items-center justify-center text-white text-2xl font-black border-4 border-slate-100 dark:border-neutral-800">
                  {getInitials(selectedEmployee.name)}
                </div>
              )}
              <div className="text-center">
                <h3 className="text-xl font-bold">{selectedEmployee.name}</h3>
                <p className="text-sm text-slate-400">{selectedEmployee.role}</p>
              </div>

              {/* PIN dots */}
              <div className="flex gap-4 my-2">
                {[0, 1, 2, 3].map(i => (
                  <div key={i} className={cn(
                    "w-4 h-4 rounded-full transition-all duration-200",
                    i < pin.length ? "bg-brand-500 scale-110 shadow-lg shadow-brand-500/30" : "bg-slate-200 dark:bg-neutral-700"
                  )} />
                ))}
              </div>

              {error && <p className="text-red-500 text-sm font-medium">{error}</p>}

              {/* Numpad */}
              <div className="grid grid-cols-3 gap-2 w-full max-w-[240px]">
                {['1','2','3','4','5','6','7','8','9','','0','del'].map(key => {
                  if (key === '') return <div key="empty" />;
                  if (key === 'del') return (
                    <button key="del" onClick={handleBackspace} className="aspect-square rounded-xl bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 flex items-center justify-center text-slate-400 transition-all active:scale-90">
                      <Delete size={20} />
                    </button>
                  );
                  return (
                    <button key={key} onClick={() => handlePinInput(key)} className="aspect-square rounded-xl bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 flex items-center justify-center text-xl font-bold text-slate-700 dark:text-white transition-all active:scale-90">
                      {key}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
              <button onClick={() => { setSelectedEmployee(null); setPin(''); setError(''); }} className="w-full py-3 text-slate-400 font-bold hover:text-slate-600 dark:hover:text-slate-300 transition-colors">
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Toast Notification */}
    </div>
  );
};

export default AttendanceView;
