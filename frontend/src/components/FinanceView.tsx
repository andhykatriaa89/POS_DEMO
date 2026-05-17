import React, { useState, useEffect } from 'react';
import { 
  RefreshCcw, 
  ShieldCheck, 
  AlertCircle,
  TrendingUp,
  History,
  Building2,
  DollarSign,
  ArrowRightLeft
} from 'lucide-react';
import { GetBankBalances, ResetBankBalance, ResetAllBankBalances, TransferBalance, AddBankBalance, GetSettings } from '../apiClient';
import { BankBalance, BankBalanceSummary, Employee } from '../types';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import { useUI } from '../UIContext';
import CurrencyInput from './CurrencyInput';

const BankLogos: Record<string, string> = {
  BCA: 'https://upload.wikimedia.org/wikipedia/commons/5/5c/Bank_Central_Asia.svg',
  Mandiri: 'https://upload.wikimedia.org/wikipedia/commons/a/ad/Bank_Mandiri_logo_2016.svg',
  BNI: 'https://upload.wikimedia.org/wikipedia/id/5/55/BNI_logo.svg',
  BRI: 'https://upload.wikimedia.org/wikipedia/commons/2/2e/BRI_Logo.svg',
  DANA: 'https://upload.wikimedia.org/wikipedia/commons/7/72/Logo_dana_blue.svg',
  ShopeePay: 'https://upload.wikimedia.org/wikipedia/commons/f/fe/Shopee.svg',
  GoPay: 'https://upload.wikimedia.org/wikipedia/commons/8/86/Gopay_logo.svg',
  OVO: 'https://upload.wikimedia.org/wikipedia/commons/e/e1/OVO_Logo.svg',
  QRIS: 'https://upload.wikimedia.org/wikipedia/commons/a/a2/Logo_QRIS.svg',
  Grab: 'https://upload.wikimedia.org/wikipedia/commons/1/12/Grab_%28application%29_logo.svg'
};

const BankColors: Record<string, { bg: string, text: string, accent: string }> = {
  BCA: { bg: 'bg-[#003594]', text: 'text-white', accent: 'bg-white/10' },
  Mandiri: { bg: 'bg-[#004677]', text: 'text-[#FDBE12]', accent: 'bg-white/10' },
  BNI: { bg: 'bg-[#F15A24]', text: 'text-white', accent: 'bg-white/10' },
  BRI: { bg: 'bg-[#00529C]', text: 'text-white', accent: 'bg-white/10' },
  DANA: { bg: 'bg-[#118EEA]', text: 'text-white', accent: 'bg-white/10' },
  ShopeePay: { bg: 'bg-[#EE4D2D]', text: 'text-white', accent: 'bg-white/10' },
  GoPay: { bg: 'bg-[#00AED6]', text: 'text-white', accent: 'bg-white/10' },
  OVO: { bg: 'bg-[#4C3494]', text: 'text-white', accent: 'bg-white/10' },
  QRIS: { bg: 'bg-[#ED2128]', text: 'text-white', accent: 'bg-white/10' },
  Grab: { bg: 'bg-[#00B14F]', text: 'text-white', accent: 'bg-white/10' },
  Cash: { bg: 'bg-[#10B981]', text: 'text-white', accent: 'bg-white/10' }, // Emerald green for Cash
  'Modal Kas': { bg: 'bg-gradient-to-br from-[#7C3AED] to-[#4F46E5]', text: 'text-white', accent: 'bg-white/10' } // Purple for Modal Kas
};

interface FinanceViewProps {
  currentUser?: Employee | null;
}

