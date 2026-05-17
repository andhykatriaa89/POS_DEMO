import React, { useState, useEffect } from 'react';
import { 
  DollarSign, 
  Plus, 
  Trash2, 
  User, 
  Calendar, 
  FileText,
  AlertCircle,
  Download
} from 'lucide-react';
import { 
  GetAllEmployees,
  CreateSalary, 
  GetSalaries, 
  DeleteSalary,
  CreateExpense,
  API_URL
} from '../apiClient';
import { useUI } from '../UIContext';
import * as database from '../types';
import { cn, getLocalISODate } from '../lib/utils';
import CurrencyInput from './CurrencyInput';
import { exportPayrollToExcel } from '../lib/platform';

const ABSOLUTE_ROLES = ['Owner', 'Super Admin'];

interface PayrollViewProps {
  hasPermission: (perm: string) => boolean;
}

const PayrollView: React.FC<PayrollViewProps> = ({ hasPermission }) => {
  const { showToast, confirmAction, logSystem } = useUI();
  const [employees, setEmployees] = useState<database.Employee[]>([]);
  const [salaries, setSalaries] = useState<database.Salary[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Form State
  const [employeeName, setEmployeeName] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [paidDate, setPaidDate] = useState(getLocalISODate());
  const [paymentMethod, setPaymentMethod] = useState('BCA');

  const canManage = hasPermission('PAYROLL_MANAGE');

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const currentYear = new Date().getFullYear();
      const currentMonth = new Date().getMonth();
      const startD = getLocalISODate(new Date(currentYear, currentMonth, 1));
      const endD = getLocalISODate(new Date(currentYear, currentMonth + 1, 0));

      const [empList, salList] = await Promise.all([
        GetAllEmployees(),
        GetSalaries(startD, endD)
      ]);
      setEmployees(empList);
      setSalaries(salList);
    } catch (err) {
      console.error('Failed to load payroll data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async () => {
    if (!employeeName || !amount || parseFloat(amount) <= 0) {
      showToast('Mohon lengkapi data dengan benar', 'error');
      return;
    }

    try {
      await CreateSalary(employeeName, parseFloat(amount), notes, paidDate, paymentMethod);
      
      logSystem('Penggajian', `Membayarkan gaji: ${employeeName} sebesar Rp ${parseFloat(amount).toLocaleString('id-ID')} (${paymentMethod})`);

      setIsModalOpen(false);
      resetForm();
      loadData();
      showToast('Gaji berhasil disimpan dan dicatat sebagai pengeluaran', 'success');
    } catch (err: any) {
      showToast('Gagal menyimpan gaji: ' + err.toString(), 'error');
    }
  };

  const handleDelete = (id: number) => {
    confirmAction({
      title: 'Hapus Catatan Gaji',
      message: 'Apakah Anda yakin ingin menghapus catatan pembayaran gaji ini?',
      onConfirm: async () => {
        try {
          const sal = salaries.find(s => s.id === id);
          await DeleteSalary(id);
          if (sal) {
            logSystem('Penggajian', `Membatalkan gaji: ${sal.employee_name} Rp ${sal.amount.toLocaleString('id-ID')}`);
          }
          loadData();
          showToast('Catatan gaji berhasil dihapus', 'success');
        } catch (err: any) {
          showToast('Gagal menghapus: ' + err.toString(), 'error');
        }
      }
    });
  };

  const resetForm = () => {
    setEmployeeName('');
    setAmount('');
    setNotes('');
    setPaidDate(getLocalISODate());
    setPaymentMethod('BCA');
  };

  if (!canManage) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-center">
        <div className="w-20 h-20 bg-red-50 dark:bg-red-900/20 rounded-full flex items-center justify-center mb-6 text-red-500">
          <AlertCircle size={40} />
        </div>
        <h2 className="text-2xl font-bold text-slate-800 dark:text-white mb-2">Akses Terbatas</h2>
        <p className="text-slate-500 dark:text-slate-400 max-w-md">
          Anda tidak memiliki izin (`PAYROLL_MANAGE`) untuk mengakses fitur Penggajian.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-slate-50 dark:bg-neutral-950 p-6 overflow-hidden">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
        <div>
          <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight flex items-center gap-3">
            <DollarSign className="text-brand-500" size={32} />
            PENGGAJIAN KARYAWAN
          </h1>
          <p className="text-slate-500 dark:text-slate-400 font-medium mt-1">
            Input manual pengeluaran gaji karyawan
          </p>
        </div>
        
        <div className="flex gap-3">
          <button
            onClick={async () => {
              try {
                const currentYear = new Date().getFullYear();
                const currentMonth = new Date().getMonth();
                const startD = getLocalISODate(new Date(currentYear, currentMonth, 1));
                const endD = getLocalISODate(new Date(currentYear, currentMonth + 1, 0));
                
                showToast('Menyiapkan file Excel...', 'info');
                const filePath = await exportPayrollToExcel(startD, endD, API_URL);
                showToast(`Laporan penggajian berhasil disimpan!\n\n${filePath}`, 'success');
              } catch (e: any) {
                showToast('Gagal export: ' + e.toString(), 'error');
              }
            }}
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-95 transition-all"
          >
            <Download size={20} />
            Export Excel
          </button>
          <button 
            onClick={() => setIsModalOpen(true)}
            className="bg-brand-500 text-white px-6 py-3 rounded-2xl font-bold hover:bg-brand-600 transition-all shadow-lg shadow-brand-500/25 flex items-center gap-2 active:scale-95"
          >
            <Plus size={20} />
            Catat Gaji Baru
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-neutral-900 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm flex-1 overflow-hidden flex flex-col">
        <div className="overflow-y-auto flex-1 no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-neutral-950 border-b border-slate-200 dark:border-neutral-800">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Tgl Dibayar</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Nama Karyawan</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Sumber Dana</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Nominal</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Catatan</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
              {salaries.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                  <td className="px-6 py-4 font-medium text-slate-600 dark:text-slate-300">
                    {new Date(s.paid_date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                       <User size={16} className="text-brand-500" />
                       <span className="font-bold text-slate-800 dark:text-white">{s.employee_name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-slate-100 dark:bg-neutral-800 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-500">
                      {s.payment_method || '-'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono font-bold text-emerald-600 dark:text-emerald-400">
                    Rp {s.amount.toLocaleString('id-ID')}
                  </td>
                  <td className="px-6 py-4 text-slate-500 dark:text-slate-400 italic text-sm">
                    {s.notes || '-'}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => handleDelete(s.id)}
                      className="text-slate-400 hover:text-red-500 transition-colors p-2 bg-slate-50 dark:bg-neutral-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20"
                    >
                      <Trash2 size={18} />
                    </button>
                  </td>
                </tr>
              ))}
              {salaries.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-slate-500 dark:text-slate-400">
                    Belum ada catatan gaji untuk periode ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setIsModalOpen(false)} />
          <div className="relative bg-white dark:bg-neutral-900 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-8 border-b border-slate-100 dark:border-neutral-800">
              <h3 className="text-2xl font-black text-slate-800 dark:text-white flex items-center gap-3">
                <DollarSign className="p-1.5 bg-brand-500 text-white rounded-xl" size={32} />
                Input Gaji Karyawan
              </h3>
            </div>
            
            <div className="p-8 space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                  <User size={14} /> Nama Karyawan / Penerima
                </label>
                <input 
                  type="text"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="Ketik nama karyawan..."
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 focus:ring-2 focus:ring-brand-500 outline-none font-bold"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                  <DollarSign size={14} /> Nominal Gaji (Rp)
                </label>
                <CurrencyInput 
                  value={amount}
                  onChange={setAmount}
                  placeholder="0"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                  <DollarSign size={14} /> Sumber Dana / Pembayaran
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 focus:ring-2 focus:ring-brand-500 outline-none font-bold"
                >
                  <optgroup label="Rekening Bank">
                    <option value="BCA"> Bank BCA</option>
                    <option value="Mandiri"> Bank Mandiri</option>
                    <option value="BNI"> Bank BNI</option>
                    <option value="BRI"> Bank BRI</option>
                  </optgroup>
                  <optgroup label="Dompet Digital">
                    <option value="DANA"> DANA</option>
                    <option value="ShopeePay"> ShopeePay</option>
                    <option value="GoPay"> GoPay</option>
                    <option value="OVO"> OVO</option>
                  </optgroup>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                    <Calendar size={14} /> Tgl Bayar
                  </label>
                  <input 
                    type="date"
                    value={paidDate}
                    onChange={(e) => setPaidDate(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 focus:ring-2 focus:ring-brand-500 outline-none font-bold"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-2">
                    <FileText size={14} /> Catatan
                  </label>
                  <input 
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Bonus, Potongan, dll"
                    className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 focus:ring-2 focus:ring-brand-500 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="p-8 bg-slate-50 dark:bg-neutral-950 flex gap-4">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="flex-1 px-6 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-neutral-800 transition-colors"
              >
                Batal
              </button>
              <button 
                onClick={handleCreate}
                className="flex-1 px-6 py-4 rounded-2xl font-bold bg-brand-500 text-white shadow-lg shadow-brand-500/25 hover:bg-brand-600 active:scale-95 transition-all"
              >
                Simpan Record
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PayrollView;
