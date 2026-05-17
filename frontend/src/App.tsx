import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  ShoppingCart,
  Package,
  BarChart3,
  Users,
  UserCog,
  Settings,
  LogOut,
  AlertTriangle,
  X,
  Timer,
  Receipt,
  Building2,
  DollarSign,
  Menu,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import logoUrl from './assets/logo.png';
import {
  GetAllProducts,
  GetTodayAttendances,
  GetReportSummary,
  GetSettings,
  GetAllRawMaterials,
  PostSystemLog
} from './apiClient';

// Types
import { Theme, View, Product, CartItem, AttendanceRecord, Employee, RawMaterial } from './types';

// Components
import LoginScreen from './components/LoginScreen';
import POSView from './components/POSView';
import InventoryView from './components/InventoryView';
import AnalyticsView from './components/AnalyticsView';
import AttendanceView from './components/AttendanceView';
import StaffManagementView from './components/StaffManagementView';
import SettingsView from './components/SettingsView';
import FinanceView from './components/FinanceView';
import PayrollView from './components/PayrollView';
import ExpenseView from './components/ExpenseView';
import SystemLogView from './components/SystemLogView';
import { useAutoLogout } from './hooks/useAutoLogout';
import { useIsMobile } from './hooks/useIsMobile';

// Global UI Components
import Toast from './components/ui/Toast';
import ConfirmDialog from './components/ui/ConfirmDialog';

import { UIContext, UIContextType } from './UIContext';

