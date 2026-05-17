import React, { useState } from 'react';
import { Search, ShoppingCart, Plus, Minus, Trash2, Printer, CheckCircle, Package, AlertCircle, X, Hourglass, Star } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn, formatRupiah, parseRupiah } from '../lib/utils';
import { Product, CartItem, Employee } from '../types';
import { Checkout as WailsCheckout, SavePendingOrder, GetPendingOrders, DeletePendingOrder, UpdatePendingOrderNotes } from '../apiClient';
import ReceiptPrint from './ReceiptPrint';
import ImageCarousel from './ImageCarousel';
import { useIsMobile } from '../hooks/useIsMobile';
import { useUI } from '../UIContext';
import { isWails } from '../lib/platform';

interface POSViewProps {
  products: Product[];
  cart: CartItem[];
  setCart: React.Dispatch<React.SetStateAction<CartItem[]>>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  loadData: () => Promise<void>;
  taxRate: number;
  initialTaxEnabled: boolean;
  storeSettings: {
    name: string;
    address: string;
    receiptWidth: string;
    promoImages: string[];
    promoTitle?: string;
    promoSubtitle?: string;
    change_rounding?: string;
  };
  hasPermission?: (p: string) => boolean;
  orderTypes?: string[];
  clearSavedCart?: () => void;
  currentUser?: Employee;
}

