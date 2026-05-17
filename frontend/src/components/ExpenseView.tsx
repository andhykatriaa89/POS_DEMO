import React, { useState, useEffect } from 'react';
import { Plus, Receipt, Trash2, Calendar, Tag, Wallet, X, Banknote } from 'lucide-react';
import { GetExpenses, CreateExpense, DeleteExpense, GetSettings, GetBankBalances } from '../apiClient';
import { Expense, Employee, BankBalanceSummary } from '../types';
import { useUI } from '../UIContext';
import { getLocalISODate } from '../lib/utils';
import CurrencyInput from './CurrencyInput';

interface ExpenseViewProps {
  currentUser?: Employee | null;
  hasPermission?: (perm: string) => boolean;
}

const ExpenseView: React.FC<ExpenseViewProps> = ({ currentUser, hasPermission }) => {
  const { showToast, confirmAction, logSystem } = useUI();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('BCA');
  const [category, setCategory] = useState('Biaya Operasional');
  const [expenseDate, setExpenseDate] = useState('');
  const [categories, setCategories] = useState<string[]>(['Biaya Operasional']);
  const [showModal, setShowModal] = useState(false);

  // Modal Kas state
  const [showModalKas, setShowModalKas] = useState(false);
  const [modalKasAmount, setModalKasAmount] = useState('');
  const [modalKasDesc, setModalKasDesc] = useState('');
  const [bankSummary, setBankSummary] = useState<BankBalanceSummary | null>(null);
  const [savingModalKas, setSavingModalKas] = useState(false);

  // Set default view to this month
  const [startDate, setStartDate] = useState(() => {
    const d = new Date();
    return getLocalISODate(new Date(d.getFullYear(), d.getMonth(), 1));
  });
  const [endDate, setEndDate] = useState(() => {
    return getLocalISODate(new Date());
  });

  // Load categories from settings
  useEffect(() => {
    const loadCategories = async () => {
      try {
        const settings = await GetSettings();
        if (settings?.expense_categories) {
          const cats = settings.expense_categories.split(',').map((c: string) => c.trim()).filter(Boolean);
          if (cats.length > 0) {
            setCategories(cats);
            setCategory(cats[0]);
          }
        }
      } catch (e) {
        console.error("Failed to load expense categories", e);
      }
    };
    loadCategories();
  }, []);

  // Load bank balances for Modal Kas source
  const loadBankBalances = async () => {
    try {
      const data = await GetBankBalances();
      setBankSummary(data);
    } catch (e) {
      console.error('Failed to load bank balances', e);
    }
  };

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await GetExpenses(startDate, endDate);
      setExpenses(data || []);
    } catch (e: any) {
      console.error(e);
      showToast("Gagal memuat pengeluaran: " + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [startDate, endDate]);

  const handleSave = async () => {
    if (!description || !amount) {
      showToast("Harap isikan keterangan dan nominal.", 'error');
      return;
    }
    try {
      await CreateExpense(description, parseFloat(amount), paymentMethod, category, expenseDate);
      logSystem('Pengeluaran', `Mencatat pengeluaran [${category}]: ${description} sebesar Rp ${parseFloat(amount).toLocaleString('id-ID')}`);
      setShowModal(false);
      setDescription('');
      setAmount('');
      setExpenseDate('');
      setPaymentMethod('BCA');
      setCategory(categories[0] || 'Biaya Operasional');
      loadData();
      showToast("Pengeluaran berhasil dicatat", 'success');
    } catch (e: any) {
      showToast("Error menyimpan pengeluaran: " + e.message, 'error');
    }
  };

  // Handle Modal Kas save
  const handleSaveModalKas = async () => {
    if (!modalKasAmount || parseFloat(modalKasAmount) <= 0) {
      showToast('Masukkan nominal modal kas yang valid.', 'error');
      return;
    }
    const fixedSource = 'Modal Kas';
    const nominal = parseFloat(modalKasAmount);
    const selectedBank = bankSummary?.balances.find(b => b.bank_name === fixedSource);
    if (selectedBank && nominal > selectedBank.balance) {
      showToast(`Saldo Modal Kas tidak mencukupi! Saldo saat ini: Rp ${selectedBank.balance.toLocaleString('id-ID')}`, 'error');
      return;
    }
    try {
      setSavingModalKas(true);
      const desc = modalKasDesc.trim() || `Pengeluaran dari Modal Kas`;
      await CreateExpense(desc, nominal, fixedSource, 'Modal Kas');
      logSystem('Pengeluaran', `Mencatat pengeluaran modal kas sebesar Rp ${nominal.toLocaleString('id-ID')} dari Modal Kas`);
      showToast('Pengeluaran modal kas berhasil dicatat dan saldo telah dikurangi', 'success');
      setShowModalKas(false);
      setModalKasAmount('');
      setModalKasDesc('');
      loadData();
    } catch (e: any) {
      showToast('Gagal menyimpan modal kas: ' + e.message, 'error');
    } finally {
      setSavingModalKas(false);
    }
  };

  const canDelete = !hasPermission || hasPermission('EXPENSE_DELETE');

  const handleDelete = (id: number) => {
    confirmAction({
      title: 'Hapus Pengeluaran',
      message: 'Apakah Anda yakin ingin menghapus catatan pengeluaran ini?',
      onConfirm: async () => {
        try {
          const exp = expenses.find(e => e.id === id);
          await DeleteExpense(id);
          if (exp) {
            logSystem('Pengeluaran', `Menghapus catatan pengeluaran: ${exp.description} (Rp ${exp.amount.toLocaleString('id-ID')})`);
          }
          loadData();
          showToast("Data pengeluaran dihapus", 'success');
        } catch (e: any) {
          showToast("Error menghapus pengeluaran: " + e.message, 'error');
        }
      }
    });
  };

  const isAuthorized = currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin' || currentUser?.role_id === 1;
  const visibleExpenses = isAuthorized 
    ? expenses 
    : expenses.filter(e => e.category !== 'Gaji Karyawan');

  const currentTotal = visibleExpenses.reduce((sum, e) => sum + e.amount, 0);

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 shrink-0">
        <div>
          <h2 className="text-3xl font-bold mb-1">Pengeluaran & Kas Keluar</h2>
          <p className="text-slate-500 whitespace-nowrap">Catat semua biaya operasional, pembelian bahan, dan pembayaran.</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => { loadBankBalances(); setShowModalKas(true); }}
            className="bg-emerald-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors shadow-md shadow-emerald-600/20"
          >
            <Wallet size={20} /> Modal Kas
          </button>
          <button onClick={() => setShowModal(true)} className="bg-brand-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-brand-700 transition-colors">
            <Plus size={20} /> Catat Pengeluaran
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center bg-white dark:bg-neutral-900 technical:bg-white p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm shrink-0">
        <div className="flex items-center gap-3">
          <Calendar className="text-slate-400" />
          <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="bg-slate-50 dark:bg-neutral-800 rounded-lg p-2 border-none outline-none focus:ring-2 focus:ring-brand-500" />
          <span className="text-slate-400 font-bold">-</span>
          <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="bg-slate-50 dark:bg-neutral-800 rounded-lg p-2 border-none outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <div className="ml-auto flex items-center gap-4">
          <span className="text-sm font-bold text-slate-500 uppercase">Total Kas Keluar</span>
          <span className="text-2xl font-black text-red-500">Rp {currentTotal.toLocaleString('id-ID')}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-neutral-900 technical:bg-white rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm flex-1 overflow-hidden flex flex-col">
        <div className="overflow-y-auto flex-1 no-scrollbar relative">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 shadow-sm border-b border-slate-200 dark:border-neutral-800 technical:border-black">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Tanggal & Waktu</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Kategori</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Keterangan</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Sumber Dana</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">Nominal</th>
                {canDelete && (
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800 technical:divide-black">
              {loading ? (
                <tr>
                  <td colSpan={canDelete ? 6 : 5} className="px-6 py-12 text-center text-slate-500 font-medium">Memuat data...</td>
                </tr>
              ) : visibleExpenses.map(expense => (
                <tr key={expense.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                  <td className="px-6 py-4 font-medium">{new Date(expense.created_at).toLocaleString('id-ID')}</td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 rounded-full text-[10px] font-black uppercase tracking-wider text-brand-600 dark:text-brand-400 flex items-center gap-1 w-fit">
                      <Tag size={10} />
                      {expense.category || 'Biaya Operasional'}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-bold">{expense.description}</td>
                  <td className="px-6 py-4">
                    <span className="px-3 py-1 bg-slate-100 dark:bg-neutral-800 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-500 whitespace-nowrap">
                      {expense.payment_method}
                    </span>
                  </td>
                  <td className="px-6 py-4 font-mono font-bold text-red-500 whitespace-nowrap">Rp {expense.amount.toLocaleString('id-ID')}</td>
                  {canDelete && (
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleDelete(expense.id)} className="text-slate-400 hover:text-red-500 transition-colors p-2 bg-slate-100 dark:bg-neutral-800 rounded-lg">
                        <Trash2 size={18} />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {!loading && visibleExpenses.length === 0 && (
                <tr>
                  <td colSpan={canDelete ? 6 : 5} className="px-6 py-16 text-center text-slate-400 opacity-50">
                    <Receipt size={48} className="mx-auto mb-4" />
                    <p className="font-medium text-lg">Tidak ada catatan pengeluaran pada rentang waktu ini.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex justify-center items-center p-4">
          <div className="bg-white dark:bg-neutral-900 technical:bg-white border border-slate-200 dark:border-neutral-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
              <h3 className="text-xl font-bold">Catat Pengeluaran</h3>
              <button onClick={() => setShowModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-neutral-800 hover:bg-slate-300 transition-colors">✕</button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Tanggal Pengeluaran <span className="normal-case font-normal text-slate-400">(Kosongkan untuk hari ini)</span></label>
                <input
                  type="date"
                  value={expenseDate}
                  onChange={e => setExpenseDate(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Kategori Pengeluaran</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 font-bold text-slate-900 dark:text-white"
                >
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Keterangan / Beli Apa</label>
                <input
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Contoh: Beli Galon, Beli Beras"
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <CurrencyInput
                  value={amount}
                  onChange={setAmount}
                  placeholder="0"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Potong Dari Akun / Sumber Dana</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 font-bold"
                >
                  <option value="Modal Kas">Modal Kas</option>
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
            </div>
            <div className="p-6 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 flex">
              <button
                onClick={handleSave}
                className="flex-1 bg-brand-600 text-white font-bold py-4 rounded-xl hover:bg-brand-700 transition-colors shadow-md shadow-brand-500/20"
                disabled={!description || !amount}
              >
                Simpan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Kas Popup */}
      {showModalKas && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-md z-[110] flex justify-center items-center p-4">
          <div className="bg-white dark:bg-neutral-900 w-full max-w-md rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="bg-gradient-to-r from-emerald-600 to-emerald-500 p-6 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                  <Banknote size={22} />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">Pengeluaran Modal</p>
                  <h3 className="text-xl font-black">Modal Kas</h3>
                </div>
              </div>
              <button
                onClick={() => { setShowModalKas(false); setModalKasAmount(''); setModalKasDesc(''); }}
                className="p-2 bg-white/20 hover:bg-white/30 rounded-xl transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Info saldo sumber */}
              {bankSummary && (() => {
                const src = bankSummary.balances.find(b => b.bank_name === 'Modal Kas');
                const balance = src ? src.balance : 0;
                return (
                  <div className="flex items-center justify-between bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-900/40 rounded-2xl px-4 py-3">
                    <span className="text-sm font-bold text-emerald-700 dark:text-emerald-400">Saldo Modal Kas</span>
                    <span className="text-sm font-black text-emerald-600 dark:text-emerald-300">Rp {balance.toLocaleString('id-ID')}</span>
                  </div>
                );
              })()}

              {/* Total Nominal */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Total Nominal Modal</label>
                <CurrencyInput
                  value={modalKasAmount}
                  onChange={setModalKasAmount}
                  placeholder="Masukkan total nominal modal"
                />
              </div>

              {/* Keterangan (opsional) */}
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Keterangan <span className="normal-case font-normal text-slate-400">(opsional)</span></label>
                <input
                  type="text"
                  value={modalKasDesc}
                  onChange={e => setModalKasDesc(e.target.value)}
                  placeholder="Pengeluaran dari Modal Kas"
                  className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 dark:text-white"
                />
              </div>

              {/* Warning */}
              <div className="flex gap-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-100 dark:border-amber-800/40 rounded-xl p-3">
                <Wallet size={16} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 dark:text-amber-400 font-medium leading-relaxed">
                  Nominal yang dimasukkan akan <strong>mengurangi saldo</strong> dari sumber dana yang dipilih dan dicatat sebagai pengeluaran kategori <strong>Modal Kas</strong>.
                </p>
              </div>
            </div>

            <div className="px-6 pb-6 flex gap-3">
              <button
                onClick={() => { setShowModalKas(false); setModalKasAmount(''); setModalKasDesc(''); }}
                className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-100 dark:hover:bg-neutral-800 transition-colors rounded-xl"
                disabled={savingModalKas}
              >
                Batal
              </button>
              <button
                onClick={handleSaveModalKas}
                className="flex-[2] py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-xl shadow-emerald-600/20 active:scale-95 transition-all flex justify-center items-center gap-2"
                disabled={savingModalKas || !modalKasAmount}
              >
                {savingModalKas ? (
                  <svg className="animate-spin" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" opacity={0.25} /><path d="M21 12c0-4.97-4.03-9-9-9" strokeLinecap="round" /></svg>
                ) : <><Banknote size={18} /> Simpan Modal Kas</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExpenseView;