export default function App() {
  const [currentView, setCurrentView] = useState<View>('pos');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const { isMobile, isTablet } = useIsMobile();
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const isTabletOrCollapsed = isTablet || isSidebarCollapsed;

  // Tax settings state
  const [globalTaxRate, setGlobalTaxRate] = useState(10);
  const [globalTaxEnabled, setGlobalTaxEnabled] = useState(true);

  // Store settings for receipt and UI
  const [storeSettings, setStoreSettings] = useState({
    name: 'Pempek Kapten',
    address: 'Jl. Contoh Alamat No. 123',
    receiptWidth: '57mm',
    promoImages: [
      'https://picsum.photos/seed/shop1/1200/400',
      'https://picsum.photos/seed/shop2/1200/400',
      'https://picsum.photos/seed/shop3/1200/400'
    ],
    promoTitle: 'Seasonal Special Offer',
    promoSubtitle: 'Get up to 20% off on all artisanal tea sets this week.',
    orderTypes: ['Dine In', 'Group', 'Take Away', 'Merchant', 'Kursus']
  });

  // Auth state
  const [currentUser, setCurrentUser] = useState<Employee | null>(null);

  // Persist cart to localStorage per user
  const cartStorageKey = currentUser ? `pos_cart_${currentUser.staff_id}` : null;

  // Save cart to localStorage whenever it changes (and user is logged in)
  React.useEffect(() => {
    if (cartStorageKey) {
      if (cart.length > 0) {
        localStorage.setItem(cartStorageKey, JSON.stringify(cart));
      }
    }
  }, [cart, cartStorageKey]);

  // Auto-Logout state
  const [showLogoutWarning, setShowLogoutWarning] = useState(false);
  const [logoutCountdown, setLogoutCountdown] = useState(60);

  // Real data states
  const [products, setProducts] = useState<Product[]>([]);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [dailySummary, setDailySummary] = useState<any>(null);

  // Low Stock Notification states
  const [lowStockAlerts, setLowStockAlerts] = useState<(Product | RawMaterial)[]>([]);
  const [showLowStockModal, setShowLowStockModal] = useState(false);

  // Mobile: more menu
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Track whether settings have been loaded (cache them — they rarely change)
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  // Global UI State
  const [toast, setToast] = useState<{ show: boolean; msg: string; type: 'success' | 'error' }>({
    show: false, msg: '', type: 'success'
  });
  const [confirm, setConfirm] = useState<{
    show: boolean; title: string; message: string; confirmLabel?: string; type: 'danger' | 'warning' | 'info'; onConfirm: () => void;
  }>({
    show: false, title: '', message: '', type: 'danger', onConfirm: () => { }
  });

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ show: true, msg, type });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000);
  };

  const confirmAction = (options: {
    title: string; message: string; onConfirm: () => void; confirmLabel?: string; type?: 'danger' | 'warning' | 'info';
  }) => {
    setConfirm({
      show: true,
      title: options.title,
      message: options.message,
      confirmLabel: options.confirmLabel,
      type: options.type || 'danger',
      onConfirm: () => {
        options.onConfirm();
        setConfirm(prev => ({ ...prev, show: false }));
      }
    });
  };

  const logSystem = (module: string, action: string) => {
    if (!currentUser || currentUser.role === 'Super Admin') return;
    PostSystemLog(currentUser.name, currentUser.role, module, action).catch(e => console.error("Log error", e));
  };

  // Load settings ONCE on login (they contain promo images which can be large)
  const loadSettings = async () => {
    if (settingsLoaded) return; // Already cached — don't reload
    try {
      const settings = await GetSettings();
      if (settings) {
        setGlobalTaxRate(parseFloat(settings.tax_rate) || 10);
        setGlobalTaxEnabled(settings.tax_enabled === 'true');
        setStoreSettings({
          name: settings.store_name || 'Pempek Kapten',
          address: settings.store_address || '',
          receiptWidth: settings.receipt_width || '57mm',
          promoImages: settings.promo_images
            ? settings.promo_images.split('|||').map((s: string) => s.trim()).filter(Boolean)
            : [],
          promoTitle: settings.promo_title || 'Seasonal Special Offer',
          promoSubtitle: settings.promo_subtitle || 'Get up to 20% off on all artisanal tea sets this week.',
          orderTypes: settings.order_types
            ? settings.order_types.split(',').map((s: string) => s.trim()).filter(Boolean)
            : ['Dine In', 'Kelas Masak', 'Online', 'Ojol'],
          change_rounding: settings.change_rounding || 'None'
        });
        setSettingsLoaded(true);
      }
    } catch (e) {
      console.error("Failed to load settings", e);
    }
  };

  // Load only what each view needs — avoid loading ALL data on every tab switch
  const loadViewData = async (view: View) => {
    try {
      if (view === 'pos' || view === 'inventory') {
        const p = await GetAllProducts();
        setProducts(p || []);
        const rm = await GetAllRawMaterials();
        setRawMaterials(rm || []);
      }

      if (view === 'attendance') {
        const a = await GetTodayAttendances();
        setAttendances(a || []);
      }

      if (view === 'analytics') {
        const dateStr = new Date().toISOString().split('T')[0];
        const s = await GetReportSummary(dateStr, dateStr);
        setDailySummary(s || null);
      }
    } catch (e) {
      console.error("Failed to load view data", e);
    }
  };

  // Legacy loadData — now only used for post-checkout refresh
  const loadData = async () => {
    await loadViewData(currentView);
  };

  // On login: load settings once. On tab change: load only relevant data.
  useEffect(() => {
    if (currentUser) {
      loadSettings();
      loadViewData(currentView);
    }
  }, [currentView, currentUser]);

  // --- Background Low Stock Checker (DISABLED PER REQUEST) ---
  // useEffect(() => {
  //   if (!currentUser) return; // Only check if logged in

  //   const checkLowStock = async () => {
  //     try {
  //       const p = await GetAllProducts();
  //       const rm = await GetAllRawMaterials();

  //       if (p) setProducts(p);
  //       if (rm) setRawMaterials(rm);

  //       const prodAlerts = (p || []).filter((prod: Product) => prod.stock > 0 && prod.stock <= (prod.min_stock || 10));
  //       const rawAlerts = (rm || []).filter((raw: RawMaterial) => raw.stock > 0 && raw.stock <= (raw.min_stock || 10));

  //       const combinedAlerts = [...prodAlerts, ...rawAlerts];

  //       if (combinedAlerts.length > 0) {
  //         setLowStockAlerts(combinedAlerts);
  //         setShowLowStockModal(true);
  //       }
  //     } catch (err) {
  //       console.error("Error checking stock in background:", err);
  //     }
  //   };

  //   // Run interval every 2 hours (7200000ms) instead of 1 minute
  //   const interval = setInterval(checkLowStock, 7200000);
  //   return () => clearInterval(interval);
  // }, [currentUser]);

  // --- Theme Logic ---
  useEffect(() => {
    const root = window.document.documentElement;
    root.classList.remove('light', 'dark', 'technical');
    root.classList.add('dark');

    root.style.setProperty('--bg', '#121212');
    root.style.setProperty('--card-bg', '#1e1e1e');
    root.style.setProperty('--text', '#ffffff');
    root.style.setProperty('--border', '#2a2a2a');
  }, []);

  // --- Login Handler ---
  const handleLogin = (employee: Employee) => {
    setCurrentUser(employee);
    setCurrentView('pos');
    // Restore cart from localStorage for this user
    try {
      const savedCart = localStorage.getItem(`pos_cart_${employee.staff_id}`);
      if (savedCart) {
        const parsed = JSON.parse(savedCart);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCart(parsed);
        }
      }
    } catch (e) {
      console.error('Failed to restore cart:', e);
    }
    // Log login activity (Skip for Super Admin)
    if (employee.role !== 'Super Admin') {
      PostSystemLog(employee.name, employee.role, 'Sistem', 'User Login').catch(e => console.error("Log login error", e));
    }
  };

  const handleLogout = useCallback(() => {
    if (currentUser && currentUser.role !== 'Super Admin') {
      PostSystemLog(currentUser.name, currentUser.role, 'Sistem', 'User Logout').catch(e => console.error("Log logout error", e));
    }
    // Cart is already saved in localStorage by the useEffect above
    setCurrentUser(null);
    setCart([]);
    setSearchQuery('');
    setShowLogoutWarning(false);
  }, [currentUser]);

  // ===== AUTO-LOGOUT (10 menit tanpa aktivitas) =====
  useAutoLogout(handleLogout, 10, !!currentUser);

  // Listener untuk warning 1 menit sebelum logout
  useEffect(() => {
    const handleWarning = () => {
      setShowLogoutWarning(true);
      setLogoutCountdown(60);
    };
    window.addEventListener('auto-logout-warning', handleWarning as EventListener);
    return () => window.removeEventListener('auto-logout-warning', handleWarning as EventListener);
  }, []);

  // Countdown timer untuk peringatan
  useEffect(() => {
    if (!showLogoutWarning) return;
    const interval = setInterval(() => {
      setLogoutCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [showLogoutWarning]);

  // Dismiss warning & reset activity (klik = aktivitas baru, timer direset otomatis)
  const dismissLogoutWarning = () => {
    setShowLogoutWarning(false);
  };

  // Permission helper
  const hasPermission = (permission: string) => {
    if (!currentUser) return false;
    // Absolute roles (Owner ID 1, Super Admin Name) 
    if (currentUser.role_id === 1 || currentUser.role === 'Super Admin') return true;
    return currentUser.permissions?.includes(permission);
  };

  // Get initials for avatar fallback
  const getInitials = (name: string) => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  // Build navigation items based on role
  const allNavItems = [
    ...(hasPermission('POS_TRANSACTION') ? [{ id: 'pos' as View, icon: ShoppingCart, label: 'Kasir' }] : []),
    // Fitur absensi disembunyikan karena client menggunakan fingerprint terpisah
    // { id: 'attendance' as View, icon: Users, label: 'Absensi' },
    ...(hasPermission('INVENTORY_VIEW') ? [{ id: 'inventory' as View, icon: Package, label: 'Inventori' }] : []),
    ...(hasPermission('EXPENSE_MANAGE') ? [{ id: 'expenses' as View, icon: Receipt, label: 'Pengaturan Kas' }] : []),
    ...(hasPermission('REPORT_VIEW') || hasPermission('REPORT_HISTORY_VIEW') ? [{ id: 'analytics' as View, icon: BarChart3, label: 'Laporan' }] : []),
    ...(currentUser?.role === 'Owner' || hasPermission('PAYROLL_MANAGE') ? [{ id: 'payroll' as View, icon: DollarSign, label: 'Penggajian' }] : []),
    ...(currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin' ? [{ id: 'finance' as View, icon: Building2, label: 'Keuangan' }] : []),
    ...(hasPermission('STAFF_VIEW') ? [{ id: 'staff' as View, icon: UserCog, label: 'Karyawan' }] : []),
    ...(hasPermission('SETTINGS_MANAGE') ? [{ id: 'settings' as View, icon: Settings, label: 'Pengaturan' }] : []),
    ...(hasPermission('LOG_VIEW') || currentUser?.role === 'Owner' ? [{ id: 'logs' as View, icon: Activity, label: 'Aktivitas' }] : []),
  ];

  // Mobile: show max 4 items in bottom bar, rest in "More" menu
  const MAX_BOTTOM_ITEMS = 4;
  const bottomNavItems = isMobile ? allNavItems.slice(0, MAX_BOTTOM_ITEMS) : allNavItems;
  const moreMenuItems = isMobile ? allNavItems.slice(MAX_BOTTOM_ITEMS) : [];

  // --- LOGIN SCREEN ---
  if (!currentUser) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  // --- MAIN DASHBOARD ---
  return (
    <UIContext.Provider value={{ showToast, confirmAction, logSystem }}>
      <div className={cn(
        "flex h-screen bg-slate-50 dark:bg-neutral-950 text-slate-900 dark:text-white transition-colors duration-300 overflow-hidden dark",
        isMobile ? "flex-col" : "flex-row"
      )}>
        {/* Auto-Logout Warning Modal */}
        <AnimatePresence>
          {showLogoutWarning && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.9, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.9, y: 20 }}
                className="bg-white dark:bg-neutral-900 rounded-3xl w-full max-w-sm shadow-2xl overflow-hidden border border-red-200 dark:border-red-800"
              >
                <div className="bg-red-50 dark:bg-red-900/30 p-6 flex flex-col items-center justify-center border-b border-red-200 dark:border-red-800">
                  <div className="w-16 h-16 bg-red-500 text-white rounded-full flex items-center justify-center shadow-lg mb-4 animate-pulse">
                    <Timer size={32} />
                  </div>
                  <h3 className="text-xl font-bold text-red-700 dark:text-red-400 text-center">Sesi Akan Berakhir</h3>
                  <p className="text-red-600 dark:text-red-500 text-sm mt-1 text-center">Tidak ada aktivitas terdeteksi</p>
                </div>
                <div className="p-6 flex flex-col items-center">
                  <p className="text-5xl font-mono font-bold text-red-600 dark:text-red-400">{logoutCountdown}</p>
                  <p className="text-sm text-slate-500 mt-2">detik sebelum logout otomatis</p>
                </div>
                <div className="p-4 border-t border-slate-100 dark:border-neutral-800 bg-white dark:bg-neutral-900">
                  <button
                    onClick={dismissLogoutWarning}
                    className="w-full bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 rounded-xl transition-colors shadow-md"
                  >
                    Saya Masih di Sini
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Global Low Stock Notification Modal */}
        <AnimatePresence>
          {showLowStockModal && lowStockAlerts.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            >
              <motion.div
                initial={{ scale: 0.95, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.95, y: 20 }}
                className="bg-white dark:bg-neutral-900 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col max-h-[80vh] border border-slate-200 dark:border-neutral-800"
              >
                <div className="bg-amber-100 dark:bg-amber-900/30 p-6 flex flex-col items-center justify-center border-b border-amber-200 dark:border-amber-800 relative">
                  <button onClick={() => setShowLowStockModal(false)} className="absolute top-4 right-4 text-amber-600 dark:text-amber-400 p-2 hover:bg-amber-200 dark:hover:bg-amber-800 rounded-full transition-colors">
                    <X size={20} />
                  </button>
                  <div className="w-16 h-16 bg-amber-500 text-white rounded-full flex items-center justify-center shadow-lg mb-4">
                    <AlertTriangle size={32} />
                  </div>
                  <h3 className="text-xl font-bold text-amber-800 dark:text-amber-400 text-center">Peringatan Stok Rendah!</h3>
                  <p className="text-amber-700 dark:text-amber-500 text-sm mt-1">Beberapa item hampir habis.</p>
                </div>

                <div className="p-2 overflow-y-auto bg-slate-50 dark:bg-neutral-950 flex-1">
                  <div className="space-y-2 p-2">
                    {lowStockAlerts.map(p => (
                      <div key={p.id} className="bg-white dark:bg-neutral-900 p-3 rounded-xl border border-slate-100 dark:border-neutral-800 flex justify-between items-center shadow-sm relative overflow-hidden">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500"></div>
                        <div className="pl-3">
                          <p className="font-bold text-sm">{p.name}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{'price' in p ? 'Produk' : 'Bahan Baku'}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-amber-600 dark:text-amber-400 text-lg">{p.stock}</p>
                          <p className="text-[10px] text-slate-400">Min: {p.min_stock || 10}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="p-4 border-t border-slate-100 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex gap-3">
                  <button
                    onClick={() => { setShowLowStockModal(false); setCurrentView('inventory'); }}
                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-white font-bold py-3 rounded-xl transition-colors shadow-md shadow-amber-500/20"
                  >
                    Buka Inventori
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ===== DESKTOP SIDEBAR (hidden on mobile) ===== */}
        {!isMobile && (
          <aside className={cn(
            "bg-white dark:bg-[#151515] border-r border-slate-200 dark:border-neutral-800 flex flex-col transition-all duration-300 z-50 shrink-0",
            isTabletOrCollapsed ? "w-20" : "w-64"
          )}>
            <div className={cn("p-4 lg:p-6 flex items-center transition-all", isTabletOrCollapsed ? "justify-center" : "justify-between")}>
              {!isTabletOrCollapsed && (
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl overflow-hidden shadow-lg shadow-brand-500/20 shrink-0">
                    <img src={logoUrl} alt="PK POS Logo" className="w-full h-full object-cover" />
                  </div>
                  <h1 className="text-xl font-black tracking-tight">PK <span className="text-brand-500">POS</span></h1>
                </div>
              )}
              <button 
                onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                className="p-2 rounded-xl text-slate-400 hover:text-brand-500 hover:bg-brand-50 dark:hover:bg-neutral-800 transition-colors shrink-0"
                title={isSidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              >
                <Menu size={24} />
              </button>
            </div>

            <nav className="flex-1 px-3 space-y-2 mt-2">
              {allNavItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setCurrentView(item.id)}
                  className={cn(
                    "w-full flex items-center gap-3 p-3 rounded-xl transition-all group relative",
                    isTabletOrCollapsed && "justify-center",
                    currentView === item.id
                      ? "bg-brand-50 dark:bg-brand-900/20 text-brand-600 dark:text-brand-400"
                      : "text-slate-400 hover:bg-slate-50 dark:hover:bg-neutral-800 technical:hover:bg-slate-100"
                  )}
                >
                  <item.icon size={24} className={cn("shrink-0 transition-transform group-active:scale-90", currentView === item.id && "text-brand-500")} />
                  {!isTabletOrCollapsed && <span className="font-bold">{item.label}</span>}
                  {currentView === item.id && (
                    <motion.div
                      layoutId="active-pill"
                      className="absolute left-0 w-1 h-6 bg-brand-500 rounded-r-full"
                    />
                  )}
                </button>
              ))}
            </nav>

            <div className="p-4 border-t border-slate-100 dark:border-neutral-800 space-y-4">
              {/* User Profile + Logout */}
              <div className={cn("flex items-center gap-3 p-2 rounded-xl bg-slate-50 dark:bg-neutral-800", isTabletOrCollapsed && "justify-center")}>
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} className="w-8 h-8 rounded-lg object-cover shrink-0" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
                    {getInitials(currentUser.name)}
                  </div>
                )}
                {!isTabletOrCollapsed && (
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate">{currentUser.name}</p>
                    <p className="text-[10px] text-slate-500 truncate">{currentUser.role}</p>
                  </div>
                )}
                <button
                  onClick={handleLogout}
                  className={cn("p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all", isTabletOrCollapsed && "hidden")}
                  title="Logout"
                >
                  <LogOut size={16} />
                </button>
              </div>
            </div>
          </aside>
        )}

        {/* ===== MOBILE TOP BAR (visible on mobile only) ===== */}
        {isMobile && (
          <div className="bg-[#151515] border-b border-neutral-800 px-4 py-3 flex items-center justify-between shrink-0 safe-top z-50">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg overflow-hidden shadow-lg shadow-brand-500/20">
                <img src={logoUrl} alt="PK POS Logo" className="w-full h-full object-cover" />
              </div>
              <h1 className="text-lg font-black tracking-tight">PK <span className="text-brand-500">POS</span></h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} className="w-7 h-7 rounded-lg object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <div className="w-7 h-7 rounded-lg bg-brand-600 flex items-center justify-center text-white text-[10px] font-bold">
                    {getInitials(currentUser.name)}
                  </div>
                )}
                <span className="text-xs font-bold text-neutral-400 hidden sm:block">{currentUser.name}</span>
              </div>
              <button
                onClick={handleLogout}
                className="p-2 rounded-lg text-neutral-500 hover:text-red-500 hover:bg-red-900/20 transition-all"
              >
                <LogOut size={18} />
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className={cn(
          "flex-1 overflow-y-auto no-scrollbar relative",
          isMobile ? "p-4 pb-bottom-nav" : "p-6 lg:p-10"
        )}>
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {currentView === 'pos' && (
                <POSView
                  products={products}
                  cart={cart}
                  setCart={setCart}
                  searchQuery={searchQuery}
                  setSearchQuery={setSearchQuery}
                  loadData={loadData}
                  taxRate={globalTaxRate}
                  initialTaxEnabled={globalTaxEnabled}
                  storeSettings={storeSettings}
                  hasPermission={hasPermission}
                  orderTypes={storeSettings.orderTypes}
                  clearSavedCart={() => {
                    if (cartStorageKey) localStorage.removeItem(cartStorageKey);
                  }}
                  currentUser={currentUser}
                />
              )}
              {currentView === 'expenses' && hasPermission('EXPENSE_MANAGE') && (
                <ExpenseView currentUser={currentUser} hasPermission={hasPermission} />
              )}
              {currentView === 'inventory' && hasPermission('INVENTORY_VIEW') && (
                <InventoryView
                  products={products}
                  rawMaterials={rawMaterials}
                  loadData={loadData}
                  hasPermission={hasPermission}
                />
              )}
              {currentView === 'analytics' && (hasPermission('REPORT_VIEW') || hasPermission('REPORT_HISTORY_VIEW')) && (
                <AnalyticsView dailySummary={dailySummary} theme={'dark'} hasPermission={hasPermission} storeSettings={storeSettings} currentUser={currentUser} />
              )}
              {currentView === 'attendance' && (
                <AttendanceView
                  attendances={attendances}
                  loadData={loadData}
                  currentUser={currentUser}
                  hasPermission={hasPermission}
                />
              )}
              {currentView === 'staff' && hasPermission('STAFF_VIEW') && (
                <StaffManagementView currentUser={currentUser} hasPermission={hasPermission} />
              )}
              {currentView === 'settings' && hasPermission('SETTINGS_MANAGE') && (
                <SettingsView 
                  currentUser={currentUser} 
                  onSettingsChanged={() => { setSettingsLoaded(false); loadSettings(); }} 
                />
              )}
              {currentView === 'finance' && (currentUser?.role === 'Owner' || currentUser?.role === 'Super Admin') && (
                <FinanceView currentUser={currentUser} />
              )}
              {currentView === 'payroll' && (hasPermission('PAYROLL_MANAGE') || currentUser?.role === 'Owner') && (
                <PayrollView hasPermission={hasPermission} />
              )}
              {currentView === 'logs' && (hasPermission('LOG_VIEW') || currentUser?.role === 'Owner') && (
                <SystemLogView currentUser={currentUser} />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {/* ===== MOBILE BOTTOM NAVIGATION (visible on mobile only) ===== */}
        {isMobile && (
          <>
            <nav className="fixed bottom-0 left-0 right-0 bg-[#151515] border-t border-neutral-800 z-[200] safe-bottom">
              <div className="flex items-stretch justify-around px-1 pt-1 pb-1">
                {bottomNavItems.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => { setCurrentView(item.id); setShowMoreMenu(false); }}
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 py-2 px-3 rounded-xl transition-all flex-1 min-w-0",
                      currentView === item.id
                        ? "text-brand-500 bg-brand-900/20"
                        : "text-neutral-500 active:bg-neutral-800"
                    )}
                  >
                    <item.icon size={22} />
                    <span className="text-[10px] font-bold truncate w-full text-center">{item.label}</span>
                  </button>
                ))}

                {/* "More" button if there are extra items */}
                {moreMenuItems.length > 0 && (
                  <button
                    onClick={() => setShowMoreMenu(!showMoreMenu)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-0.5 py-2 px-3 rounded-xl transition-all flex-1 min-w-0",
                      showMoreMenu || moreMenuItems.some(i => i.id === currentView)
                        ? "text-brand-500 bg-brand-900/20"
                        : "text-neutral-500 active:bg-neutral-800"
                    )}
                  >
                    <Menu size={22} />
                    <span className="text-[10px] font-bold">Lainnya</span>
                  </button>
                )}
              </div>
            </nav>

            {/* "More" Slide-Up Menu */}
            <AnimatePresence>
              {showMoreMenu && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-[199] bg-black/50 backdrop-blur-sm"
                  onClick={() => setShowMoreMenu(false)}
                >
                  <motion.div
                    initial={{ y: '100%' }}
                    animate={{ y: 0 }}
                    exit={{ y: '100%' }}
                    transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                    className="absolute bottom-16 left-0 right-0 bg-neutral-900 border-t border-neutral-800 rounded-t-3xl p-4 safe-bottom"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="w-10 h-1 bg-neutral-700 rounded-full mx-auto mb-4" />
                    <div className="grid grid-cols-3 gap-3">
                      {moreMenuItems.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => { setCurrentView(item.id); setShowMoreMenu(false); }}
                          className={cn(
                            "flex flex-col items-center gap-2 p-4 rounded-2xl transition-all",
                            currentView === item.id
                              ? "bg-brand-900/30 text-brand-500"
                              : "text-neutral-400 active:bg-neutral-800"
                          )}
                        >
                          <item.icon size={24} />
                          <span className="text-xs font-bold text-center">{item.label}</span>
                        </button>
                      ))}
                      {/* Logout button in more menu */}
                      <button
                        onClick={() => { handleLogout(); setShowMoreMenu(false); }}
                        className="flex flex-col items-center gap-2 p-4 rounded-2xl text-red-400 active:bg-red-900/20 transition-all"
                      >
                        <LogOut size={24} />
                        <span className="text-xs font-bold">Logout</span>
                      </button>
                    </div>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </>
        )}
      </div>
      {/* Global Popups */}
      <Toast {...toast} />
      <ConfirmDialog
        {...confirm}
        onCancel={() => setConfirm(prev => ({ ...prev, show: false }))}
      />
    </UIContext.Provider>
  );
}