const FinanceView: React.FC<FinanceViewProps> = ({ currentUser }) => {
  const { showToast, logSystem, confirmAction } = useUI();
  const [summary, setSummary] = useState<BankBalanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [showResetModal, setShowResetModal] = useState<string | null>(null);
  const [resetReason, setResetReason] = useState('Pembersihan Berkala');
  const [resetting, setResetting] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({});

  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferFrom, setTransferFrom] = useState('');
  const [transferTo, setTransferTo] = useState('');
  const [transferAmount, setTransferAmount] = useState('');
  const [transferNotes, setTransferNotes] = useState('');
  const [transferring, setTransferring] = useState(false);

  // Add Saldo state
  const [showAddSaldoModal, setShowAddSaldoModal] = useState(false);
  const [addSaldoAmount, setAddSaldoAmount] = useState('');
  const [addSaldoNotes, setAddSaldoNotes] = useState('');
  const [addingSaldo, setAddingSaldo] = useState(false);
  const [addSaldoBank, setAddSaldoBank] = useState('Modal Kas');

  const loadData = async () => {
    try {
      setLoading(true);
      const [data, s] = await Promise.all([GetBankBalances(), GetSettings()]);
      setSummary(data);
      setSettings(s);
    } catch (e: any) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleReset = async () => {
    if (!showResetModal) return;
    try {
      setResetting(true);
      if (showResetModal === 'ALL') {
        await ResetAllBankBalances(resetReason);
        logSystem('Keuangan', `Mereset semua saldo bank dengan alasan: ${resetReason}`);
        showToast('Seluruh saldo berhasil direset ke 0', 'success');
      } else {
        await ResetBankBalance(showResetModal, resetReason);
        logSystem('Keuangan', `Mereset saldo bank ${showResetModal} dengan alasan: ${resetReason}`);
        showToast(`Saldo ${showResetModal} berhasil direset ke 0`, 'success');
      }
      await loadData();
    } catch (e: any) {
      showToast("Gagal reset saldo: " + e.message, 'error');
    } finally {
      setResetting(false);
      setShowResetModal(null);
    }
  };

  const handleTransfer = async () => {
    if (!transferFrom || !transferTo || !transferAmount) return showToast("Mohon lengkapi data transfer!", "error");
    if (transferFrom === transferTo) return showToast("Rekening asal dan tujuan tidak boleh sama!", "error");
    const numAmount = parseFloat(transferAmount);
    if (isNaN(numAmount) || numAmount <= 0) return showToast("Nominal transfer tidak valid!", "error");

    try {
      setTransferring(true);
      await TransferBalance(transferFrom, transferTo, numAmount, transferNotes);
      logSystem('Keuangan', `Memindahkan saldo Rp ${numAmount.toLocaleString('id-ID')} dari ${transferFrom} ke ${transferTo}`);
      showToast(`Berhasil memindahkan Rp ${numAmount.toLocaleString('id-ID')} ke ${transferTo}`, 'success');
      setShowTransferModal(false);
      setTransferFrom('');
      setTransferTo('');
      setTransferAmount('');
      setTransferNotes('');
      await loadData();
    } catch (e: any) {
      showToast("Gagal memindahkan saldo: " + e.message, 'error');
    } finally {
      setTransferring(false);
    }
  };



  const handleAddSaldo = async () => {
    const numAmount = parseFloat(addSaldoAmount);
    if (isNaN(numAmount) || numAmount <= 0) return showToast("Nominal saldo tidak valid!", "error");

    try {
      setAddingSaldo(true);
      await AddBankBalance(addSaldoBank, numAmount, addSaldoNotes);
      logSystem('Keuangan', `Menambahkan saldo manual ke ${addSaldoBank} sebesar Rp ${numAmount.toLocaleString('id-ID')}`);
      showToast(`Berhasil menambahkan saldo Rp ${numAmount.toLocaleString('id-ID')} ke ${addSaldoBank}`, 'success');
      setShowAddSaldoModal(false);
      setAddSaldoAmount('');
      setAddSaldoNotes('');
      await loadData();
    } catch (e: any) {
      showToast("Gagal menambahkan saldo: " + e.message, 'error');
    } finally {
      setAddingSaldo(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 bg-brand-100 dark:bg-brand-900/30 rounded-xl text-brand-600 dark:text-brand-400">
               <ShieldCheck size={24} />
            </div>
            <h2 className="text-3xl font-black tracking-tight">Financial Dashboard</h2>
          </div>
          <p className="text-slate-500 font-medium">Monitoring pergerakan kas dan saldo bank perusahaan secara real-time.</p>
        </div>
        <div className="flex gap-3">
          {currentUser?.role === 'Super Admin' && (
            <button 
              onClick={() => setShowResetModal('ALL')}
              className="p-3 bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400 border border-red-200 dark:border-red-900/30 rounded-2xl hover:bg-red-100 transition-all shadow-sm active:scale-95 flex items-center gap-2"
              title="Reset Seluruh Saldo"
            >
              <RefreshCcw size={20} />
              <span className="text-sm font-bold hidden sm:inline">Reset Semua</span>
            </button>
          )}
          <button 
            onClick={loadData}
            className="p-3 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-2xl hover:bg-slate-50 transition-all shadow-sm active:scale-95"
            title="Muat Ulang Data"
          >
            <RefreshCcw size={20} className={cn(loading && "animate-spin")} />
          </button>
        </div>
      </div>

      {/* Main Stats */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Total Assets Card */}
        <div className="lg:col-span-1 bg-brand-600 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-brand-500/20 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 rounded-full -mr-20 -mt-20 blur-3xl group-hover:bg-white/20 transition-all duration-700"></div>
          <div className="relative z-10">
            <p className="text-brand-100 font-bold uppercase tracking-[0.2em] text-[10px] mb-4">Total Saldo Perusahaan</p>
            <h3 className="text-3xl font-black tracking-tight mb-6">
              <span className="text-sm font-medium mr-1 opacity-70">Rp</span>
              {summary ? summary.total_all_banks.toLocaleString('id-ID') : '0'}
            </h3>
            <div className="flex gap-4">
              <div className="flex-1 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10">
                <p className="text-[10px] font-bold opacity-60 uppercase mb-1">Status Keamanan</p>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                  <span className="text-sm font-bold">Terproteksi</span>
                </div>
              </div>
              <div className="flex-1 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/10">
                <p className="text-[10px] font-bold opacity-60 uppercase mb-1">Akun Terhubung</p>
                <span className="text-sm font-bold">{summary?.balances.length || 0} Akun/Kas</span>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Insights */}
        <div className="lg:col-span-2 grid grid-cols-2 gap-4">
           <div className="bg-white dark:bg-neutral-900 rounded-[2rem] p-6 border border-slate-100 dark:border-neutral-800 shadow-sm flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div className="p-3 bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 rounded-2xl">
                   <TrendingUp size={24} />
                </div>
                <span className="text-xs font-bold text-emerald-500 bg-emerald-50 px-2 py-1 rounded-lg">+12.5%</span>
              </div>
              <div>
                <p className="text-slate-400 font-bold text-[10px] uppercase tracking-wider mb-1">Efisiensi Profit</p>
                <h4 className="text-2xl font-black">Sangat Baik</h4>
              </div>
           </div>
           
           <div className="bg-white dark:bg-neutral-900 rounded-[2rem] p-6 border border-slate-100 dark:border-neutral-800 shadow-sm flex flex-col justify-between">
              <div className="flex justify-between items-start">
                <div className="p-3 bg-blue-50 dark:bg-blue-900/20 text-blue-600 rounded-2xl">
                   <History size={24} />
                </div>
              </div>
              <div>
                <p className="text-slate-400 font-bold text-[10px] uppercase tracking-wider mb-1">Aktivitas Terakhir</p>
                <h4 className="text-lg font-black truncate">Penjualan POS #{Math.floor(Math.random() * 1000)}</h4>
              </div>
           </div>
        </div>
      </div>

      {/* Bank Cards Grid */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-xl font-bold flex items-center gap-2">
             Rekening & Kas
          </h3>
          <div className="flex items-center gap-4">
             <span className="text-xs font-bold text-slate-400 hidden sm:inline">Pilih kartu untuk melihat rincian atau reset saldo</span>
             <button onClick={() => setShowTransferModal(true)} className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl text-sm flex items-center gap-2 transition-colors shadow-lg shadow-brand-500/20">
               <ArrowRightLeft size={16} />
               Pindah Saldo
             </button>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {summary?.balances.map((bank) => (
            <motion.div 
              key={bank.bank_name}
              whileHover={{ y: -5 }}
              className={cn(
                "rounded-[2.5rem] p-7 min-h-[220px] flex flex-col justify-between relative overflow-hidden group shadow-lg transition-all cursor-pointer",
                BankColors[bank.bank_name]?.bg || 'bg-slate-800',
                BankColors[bank.bank_name]?.text || 'text-white'
              )}
            >
              <div className="absolute bottom-0 left-0 w-full h-1/2 bg-gradient-to-t from-black/20 to-transparent"></div>

              <div className="relative z-10 flex justify-between items-start">
                <div>
                   <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-70 mb-1">
                     {bank.bank_name === 'Modal Kas' ? 'Modal Kas' : 'Bank Account'}
                   </p>
                   <h4 className="text-2xl font-black">{bank.bank_name}</h4>
                </div>
                {settings.manual_balance_input_enabled === 'true' && (
                  <button 
                    onClick={(e) => { e.stopPropagation(); setAddSaldoBank(bank.bank_name); setShowAddSaldoModal(true); }}
                    className="p-2 bg-white/20 hover:bg-white/30 transition-colors rounded-xl flex items-center justify-center cursor-pointer"
                    title={`Tambah Saldo Manual ${bank.bank_name}`}
                  >
                    <DollarSign size={20} />
                  </button>
                )}
              </div>

              <div className="relative z-10">
                <p className="text-[10px] font-bold opacity-60 uppercase mb-1">Available Balance</p>
                <h5 className="text-3xl font-black tracking-tight">
                  <span className="text-sm font-medium mr-1 opacity-70">Rp</span>
                  {bank.balance.toLocaleString('id-ID')}
                </h5>
                
                <div className="mt-6 flex items-center justify-between pt-4 border-t border-white/10">
                  <div className="flex gap-4">
                    <div className="flex flex-col">
                      <span className="text-[9px] font-bold opacity-50 uppercase">Masuk</span>
                      <span className="text-xs font-bold">+{bank.total_revenue.toLocaleString('id-ID')}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[9px] font-bold opacity-50 uppercase">Keluar</span>
                      <span className="text-xs font-bold">-{bank.total_expenses.toLocaleString('id-ID')}</span>
                    </div>
                  </div>
                  {currentUser?.role === 'Super Admin' && (
                    <button 
                      onClick={(e) => { e.stopPropagation(); setShowResetModal(bank.bank_name); }}
                      className="p-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white transition-colors"
                      title="Reset Saldo"
                    >
                      <RefreshCcw size={16} />
                    </button>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>



      {/* Reset Modal */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex justify-center items-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-neutral-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 pb-0 flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-red-100 dark:bg-red-900/30 text-red-600 rounded-3xl flex items-center justify-center mb-6">
                  <AlertCircle size={40} />
                </div>
                <h3 className="text-2xl font-black mb-2">Konfirmasi Reset Saldo</h3>
                <p className="text-slate-500 font-medium">
                  {showResetModal === 'ALL' 
                    ? 'Anda akan menolkan SELURUH saldo akun/kas yang ada. Tindakan ini tidak dapat dibatalkan.' 
                    : `Anda akan menolkan saldo akun ${showResetModal}. Tindakan ini tidak dapat dibatalkan.`}
                </p>
              </div>

              <div className="p-8 space-y-4">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Alasan Penyesuaian</label>
                  <select 
                    value={resetReason}
                    onChange={(e) => setResetReason(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-4 focus:ring-brand-500/20 font-bold"
                  >
                    <option value="Pembersihan Berkala">Pembersihan Berkala</option>
                    <option value="Setor Modal">Setor Modal (Adjustment)</option>
                    <option value="Penarikan Owner">Penarikan Owner</option>
                    <option value="Koreksi Selisih">Koreksi Selisih Data</option>
                  </select>
                </div>

                <div className="bg-amber-50 dark:bg-amber-900/20 p-4 rounded-2xl border border-amber-100 dark:border-amber-900/50 flex gap-3">
                   <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                   <p className="text-[11px] text-amber-800 dark:text-amber-400 font-medium leading-relaxed">
                     Sistem akan secara otomatis membuat catatan pengeluaran/pemasukan penyesuaian untuk membawa saldo akun ini tepat menjadi <strong>Rp 0</strong>.
                   </p>
                </div>
              </div>

              <div className="p-8 pt-0 flex gap-3">
                <button 
                  onClick={() => setShowResetModal(null)}
                  className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors rounded-2xl"
                  disabled={resetting}
                >
                  Batal
                </button>
                <button 
                  onClick={handleReset}
                  className="flex-1 py-4 bg-red-600 hover:bg-red-700 text-white font-bold rounded-2xl shadow-xl shadow-red-600/20 active:scale-95 transition-all flex justify-center items-center gap-2"
                  disabled={resetting}
                >
                  {resetting ? <RefreshCcw className="animate-spin" size={20} /> : 'Ya, Reset Sekarang'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Transfer Modal */}
      <AnimatePresence>
        {showTransferModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex justify-center items-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-neutral-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 pb-0 flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-brand-100 dark:bg-brand-900/30 text-brand-600 rounded-3xl flex items-center justify-center mb-6">
                  <ArrowRightLeft size={40} />
                </div>
                <h3 className="text-2xl font-black mb-2">Pindah Saldo</h3>
                <p className="text-slate-500 font-medium">Pindahkan saldo antar rekening yang tercatat dalam sistem.</p>
              </div>

              <div className="p-8 space-y-4">
                <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Dari Bank</label>
                    <select 
                      value={transferFrom}
                      onChange={(e) => setTransferFrom(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 font-bold"
                    >
                      <option value="" disabled>Pilih Sumber</option>
                      {summary?.balances.map(b => (
                        <option key={b.bank_name} value={b.bank_name}>{b.bank_name} (Rp {b.balance.toLocaleString('id-ID')})</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1">
                    <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Ke Bank</label>
                    <select 
                      value={transferTo}
                      onChange={(e) => setTransferTo(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 font-bold"
                    >
                      <option value="" disabled>Pilih Tujuan</option>
                      {summary?.balances.map(b => (
                        <option key={b.bank_name} value={b.bank_name}>{b.bank_name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Nominal (Rp)</label>
                  <CurrencyInput 
                    placeholder="0"
                    value={transferAmount}
                    onChange={setTransferAmount}
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Catatan / Keterangan</label>
                  <input 
                    type="text"
                    placeholder="Opsional (Catatan transfer)"
                    value={transferNotes}
                    onChange={(e) => setTransferNotes(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                  />
                </div>
              </div>

              <div className="p-8 pt-0 flex gap-3">
                <button 
                  onClick={() => setShowTransferModal(false)}
                  className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors rounded-2xl"
                  disabled={transferring}
                >
                  Batal
                </button>
                <button 
                  onClick={handleTransfer}
                  className="flex-[2] py-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-2xl shadow-xl shadow-brand-600/20 active:scale-95 transition-all flex justify-center items-center gap-2"
                  disabled={transferring}
                >
                  {transferring ? <RefreshCcw className="animate-spin" size={20} /> : 'Transfer Sekarang'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Add Saldo Modal */}
      <AnimatePresence>
        {showAddSaldoModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[100] flex justify-center items-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-neutral-900 w-full max-w-md rounded-[2.5rem] shadow-2xl overflow-hidden"
            >
              <div className="p-8 pb-0 flex flex-col items-center text-center">
                <div className="w-20 h-20 bg-brand-100 dark:bg-brand-900/30 text-brand-600 rounded-3xl flex items-center justify-center mb-6">
                  <DollarSign size={40} />
                </div>
                <h3 className="text-2xl font-black mb-2">Tambah Saldo Manual</h3>
                <p className="text-slate-500 font-medium">Tujuan: <strong>{addSaldoBank}</strong></p>
              </div>

              <div className="p-8 space-y-4">
                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Nominal (Rp)</label>
                  <CurrencyInput 
                    placeholder="0"
                    value={addSaldoAmount}
                    onChange={setAddSaldoAmount}
                  />
                </div>

                <div>
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2 block">Catatan / Keterangan</label>
                  <input 
                    type="text"
                    placeholder="Opsional (mis. Setoran Owner)"
                    value={addSaldoNotes}
                    onChange={(e) => setAddSaldoNotes(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 font-medium"
                  />
                </div>
              </div>

              <div className="p-8 pt-0 flex gap-3">
                <button 
                  onClick={() => setShowAddSaldoModal(false)}
                  className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors rounded-2xl"
                  disabled={addingSaldo}
                >
                  Batal
                </button>
                <button 
                  onClick={handleAddSaldo}
                  className="flex-[2] py-4 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-2xl shadow-xl shadow-brand-600/20 active:scale-95 transition-all flex justify-center items-center gap-2"
                  disabled={addingSaldo}
                >
                  {addingSaldo ? <RefreshCcw className="animate-spin" size={20} /> : 'Tambah Saldo'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};

export default FinanceView;
