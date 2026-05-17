import React, { useState, useRef } from 'react';
import { Plus, ArrowUpRight, Settings, Image as ImageIcon, Upload, X, AlertTriangle, Search, PackageMinus, Link, FileDown } from 'lucide-react';
import ExcelJS from 'exceljs';
import { cn } from '../lib/utils';
import CurrencyInput from './CurrencyInput';
interface InventoryViewProps {
  products: Product[];
  rawMaterials: RawMaterial[];
  loadData: () => Promise<void>;
  hasPermission?: (perm: string) => boolean;
}

import { Product, RawMaterial } from '../types';
import {
  CreateProduct as WailsCreateProduct,
  UpdateProduct as WailsUpdateProduct,
  DeleteProduct as WailsDeleteProduct,
  GetAllRawMaterials,
  CreateRawMaterial,
  UpdateRawMaterial,
  DeleteRawMaterial,
  CreateExpense,
  CreateStockOut
} from '../apiClient';
import { useUI } from '../UIContext';
import { exportInventoryToExcel } from '../lib/platform';
import { API_URL } from '../apiClient';

const InventoryView: React.FC<InventoryViewProps> = ({ products, rawMaterials, loadData, hasPermission }) => {
  const { showToast, confirmAction, logSystem } = useUI();
  const [activeCategoryTab, setActiveCategoryTab] = useState<'Produk Jadi' | 'Bahan Baku'>('Produk Jadi');
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingItem, setEditingItem] = useState<Product | RawMaterial | null>(null);

  const [formName, setFormName] = useState('');
  const [formSku, setFormSku] = useState('');
  const [formCategory, setFormCategory] = useState<'Produk Jadi' | 'Bahan Baku'>('Produk Jadi');
  const [formPrice, setFormPrice] = useState('0');
  const [formStock, setFormStock] = useState('0');
  const [formMinStock, setFormMinStock] = useState('10');
  const [formImage, setFormImage] = useState('');
  const [formPaymentMethod, setFormPaymentMethod] = useState('BCA');
  const [formLinkedProductId, setFormLinkedProductId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showStockOutModal, setShowStockOutModal] = useState(false);
  const [stockOutItem, setStockOutItem] = useState<Product | RawMaterial | null>(null);
  const [stockOutQty, setStockOutQty] = useState('1');
  const [stockOutReason, setStockOutReason] = useState('Produksi');
  const [stockOutNotes, setStockOutNotes] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      showToast("File terlalu besar! Maksimal gambar 2MB.", 'error');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setFormImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setFormImage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSave = async () => {
    try {
      const pPrice = parseFloat(formPrice) || 0;
      const pStock = parseInt(formStock) || 0;
      const pMinStock = parseInt(formMinStock) || 10;

      if (formCategory === 'Produk Jadi') {
        if (editingItem && 'price' in editingItem) {
          await WailsUpdateProduct(editingItem.id, formName, formSku, formCategory, pPrice, pStock, pMinStock, formImage);
          logSystem('Inventori', `Mengubah produk: ${formName}`);
        } else {
          await WailsCreateProduct(formName, formSku, formCategory, pPrice, pStock, pMinStock, formImage);
          logSystem('Inventori', `Menambah produk baru: ${formName}`);
        }
      } else {
        // Bahan Baku
        if (editingItem && !('name' in editingItem === false && typeof (editingItem as any).price !== 'number' && (editingItem as any).price === undefined)) {
          await UpdateRawMaterial(editingItem.id, formName, formSku, pPrice, pStock, pMinStock, formPaymentMethod, formLinkedProductId);
          logSystem('Inventori', `Mengubah bahan baku: ${formName}`);
        } else {
          await CreateRawMaterial(formName, formSku, pPrice, pStock, pMinStock, formPaymentMethod, formLinkedProductId);
          const expenseDesc = `${formName} ${formStock} ${formSku}`;
          const expenseAmount = pPrice * pStock;
          await CreateExpense(expenseDesc, expenseAmount, formPaymentMethod, 'Pembelian Bahan Baku');
          logSystem('Inventori', `Belanja bahan baku baru: ${formName} seharga Rp ${(pPrice * pStock).toLocaleString('id-ID')}`);
        }
      }
      setShowProductModal(false);
      loadData();
      showToast("Data berhasil disimpan!", 'success');
    } catch (e: any) {
      showToast("Error menyimpan data: " + e.toString(), 'error');
    }
  };

  const handleDelete = async () => {
    if (!editingItem) return;

    confirmAction({
      title: 'Hapus Item',
      message: 'Apakah Anda yakin ingin menghapus item ini secara permanen? Tindakan ini tidak dapat dibatalkan.',
      confirmLabel: 'Hapus Sekarang',
      type: 'danger',
      onConfirm: async () => {
        try {
          let itemName = "";
          if (editingItem) {
            itemName = editingItem.name;
          }
          if (formCategory === 'Produk Jadi') {
            await WailsDeleteProduct(editingItem.id);
            logSystem('Inventori', `Menghapus produk: ${itemName}`);
          } else {
            await DeleteRawMaterial(editingItem.id);
            logSystem('Inventori', `Menghapus bahan baku: ${itemName}`);
          }
          setShowProductModal(false);
          loadData();
          showToast("Item berhasil dihapus", 'success');
        } catch (e: any) {
          showToast("Gagal menghapus item: " + e.toString(), 'error');
        }
      }
    });
  };


  const openCreate = () => {
    setEditingItem(null);
    setFormName('');
    setFormSku('');
    setFormCategory(activeCategoryTab);
    setFormPrice('0');
    setFormStock('0');
    setFormMinStock('10');
    setFormImage('');
    setFormPaymentMethod('BCA');
    setFormLinkedProductId(null);
    setShowProductModal(true);
  };

  const openEdit = (item: Product | RawMaterial) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormSku(item.sku);

    if (activeCategoryTab === 'Produk Jadi') {
      setFormCategory('Produk Jadi');
      setFormPrice((item as any).price?.toString() || '0');
      setFormImage((item as any).image_url || '');
      setFormLinkedProductId(null);
    } else {
      setFormCategory('Bahan Baku');
      setFormPrice((item as any).price?.toString() || '0');
      setFormPaymentMethod((item as RawMaterial).payment_method || 'BCA');
      setFormLinkedProductId((item as RawMaterial).linked_product_id || null);
      setFormImage('');
    }

    setFormStock(item.stock.toString());
    setFormMinStock((item.min_stock || 10).toString());
    setShowProductModal(true);
  };

  const allItems = activeCategoryTab === 'Produk Jadi' ? products : rawMaterials;
  const displayedItems = searchQuery
    ? allItems.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : allItems;

  // Calculate stats for current tab
  const totalItems = allItems.length;
  const lowStockCount = allItems.filter(p => p.stock > 0 && p.stock <= (p.min_stock || 10)).length;
  const outOfStockCount = allItems.filter(p => p.stock <= 0).length;

  // ---- Export Stock to Excel ----
  const exportStockToExcel = async () => {
    try {
      await exportInventoryToExcel(API_URL);
      showToast('Data stok berhasil diexport!', 'success');
    } catch (e: any) {
      showToast('Gagal export stok: ' + e.toString(), 'error');
    }
  };

  return (
    <div className="space-y-6 relative lg:h-full flex flex-col">
      <div className="flex justify-between items-end shrink-0">
        <div>
          <h2 className="text-3xl font-bold mb-1">Inventori & Stok</h2>
          <p className="text-slate-500">Kelola ketersediaan produk dan bahan baku.</p>
        </div>
        {(!hasPermission || hasPermission('INVENTORY_MANAGE')) && (
          <div className="flex items-center gap-3">
            <button onClick={exportStockToExcel} className="bg-emerald-600 text-white px-5 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-emerald-700 transition-colors">
              <FileDown size={20} /> Export Stok
            </button>
            <button onClick={openCreate} className="bg-brand-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-brand-700 transition-colors">
              <Plus size={20} /> Tambah Item Baru
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 shrink-0">
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-6 rounded-2xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
          <p className="text-sm text-slate-500 mb-1">Total {activeCategoryTab}</p>
          <h3 className="text-3xl font-bold">{totalItems}</h3>
          <div className="mt-4 flex items-center gap-2 text-green-500 text-sm font-medium">
            <ArrowUpRight size={16} /> Tersimpan di sistem
          </div>
        </div>
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-6 rounded-2xl border border-amber-200 dark:border-amber-900/50 technical:border-black shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-10">
            <AlertTriangle size={64} className="text-amber-500" />
          </div>
          <p className="text-sm text-slate-500 mb-1">Stok Menipis</p>
          <h3 className="text-3xl font-bold text-amber-500">{lowStockCount}</h3>
          <div className="mt-4 flex items-center gap-2 text-slate-400 text-sm font-medium">
            Perlu restock segera
          </div>
        </div>
        <div className="bg-white dark:bg-neutral-900 technical:bg-white p-6 rounded-2xl border border-red-200 dark:border-red-900/50 technical:border-black shadow-sm">
          <p className="text-sm text-slate-500 mb-1">Stok Habis</p>
          <h3 className="text-3xl font-bold text-red-500">{outOfStockCount}</h3>
          <div className="mt-4 flex items-center gap-2 text-slate-400 text-sm font-medium">
            Tindakan segera diperlukan
          </div>
        </div>
      </div>

      <div className="flex gap-4 border-b border-slate-200 dark:border-neutral-800 shrink-0">
        <button
          onClick={() => { setActiveCategoryTab('Produk Jadi'); setSearchQuery(''); }}
          className={cn(
            "pb-3 text-lg font-bold transition-colors border-b-2",
            activeCategoryTab === 'Produk Jadi' ? "border-brand-500 text-brand-600 dark:text-brand-400" : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          )}
        >
          Produk
        </button>
        <button
          onClick={() => { setActiveCategoryTab('Bahan Baku'); setSearchQuery(''); }}
          className={cn(
            "pb-3 text-lg font-bold transition-colors border-b-2",
            activeCategoryTab === 'Bahan Baku' ? "border-brand-500 text-brand-600 dark:text-brand-400" : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
          )}
        >
          Bahan Baku
        </button>
      </div>

      {/* Search Bar */}
      <div className="relative shrink-0">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder={`Cari ${activeCategoryTab.toLowerCase()}...`}
          className="w-full pl-11 pr-4 py-3 bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 rounded-xl outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white"
        />
      </div>

      <div className="bg-white dark:bg-neutral-900 technical:bg-white mt-4 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm lg:flex-1 lg:overflow-hidden flex flex-col">
        <div className="lg:overflow-y-auto lg:flex-1 overflow-x-auto w-full relative no-scrollbar">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 shadow-sm border-b border-slate-200 dark:border-neutral-800 technical:border-black">
              <tr>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">{activeCategoryTab === 'Bahan Baku' ? 'Nama Bahan' : 'Item'}</th>
                {activeCategoryTab === 'Produk Jadi' && (
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Unit/SKU</th>
                )}
                {activeCategoryTab === 'Bahan Baku' && (
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Sumber Dana</th>
                )}
                {activeCategoryTab === 'Bahan Baku' && (
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Produk Terkait</th>
                )}
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {activeCategoryTab === 'Bahan Baku' ? 'Harga Beli' : 'Harga Jual'}
                </th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Stok</th>
                <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Status</th>
                {(!hasPermission || hasPermission('INVENTORY_MANAGE') || hasPermission('PRICE_EDIT')) && (
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500 text-right">Aksi</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-neutral-800 technical:divide-black">
              {displayedItems.map((item) => {
                const minStock = item.min_stock || 10;
                const isLow = item.stock > 0 && item.stock <= minStock;
                const isOut = item.stock <= 0;
                const isProduct = 'price' in item;
                return (
                  <tr key={item.id} className={cn("hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors", (isLow || isOut) && "bg-red-50/50 dark:bg-red-900/10")}>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {activeCategoryTab === 'Produk Jadi' && (
                          <img src={(item as Product).image_url || 'https://picsum.photos/400/400'} className="w-10 h-10 rounded-lg object-cover" referrerPolicy="no-referrer" />
                        )}
                        <span className={cn("font-bold text-[15px]", (isLow || isOut) && "text-red-600 dark:text-red-400")}>{item.name}</span>
                      </div>
                    </td>
                    {activeCategoryTab === 'Produk Jadi' && (
                      <td className="px-6 py-4 text-slate-500 font-medium">{item.sku}</td>
                    )}
                    {activeCategoryTab === 'Bahan Baku' && (
                      <td className="px-6 py-4">
                        <span className="px-3 py-1 bg-slate-100 dark:bg-neutral-800 rounded-full text-[10px] font-black uppercase tracking-wider text-slate-500">
                          {(item as RawMaterial).payment_method || '-'}
                        </span>
                      </td>
                    )}
                    {activeCategoryTab === 'Bahan Baku' && (
                      <td className="px-6 py-4">
                        {(item as RawMaterial).linked_product_name ? (
                          <span className="px-3 py-1 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-full text-[10px] font-black text-blue-600 dark:text-blue-400 flex items-center gap-1 w-fit">
                            <Link size={10} />
                            {(item as RawMaterial).linked_product_name}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>
                    )}
                    <td className="px-6 py-4 font-mono whitespace-nowrap">Rp {((item as any).price || 0).toLocaleString('id-ID')}</td>
                    <td className={cn("px-6 py-4 font-mono font-bold", isLow && "text-amber-500", isOut && "text-red-500")}>
                      {item.stock} <span className="text-xs text-slate-400 font-normal">/ min {minStock}</span>
                    </td>
                    <td className="px-6 py-4 overflow-visible">
                      <span className={cn(
                        "px-3 py-1.5 rounded-full text-[11px] font-black uppercase tracking-wider border whitespace-nowrap",
                        isOut ? "bg-red-100 text-red-700 border-red-200 dark:bg-red-900/30 dark:border-red-800 dark:text-red-400" :
                          isLow ? "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:border-amber-700 dark:text-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)]" :
                            "bg-green-100 text-green-700 border-green-200 dark:bg-green-900/30 dark:border-green-800 dark:text-green-400"
                      )}>
                        {isOut ? 'Habis' : isLow ? 'Stok Rendah' : 'Aman'}
                      </span>
                    </td>
                    {(!hasPermission || hasPermission('INVENTORY_MANAGE') || hasPermission('PRICE_EDIT')) && (
                      <td className="px-6 py-4 text-right flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setStockOutItem(item);
                            setStockOutQty('1');
                            setStockOutReason('Produksi');
                            setStockOutNotes('');
                            setShowStockOutModal(true);
                          }}
                          className="text-slate-400 hover:text-amber-500 transition-colors p-2 bg-slate-100 dark:bg-neutral-800 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/20"
                          title="Keluarkan Stok"
                        >
                          <PackageMinus size={18} />
                        </button>
                        <button onClick={() => openEdit(item)} className="text-slate-400 hover:text-brand-500 transition-colors p-2 bg-slate-100 dark:bg-neutral-800 rounded-lg hover:bg-brand-50 dark:hover:bg-brand-900/20">
                          <Settings size={18} />
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
              {displayedItems.length === 0 && (
                <tr>
                  <td colSpan={activeCategoryTab === 'Bahan Baku' ? 7 : 6} className="px-6 py-12 text-center text-slate-500">
                    <p className="font-medium text-lg">Belum ada {activeCategoryTab.toLowerCase()} tersimpan.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showProductModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex justify-center items-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 technical:bg-white border border-slate-200 dark:border-neutral-800 technical:border-black w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-neutral-800 technical:border-black bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100">
              <h3 className="text-xl font-bold">{editingItem ? 'Edit Item' : 'Tambah Item Baru'}</h3>
              <button onClick={() => setShowProductModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-neutral-800 hover:bg-slate-300 dark:hover:bg-neutral-700 transition-colors text-slate-500 hover:text-slate-900 dark:hover:text-white">✕</button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto no-scrollbar">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Tipe Item</label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    onClick={() => setFormCategory('Produk Jadi')}
                    className={cn(
                      "py-3 px-4 rounded-xl font-bold border-2 transition-all",
                      formCategory === 'Produk Jadi' ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-400" : "border-slate-200 text-slate-500 hover:border-slate-300 dark:border-neutral-800"
                    )}
                  >
                    Produk Jadi
                  </button>
                  <button
                    onClick={() => setFormCategory('Bahan Baku')}
                    className={cn(
                      "py-3 px-4 rounded-xl font-bold border-2 transition-all",
                      formCategory === 'Bahan Baku' ? "border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-900/20 dark:text-brand-400" : "border-slate-200 text-slate-500 hover:border-slate-300 dark:border-neutral-800"
                    )}
                  >
                    Bahan Baku
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Nama {formCategory}</label>
                <input value={formName} onChange={e => setFormName(e.target.value)} placeholder={formCategory === 'Bahan Baku' ? "Contoh: Ikan Kakap, Sagu, Garan" : "Contoh: Pempek Kapal Selam"} className="w-full bg-slate-50/50 dark:bg-neutral-950/50 technical:bg-slate-100 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none transition-all focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white technical:text-black" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">{formCategory === 'Bahan Baku' ? 'Unit / Satuan' : 'SKU / Unit'}</label>
                <input value={formSku} onChange={e => setFormSku(e.target.value)} placeholder={formCategory === 'Bahan Baku' ? "Contoh: Kg, Liter, Pcs" : "Contoh: PK-001"} className="w-full bg-slate-50/50 dark:bg-neutral-950/50 technical:bg-slate-100 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none transition-all focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white technical:text-black" />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">
                  {formCategory === 'Bahan Baku' ? 'Harga Beli (Rp)' : 'Harga Jual (Rp)'}
                </label>
                <CurrencyInput
                  value={formPrice}
                  onChange={setFormPrice}
                  placeholder="0"
                />
              </div>

              {formCategory === 'Bahan Baku' && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Sumber Dana / Pembayaran</label>
                  <select
                    value={formPaymentMethod}
                    onChange={(e) => setFormPaymentMethod(e.target.value)}
                    className="w-full bg-slate-50/50 dark:bg-neutral-950/50 technical:bg-slate-100 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none transition-all focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white technical:text-black font-bold"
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
                    <optgroup label="Kas">
                      <option value="Modal Kas"> Modal Kas</option>
                    </optgroup>
                  </select>
                </div>
              )}

              {formCategory === 'Bahan Baku' && (
                <div>
                  <label className="text-xs font-bold text-blue-500 uppercase mb-2 block flex items-center gap-1"><Link size={12} /> Link ke Produk Jadi</label>
                  <select
                    value={formLinkedProductId || ''}
                    onChange={(e) => setFormLinkedProductId(e.target.value ? parseInt(e.target.value) : null)}
                    className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-blue-200 dark:border-blue-900/50 outline-none transition-all focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-white font-bold"
                  >
                    <option value="">— Tidak ada link —</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                  <p className="text-[10px] text-blue-400 mt-1">Jika di-link, input stok bahan baku ini akan otomatis menambah stok produk terkait.</p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Stok</label>
                  <CurrencyInput
                    value={formStock}
                    onChange={setFormStock}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-amber-500 uppercase mb-2 block">Min. Alert</label>
                  <CurrencyInput
                    value={formMinStock}
                    onChange={setFormMinStock}
                    className="bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50 focus:ring-amber-500 text-slate-900 dark:text-amber-100"
                    placeholder="10"
                  />
                </div>
              </div>

              {formCategory === 'Produk Jadi' && (
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Foto / Ikon</label>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileChange}
                    accept="image/*"
                    className="hidden"
                  />

                  {!formImage ? (
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full aspect-[21/9] border-2 border-dashed border-slate-200 dark:border-neutral-800 rounded-2xl flex flex-col items-center justify-center gap-2 hover:border-brand-500 hover:bg-brand-50/10 transition-all group"
                    >
                      <div className="w-10 h-10 bg-slate-50 dark:bg-neutral-800 rounded-full flex items-center justify-center text-slate-400 group-hover:text-brand-500 transition-colors">
                        <Upload size={20} />
                      </div>
                      <div className="text-center">
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Upload Foto</p>
                      </div>
                    </button>
                  ) : (
                    <div className="relative group aspect-[21/9] rounded-2xl overflow-hidden border border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
                      <img src={formImage} className="w-full h-full object-contain" referrerPolicy="no-referrer" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                        <button
                          onClick={() => fileInputRef.current?.click()}
                          className="p-3 bg-white/20 backdrop-blur-md rounded-xl text-white hover:bg-white/30 transition-colors"
                          title="Ganti Foto"
                        >
                          <Upload size={20} />
                        </button>
                        <button
                          onClick={handleRemoveImage}
                          className="p-3 bg-red-500/80 backdrop-blur-md rounded-xl text-white hover:bg-red-500 transition-colors"
                          title="Hapus Foto"
                        >
                          <X size={20} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-6 border-t border-slate-100 dark:border-neutral-800 technical:border-black bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 flex gap-3 shrink-0">
              {editingItem && (!hasPermission || hasPermission('INVENTORY_MANAGE')) && (
                <button onClick={handleDelete} className="px-6 py-4 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold rounded-xl hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors shadow-sm">Hapus</button>
              )}
              <button
                onClick={handleSave}
                className="flex-1 bg-brand-600 text-white font-bold py-4 rounded-xl hover:bg-brand-700 transition-colors shadow-md shadow-brand-500/20"
                disabled={!formName}
              >
                Simpan Datanya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stock Out Modal */}
      {showStockOutModal && stockOutItem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex justify-center items-center p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-neutral-800 bg-amber-50 dark:bg-amber-900/20">
              <h3 className="text-xl font-bold flex items-center gap-2"><PackageMinus size={22} className="text-amber-500" /> Keluarkan Stok</h3>
              <button onClick={() => setShowStockOutModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-neutral-800 hover:bg-slate-300 transition-colors">✕</button>
            </div>
            <div className="p-6 space-y-5">
              <div className="bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800">
                <p className="text-xs text-slate-500 uppercase font-bold">Item</p>
                <p className="text-lg font-bold mt-1">{stockOutItem.name}</p>
                <p className="text-sm text-slate-400">Stok saat ini: <span className="font-mono font-bold text-brand-500">{stockOutItem.stock}</span></p>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Jumlah Dikeluarkan</label>
                <input type="number" min="1" max={stockOutItem.stock} value={stockOutQty} onChange={e => setStockOutQty(e.target.value)} className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-amber-500 font-mono text-lg" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Alasan</label>
                <select value={stockOutReason} onChange={e => setStockOutReason(e.target.value)} className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-amber-500 font-bold">
                  <option value="Produksi">Produksi</option>
                  <option value="Promosi/Gratis">Promosi / Gratis</option>
                  <option value="Rusak/Expired">Rusak / Expired</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Catatan (Opsional)</label>
                <input value={stockOutNotes} onChange={e => setStockOutNotes(e.target.value)} placeholder="Contoh: Untuk kelas masak tanggal 25" className="w-full bg-slate-50 dark:bg-neutral-950 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-amber-500" />
              </div>
            </div>
            <div className="p-6 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
              <button
                onClick={async () => {
                  try {
                    const itemType = 'price' in stockOutItem && (stockOutItem as Product).category ? 'product' : 'raw_material';
                    await CreateStockOut(itemType, stockOutItem.id, parseInt(stockOutQty), stockOutReason, stockOutNotes);
                    logSystem('Inventori', `Keluarkan stok ${stockOutItem.name}: ${stockOutQty} unit (${stockOutReason})`);
                    showToast(`Berhasil mengeluarkan ${stockOutQty} stok ${stockOutItem.name}`, 'success');
                    setShowStockOutModal(false);
                    await loadData();
                  } catch (e: any) {
                    showToast(e.message || 'Gagal mengeluarkan stok', 'error');
                  }
                }}
                className="w-full bg-amber-500 hover:bg-amber-600 text-white font-bold py-4 rounded-xl transition-colors shadow-md"
                disabled={!stockOutQty || parseInt(stockOutQty) <= 0}
              >
                Keluarkan Stok
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryView;
