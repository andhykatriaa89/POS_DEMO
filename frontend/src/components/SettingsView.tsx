import React, { useState, useEffect } from 'react';
import { Settings, Save, Percent, ToggleLeft, ToggleRight, ShieldCheck, Database, Image as ImageIcon, AlertTriangle, RefreshCcw, Trash2, Download, Rocket, CheckCircle, Wifi, Tag, Plus, X, Printer, Package, Zap } from 'lucide-react';
import { GetSettings, UpdateSetting } from '../apiClient';
import { Employee } from '../types';
import { cn } from '../lib/utils';
import { useUI } from '../UIContext';
import { isWails } from '../lib/platform';

// Dynamic import for Wails-only functions (won't break Capacitor/Android builds)
const getWailsFns = async () => {
  if (!isWails()) return null;
  try {
    return await import('../../wailsjs/go/main/App');
  } catch {
    return null;
  }
};

const SettingsView: React.FC<{ 
  currentUser?: Employee | null, 
  onSettingsChanged?: () => void 
}> = ({ currentUser, onSettingsChanged }) => {
  const { showToast, logSystem, confirmAction } = useUI();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Updater state
  const [currentVersion, setCurrentVersion] = useState('...');
  const [updateInfo, setUpdateInfo] = useState<any>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'downloading' | 'done' | 'error'>('idle');
  const [updateError, setUpdateError] = useState('');
  const [settings, setSettings] = useState({
    tax_rate: '10',
    tax_enabled: 'true',
    store_name: 'Pempek Kapten',
    store_address: 'Jl. Contoh Alamat No. 123',
    receipt_width: '57mm',
    promo_images: 'https://picsum.photos/seed/shop1/1200/400,https://picsum.photos/seed/shop2/1200/400,https://picsum.photos/seed/shop3/1200/400',
    promo_title: 'Seasonal Special Offer',
    promo_subtitle: 'Get up to 20% off on all artisanal tea sets this week.',
    expense_categories: 'Biaya Operasional',
    stock_out_expense_enabled: 'true',
    order_types: 'Dine In,Kelas Masak,Online,Ojol',
    printer_name: 'RP58 Printer',
    manual_balance_input_enabled: 'false',
    change_rounding: 'None'
  });
  const [newCategory, setNewCategory] = useState('');
  const [newOrderType, setNewOrderType] = useState('');
  const [installedPrinters, setInstalledPrinters] = useState<string[]>([]);
  const [testingPrint, setTestingPrint] = useState(false);

  const loadSettings = async () => {
    try {
      setLoading(true);
      const s = await GetSettings();
      if (s) {
        setSettings({
          tax_rate: s.tax_rate || '10',
          tax_enabled: s.tax_enabled || 'true',
          store_name: s.store_name || 'Pempek Kapten',
          store_address: s.store_address || 'Jl. Contoh Alamat No. 123',
          receipt_width: s.receipt_width || '57mm',
          promo_images: s.promo_images || '',
          promo_title: s.promo_title || 'Seasonal Special Offer',
          promo_subtitle: s.promo_subtitle || 'Get up to 20% off on all artisanal tea sets this week.',
          expense_categories: s.expense_categories || 'Biaya Operasional',
          stock_out_expense_enabled: s.stock_out_expense_enabled || 'true',
          order_types: s.order_types || 'Dine In,Kelas Masak,Online,Ojol',
          printer_name: s.printer_name || '',
          manual_balance_input_enabled: s.manual_balance_input_enabled || 'false',
          change_rounding: s.change_rounding || 'None'
        });
      }
    } catch (e) {
      console.error("Failed to load settings", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // Load current version on mount (Wails only)
    if (isWails()) {
      getWailsFns().then(fns => {
        if (fns) {
          fns.GetCurrentVersion().then((v: string) => setCurrentVersion(v)).catch(() => setCurrentVersion('unknown'));
          // Load installed printers
          fns.GetInstalledPrinters().then((p: string[]) => setInstalledPrinters(p || [])).catch(() => {});
        }
      });
    } else {
      setCurrentVersion('Android');
    }
  }, []);

  const handleSave = async (key: string, value: string) => {
    try {
      setSaving(true);
      await UpdateSetting(key, value);
      let logVal = "Banner Baru (Base64)";
      if (key !== 'promo_images') logVal = value;
      logSystem('Pengaturan', `Mengubah pengaturan '${key}' menjadi: ${logVal}`);
      setSettings(prev => ({ ...prev, [key]: value }));
      showToast(`${key} berhasil diperbarui`, 'success');
      onSettingsChanged?.(); // Invalidate parent cache
    } catch (e) {
      showToast("Failed to save setting: " + e, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleWipeData = async () => {
    if (!isWails()) return;
    const confirmStep1 = window.confirm("KONFIRMASI RESET PABRIK (TAHAP 1)\n\nTindakan ini akan MENGHAPUS SELURUH data transaksi, produk, dan riwayat sistem secara permanen. Akun karyawan dan jadwal tidak akan dihapus. Lanjutkan?");
    if (!confirmStep1) return;
    const confirmStep2 = window.confirm("VERIFIKASI AKHIR - LANJUTKAN?\n\nAPAKAH ANDA YAKIN? Data yang sudah dihapus tidak dapat dikembalikan lagi. Ini adalah langkah terakhir sebelum penghapusan total.");
    if (!confirmStep2) return;
    try {
      setSaving(true);
      showToast('Sedang melakukan Factory Reset...', 'success');
      const fns = await getWailsFns();
      if (fns) await fns.WipeDatabase();
      showToast('Sistem berhasil di-reset ke kondisi awal', 'success');
      setTimeout(() => { window.location.reload(); }, 2000);
    } catch (e: any) {
      console.error("Factory Reset Error:", e);
      showToast("Gagal melakukan reset: " + (e.message || e), 'error');
    } finally {
      setSaving(false);
    }
  };


  const handleCheckUpdate = async () => {
    if (!isWails()) return;
    try {
      const fns = await getWailsFns();
      if (!fns) return;
      setCheckingUpdate(true);
      setUpdateStatus('checking');
      setUpdateError('');
      const info = await fns.CheckForUpdate();
      setUpdateInfo(info);
      if (!info.available) {
        showToast('Anda sudah menggunakan versi terbaru!', 'success');
      }
      setUpdateStatus('idle');
    } catch (e: any) {
      setUpdateError(e.message || e.toString());
      setUpdateStatus('error');
      showToast('Gagal memeriksa pembaruan: ' + (e.message || e), 'error');
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleApplyUpdate = async () => {
    if (!updateInfo?.download_url) return;
    try {
      const fns = await getWailsFns();
      if (!fns) return;
      setUpdating(true);
      setUpdateStatus('downloading');
      await fns.ApplyUpdate(updateInfo.download_url);
      setUpdateStatus('done');
      showToast('Pembaruan berhasil diunduh! Aplikasi akan restart...', 'success');
      logSystem('Sistem', `Memperbarui aplikasi dari ${currentVersion} ke ${updateInfo.latest_version}`);
      setTimeout(async () => {
        try {
          await fns.RestartApp();
        } catch {
          showToast('Silakan tutup dan buka kembali aplikasi secara manual.', 'success');
        }
      }, 3000);
    } catch (e: any) {
      setUpdateError(e.message || e.toString());
      setUpdateStatus('error');
      showToast('Gagal memperbarui: ' + (e.message || e), 'error');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-500"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-12">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black tracking-tight">Pengaturan Sistem</h2>
          <p className="text-slate-500 dark:text-neutral-400">Kelola konfigurasi toko dan pengaturan kasir</p>
        </div>
        <div className="p-3 bg-brand-500/10 rounded-2xl">
          <Settings className="text-brand-500" size={32} />
        </div>
      </div>

      <div className="grid gap-6">
        {/* Store Configuration */}
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-blue-500/10 rounded-xl text-blue-600">
              <Database size={24} />
            </div>
            <h3 className="text-xl font-bold">Konfigurasi Toko & Struk</h3>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-bold text-slate-500 uppercase mb-2 block">Nama Toko</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={settings.store_name}
                  onChange={(e) => setSettings(prev => ({ ...prev, store_name: e.target.value }))}
                  className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button onClick={() => handleSave('store_name', settings.store_name)} className="p-3 bg-slate-900 dark:bg-white text-white dark:text-black rounded-xl hover:opacity-90 active:scale-95 transition-all"><Save size={20} /></button>
              </div>
            </div>

            <div>
              <label className="text-sm font-bold text-slate-500 uppercase mb-2 block">Alamat / Keterangan Toko</label>
              <div className="flex gap-2">
                <input 
                  type="text" 
                  value={settings.store_address}
                  onChange={(e) => setSettings(prev => ({ ...prev, store_address: e.target.value }))}
                  className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button onClick={() => handleSave('store_address', settings.store_address)} className="p-3 bg-slate-900 dark:bg-white text-white dark:text-black rounded-xl hover:opacity-90 active:scale-95 transition-all"><Save size={20} /></button>
              </div>
            </div>

            <div>
              <label className="text-sm font-bold text-slate-500 uppercase mb-2 block">Lebar Kertas Printer Struk</label>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="width" checked={settings.receipt_width === '57mm'} onChange={() => handleSave('receipt_width', '57mm')} className="w-5 h-5 accent-brand-500" />
                  <span className="font-medium">57mm (Standar)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" name="width" checked={settings.receipt_width === '47mm'} onChange={() => handleSave('receipt_width', '47mm')} className="w-5 h-5 accent-brand-500" />
                  <span className="font-medium">47mm (Kecil)</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Promo Banner Configuration */}
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-purple-500/10 rounded-xl text-purple-600">
              <ImageIcon size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold">Promo Banners / Rekomendasi</h3>
              <p className="text-xs text-slate-500">Unggah Gambar Lokal &bull; Ukuran Ideal: 1200x400 px</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-sm font-bold text-slate-500 uppercase mb-2 block">Judul Banner (Promo Title)</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={settings.promo_title}
                    onChange={(e) => setSettings(prev => ({ ...prev, promo_title: e.target.value }))}
                    className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder="Contoh: Seasonal Special Offer"
                  />
                  <button onClick={() => handleSave('promo_title', settings.promo_title)} className="p-3 bg-slate-900 dark:bg-white text-white dark:text-black rounded-xl hover:opacity-90 active:scale-95 transition-all"><Save size={20} /></button>
                </div>
              </div>

              <div>
                <label className="text-sm font-bold text-slate-500 uppercase mb-2 block">Subjudul (Promo Subtitle)</label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={settings.promo_subtitle}
                    onChange={(e) => setSettings(prev => ({ ...prev, promo_subtitle: e.target.value }))}
                    className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder="Contoh: Dapatkan diskon..."
                  />
                  <button onClick={() => handleSave('promo_subtitle', settings.promo_subtitle)} className="p-3 bg-slate-900 dark:bg-white text-white dark:text-black rounded-xl hover:opacity-90 active:scale-95 transition-all"><Save size={20} /></button>
                </div>
              </div>

              <div className="p-4 border-2 border-dashed border-slate-300 dark:border-neutral-700 rounded-xl flex flex-col items-center justify-center text-center relative hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                 <input 
                   type="file" 
                   multiple 
                   accept="image/*"
                   className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                   onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                     const files = Array.from(e.target.files || []) as File[];
                     if (files.length === 0) return;
                     
                     Promise.all(files.map(file => {
                       return new Promise<string>((resolve) => {
                         const reader = new FileReader();
                         reader.onload = (ev) => resolve(ev.target?.result as string);
                         reader.readAsDataURL(file);
                       });
                     })).then(base64Images => {
                        setSettings(prev => {
                          const oldImages = prev.promo_images ? prev.promo_images.split('|||').filter(Boolean) : [];
                          const mergedImages = [...oldImages, ...base64Images];
                          return { ...prev, promo_images: mergedImages.join('|||') };
                        });
                     });
                   }}
                 />
                 <ImageIcon size={32} className="text-slate-400 mb-2" />
                 <p className="font-bold text-sm">Klik atau seret gambar ke sini</p>
                 <p className="text-xs text-slate-500">Anda dapat menambah lebih dari 1 foto (bisa dipilih sekaligus satu per satu).</p>
              </div>

              {settings.promo_images && settings.promo_images.length > 10 && (
                <div className="mt-2 bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-100 dark:border-neutral-800">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-bold text-slate-700 dark:text-slate-300 flex items-center gap-2">
                       Daftar Banner <span className="bg-brand-500 text-white px-2 py-0.5 rounded-md text-xs">{settings.promo_images.split('|||').filter(Boolean).length}</span>
                    </h4>
                    <p className="text-xs text-slate-400">Total banner aktif</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {settings.promo_images.split('|||').filter(Boolean).map((img, idx) => (
                      <div key={idx} className="relative aspect-[3/1] bg-slate-200 dark:bg-neutral-900 rounded-xl overflow-hidden border border-slate-200 dark:border-neutral-700 group shadow-sm">
                        <img src={img} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        
                        {/* Overlay Delete */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center transition-all duration-300">
                          <button 
                            onClick={() => {
                              setSettings(prev => {
                                 const images = prev.promo_images.split('|||').filter(Boolean);
                                 images.splice(idx, 1);
                                 return { ...prev, promo_images: images.join('|||') };
                              });
                            }}
                            className="bg-red-500 text-white p-3 rounded-full hover:bg-red-600 hover:scale-110 shadow-lg shadow-red-500/30 transition-all transform translate-y-4 group-hover:translate-y-0 focus:outline-none"
                            title="Hapus gambar ini"
                          >
                             <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/></svg>
                          </button>
                          <span className="text-white text-xs font-bold mt-2 opacity-0 group-hover:opacity-100 transition-opacity delay-100">Hapus Banner Ditetapkan</span>
                        </div>
                        
                        {/* Number Badge */}
                        <div className="absolute top-2 left-2 bg-black/70 backdrop-blur-sm text-white px-2.5 py-1 rounded-lg text-xs font-bold font-mono shadow-sm">
                          Urutan #{idx + 1}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button 
                onClick={() => handleSave('promo_images', settings.promo_images)} 
                disabled={saving || !settings.promo_images}
                className="w-full p-4 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-2xl shadow-lg shadow-brand-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 font-bold mt-2"
              >
                <Save size={20} /> Simpan Banner Promo
              </button>
            </div>
          </div>
        </div>

        {/* Expense Categories Configuration */}
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-green-500/10 rounded-xl text-green-600">
              <Tag size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold">Kategori Pengeluaran</h3>
              <p className="text-xs text-slate-500">Atur kategori yang tersedia saat mencatat pengeluaran</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {settings.expense_categories.split(',').filter(Boolean).map((cat, idx) => (
                <span key={idx} className="flex items-center gap-1.5 px-4 py-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-full text-sm font-bold text-green-700 dark:text-green-400">
                  {cat.trim()}
                  <button
                    onClick={() => {
                      const cats = settings.expense_categories.split(',').filter(Boolean);
                      if (cats.length <= 1) {
                        showToast('Minimal harus ada 1 kategori', 'error');
                        return;
                      }
                      cats.splice(idx, 1);
                      const newVal = cats.join(',');
                      setSettings(prev => ({ ...prev, expense_categories: newVal }));
                      handleSave('expense_categories', newVal);
                    }}
                    className="w-5 h-5 flex items-center justify-center rounded-full bg-green-200 dark:bg-green-800 hover:bg-red-400 hover:text-white transition-colors"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Nama kategori baru..."
                className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-green-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newCategory.trim()) {
                    const newVal = settings.expense_categories ? settings.expense_categories + ',' + newCategory.trim() : newCategory.trim();
                    setSettings(prev => ({ ...prev, expense_categories: newVal }));
                    handleSave('expense_categories', newVal);
                    setNewCategory('');
                  }
                }}
              />
              <button
                onClick={() => {
                  if (!newCategory.trim()) return;
                  const newVal = settings.expense_categories ? settings.expense_categories + ',' + newCategory.trim() : newCategory.trim();
                  setSettings(prev => ({ ...prev, expense_categories: newVal }));
                  handleSave('expense_categories', newVal);
                  setNewCategory('');
                }}
                className="px-4 py-3 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-bold flex items-center gap-1"
              >
                <Plus size={18} /> Tambah
              </button>
            </div>
          </div>
        </div>

        {/* Order Type Categories (Owner only) */}
        {(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-600">
              <Package size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold">Kategori Pesanan (POS)</h3>
              <p className="text-xs text-slate-500">Atur tipe pesanan yang muncul saat kasir checkout</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {settings.order_types.split(',').filter(Boolean).map((ot, idx) => (
                <span key={idx} className="flex items-center gap-1.5 px-4 py-2 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-full text-sm font-bold text-indigo-700 dark:text-indigo-400">
                  {ot.trim()}
                  <button
                    onClick={() => {
                      const cats = settings.order_types.split(',').filter(Boolean);
                      if (cats.length <= 1) {
                        showToast('Minimal harus ada 1 kategori', 'error');
                        return;
                      }
                      cats.splice(idx, 1);
                      const newVal = cats.join(',');
                      setSettings(prev => ({ ...prev, order_types: newVal }));
                      handleSave('order_types', newVal);
                    }}
                    className="w-5 h-5 flex items-center justify-center rounded-full bg-indigo-200 dark:bg-indigo-800 hover:bg-red-400 hover:text-white transition-colors"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newOrderType}
                onChange={(e) => setNewOrderType(e.target.value)}
                placeholder="Nama tipe pesanan baru..."
                className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newOrderType.trim()) {
                    const newVal = settings.order_types ? settings.order_types + ',' + newOrderType.trim() : newOrderType.trim();
                    setSettings(prev => ({ ...prev, order_types: newVal }));
                    handleSave('order_types', newVal);
                    setNewOrderType('');
                  }
                }}
              />
              <button
                onClick={() => {
                  if (!newOrderType.trim()) return;
                  const newVal = settings.order_types ? settings.order_types + ',' + newOrderType.trim() : newOrderType.trim();
                  setSettings(prev => ({ ...prev, order_types: newVal }));
                  handleSave('order_types', newVal);
                  setNewOrderType('');
                }}
                className="px-4 py-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors font-bold flex items-center gap-1"
              >
                <Plus size={18} /> Tambah
              </button>
            </div>
          </div>
        </div>
        )}

        {/* Stock Out Expense Toggle (Owner only) */}
        {(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-orange-500/10 rounded-xl text-orange-600">
              <Package size={24} />
            </div>
            <h3 className="text-xl font-bold">Pengaturan Stok Keluar</h3>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-neutral-950/50 rounded-2xl border border-slate-100 dark:border-neutral-800">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Catat Stok Keluar sebagai Pengeluaran</p>
              <p className="text-sm text-slate-500">Jika OFF, stok keluar tetap tercatat tapi Rp 0 (tidak menambah biaya pengeluaran di laporan).</p>
            </div>
            <button 
              onClick={() => handleSave('stock_out_expense_enabled', settings.stock_out_expense_enabled === 'true' ? 'false' : 'true')}
              className="focus:outline-none"
            >
              {settings.stock_out_expense_enabled === 'true' ? (
                <ToggleRight size={44} className="text-brand-500" />
              ) : (
                <ToggleLeft size={44} className="text-slate-300 dark:text-neutral-700" />
              )}
            </button>
          </div>
        </div>
        )}

        {/* Manual Balance Input Toggle (Owner only) */}
        {(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-pink-500/10 rounded-xl text-pink-600">
              <Database size={24} />
            </div>
            <h3 className="text-xl font-bold">Input Saldo Manual</h3>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-neutral-950/50 rounded-2xl border border-slate-100 dark:border-neutral-800">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Aktifkan Input Saldo Manual</p>
              <p className="text-sm text-slate-500">Jika ON, Anda dapat menambahkan saldo manual untuk semua sumber dana di halaman Keuangan.</p>
            </div>
            <button 
              onClick={() => handleSave('manual_balance_input_enabled', settings.manual_balance_input_enabled === 'true' ? 'false' : 'true')}
              className="focus:outline-none"
            >
              {settings.manual_balance_input_enabled === 'true' ? (
                <ToggleRight size={44} className="text-brand-500" />
              ) : (
                <ToggleLeft size={44} className="text-slate-300 dark:text-neutral-700" />
              )}
            </button>
          </div>
        </div>
        )}

        {/* Printer Configuration (Wails Desktop Only) */}
        {isWails() && (
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-cyan-500/10 rounded-xl text-cyan-600">
              <Printer size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold">Printer Struk (ESC/POS)</h3>
              <p className="text-xs text-slate-500">Konfigurasi printer thermal untuk cetak struk langsung dari backend</p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="text-sm font-bold text-slate-500 uppercase mb-2 block">Nama Printer di Windows</label>
              <div className="flex gap-2">
                <select
                  value={settings.printer_name}
                  onChange={(e) => {
                    setSettings(prev => ({ ...prev, printer_name: e.target.value }));
                    handleSave('printer_name', e.target.value);
                  }}
                  className="flex-1 p-3 bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-cyan-500 appearance-none cursor-pointer font-bold"
                >
                  <option value="">-- Pilih Printer --</option>
                  {installedPrinters.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                  {settings.printer_name && !installedPrinters.includes(settings.printer_name) && (
                    <option value={settings.printer_name}>{settings.printer_name} (tersimpan)</option>
                  )}
                </select>
                <button
                  onClick={async () => {
                    try {
                      const fns = await getWailsFns();
                      if (fns) {
                        const p = await fns.GetInstalledPrinters();
                        setInstalledPrinters(p || []);
                        showToast(`Ditemukan ${(p || []).length} printer`, 'success');
                      }
                    } catch (e: any) {
                      showToast('Gagal memuat daftar printer: ' + e, 'error');
                    }
                  }}
                  className="p-3 bg-slate-900 dark:bg-white text-white dark:text-black rounded-xl hover:opacity-90 active:scale-95 transition-all"
                  title="Refresh daftar printer"
                >
                  <RefreshCcw size={20} />
                </button>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={async () => {
                  if (!settings.printer_name) { showToast('Pilih printer terlebih dahulu', 'error'); return; }
                  setTestingPrint(true);
                  try {
                    const fns = await getWailsFns();
                    if (fns) await fns.PrintSimpleTest();
                    showToast('Simple test berhasil! Printer terhubung.', 'success');
                  } catch (e: any) {
                    showToast('Simple test gagal: ' + (e.message || e), 'error');
                  } finally { setTestingPrint(false); }
                }}
                disabled={testingPrint || !settings.printer_name}
                className="flex-1 p-4 bg-slate-700 hover:bg-slate-800 disabled:opacity-50 text-white rounded-2xl shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2 font-bold text-sm"
              >
                {testingPrint ? <RefreshCcw size={18} className="animate-spin" /> : <Zap size={18} />}
                Simple Test
              </button>
              <button
                onClick={async () => {
                  if (!settings.printer_name) { showToast('Pilih printer terlebih dahulu', 'error'); return; }
                  setTestingPrint(true);
                  try {
                    const fns = await getWailsFns();
                    if (fns) await fns.PrintTestPage();
                    showToast('Test print berhasil dikirim ke ' + settings.printer_name, 'success');
                  } catch (e: any) {
                    showToast('Test print gagal: ' + (e.message || e), 'error');
                  } finally { setTestingPrint(false); }
                }}
                disabled={testingPrint || !settings.printer_name}
                className="flex-1 p-4 bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white rounded-2xl shadow-lg shadow-cyan-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 font-bold text-sm"
              >
                {testingPrint ? <RefreshCcw size={18} className="animate-spin" /> : <Printer size={18} />}
                Full Test
              </button>
            </div>

            {settings.printer_name && (
              <div className="bg-cyan-50 dark:bg-cyan-500/10 border border-cyan-200 dark:border-cyan-500/20 rounded-xl p-3 flex items-center gap-2">
                <CheckCircle size={16} className="text-cyan-600" />
                <p className="text-xs text-cyan-700 dark:text-cyan-400 font-bold">Printer aktif: {settings.printer_name}</p>
              </div>
            )}
          </div>
        </div>
        )}

        {/* Tax Configuration */}
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-amber-500/10 rounded-xl text-amber-600">
              <Percent size={24} />
            </div>
            <h3 className="text-xl font-bold">Pengaturan Pajak</h3>
          </div>

          <div className="space-y-6">
            <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-neutral-950/50 rounded-2xl border border-slate-100 dark:border-neutral-800">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Aktifkan Pajak Otomatis</p>
                <p className="text-sm text-slate-500">Terapkan pajak ke setiap transaksi secara default.</p>
              </div>
              <button 
                onClick={() => handleSave('tax_enabled', settings.tax_enabled === 'true' ? 'false' : 'true')}
                className="focus:outline-none"
              >
                {settings.tax_enabled === 'true' ? (
                  <ToggleRight size={44} className="text-brand-500" />
                ) : (
                  <ToggleLeft size={44} className="text-slate-300 dark:text-neutral-700" />
                )}
              </button>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-neutral-950/50 rounded-2xl border border-slate-100 dark:border-neutral-800">
              <div>
                <p className="font-bold text-slate-900 dark:text-white">Persentase Pajak (%)</p>
                <p className="text-sm text-slate-500">Tarif saat ini untuk beban transaksi.</p>
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="number" 
                  value={settings.tax_rate}
                  onChange={(e) => setSettings(prev => ({ ...prev, tax_rate: e.target.value }))}
                  className="w-24 p-3 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl text-center font-bold text-lg outline-none focus:ring-2 focus:ring-brand-500"
                />
                <button 
                  onClick={() => handleSave('tax_rate', settings.tax_rate)}
                  disabled={saving}
                  className="p-3 bg-brand-600 hover:bg-brand-700 text-white rounded-xl shadow-lg shadow-brand-500/20 active:scale-95 transition-all disabled:opacity-50"
                >
                  <Save size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Change Rounding Configuration */}
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-600">
              <RefreshCcw size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold">Pembulatan Kembalian (Tunai)</h3>
              <p className="text-xs text-slate-500">Membulatkan angka kembalian ke bawah sesuai pecahan uang yang ada di toko</p>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-slate-50 dark:bg-neutral-950/50 rounded-2xl border border-slate-100 dark:border-neutral-800">
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Opsi Pembulatan (Ke Bawah)</p>
              <p className="text-sm text-slate-500 mt-1">Sisa receh yang tidak dikembalikan akan menjadi <strong className="text-emerald-600 dark:text-emerald-400">Untung Pembulatan</strong> di Laci Kasir.</p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={settings.change_rounding}
                onChange={(e) => {
                  setSettings(prev => ({ ...prev, change_rounding: e.target.value }));
                  handleSave('change_rounding', e.target.value);
                }}
                className="w-48 p-3 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl font-bold outline-none focus:ring-2 focus:ring-brand-500 appearance-none cursor-pointer"
              >
                <option value="None">Tidak Ada (Akurat)</option>
                <option value="500">Kelipatan Rp 500</option>
                <option value="1000">Kelipatan Rp 1.000</option>
              </select>
            </div>
          </div>
        </div>

        {/* System Maintenance & Factory Reset (Super Admin Only) */}
        {currentUser?.role === 'Super Admin' && (
          <div className="bg-red-50 dark:bg-red-900/10 p-8 rounded-3xl border border-red-100 dark:border-red-900/30">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-red-500/10 rounded-xl text-red-600">
                <AlertTriangle size={24} />
              </div>
              <div>
                <h3 className="text-xl font-bold text-red-700 dark:text-red-400">Pemeliharaan Sistem (Danger Zone)</h3>
                <p className="text-xs text-red-600/70">Fitur ini hanya dapat diakses oleh Super Admin</p>
              </div>
            </div>
            
            <div className="bg-white dark:bg-black/20 p-6 rounded-2xl border border-red-200 dark:border-red-900/30 mb-6">
               <div className="flex items-start gap-4">
                  <div className="p-3 bg-red-100 dark:bg-red-900/50 rounded-2xl text-red-600">
                     <Trash2 size={24} />
                  </div>
                  <div>
                    <h4 className="font-bold text-red-800 dark:text-red-200">Factory Reset (Wipe Database)</h4>
                    <p className="text-sm text-red-600 dark:text-red-400/80 mt-1 leading-relaxed">
                      Menghapus seluruh data operasional (Transaksi, Produk, Bahan Baku, Gaji, Pengeluaran, Absensi, dan Log). 
                      <strong> Karyawan, Role, dan Pengaturan Toko tetap aman.</strong>
                    </p>
                  </div>
               </div>
            </div>

            <button 
              onClick={handleWipeData}
              disabled={saving}
              className="w-full sm:w-auto px-8 py-4 bg-red-600 hover:bg-red-700 text-white font-bold rounded-2xl shadow-xl shadow-red-600/20 active:scale-95 transition-all flex items-center justify-center gap-2"
            >
              {saving ? <RefreshCcw size={20} className="animate-spin" /> : <Trash2 size={20} />}
              Reset Sistem ke Pengaturan Pabrik
            </button>
          </div>
        )}

        {/* Info Area (Restricted or Normal) */}
        {! (currentUser?.role === 'Super Admin') && (
          <div className="bg-white dark:bg-neutral-900 p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm opacity-60">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-600">
                <ShieldCheck size={24} />
              </div>
              <h3 className="text-xl font-bold">Pemeliharaan Sistem</h3>
            </div>
            <p className="text-sm text-slate-500 mb-4">Database terhubung ke PostgreSQL (jpos_db)</p>
            <div className="flex gap-4">
              <button disabled className="px-4 py-2 bg-slate-100 dark:bg-neutral-800 rounded-lg text-xs font-bold flex items-center gap-2">
                <Database size={14} /> Sinkronisasi / Backup Data
              </button>
            </div>
          </div>
        )}

        {/* ============= SOFTWARE UPDATE SECTION (Wails Desktop Only) ============= */}
        {isWails() && (
        <div className="bg-white dark:bg-neutral-900 p-8 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-2 bg-brand-100 dark:bg-brand-900/30 rounded-xl text-brand-600 dark:text-brand-400">
              <Rocket size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold">Pembaruan Aplikasi</h3>
              <p className="text-sm text-slate-500">Perbarui PK POS ke versi terbaru tanpa perlu install ulang.</p>
            </div>
          </div>

          <div className="bg-slate-50 dark:bg-neutral-950 rounded-2xl p-6 border border-slate-100 dark:border-neutral-800 mb-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Versi Saat Ini</p>
                <p className="text-2xl font-black tracking-tight">{currentVersion}</p>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={handleCheckUpdate}
                  disabled={checkingUpdate || updating}
                  className="px-6 py-3 bg-brand-600 hover:bg-brand-700 text-white font-bold rounded-2xl shadow-lg shadow-brand-500/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {checkingUpdate ? (
                    <><RefreshCcw size={18} className="animate-spin" /> Memeriksa...</>
                  ) : (
                    <><Wifi size={18} /> Cek Pembaruan</>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Update Available Card */}
          {updateInfo?.available && updateStatus !== 'done' && (
            <div className="bg-emerald-50 dark:bg-emerald-500/10 border-2 border-emerald-200 dark:border-emerald-500/30 rounded-2xl p-6 mb-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="bg-emerald-500 text-white text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">Baru!</span>
                    <h4 className="text-lg font-black text-emerald-700 dark:text-emerald-400">{updateInfo.latest_version}</h4>
                  </div>
                  {updateInfo.release_notes && (
                    <p className="text-sm text-slate-600 dark:text-slate-400 mb-2 whitespace-pre-line line-clamp-3">{updateInfo.release_notes}</p>
                  )}
                  {updateInfo.file_size > 0 && (
                    <p className="text-xs text-slate-500">Ukuran: {(updateInfo.file_size / 1024 / 1024).toFixed(1)} MB</p>
                  )}
                </div>
                <button
                  onClick={handleApplyUpdate}
                  disabled={updating}
                  className="px-8 py-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-2xl shadow-xl shadow-emerald-600/20 active:scale-95 transition-all flex items-center gap-2 disabled:opacity-50 shrink-0"
                >
                  {updating ? (
                    <><RefreshCcw size={20} className="animate-spin" /> Mengunduh...</>
                  ) : (
                    <><Download size={20} /> Update Sekarang</>
                  )}
                </button>
              </div>

              {updateStatus === 'downloading' && (
                <div className="mt-4">
                  <div className="w-full bg-emerald-200 dark:bg-emerald-900/30 rounded-full h-2 overflow-hidden">
                    <div className="bg-emerald-500 h-full rounded-full animate-pulse" style={{width: '100%'}}></div>
                  </div>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400 mt-2 font-bold">Sedang mengunduh dan memasang pembaruan... Jangan tutup aplikasi.</p>
                </div>
              )}
            </div>
          )}

          {/* Update Done */}
          {updateStatus === 'done' && (
            <div className="bg-emerald-50 dark:bg-emerald-500/10 border-2 border-emerald-200 dark:border-emerald-500/30 rounded-2xl p-6 mb-4 animate-in fade-in duration-500">
              <div className="flex items-center gap-3">
                <CheckCircle size={24} className="text-emerald-500" />
                <div>
                  <h4 className="text-lg font-black text-emerald-700 dark:text-emerald-400">Pembaruan Berhasil!</h4>
                  <p className="text-sm text-slate-500">Aplikasi akan restart otomatis dalam beberapa detik...</p>
                </div>
              </div>
            </div>
          )}

          {/* Update Not Available */}
          {updateInfo && !updateInfo.available && updateStatus !== 'done' && (
            <div className="bg-slate-50 dark:bg-neutral-800 rounded-2xl p-4 flex items-center gap-3">
              <CheckCircle size={20} className="text-emerald-500" />
              <p className="text-sm font-bold text-slate-600 dark:text-slate-400">Anda sudah menggunakan versi terbaru ({updateInfo.latest_version || currentVersion})</p>
            </div>
          )}

          {/* Error State */}
          {updateStatus === 'error' && (
            <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-2xl p-4 flex items-center gap-3">
              <AlertTriangle size={20} className="text-red-500 shrink-0" />
              <p className="text-sm font-bold text-red-600 dark:text-red-400">{updateError || 'Terjadi kesalahan saat memeriksa pembaruan.'}</p>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

export default SettingsView;