const POSView: React.FC<POSViewProps> = ({
  products,
  cart,
  setCart,
  searchQuery,
  setSearchQuery,
  loadData,
  taxRate,
  initialTaxEnabled,
  storeSettings,
  hasPermission,
  orderTypes = ['Dine In', 'Kelas Masak', 'Online', 'Ojol'],
  clearSavedCart,
  currentUser
}) => {
  const { logSystem } = useUI();
  const [isTaxEnabled, setIsTaxEnabled] = React.useState(initialTaxEnabled);
  const [paymentMethod, setPaymentMethod] = useState('BCA');
  const [orderType, setOrderType] = useState(orderTypes[0] || 'Dine In');
  const [isOnline, setIsOnline] = useState(false);
  const [customerName, setCustomerName] = useState<string>('');
  const [customerNotes, setCustomerNotes] = useState<string>('');
  const [mobileTab, setMobileTab] = useState<'products' | 'cart'>('products');
  const { isMobile } = useIsMobile();

  // Pending Orders State
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [validatingOrder, setValidatingOrder] = useState<any>(null);
  const [appTotalInput, setAppTotalInput] = useState<string>('');
  const [amountTenderedInput, setAmountTenderedInput] = useState<string>('');
  const [applyRounding, setApplyRounding] = useState<boolean>(true);
  const [showPendingListModal, setShowPendingListModal] = useState<boolean>(false);
  const [pendingSearchQuery, setPendingSearchQuery] = useState<string>('');
  const [pendingShippingFees, setPendingShippingFees] = useState<Record<number, number>>({});
  const [editingOngkirId, setEditingOngkirId] = useState<number | null>(null);
  const [tempOngkir, setTempOngkir] = useState<string>('');
  const [editingNotesId, setEditingNotesId] = useState<number | null>(null);
  const [tempNotes, setTempNotes] = useState<string>('');
  const [confirmingOfflineTx, setConfirmingOfflineTx] = useState<boolean>(false);

  // Helper to calculate rounded change amount
  const getRoundedChange = (amountTendered: number, finalTotal: number) => {
    let change = amountTendered - finalTotal;
    if (change <= 0) return 0;
    
    // Apply rounding setting
    if ((storeSettings as any).change_rounding === '500') {
      change = Math.floor(change / 500) * 500;
    } else if ((storeSettings as any).change_rounding === '1000') {
      change = Math.floor(change / 1000) * 1000;
    }
    
    return change;
  };

  // Custom Alert State
  const [alertConfig, setAlertConfig] = useState<{ show: boolean, title: string, msg: string, type: 'error' | 'success' }>({
    show: false, title: '', msg: '', type: 'error'
  });

  const showAlert = (title: string, msg: string, type: 'error' | 'success' = 'error') => {
    setAlertConfig({ show: true, title, msg, type });
  };

  // State for print modal
  const [showReceipt, setShowReceipt] = useState(false);
  const [lastTx, setLastTx] = useState<any>(null);

  // Best seller local state (untuk on/off per produk di UI)
  const [bestSellers, setBestSellers] = useState<number[]>(() => {
    try {
      const stored = localStorage.getItem('pos_best_sellers');
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  });

  const toggleBestSeller = (productId: number) => {
    setBestSellers(prev => {
      const isAlreadyBestSeller = prev.includes(productId);
      const newBestSellers = isAlreadyBestSeller
        ? prev.filter(id => id !== productId)
        : [...prev, productId];

      localStorage.setItem('pos_best_sellers', JSON.stringify(newBestSellers));
      return newBestSellers;
    });
  };

  const handlePrint = async (printAreaId: string = 'receipt-print-area', overrideTx?: any) => {
    const txToPrint = overrideTx || lastTx;
    // If on Wails, use backend ESC/POS raw printing
    if (isWails() && txToPrint) {
      try {
        const fns = await import('../../wailsjs/go/main/App');
        const cTotal = txToPrint.cartTotal || txToPrint.items.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0);
        const receiptData = {
          store_name: storeSettings.name,
          store_address: storeSettings.address,
          transaction_id: String(txToPrint.id),
          cashier_name: currentUser ? currentUser.name : 'Kasir',
          items: txToPrint.items.map((item: any) => ({
            name: item.name,
            quantity: item.quantity,
            price: item.price,
            subtotal: item.price * item.quantity
          })),
          subtotal: cTotal,
          tax_rate: txToPrint.taxRate !== undefined ? txToPrint.taxRate : (isTaxEnabled ? taxRate : 0),
          tax_amount: txToPrint.taxAmount || 0,
          shipping_fee: txToPrint.shippingFee || 0,
          final_total: txToPrint.finalTotal,
          payment_method: txToPrint.paymentMethod,
          amount_tendered: txToPrint.amountTendered || 0,
          change_amount: txToPrint.changeAmount || 0,
          order_type: txToPrint.orderType || (txToPrint as any).order_type || orderType,
          customer_name: txToPrint.customerName || customerName
        };
        await fns.PrintReceipt(receiptData as any);
        logSystem('Kasir', `Cetak struk TRX-${txToPrint.id} via thermal printer`);
        return;
      } catch (e: any) {
        console.error('ESC/POS print failed, falling back:', e);
        // Fall through to iframe print
      }
    }

    // Fallback: browser-based printing
    const printContent = document.getElementById(printAreaId);
    if (!printContent) return;

    let printIframe = document.getElementById('print-iframe') as HTMLIFrameElement;
    if (!printIframe) {
      printIframe = document.createElement('iframe');
      printIframe.id = 'print-iframe';
      printIframe.style.position = 'absolute';
      printIframe.style.width = '0';
      printIframe.style.height = '0';
      printIframe.style.border = 'none';
      printIframe.style.overflow = 'hidden';
      document.body.appendChild(printIframe);
    }

    const widthMM = storeSettings.receiptWidth === '47mm' ? 47 : 57;
    const maxWidthPx = widthMM === 47 ? 170 : 200;

    const doc = printIframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <style>
              @page {
                size: ${widthMM}mm auto;
                margin: 0;
              }
              html, body {
                margin: 0;
                padding: 1mm;
                width: ${widthMM}mm;
                font-family: 'Courier New', Courier, monospace;
                font-size: 11px;
                color: black;
                background: white;
                -webkit-print-color-adjust: exact;
              }
              * { box-sizing: border-box; }
              .receipt-container {
                width: 100%;
                max-width: ${maxWidthPx}px;
                margin: 0;
                padding: 0;
              }
              table { width: 100%; border-collapse: collapse; }
              td { padding: 1px 0; font-size: 11px; }
              .text-right { text-align: right; }
              .text-center { text-align: center; }
              .text-left { text-align: left; }
              .font-bold { font-weight: bold; }
              .font-black { font-weight: 900; }
              .text-xs { font-size: 11px; }
              .text-sm { font-size: 12px; }
              .text-lg { font-size: 16px; }
              h1 { font-size: 16px; margin: 0; }
              p { margin: 0; }
              hr { border: 0; border-top: 1px dashed black; margin: 4px 0; }
              img { display: none !important; }
            </style>
          </head>
          <body>
            <div class="receipt-container">
              ${printContent.innerHTML}
            </div>
          </body>
        </html>
      `);
      doc.close();

      printIframe.contentWindow?.focus();
      setTimeout(() => {
        printIframe.contentWindow?.print();
      }, 300);
    }
  };

  const fetchPendingOrders = async () => {
    try {
      const orders = await GetPendingOrders();
      setPendingOrders(orders || []);
    } catch (e) {
      console.error("Failed to fetch pending orders", e);
    }
  };

  React.useEffect(() => {
    setIsTaxEnabled(initialTaxEnabled);
    fetchPendingOrders();
  }, [initialTaxEnabled]);

  const addToCart = (product: Product) => {
    if (product.stock <= 0) {
      showAlert("Out of Stock", "Produk ini sedang kosong dan tidak dapat dibeli.", 'error');
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) {
          showAlert("Stok Terbatas", `Stok tidak mencukupi. Maksimal pembelian: ${product.stock}`, 'error');
          return prev;
        }
        return prev.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const removeFromCart = (productId: number) => {
    setCart(prev => prev.filter(item => item.id !== productId));
  };

  const updateQuantity = (productId: number, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === productId) {
        const newQty = item.quantity + delta;
        if (newQty > item.stock) {
          showAlert("Stok Terbatas", `Stok hanya tersedia ${item.stock} unit`, 'error');
          return item;
        }
        return { ...item, quantity: Math.max(1, newQty) };
      }
      return item;
    }));
  };

  const setQuantity = (productId: number, newQty: number) => {
    setCart(prev => prev.map(item => {
      if (item.id === productId) {
        if (newQty > item.stock) {
          showAlert("Stok Terbatas", `Stok hanya tersedia ${item.stock} unit`, 'error');
          return { ...item, quantity: item.stock };
        }
        // Allow 0 or NaN temporarily for easier typing/backspacing
        return { ...item, quantity: isNaN(newQty) ? 0 : newQty };
      }
      return item;
    }));
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const taxAmount = isTaxEnabled ? cartTotal * (taxRate / 100) : 0;
  const finalTotal = cartTotal + taxAmount;

  const handleSavePendingOrder = async () => {
    if (cart.length === 0) return;
    try {
      await SavePendingOrder(customerName, JSON.stringify(cart), taxRate, isTaxEnabled, customerNotes, 'Online');
      showAlert("Tersimpan!", "Pesanan Online berhasil disimpan & menunggu validasi akhir.", 'success');
      setCart([]);
      setIsOnline(false);
      setCustomerName('Umum');
      setCustomerNotes('');
      fetchPendingOrders();
    } catch (e: any) {
      showAlert("Gagal Menyimpan", e.toString(), 'error');
    }
  };

  const handleCheckout = async () => {
    if (cart.length === 0) return;

    if (isOnline) {
      return handleSavePendingOrder();
    }

    try {
      const backendItems = cart.map((c) => ({
        product_id: c.id,
        quantity: c.quantity
      }));
      const amtTendered = paymentMethod === 'Modal Kas' ? parseRupiah(amountTenderedInput) : 0;
      const txResult = await WailsCheckout(backendItems, isTaxEnabled ? taxRate : 0, paymentMethod, 0, orderType, customerName || 'Umum', amtTendered, applyRounding);

      const changeAmt = paymentMethod === 'Modal Kas' && amtTendered >= finalTotal ? amtTendered - finalTotal : 0;

      setLastTx({
        items: [...cart],
        cartTotal,
        taxAmount,
        shippingFee: 0,
        finalTotal,
        paymentMethod,
        customerName,
        amountTendered: amtTendered,
        changeAmount: changeAmt,
        id: (txResult as any).transaction?.id || "NEW",
        date: (txResult as any).transaction?.created_at || new Date().toISOString()
      });

      logSystem('Kasir', `Transaksi Offline Selesai Rp ${finalTotal.toLocaleString('id-ID')} dengan metode ${paymentMethod}`);
      setCart([]);
      clearSavedCart?.();
      loadData();
      setShowReceipt(true);
    } catch (e: any) {
      showAlert("Payment Failed", e.toString(), 'error');
    }
  };

  // Execute checkout for a PENDING ONLINE order
  const executePendingCheckout = async () => {
    if (!validatingOrder) return;
    try {
      const appTotal = parseRupiah(appTotalInput);
      if (appTotal <= 0) {
        showAlert("Error", "Total Aplikasi tidak valid. Harus lebih dari 0.", 'error');
        return;
      }

      const items = JSON.parse(validatingOrder.items_json);
      const originalCartTotal = items.reduce((sum: number, i: any) => sum + (i.price * i.quantity), 0);
      const originalTax = validatingOrder.is_tax_enabled ? originalCartTotal * (validatingOrder.tax_rate / 100) : 0;
      const originalSubTotal = originalCartTotal + originalTax;

      // Selisih menjadi Biaya Aplikasi / Ongkir yg menyeimbangkan angka di POS agar persis dengan angka aplikasi
      const markupFee = appTotal - originalSubTotal;

      const backendItems = items.map((c: any) => ({
        product_id: c.id,
        quantity: c.quantity
      }));

      const txResult = await WailsCheckout(backendItems, validatingOrder.is_tax_enabled ? validatingOrder.tax_rate : 0, paymentMethod, markupFee, 'Online', '', 0, true);

      await DeletePendingOrder(validatingOrder.id);

      setLastTx({
        items: items,
        cartTotal: originalCartTotal,
        taxAmount: originalTax,
        shippingFee: markupFee,
        finalTotal: appTotal,
        paymentMethod: paymentMethod,
        customerName: validatingOrder.notes || validatingOrder.customer_name,
        id: (txResult as any).transaction?.id || "NEW",
        date: (txResult as any).transaction?.created_at || new Date().toISOString()
      });

      logSystem('Kasir', `Transaksi Online Selesai Rp ${appTotal.toLocaleString('id-ID')} (${validatingOrder.notes || validatingOrder.customer_name})`);
      setValidatingOrder(null);
      setAppTotalInput('');
      fetchPendingOrders();
      loadData();
      setShowReceipt(true);
    } catch (e: any) {
      showAlert("Validasi Gagal", e.toString(), 'error');
    }
  };

  const cancelPendingOrder = async (id: number) => {
    try {
      await DeletePendingOrder(id);
      fetchPendingOrders();
      showAlert("Dibatalkan", "Pesanan online telah dihapus.", 'success');
    } catch (e: any) {
      showAlert("Gagal Menghapus", e.toString(), 'error');
    }
  };

  const filteredAndSortedProducts = products
    .filter(p => {
      if (p.category && p.category !== 'Produk Jadi') return false;
      if (!searchQuery) return true;
      const query = searchQuery.toLowerCase();
      const name = p.name.toLowerCase();
      return name.startsWith(query) || name.split(' ').some(word => word.startsWith(query));
    })
    .sort((a, b) => {
      const aBest = a.is_best_seller || bestSellers.includes(a.id);
      const bBest = b.is_best_seller || bestSellers.includes(b.id);
      if (aBest && !bBest) return -1;
      if (!aBest && bBest) return 1;
      return 0;
    });

  return (
    <div className="h-full flex flex-col lg:flex-row gap-4 md:gap-6 relative">
      {/* Custom Alert Modal */}
      <AnimatePresence>
        {alertConfig.show && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm hide-on-print"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-neutral-900 rounded-3xl p-6 max-w-sm w-full shadow-2xl text-center border border-slate-100 dark:border-neutral-800"
            >
              <div className={cn("w-16 h-16 mx-auto rounded-full flex items-center justify-center mb-4", alertConfig.type === 'error' ? "bg-red-100 text-red-500" : "bg-emerald-100 text-emerald-500")}>
                {alertConfig.type === 'error' ? <AlertCircle size={32} /> : <CheckCircle size={32} />}
              </div>
              <h3 className="text-xl font-bold mb-2">{alertConfig.title}</h3>
              <p className="text-slate-500 mb-6">{alertConfig.msg}</p>
              <button
                onClick={() => setAlertConfig(prev => ({ ...prev, show: false }))}
                className={cn("w-full py-3 text-white font-bold rounded-xl transition-colors", alertConfig.type === 'error' ? "bg-red-500 hover:bg-red-600" : "bg-brand-500 hover:bg-brand-600")}
              >
                Tutup
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. Main Products Area */}
      <div className={cn(
        "flex-1 flex flex-col",
        isMobile ? (mobileTab === 'products' ? 'flex' : 'hidden') : 'h-[50vh] lg:h-full'
      )}>
        <div className="mb-4 md:mb-6 flex flex-col gap-4 md:gap-6 relative z-10 w-full">
          {/* Promo Banner / Recommendations - hide on mobile for space */}
          {!isMobile && <ImageCarousel images={storeSettings.promoImages} title={storeSettings.promoTitle} subtitle={storeSettings.promoSubtitle} />}

          {/* Search Bar */}
          <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-white dark:bg-neutral-900 technical:bg-white p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
            <h2 className="text-2xl font-black shrink-0">Daftar Produk</h2>
            <div className="relative w-full sm:max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
              <input
                type="text"
                placeholder="Cari produk..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-neutral-800 border-none rounded-xl focus:ring-2 focus:ring-brand-500 font-medium"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto no-scrollbar pb-6 relative z-0">
          <div className={cn(
            "grid gap-3 md:gap-4",
            isMobile ? "grid-cols-2" : "grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
          )}>
            {filteredAndSortedProducts.length > 0 ? (
              filteredAndSortedProducts.map(product => (
                <div
                  key={product.id}
                  onClick={() => addToCart(product)}
                  className="group relative bg-white dark:bg-neutral-900 technical:bg-white p-4 rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black cursor-pointer hover:border-brand-500 hover:shadow-xl hover:shadow-brand-500/10 transition-all duration-300 active:scale-95 flex flex-col h-full overflow-hidden"
                >
                  <div className="aspect-square mb-4 rounded-2xl overflow-hidden bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 flex items-center justify-center relative">
                    {product.image_url ? (
                      <img src={product.image_url} alt={product.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" crossOrigin="anonymous" referrerPolicy="no-referrer" />
                    ) : (
                      <Package size={40} className="text-slate-300 group-hover:text-brand-300 transition-colors" />
                    )}

                    {/* Best Seller Badge Toggleable */}
                    {(product.is_best_seller || bestSellers.includes(product.id)) ? (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleBestSeller(product.id);
                        }}
                        className="absolute top-2 left-2 bg-gradient-to-r from-amber-400 to-amber-500 text-white px-2 py-1 rounded-tl-xl rounded-br-xl rounded-tr-sm rounded-bl-sm text-[9px] sm:text-[10px] font-black shadow-md flex items-center gap-1 z-20 transition-transform hover:scale-105 active:scale-95"
                        title="Hapus dari Best Seller"
                      >
                        <Star size={12} className="fill-current" />
                        <span>BEST SELLER</span>
                      </button>
                    ) : (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleBestSeller(product.id);
                        }}
                        className="absolute top-2 left-2 bg-white/80 dark:bg-black/50 text-slate-300 dark:text-slate-500 backdrop-blur-sm p-1.5 rounded-full text-[10px] font-black shadow-sm flex items-center justify-center z-20 transition-all hover:text-amber-500 hover:bg-white dark:hover:bg-neutral-800 opacity-0 group-hover:opacity-100"
                        title="Jadikan Best Seller"
                      >
                        <Star size={14} />
                      </button>
                    )}

                    {product.stock <= 5 && product.stock > 0 && (
                      <div className="absolute top-2 right-2 px-2 py-1 bg-amber-500 text-white text-[10px] font-black rounded-lg shadow-sm z-10">
                        LOW STOCK
                      </div>
                    )}
                    {product.stock <= 0 && (
                      <div className="absolute inset-0 bg-white/60 dark:bg-black/60 backdrop-blur-sm flex items-center justify-center z-20">
                        <span className="bg-red-500 text-white px-3 py-1 rounded-full text-xs font-black shadow-lg">SOLD OUT</span>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col">
                    <h3 className="font-bold text-sm lg:text-base leading-tight mb-1 line-clamp-2">{product.name}</h3>
                    <p className="text-xs text-slate-500 dark:text-neutral-400 mb-3 font-mono">{product.sku}</p>
                  </div>

                  <div className="flex items-end justify-between mt-auto pt-2 border-t border-slate-100 dark:border-neutral-800 technical:border-black">
                    <div>
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Harga</p>
                      <p className="font-black text-brand-600 dark:text-brand-400">Rp {product.price.toLocaleString('id-ID')}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Stok</p>
                      <p className="font-black">{product.stock}</p>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="col-span-full py-20 flex flex-col items-center justify-center text-slate-400 bg-white/50 dark:bg-neutral-900/50 rounded-3xl border-2 border-dashed border-slate-200 dark:border-neutral-800 transition-all">
                <Search size={48} className="mb-4 opacity-20" />
                <p className="text-lg font-medium">Produk "{searchQuery}" tidak ditemukan</p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="mt-4 text-brand-500 font-bold hover:underline"
                >
                  Hapus Pencarian
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Cart Sidebar */}
      <div className={cn(
        "bg-white dark:bg-neutral-900 technical:bg-white border text-sm lg:text-base border-slate-200 dark:border-neutral-800 technical:border-black rounded-3xl flex flex-col shadow-xl overflow-hidden relative z-20",
        isMobile
          ? (mobileTab === 'cart' ? 'flex flex-1' : 'hidden')
          : 'w-full lg:w-96'
      )}>
        <div className="p-6 border-b border-slate-100 dark:border-neutral-800 technical:border-black flex items-center justify-between">
          <h3 className="text-xl font-bold flex items-center gap-2">
            <ShoppingCart size={24} className="text-brand-500" />
            Pesanan Saat Ini
          </h3>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowPendingListModal(true)}
              className="relative p-2 bg-slate-100 dark:bg-neutral-800 hover:bg-slate-200 dark:hover:bg-neutral-700 text-slate-700 dark:text-slate-300 rounded-lg transition-colors group border border-slate-200 dark:border-neutral-700"
              title="Pesanan Tertunda"
            >
              <Hourglass size={18} className="transition-transform group-active:scale-95" />
              {pendingOrders.length > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-black w-4 h-4 rounded-full flex items-center justify-center border-2 border-white dark:border-neutral-900 shadow-sm animate-pulse">
                  {pendingOrders.length}
                </span>
              )}
            </button>
            <div className="w-px h-6 bg-slate-200 dark:bg-neutral-700"></div>
            <div className="flex flex-col items-end justify-center">
              <span className="text-[9px] font-bold uppercase text-slate-400 mb-0.5">Pajak ({taxRate}%)</span>
              <button
                onClick={() => setIsTaxEnabled(!isTaxEnabled)}
                className={cn(
                  "w-9 h-5 rounded-full relative transition-colors duration-200 focus:outline-none",
                  isTaxEnabled ? "bg-brand-600" : "bg-slate-200 dark:bg-neutral-800"
                )}
              >
                <div className={cn(
                  "absolute top-1 w-3 h-3 bg-white rounded-full transition-all duration-200 shadow-sm",
                  isTaxEnabled ? "left-5" : "left-1"
                )} />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4 no-scrollbar">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-slate-400 opacity-50">
              <ShoppingCart size={48} className="mb-4" />
              <p>Keranjang masih kosong</p>
            </div>
          ) : (
            cart.map((item) => (
              <div key={item.id} className="flex gap-4 items-center animate-in fade-in slide-in-from-right-4 duration-300">
                <img src={item.image_url || 'https://picsum.photos/400/400'} className="w-12 h-12 rounded-xl object-cover" referrerPolicy="no-referrer" />
                <div className="flex-1 min-w-0">
                  <h5 className="font-medium truncate">{item.name}</h5>
                  <p className="text-xs text-slate-500">Rp {item.price.toLocaleString('id-ID')} / item</p>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 dark:bg-neutral-800 technical:bg-slate-100 p-1 rounded-lg">
                  <button onClick={() => updateQuantity(item.id, -1)} className="p-1 hover:text-brand-500"><Minus size={14} /></button>
                  <input
                    type="text"
                    value={item.quantity === 0 ? '' : item.quantity}
                    onChange={(e) => {
                      const raw = e.target.value.replace(/\D/g, '');
                      const val = raw === '' ? 0 : parseInt(raw);
                      setQuantity(item.id, val);
                    }}
                    onBlur={() => {
                      if (item.quantity === 0) setQuantity(item.id, 1);
                    }}
                    className="text-sm font-bold w-10 text-center bg-transparent border-none outline-none focus:ring-0 p-0"
                  />
                  <button
                    onClick={() => updateQuantity(item.id, 1)}
                    disabled={item.quantity >= item.stock}
                    className="p-1 hover:text-brand-500 disabled:opacity-30 disabled:cursor-not-allowed"
                  >
                    <Plus size={14} />
                  </button>
                </div>
                <button onClick={() => removeFromCart(item.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                  <Trash2 size={18} />
                </button>
              </div>
            ))
          )}
        </div>

        <div className="p-6 bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 border-t border-slate-200 dark:border-neutral-800 technical:border-black">
          {/* PAYMENT & ORDER TYPE SECTION */}
          <div className="space-y-4 mb-6">
            {/* Online Toggle with Adjustable Fee */}
            <div className="flex items-center justify-between bg-white dark:bg-neutral-900 technical:bg-white p-3 rounded-xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm">
              <div className="flex items-center gap-2">
                <Package size={16} className={isOnline ? "text-brand-500" : "text-slate-400"} />
                <span className="font-bold text-sm">Online</span>
              </div>
              <div className="flex items-center gap-3">
                {isOnline && (
                  <div className="flex items-center bg-slate-50 dark:bg-neutral-800 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-700 animate-in fade-in zoom-in-95 duration-200">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-24 bg-transparent text-xs font-bold font-mono outline-none placeholder:text-slate-300"
                      placeholder="Nama/ID Order"
                    />
                  </div>
                )}
                <button
                  onClick={() => setIsOnline(!isOnline)}
                  className={cn(
                    "w-12 h-6 rounded-full relative transition-colors duration-200",
                    isOnline ? "bg-brand-600" : "bg-slate-200 dark:bg-neutral-800"
                  )}
                >
                  <div className={cn(
                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all duration-200 shadow-sm",
                    isOnline ? "left-7" : "left-1"
                  )} />
                </button>
              </div>
            </div>

            {/* Order Type Selector */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Tipe Pesanan</label>
              <div className="flex gap-1.5 flex-wrap">
                {orderTypes.map(ot => (
                  <button
                    key={ot}
                    onClick={() => setOrderType(ot)}
                    className={cn(
                      "px-3 py-2 rounded-lg text-xs font-bold transition-all border",
                      orderType === ot
                        ? "bg-brand-600 text-white border-brand-600 shadow-md shadow-brand-500/20"
                        : "bg-white dark:bg-neutral-900 text-slate-500 border-slate-200 dark:border-neutral-700 hover:border-brand-300"
                    )}
                  >
                    {ot}
                  </button>
                ))}
              </div>
            </div>

            {/* Payment Method Dropdown */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Metode Pembayaran</label>
              <div className="relative">
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full p-3 pr-10 bg-white dark:bg-neutral-900 technical:bg-white border text-sm font-bold text-slate-700 dark:text-slate-300 border-slate-200 dark:border-neutral-800 technical:border-black rounded-xl focus:ring-2 focus:ring-brand-500 outline-none appearance-none shadow-sm cursor-pointer"
                >
                  <optgroup label="Transfer Bank">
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
                    <option value="QRIS"> QRIS</option>
                    <option value="Grab"> Grab</option>
                  </optgroup>
                  <optgroup label="Kas">
                    <option value="Modal Kas">Modal Kas</option>
                  </optgroup>
                </select>
                <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none">
                  <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7"></path></svg>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2 mb-6 pt-4 border-t border-slate-200 dark:border-neutral-800 technical:border-black">
            <div className="flex justify-between text-sm text-slate-500">
              <span>Subtotal</span>
              <span>Rp {cartTotal.toLocaleString('id-ID')}</span>
            </div>
            <div className={cn("flex justify-between text-sm transition-opacity duration-300", isTaxEnabled ? "text-slate-500" : "text-slate-300 opacity-30")}>
              <span>Pajak ({taxRate}%)</span>
              <span>{isTaxEnabled ? `Rp ${taxAmount.toLocaleString('id-ID')}` : 'OFF'}</span>
            </div>
            {isOnline ? (
              <div className="flex justify-between text-sm font-medium text-brand-600 dark:text-brand-400">
                <span className="animate-pulse">Menunggu Validasi...</span>
              </div>
            ) : (
              <div className="flex justify-between text-lg font-black pt-2 border-t border-slate-200 dark:border-neutral-800 technical:border-black">
                <span>Total</span>
                <span className="text-brand-500">Rp {finalTotal.toLocaleString('id-ID')}</span>
              </div>
            )}
          </div>

          <button
            disabled={cart.length === 0}
            onClick={() => {
              if (isOnline) {
                handleCheckout();
              } else {
                setAmountTenderedInput(''); // Reset when opening modal
                setConfirmingOfflineTx(true);
              }
            }}
            className={cn("w-full text-white font-bold py-4 rounded-2xl shadow-lg transition-all active:scale-95",
              isOnline ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20" : "bg-brand-600 hover:bg-brand-700 shadow-brand-500/20 disabled:opacity-50 disabled:cursor-not-allowed")}
          >
            {isOnline ? "Simpan Pesanan (Tertunda)" : "Selesaikan Pembayaran"}
          </button>
        </div>
      </div>

      {/* --- OFFLINE CHECKOUT CONFIRMATION MODAL --- */}
      <AnimatePresence>
        {confirmingOfflineTx && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4 hide-on-print"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-neutral-900 rounded-[2.5rem] w-full max-w-sm shadow-2xl flex flex-col border border-slate-100 dark:border-neutral-800 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 dark:border-neutral-800 flex justify-between items-center bg-slate-50 dark:bg-neutral-950">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-brand-100 dark:bg-brand-900/30 text-brand-600 rounded-xl">
                    <CheckCircle size={20} />
                  </div>
                  <h2 className="text-xl font-black">Konfirmasi</h2>
                </div>
                <button onClick={() => setConfirmingOfflineTx(false)} className="p-2 hover:bg-slate-200 dark:hover:bg-neutral-800 rounded-full transition-colors text-slate-400"><X size={24} /></button>
              </div>

              <div className="p-6 space-y-6">
                <div className="text-center mb-2">
                  <p className="text-xs text-slate-500 font-black mb-2 uppercase tracking-widest">Total Tagihan</p>
                  <h3 className="text-4xl font-black text-brand-500 tracking-tight">Rp {finalTotal.toLocaleString('id-ID')}</h3>
                </div>

                <div className="bg-slate-50 dark:bg-neutral-950 p-4 rounded-2xl border border-slate-100 dark:border-neutral-800 space-y-4 shadow-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Metode</span>
                    <span className="text-sm font-black uppercase bg-white dark:bg-neutral-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-neutral-800 shadow-sm">{paymentMethod}</span>
                  </div>
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-slate-100 dark:border-neutral-800">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Nama Customer</label>
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-brand-500 transition-all"
                      placeholder="Masukkan nama customer..."
                    />
                  </div>

                  {paymentMethod === 'Modal Kas' && (
                    <div className="flex flex-col gap-3 pt-4 border-t border-slate-100 dark:border-neutral-800">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">Nominal Uang Diterima (Rp)</label>
                        <input
                          type="text"
                          value={amountTenderedInput}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '');
                            setAmountTenderedInput(raw ? formatRupiah(parseInt(raw)) : '');
                          }}
                          className="w-full bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-700 rounded-xl px-3 py-3 text-lg font-black text-brand-600 dark:text-brand-400 outline-none focus:ring-2 focus:ring-brand-500 transition-all text-center"
                          placeholder="0"
                        />
                      </div>
                      
                      {/* Quick Buttons */}
                      <div className="grid grid-cols-4 gap-2">
                        <button 
                          onClick={() => setAmountTenderedInput(formatRupiah(finalTotal))}
                          className="px-2 py-2 bg-slate-100 dark:bg-neutral-800 hover:bg-brand-100 dark:hover:bg-brand-900/30 text-slate-600 dark:text-slate-300 hover:text-brand-600 text-xs font-bold rounded-lg transition-colors border border-slate-200 dark:border-neutral-700 hover:border-brand-300"
                        >
                          Uang Pas
                        </button>
                        <button 
                          onClick={() => setAmountTenderedInput(formatRupiah(Math.ceil(finalTotal / 50000) * 50000))}
                          className="px-2 py-2 bg-slate-100 dark:bg-neutral-800 hover:bg-brand-100 dark:hover:bg-brand-900/30 text-slate-600 dark:text-slate-300 hover:text-brand-600 text-xs font-bold rounded-lg transition-colors border border-slate-200 dark:border-neutral-700 hover:border-brand-300"
                        >
                          {formatRupiah(Math.ceil(finalTotal / 50000) * 50000)}
                        </button>
                        <button 
                          onClick={() => setAmountTenderedInput(formatRupiah(50000))}
                          className="px-2 py-2 bg-slate-100 dark:bg-neutral-800 hover:bg-brand-100 dark:hover:bg-brand-900/30 text-slate-600 dark:text-slate-300 hover:text-brand-600 text-xs font-bold rounded-lg transition-colors border border-slate-200 dark:border-neutral-700 hover:border-brand-300"
                        >
                          50rb
                        </button>
                        <button 
                          onClick={() => setAmountTenderedInput(formatRupiah(100000))}
                          className="px-2 py-2 bg-slate-100 dark:bg-neutral-800 hover:bg-brand-100 dark:hover:bg-brand-900/30 text-slate-600 dark:text-slate-300 hover:text-brand-600 text-xs font-bold rounded-lg transition-colors border border-slate-200 dark:border-neutral-700 hover:border-brand-300"
                        >
                          100rb
                        </button>
                      </div>

                      {/* Kembalian */}
                      <div className={cn(
                        "mt-2 p-3 rounded-xl flex flex-col gap-2",
                        parseRupiah(amountTenderedInput) >= finalTotal ? "bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400" : "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400"
                      )}>
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-black uppercase tracking-wider">Kembalian</span>
                          <span className="text-lg font-black">
                            {parseRupiah(amountTenderedInput) >= finalTotal 
                              ? `Rp ${formatRupiah(applyRounding ? getRoundedChange(parseRupiah(amountTenderedInput), finalTotal) : parseRupiah(amountTenderedInput) - finalTotal)}` 
                              : 'Uang Kurang'}
                          </span>
                        </div>
                        {((storeSettings as any).change_rounding === '500' || (storeSettings as any).change_rounding === '1000') && parseRupiah(amountTenderedInput) >= finalTotal && (
                          <div className="flex justify-between items-center pt-2 border-t border-emerald-200 dark:border-emerald-800">
                            <span className="text-[10px] font-bold">Gunakan Pembulatan Ke Bawah</span>
                            <button 
                              onClick={() => setApplyRounding(!applyRounding)}
                              className="focus:outline-none"
                            >
                              {applyRounding ? (
                                <div className="w-8 h-4 bg-emerald-500 rounded-full relative shadow-sm"><div className="w-4 h-4 bg-white rounded-full absolute right-0 shadow-sm"></div></div>
                              ) : (
                                <div className="w-8 h-4 bg-slate-300 dark:bg-slate-700 rounded-full relative shadow-sm"><div className="w-4 h-4 bg-white rounded-full absolute left-0 shadow-sm"></div></div>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-xs text-center text-slate-500 font-medium px-4 leading-relaxed">
                  Pastikan pembayaran telah diterima sesuai nominal sebelum memproses transaksi ini.
                </p>
              </div>

              <div className="p-6 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 flex gap-3">
                <button onClick={() => setConfirmingOfflineTx(false)} className="flex-1 py-4 font-bold text-slate-500 hover:bg-slate-200 dark:hover:bg-neutral-800 rounded-2xl transition-colors">Batal</button>
                <button 
                  onClick={() => { setConfirmingOfflineTx(false); handleCheckout(); }} 
                  disabled={paymentMethod === 'Modal Kas' && parseRupiah(amountTenderedInput) < finalTotal}
                  className="flex-1 py-4 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none text-white font-black tracking-wide rounded-2xl shadow-xl shadow-brand-500/20 active:scale-95 transition-all"
                >
                  Proses Transaksi
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- PENDING ORDERS LIST MODAL --- */}
      <AnimatePresence>
        {showPendingListModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[140] flex items-center justify-center p-4 lg:p-6 hide-on-print"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-neutral-900 rounded-3xl w-full max-w-2xl max-h-[90vh] shadow-2xl flex flex-col border border-neutral-800 overflow-hidden"
            >
              <div className="p-5 flex items-center justify-between">
                <h2 className="text-xl font-bold text-white">Pesanan Tertunda</h2>
                <button onClick={() => setShowPendingListModal(false)} className="w-8 h-8 flex items-center justify-center bg-neutral-800 hover:bg-neutral-700 text-slate-400 rounded-full transition-colors">
                  <X size={16} />
                </button>
              </div>

              <div className="px-5 pb-5 border-b border-neutral-800">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={18} />
                  <input
                    type="text"
                    placeholder="Cari nama pemesan..."
                    className="w-full bg-[#0a0a0a] border border-neutral-800 rounded-xl py-3 pl-10 pr-4 text-sm text-white focus:border-neutral-700 outline-none"
                    value={pendingSearchQuery}
                    onChange={(e) => setPendingSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              {/* List */}
              <div className="flex-1 overflow-y-auto p-5 bg-[#121212] space-y-4">
                {pendingOrders.filter(po => po.customer_name.toLowerCase().includes(pendingSearchQuery.toLowerCase())).length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-slate-500 opacity-50 py-12">
                    <Package size={48} className="mb-4 text-slate-600" />
                    <p className="text-sm">Belum ada pesanan tertunda.</p>
                  </div>
                ) : (
                  pendingOrders
                    .filter(po => po.customer_name.toLowerCase().includes(pendingSearchQuery.toLowerCase()))
                    .map(po => {
                      const jItems = JSON.parse(po.items_json);
                      const cartTotal = jItems.reduce((acc: number, cur: any) => acc + (cur.price * cur.quantity), 0);
                      const taxAmount = po.is_tax_enabled ? cartTotal * (po.tax_rate / 100) : 0;
                      const ongkir = pendingShippingFees[po.id] || 0;
                      const finalTotal = cartTotal + taxAmount + ongkir;

                      return (
                        <div key={po.id} className="bg-[#1a1a1a] border border-neutral-800 rounded-2xl flex flex-col">
                          <div className="hidden">
                            <ReceiptPrint
                              items={jItems} cartTotal={cartTotal} taxAmount={taxAmount}
                              finalTotal={finalTotal} taxRate={po.tax_rate} isTaxEnabled={po.is_tax_enabled}
                              storeSettings={storeSettings} areaId={'receipt-print-area-' + po.id}
                              shippingFee={ongkir}
                              customerName={po.notes || po.customer_name}
                            />
                          </div>

                          <div className="p-4 flex items-center justify-between border-b border-neutral-800/80">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-lg bg-amber-900/40 text-amber-500 flex items-center justify-center">
                                <Package size={16} />
                              </div>
                              <div className="flex flex-col">
                                <span className="text-white font-bold text-sm tracking-wide">{po.customer_name}</span>
                                {po.notes && <span className="text-[10px] text-amber-500 font-medium">Catatan: {po.notes}</span>}
                              </div>
                            </div>
                            <button
                              onClick={() => cancelPendingOrder(po.id)}
                              className="text-slate-500 hover:text-red-500 transition-colors p-2"
                              title="Hapus Pesanan"
                            >
                              <Trash2 size={16} />
                            </button>
                          </div>

                          <div className="p-4 space-y-4">
                            {jItems.map((item: any) => (
                              <div key={item.id} className="flex justify-between items-center group">
                                <div className="flex items-center gap-4">
                                  <img src={item.image_url || 'https://picsum.photos/100'} className="w-12 h-12 rounded-xl object-cover" />
                                  <div>
                                    <p className="text-sm font-bold text-white mb-0.5">{item.name}</p>
                                    <p className="text-xs text-slate-500">Rp {item.price.toLocaleString('id-ID')}</p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <p className="text-xs font-bold text-slate-500 mb-0.5">Qty: {item.quantity}</p>
                                  <p className="text-sm font-bold text-white tracking-wide">
                                    Rp {(item.price * item.quantity).toLocaleString('id-ID')}
                                  </p>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="p-4 border-t border-neutral-800 flex flex-col gap-3">
                            <div className="flex flex-col gap-1.5 border-b border-neutral-800 pb-3">
                              <div className="flex justify-between items-center">
                                <span className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Nama Customer</span>
                                <button
                                  onClick={() => {
                                    setEditingNotesId(po.id);
                                    setTempNotes(po.notes || '');
                                  }}
                                  className="text-[10px] text-brand-500 font-bold hover:underline"
                                >
                                  {editingNotesId === po.id ? '' : (po.notes ? 'Ubah' : 'Input Nama')}
                                </button>
                              </div>

                              {editingNotesId === po.id ? (
                                <div className="flex gap-2 items-center animate-in fade-in slide-in-from-top-1 duration-200">
                                  <input
                                    type="text"
                                    value={tempNotes}
                                    onChange={(e) => setTempNotes(e.target.value)}
                                    className="flex-1 bg-[#0a0a0a] border border-neutral-700 text-white px-3 py-2 rounded-xl text-xs outline-none focus:border-brand-500"
                                    placeholder="Masukkan nama customer..."
                                    autoFocus
                                  />
                                  <button onClick={async () => {
                                    try {
                                      await UpdatePendingOrderNotes(po.id, tempNotes);
                                      setEditingNotesId(null);
                                      fetchPendingOrders();
                                    } catch (e: any) {
                                      showAlert("Gagal", e.toString(), 'error');
                                    }
                                  }} className="bg-brand-600 text-white px-3 py-2 rounded-xl text-xs font-bold">Simpan</button>
                                </div>
                              ) : (
                                <p className="text-sm text-slate-300 font-medium italic">
                                  {po.notes || 'Tidak ada catatan'}
                                </p>
                              )}
                            </div>

                            <div className="flex justify-between items-center text-sm">
                              <div className="flex items-center gap-2">
                                <span className="text-slate-400">Biaya Ongkir/App:</span>
                                {editingOngkirId === po.id ? (
                                  <div className="flex gap-2 items-center">
                                    <input
                                      type="number"
                                      value={tempOngkir}
                                      onChange={(e) => setTempOngkir(e.target.value.replace(/^0+(?=\d)/, ''))}
                                      className="bg-[#0a0a0a] border border-neutral-700 text-white px-2 py-1 rounded-lg w-24 text-xs outline-none"
                                      placeholder="0"
                                      autoFocus
                                    />
                                    <button onClick={() => {
                                      setPendingShippingFees(prev => ({ ...prev, [po.id]: parseInt(tempOngkir) || 0 }));
                                      setEditingOngkirId(null);
                                    }} className="text-emerald-500 hover:text-emerald-400 text-xs font-bold">Simpan</button>
                                  </div>
                                ) : (
                                  <span className="text-white flex items-center gap-2">
                                    Rp {(pendingShippingFees[po.id] || 0).toLocaleString('id-ID')}
                                    <button onClick={() => { setEditingOngkirId(po.id); setTempOngkir(pendingShippingFees[po.id] ? pendingShippingFees[po.id].toString() : ''); }} className="text-amber-500 hover:text-amber-400 hover:underline text-xs">Atur</button>
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black text-slate-500 tracking-widest uppercase">Total</span>
                                <span className="text-lg font-bold text-amber-500">Rp {finalTotal.toLocaleString('id-ID')}</span>
                              </div>
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handlePrint('receipt-print-area-' + po.id, {
                                    id: po.id + " (PENDING)",
                                    items: jItems,
                                    cartTotal: cartTotal,
                                    taxAmount: taxAmount,
                                    taxRate: po.tax_rate,
                                    shippingFee: ongkir,
                                    finalTotal: finalTotal,
                                    paymentMethod: "Belum Lunas",
                                    orderType: po.order_type || "Online",
                                    customerName: po.notes || po.customer_name
                                  })}
                                  className="flex items-center justify-center gap-2 px-4 py-2 bg-[#2a2a2a] hover:bg-[#333] border border-neutral-700/50 rounded-xl text-white font-bold text-sm transition-colors"
                                >
                                  <Printer size={16} /> <span>Cetak Struk</span>
                                </button>
                                <button
                                  onClick={() => { setShowPendingListModal(false); setValidatingOrder(po); }}
                                  className="px-6 py-2 bg-[#c67d26] hover:bg-amber-600 rounded-xl text-white font-bold text-sm transition-colors"
                                >
                                  Checkout
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- VALIDATION MODAL FOR ONLINE ORDERS --- */}
      <AnimatePresence>
        {validatingOrder && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[150] flex items-center justify-center p-4 hide-on-print"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-neutral-900 rounded-[2.5rem] w-full max-w-lg shadow-2xl flex flex-col border border-slate-100 dark:border-neutral-800 overflow-hidden"
            >
              <div className="p-6 border-b border-slate-100 dark:border-neutral-800 flex justify-between items-center">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-100 dark:bg-amber-900/30 text-amber-600 rounded-xl">
                    <CheckCircle size={20} />
                  </div>
                  <h2 className="text-xl font-black">Validasi Harga Akhir</h2>
                </div>
                <button onClick={() => setValidatingOrder(null)} className="p-2 hover:bg-slate-100 dark:hover:bg-neutral-800 rounded-full transition-colors text-slate-400"><X size={24} /></button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6 max-h-[70vh] no-scrollbar">
                {/* Product Detail List */}
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Detail Pesanan</label>
                  <div className="bg-slate-50 dark:bg-neutral-950 rounded-2xl border border-slate-100 dark:border-neutral-800 divide-y divide-slate-100 dark:divide-neutral-800">
                    {JSON.parse(validatingOrder.items_json).map((item: any) => (
                      <div key={item.id} className="p-3 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <img src={item.image_url || 'https://picsum.photos/100'} className="w-10 h-10 rounded-lg object-cover" />
                          <div>
                            <p className="text-sm font-bold">{item.name}</p>
                            <p className="text-[10px] text-slate-500">{item.quantity} x Rp {item.price.toLocaleString('id-ID')}</p>
                          </div>
                        </div>
                        <p className="font-bold text-sm">Rp {(item.price * item.quantity).toLocaleString('id-ID')}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Info Text */}
                <div className="bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-4">
                  <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mb-2 uppercase tracking-wider flex items-center gap-2">
                    <Package size={14} /> {validatingOrder.customer_name}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed font-medium">Input nominal total dari aplikasi (Gojek/Grab) untuk menghitung biaya layanan secara otomatis.</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Payment Method */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Metode Pembayaran</label>
                    <div className="relative">
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full bg-slate-50 dark:bg-neutral-800 p-3.5 rounded-xl border border-slate-200 dark:border-neutral-700 text-sm font-bold outline-none focus:ring-2 focus:ring-amber-500 appearance-none cursor-pointer"
                      >
                        <optgroup label="Transfer Bank">
                          <option value="BCA">BCA</option>
                          <option value="Mandiri">Mandiri</option>
                          <option value="BNI">BNI</option>
                          <option value="BRI">BRI</option>
                        </optgroup>
                        <optgroup label="E-Wallet">
                          <option value="DANA">DANA</option>
                          <option value="ShopeePay">ShopeePay</option>
                          <option value="GoPay">GoPay</option>
                          <option value="OVO">OVO</option>
                          <option value="QRIS">QRIS</option>
                          <option value="Grab">Grab</option>
                        </optgroup>
                        <optgroup label="Kas">
                          <option value="Modal Kas">Modal Kas</option>
                        </optgroup>
                      </select>
                      <div className="absolute inset-y-0 right-3 flex items-center pointer-events-none text-slate-400">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7"></path></svg>
                      </div>
                    </div>
                  </div>

                  {/* App Total Input */}
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Total di Aplikasi</label>
                    <div className="relative">
                      <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">Rp</div>
                      <input
                        type="text"
                        value={formatRupiah(parseRupiah(appTotalInput))}
                        onChange={(e) => setAppTotalInput(e.target.value)}
                        placeholder="0"
                        className="w-full bg-slate-50 dark:bg-neutral-800 border-2 border-amber-300 focus:border-amber-500 rounded-xl py-3 pl-10 pr-4 text-black dark:text-white font-black text-lg outline-none transition-all shadow-inner"
                        autoFocus
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 bg-slate-50 dark:bg-neutral-900 border-t border-slate-100 dark:border-neutral-800 flex gap-3">
                <button
                  onClick={() => cancelPendingOrder(validatingOrder.id)}
                  className="px-6 py-4 bg-white dark:bg-neutral-800 text-red-500 border border-red-100 dark:border-red-900/30 rounded-2xl font-bold hover:bg-red-50 dark:hover:bg-red-900/10 transition-colors flex items-center justify-center group"
                >
                  <Trash2 size={20} className="group-hover:scale-110 transition-transform" />
                </button>
                <button
                  onClick={executePendingCheckout}
                  disabled={!appTotalInput}
                  className="flex-1 py-4 bg-brand-600 hover:bg-brand-700 text-white rounded-2xl font-black text-lg shadow-xl shadow-brand-500/20 active:scale-[0.98] transition-all disabled:opacity-50 disabled:grayscale disabled:cursor-not-allowed"
                >
                  Selesaikan Pesanan
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* --- RECEIPT MODAL --- */}
      <AnimatePresence>
        {showReceipt && lastTx && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex items-center justify-center p-4 hide-on-print"
          >
            <motion.div
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-neutral-900 p-6 rounded-3xl w-full max-w-sm shadow-2xl flex flex-col border border-slate-100 dark:border-neutral-800"
            >
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-emerald-100 text-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 scale-in">
                  <CheckCircle size={32} />
                </div>
                <h2 className="text-2xl font-black">Pembayaran Berhasil!</h2>
                <p className="text-slate-500 mt-2">Transaksi berhasil dicatat ke dalam sistem.</p>
              </div>

              {/* Secure container for receipt preview that scrolls if too tall */}
              <div className="bg-slate-50 dark:bg-neutral-950 border border-slate-200 dark:border-neutral-800 p-4 rounded-xl mb-6 overflow-y-auto max-h-[40vh] flex justify-center shadow-inner relative custom-scrollbar">
                <ReceiptPrint
                  items={lastTx.items}
                  cartTotal={lastTx.cartTotal}
                  taxAmount={lastTx.taxAmount}
                  finalTotal={lastTx.finalTotal}
                  taxRate={taxRate}
                  isTaxEnabled={isTaxEnabled}
                  storeSettings={storeSettings}
                  transactionId={lastTx.id}
                  dateStr={new Date(lastTx.date).toLocaleString()}
                  shippingFee={lastTx.shippingFee}
                  paymentMethod={lastTx.paymentMethod}
                  cashierName={currentUser ? currentUser.name : 'Kasir'}
                  customerName={lastTx.customerName}
                  amountTendered={lastTx.amountTendered}
                  changeAmount={lastTx.changeAmount}
                />
                {/* Top gradient mask to look cool */}
                <div className="absolute top-0 inset-x-0 h-4 bg-gradient-to-b from-slate-50 dark:from-neutral-950 to-transparent pointer-events-none"></div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowReceipt(false)}
                  className="flex-1 py-3 bg-slate-100 dark:bg-neutral-800 text-slate-700 dark:text-slate-300 rounded-xl font-bold hover:bg-slate-200 dark:hover:bg-neutral-700 transition-colors"
                >
                  Tutup
                </button>
                <button
                  onClick={handlePrint}
                  className="flex-[2] py-3 bg-brand-600 text-white rounded-xl font-bold hover:bg-brand-700 transition-colors flex justify-center items-center gap-2 shadow-lg shadow-brand-500/20 active:scale-95"
                >
                  <Printer size={20} />
                  Cetak Struk
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MOBILE: Floating Cart Badge */}
      {isMobile && mobileTab === 'products' && (
        <button
          onClick={() => setMobileTab('cart')}
          className="fixed bottom-24 right-4 z-[180] bg-brand-600 text-white w-16 h-16 rounded-full shadow-2xl shadow-brand-500/40 flex flex-col items-center justify-center gap-0.5 active:scale-90 transition-transform"
        >
          <ShoppingCart size={24} />
          {cart.length > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center">
              {cart.reduce((sum, item) => sum + item.quantity, 0)}
            </span>
          )}
        </button>
      )}

      {/* MOBILE: Back to Products from Cart */}
      {isMobile && mobileTab === 'cart' && (
        <button
          onClick={() => setMobileTab('products')}
          className="mb-2 text-brand-500 font-bold text-sm flex items-center gap-1 order-first"
        >
          ← Kembali ke Produk
        </button>
      )}

    </div>
  );
};

export default POSView;
