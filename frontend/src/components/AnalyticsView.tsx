import React, { useState, useEffect, useMemo } from 'react';
import { 
  Settings, TrendingUp, TrendingDown, RefreshCcw, ArrowUpRight, ArrowDownRight, Wallet, 
  PieChart as PieChartIcon, CheckCircle2, AlertCircle, Download, Trash2, Printer
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { cn } from '../lib/utils';
import { Theme } from '../types';
import { ExportDailyRecap as WailsExportDailyRecap, GetReportSummary, API_URL, DeleteTransaction, UpdateExpensePaymentMethod, GetBankBalances } from '../apiClient';
import { exportToExcel, isWails } from '../lib/platform';
import { useUI } from '../UIContext';
import { getLocalISODate } from '../lib/utils';

interface AnalyticsViewProps {
  theme: Theme;
  dailySummary?: any;
  hasPermission?: (p: string) => boolean;
  storeSettings?: any;
  currentUser?: any;
}

// Professional number formatter for Y-axis
const formatCurrency = (value: number): string => {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(0)}K`;
  return value.toString();
};

// Custom Tooltip Component
const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="bg-neutral-900/95 backdrop-blur-xl border border-neutral-700/50 rounded-2xl p-4 shadow-2xl min-w-[200px]">
      <p className="text-[11px] font-bold text-neutral-400 uppercase tracking-wider mb-3">{label}</p>
      <div className="space-y-2.5">
        {payload.map((entry: any, idx: number) => (
          <div key={idx} className="flex items-center justify-between gap-6">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }} />
              <span className="text-xs font-medium text-neutral-300">{entry.name}</span>
            </div>
            <span className="text-xs font-bold text-white font-mono">
              Rp {Number(entry.value).toLocaleString('id-ID')}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

// Pie Chart Colors
const PIE_COLORS = ['#6366f1', '#8b5cf6', '#a855f7', '#3b82f6', '#06b6d4', '#14b8a6', '#10b981', '#f59e0b', '#ef4444'];

// Custom Pie Label
const renderCustomPieLabel = ({ name, percent }: any) => {
  if (percent < 0.05) return null; // Don't render labels for tiny slices
  return `${(percent * 100).toFixed(0)}%`;
};

const AnalyticsView: React.FC<AnalyticsViewProps> = ({ theme, hasPermission, storeSettings, currentUser }) => {
  const { showToast, confirmAction, logSystem } = useUI();
  const [activeTab, setActiveTab] = useState<'ringkasan' | 'penjualan' | 'pengeluaran'>(() => {
    if (hasPermission && !hasPermission('REPORT_VIEW') && hasPermission('REPORT_HISTORY_VIEW')) {
      return 'penjualan';
    }
    return 'ringkasan';
  });
  const [startDate, setStartDate] = useState<string>(getLocalISODate(new Date()));
  const [endDate, setEndDate] = useState<string>(getLocalISODate(new Date()));
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  
  const [bankOptions, setBankOptions] = useState<string[]>(['BCA', 'Mandiri', 'BNI', 'BRI', 'Modal Kas', 'Stok Keluar']);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);
  const [editingPaymentMethod, setEditingPaymentMethod] = useState('');

  useEffect(() => {
    GetBankBalances().then(data => {
      if (data && data.balances) {
        const banks = data.balances.map((b: any) => b.bank_name);
        if (!banks.includes('Stok Keluar')) banks.push('Stok Keluar');
        if (!banks.includes('Modal Kas')) banks.push('Modal Kas');
        setBankOptions(banks);
      }
    }).catch(e => console.error("Failed to load bank balances", e));
  }, []);

  const handleDeleteTransaction = async (id: number) => {
    confirmAction({
      title: 'Hapus Transaksi',
      message: `Apakah Anda yakin ingin menghapus Riwayat Penjualan TRX-${id}? Stok produk akan dikembalikan.`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      type: 'danger',
      onConfirm: async () => {
        try {
          await DeleteTransaction(id);
          showToast('Transaksi berhasil dihapus!', 'success');
          // Refresh data
          setLoading(true);
          const data = await GetReportSummary(startDate, endDate);
          setSummary(data);
          setLoading(false);
        } catch (e: any) {
          showToast('Gagal menghapus transaksi: ' + e.toString(), 'error');
        }
      }
    });
  };

  const handlePrintReceipt = async (t: any) => {
    if (!storeSettings) {
      showToast('Pengaturan toko tidak tersedia', 'error');
      return;
    }
    if (isWails()) {
      try {
        const fns = await import('../../wailsjs/go/main/App');
        const subtotal = t.items.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0);
        const receiptData = {
          store_name: storeSettings.name,
          store_address: storeSettings.address,
          transaction_id: String(t.transaction.id),
          cashier_name: currentUser ? currentUser.name : 'Kasir',
          items: t.items.map((item: any) => ({
            name: item.product_name || item.name,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.price * item.quantity
          })),
          subtotal: subtotal,
          tax_rate: 0,
          tax_amount: t.transaction.tax_amount || 0,
          shipping_fee: t.transaction.shipping_fee || 0,
          final_total: t.transaction.total_amount,
          payment_method: t.transaction.payment_method || 'Online',
          order_type: t.transaction.order_type || 'Dine In'
        };
        await fns.PrintReceipt(receiptData as any);
        logSystem('Laporan', `Cetak ulang struk TRX-${t.transaction.id}`);
        showToast('Struk berhasil dicetak ulang', 'success');
      } catch (e: any) {
        console.error('ESC/POS print failed:', e);
        showToast('Gagal mencetak struk: ' + e.toString(), 'error');
      }
    } else {
      showToast('Cetak struk hanya didukung di aplikasi Desktop (Wails)', 'warning');
    }
  };

  const handleSavePaymentMethod = async (expenseId: number) => {
    try {
      await UpdateExpensePaymentMethod(expenseId, editingPaymentMethod);
      showToast('Sumber dana berhasil diperbarui!', 'success');
      setEditingExpenseId(null);
      if (summary && summary.expenses) {
        const updatedExpenses = summary.expenses.map((e: any) => 
          e.id === expenseId ? { ...e, payment_method: editingPaymentMethod } : e
        );
        setSummary({ ...summary, expenses: updatedExpenses });
      }
    } catch (e: any) {
      showToast('Gagal memperbarui sumber dana: ' + e.toString(), 'error');
    }
  };

  // Fetch Summary based on days
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const data = await GetReportSummary(startDate, endDate);
        setSummary(data);
      } catch (e: any) {
        console.error("Gagal mengambil laporan", e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [startDate, endDate]);

  // Build area chart data grouped by time slots
  const areaChartData = useMemo(() => {
    if (!summary) return [];

    // Store raw timestamps for sorting
    const dataMap = new Map<string, { name: string, sortKey: number, sales: number, expenses: number }>();

    const getKey = (dateStr: string) => {
      const d = new Date(dateStr);
      if (startDate === endDate) {
        // Group by hour
        const hour = d.getHours();
        return { key: `${hour.toString().padStart(2, '0')}:00`, sortKey: hour };
      }
      // Group by date
      const dayKey = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
      return { key: dayKey, sortKey: d.getTime() };
    };

    if (summary.transactions) {
      summary.transactions.forEach((tx: any) => {
        const { key, sortKey } = getKey(tx.transaction.created_at);
        if (!dataMap.has(key)) dataMap.set(key, { name: key, sortKey, sales: 0, expenses: 0 });
        dataMap.get(key)!.sales += tx.transaction.total_amount;
      });
    }

    if (summary.expenses) {
      summary.expenses.forEach((ex: any) => {
        const { key, sortKey } = getKey(ex.created_at);
        if (!dataMap.has(key)) dataMap.set(key, { name: key, sortKey, sales: 0, expenses: 0 });
        dataMap.get(key)!.expenses += ex.amount;
      });
    }

    const sorted = Array.from(dataMap.values()).sort((a, b) => a.sortKey - b.sortKey);

    if (sorted.length === 0) {
      return [{ name: 'Belum ada data', sales: 0, expenses: 0 }];
    }

    // If only 1 data point, pad with empty points so the chart renders nicely
    if (sorted.length === 1) {
      return [
        { name: '', sales: 0, expenses: 0 },
        sorted[0],
        { name: ' ', sales: 0, expenses: 0 }
      ];
    }

    return sorted;
  }, [summary, startDate, endDate]);

  // Build pie chart data for payment method breakdown
  const paymentPieData = useMemo(() => {
    if (!summary?.transactions) return [];

    const methodMap = new Map<string, number>();
    summary.transactions.forEach((tx: any) => {
      const method = tx.transaction.payment_method || 'Lainnya';
      methodMap.set(method, (methodMap.get(method) || 0) + tx.transaction.total_amount);
    });

    return Array.from(methodMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [summary]);

  // Profit percentage
  const profitPct = useMemo(() => {
    if (!summary?.total_revenue || summary.total_revenue === 0) return 0;
    return ((summary.net_profit / summary.total_revenue) * 100).toFixed(1);
  }, [summary]);

  const daysDiff = useMemo(() => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
  }, [startDate, endDate]);

  return (
    <div className="space-y-6 flex flex-col h-full">
      <div className={cn("flex flex-col justify-between gap-4 shrink-0", !isWails() ? "xl:flex-row xl:items-end" : "md:flex-row md:items-end")}>
        <div>
          <h2 className="text-3xl font-bold mb-1">Laporan & Analitik</h2>
          <p className="text-slate-500">Ringkasan performa penjualan dan kas keluar.</p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="flex items-center gap-3 bg-slate-100 dark:bg-neutral-900 p-2 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-inner">
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-neutral-800 rounded-xl shadow-sm">
              <span className="text-slate-400"><RefreshCcw size={14} className={loading ? "animate-spin" : ""} /></span>
              <input 
                type="date" 
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="bg-transparent border-none text-sm font-bold outline-none text-slate-700 dark:text-slate-200"
              />
            </div>
            <span className="text-slate-400 font-bold">-</span>
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white dark:bg-neutral-800 rounded-xl shadow-sm">
              <input 
                type="date" 
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="bg-transparent border-none text-sm font-bold outline-none text-slate-700 dark:text-slate-200"
              />
              <span className="text-slate-400"><RefreshCcw size={14} className={loading ? "animate-spin" : ""} /></span>
            </div>
          </div>

          {(!hasPermission || hasPermission('REPORT_EXPORT')) && (
            <button 
              onClick={async () => {
                try {
                  const filePath = await exportToExcel(startDate, endDate, API_URL);
                  showToast(`Laporan berhasil disimpan!\n\n${filePath}`, 'success');
                } catch (e: any) {
                  showToast('Gagal export: ' + e.toString(), 'error');
                }
              }} 
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 active:scale-95 transition-all text-sm"
            >
              <Download size={18} />
              Eksport Laporan
            </button>
          )}
        </div>
      </div>

      <div className="flex gap-4 border-b border-slate-200 dark:border-neutral-800 shrink-0">
        {[
          ...(!hasPermission || hasPermission('REPORT_VIEW') ? [{ id: 'ringkasan', label: 'Ringkasan Profit & Loss' }] : []),
          { id: 'penjualan', label: 'Riwayat Penjualan' },
          ...(!hasPermission || hasPermission('REPORT_VIEW') ? [{ id: 'pengeluaran', label: 'Riwayat Pengeluaran' }] : []),
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "pb-3 text-lg font-bold transition-colors border-b-2",
              activeTab === tab.id ? "border-brand-500 text-brand-600 dark:text-brand-400" : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar relative">
        {loading ? (
          <div className="flex h-64 items-center justify-center text-slate-400">
            <RefreshCcw className="animate-spin" />
            <span className="ml-3 font-bold">Memuat Data Laporan...</span>
          </div>
        ) : (
          <>
            {activeTab === 'ringkasan' && (
              <div className="space-y-6 animate-in fade-in">
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full -mr-6 -mt-6" />
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm text-slate-500 font-bold">Total Pendapatan</p>
                      <div className="p-2 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl">
                        <ArrowUpRight size={18} className="text-emerald-500" />
                      </div>
                    </div>
                    <h3 className="text-3xl font-black text-brand-500 tracking-tight">Rp {(summary?.total_revenue || 0).toLocaleString('id-ID')}</h3>
                    <div className="mt-4 flex items-center gap-2 text-emerald-500 text-sm font-bold bg-emerald-50 dark:bg-emerald-900/20 w-fit px-3 py-1.5 rounded-lg">
                      <TrendingUp size={14} /> Kas Masuk
                    </div>
                  </div>

                  <div className="bg-white dark:bg-neutral-900 p-6 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/5 rounded-full -mr-6 -mt-6" />
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm text-slate-500 font-bold">Total Pengeluaran</p>
                      <div className="p-2 bg-red-50 dark:bg-red-900/20 rounded-xl">
                        <ArrowDownRight size={18} className="text-red-500" />
                      </div>
                    </div>
                    <h3 className="text-3xl font-black text-red-500 tracking-tight">Rp {(summary?.total_expenses || 0).toLocaleString('id-ID')}</h3>
                    <div className="mt-4 flex items-center gap-2 text-red-500 text-sm font-bold bg-red-50 dark:bg-red-900/20 w-fit px-3 py-1.5 rounded-lg">
                      <TrendingDown size={14} /> Kas Keluar
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-neutral-900 via-neutral-900 to-neutral-800 dark:from-neutral-950 dark:via-neutral-900 dark:to-neutral-800 p-6 rounded-2xl border border-neutral-700/50 shadow-xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full -mr-8 -mt-8 blur-2xl" />
                    <div className="flex items-center justify-between mb-4">
                      <p className="text-sm text-neutral-400 font-bold">Keuntungan Bersih</p>
                      <span className={cn(
                        "text-xs font-bold px-2.5 py-1 rounded-lg",
                        Number(profitPct) >= 0
                          ? "text-emerald-400 bg-emerald-900/30"
                          : "text-red-400 bg-red-900/30"
                      )}>
                        {Number(profitPct) >= 0 ? '+' : ''}{profitPct}%
                      </span>
                    </div>
                    <h3 className={cn("text-3xl font-black tracking-tight", (summary?.net_profit || 0) >= 0 ? "text-emerald-400" : "text-rose-400")}>
                      Rp {(summary?.net_profit || 0).toLocaleString('id-ID')}
                    </h3>
                    <div className="mt-4 flex items-center gap-2 text-neutral-400 text-sm font-bold">
                      <Wallet size={14} /> {daysDiff} Hari Terakhir
                    </div>
                  </div>
                </div>

                {/* Charts Row */}
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                  {/* Area Chart — spans 2 columns */}
                  <div className="xl:col-span-2 bg-white dark:bg-neutral-900 p-6 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h4 className="text-lg font-bold">Tren Pendapatan & Pengeluaran</h4>
                        <p className="text-xs text-slate-400 mt-0.5">Visualisasi pergerakan kas masuk vs keluar</p>
                      </div>
                      <div className="flex items-center gap-4 text-xs font-bold">
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-full bg-[#6366f1]" />
                          <span className="text-slate-400">Pendapatan</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <div className="w-3 h-3 rounded-full bg-[#f43f5e]" />
                          <span className="text-slate-400">Pengeluaran</span>
                        </div>
                      </div>
                    </div>
                    <div className="h-72 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={areaChartData} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                          <defs>
                            <linearGradient id="gradientSales" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#6366f1" stopOpacity={0.4} />
                              <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="gradientExpenses" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#f43f5e" stopOpacity={0.3} />
                              <stop offset="100%" stopColor="#f43f5e" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            vertical={false}
                            stroke="rgba(148, 163, 184, 0.08)"
                          />
                          <XAxis
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                            dy={10}
                          />
                          <YAxis
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#64748b', fontSize: 11, fontWeight: 600 }}
                            tickFormatter={formatCurrency}
                            width={55}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="sales"
                            name="Pendapatan"
                            stroke="#6366f1"
                            strokeWidth={2.5}
                            fill="url(#gradientSales)"
                            dot={{ r: 4, fill: '#6366f1', stroke: '#1e1b4b', strokeWidth: 2 }}
                            activeDot={{ r: 6, fill: '#6366f1', stroke: '#fff', strokeWidth: 2 }}
                          />
                          <Area
                            type="monotone"
                            dataKey="expenses"
                            name="Pengeluaran"
                            stroke="#f43f5e"
                            strokeWidth={2.5}
                            fill="url(#gradientExpenses)"
                            dot={{ r: 4, fill: '#f43f5e', stroke: '#4c0519', strokeWidth: 2 }}
                            activeDot={{ r: 6, fill: '#f43f5e', stroke: '#fff', strokeWidth: 2 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Pie Chart — Payment Method Breakdown */}
                  <div className="bg-white dark:bg-neutral-900 p-6 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm flex flex-col">
                    <div className="flex items-center gap-2 mb-4">
                      <PieChartIcon size={18} className="text-slate-400" />
                      <h4 className="text-lg font-bold">Metode Pembayaran</h4>
                    </div>
                    {paymentPieData.length > 0 ? (
                      <>
                        <div className="flex-1 min-h-[200px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={paymentPieData}
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={80}
                                paddingAngle={3}
                                dataKey="value"
                                label={renderCustomPieLabel}
                                labelLine={false}
                                stroke="none"
                              >
                                {paymentPieData.map((_: any, index: number) => (
                                  <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip
                                formatter={(value: number) => [`Rp ${value.toLocaleString('id-ID')}`, '']}
                                contentStyle={{
                                  backgroundColor: '#171717',
                                  borderRadius: '12px',
                                  border: '1px solid rgba(255,255,255,0.1)',
                                  fontSize: '12px',
                                  fontWeight: 'bold'
                                }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="space-y-2 mt-2">
                          {paymentPieData.map((item, idx) => (
                            <div key={item.name} className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2">
                                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }} />
                                <span className="font-medium text-slate-400">{item.name}</span>
                              </div>
                              <span className="font-bold font-mono">Rp {item.value.toLocaleString('id-ID')}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex items-center justify-center text-slate-500 text-sm font-medium">
                        Belum ada data transaksi
                      </div>
                    )}
                  </div>
                </div>

                {/* Category Breakdown */}
                {summary?.category_breakdown && Object.keys(summary.category_breakdown).length > 0 && (
                  <div className="bg-white dark:bg-neutral-900 p-6 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <PieChartIcon size={18} className="text-slate-400" />
                      <h4 className="text-lg font-bold">Pendapatan per Kategori Pesanan</h4>
                    </div>
                    <div className="space-y-3">
                      {Object.entries(summary.category_breakdown as Record<string, number>)
                        .sort(([, a], [, b]) => b - a)
                        .map(([cat, amount]) => {
                          const pct = summary.total_revenue > 0 ? ((amount / summary.total_revenue) * 100).toFixed(1) : '0';
                          return (
                            <div key={cat} className="flex items-center gap-4">
                              <div className="flex-1">
                                <div className="flex justify-between items-center mb-1">
                                  <span className="text-sm font-bold">{cat}</span>
                                  <span className="text-xs font-bold text-slate-500">{pct}%</span>
                                </div>
                                <div className="w-full bg-slate-100 dark:bg-neutral-800 rounded-full h-2 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-brand-500 to-indigo-500 transition-all duration-700"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                              <span className="font-mono font-bold text-sm min-w-[120px] text-right">Rp {amount.toLocaleString('id-ID')}</span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}


              </div>
            )}

            {activeTab === 'penjualan' && (
              <div className="bg-white dark:bg-neutral-900 technical:bg-white rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm overflow-hidden animate-in fade-in">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-neutral-950 border-b border-slate-200 dark:border-neutral-800">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500">ID / Waktu</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500">Item Produk</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500">Pembayaran</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 text-right">Total Nominal</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                    {(summary?.transactions || []).map((t: any) => (
                      <tr key={t.transaction.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/50">
                        <td className="px-6 py-4 font-bold text-sm">
                          TRX-{t.transaction.id}<br />
                          <span className="text-xs text-slate-400">{new Date(t.transaction.created_at).toLocaleString('id-ID')}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-300">
                          {t.items?.map((i: any) => `${i.product_name} x${i.quantity}`).join(', ')}
                        </td>
                        <td className="px-6 py-4">
                          <span className="px-3 py-1 bg-indigo-50 dark:bg-indigo-900/20 text-indigo-600 dark:text-indigo-400 rounded-full text-[10px] font-black uppercase tracking-wider">
                            {t.transaction.payment_method || 'Lainnya'}
                          </span>
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-brand-600 dark:text-brand-400 text-right">
                          Rp {t.transaction.total_amount.toLocaleString('id-ID')}
                        </td>
                        <td className="px-6 py-4 flex gap-2 justify-end">
                          <button
                            onClick={() => handlePrintReceipt(t)}
                            className="p-2 text-slate-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-brand-900/20 rounded-lg transition-colors"
                            title="Cetak Ulang Struk"
                          >
                            <Printer size={18} />
                          </button>
                          <button
                            onClick={() => handleDeleteTransaction(t.transaction.id)}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                            title="Hapus Transaksi & Kembalikan Stok"
                          >
                            <Trash2 size={18} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {(summary?.transactions || []).length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-slate-400 font-medium">Tidak ada data transaksi dalam rentang waktu ini.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {activeTab === 'pengeluaran' && (
              <div className="bg-white dark:bg-neutral-900 technical:bg-white rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm overflow-hidden animate-in fade-in">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 dark:bg-neutral-950 border-b border-slate-200 dark:border-neutral-800">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500">Waktu</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500">Keterangan</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500">Sumber Dana</th>
                      <th className="px-6 py-4 text-xs font-bold uppercase text-slate-500 text-right">Nominal Keluar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                    {(summary?.expenses || []).map((e: any) => (
                      <tr key={e.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/50">
                        <td className="px-6 py-4 font-bold text-sm text-slate-500">{new Date(e.created_at).toLocaleString('id-ID')}</td>
                        <td className="px-6 py-4 font-bold text-slate-700 dark:text-slate-200">{e.description}</td>
                        <td className="px-6 py-4">
                          {editingExpenseId === e.id ? (
                            <div className="flex items-center gap-2">
                              <select 
                                value={editingPaymentMethod} 
                                onChange={(evt) => setEditingPaymentMethod(evt.target.value)}
                                className="bg-slate-100 dark:bg-neutral-800 rounded-lg text-xs font-bold px-2 py-1 outline-none text-slate-700 dark:text-slate-300"
                              >
                                {bankOptions.map(opt => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                              <button onClick={() => handleSavePaymentMethod(e.id)} className="text-emerald-500 hover:text-emerald-600" title="Simpan">
                                <CheckCircle2 size={16} />
                              </button>
                            </div>
                          ) : (
                            <span 
                              onClick={() => {
                                setEditingExpenseId(e.id);
                                setEditingPaymentMethod(e.payment_method || 'Lainnya');
                              }}
                              className="cursor-pointer px-3 py-1 bg-slate-100 dark:bg-neutral-800 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-500 hover:bg-slate-200 dark:hover:bg-neutral-700 transition-colors"
                              title="Klik untuk mengubah sumber dana"
                            >
                              {e.payment_method || 'Lainnya'}
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 font-mono font-bold text-red-500 text-right">Rp {e.amount.toLocaleString('id-ID')}</td>
                      </tr>
                    ))}
                    {(summary?.expenses || []).length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-6 py-12 text-center text-slate-400 font-medium">Tidak ada pengeluaran dalam rentang waktu ini.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

    </div>
  );
};

export default AnalyticsView;
