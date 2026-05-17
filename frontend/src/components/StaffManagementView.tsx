import React, { useState, useEffect } from 'react';
import {
  Plus,
  Settings,
  Trash2,
  Clock,
  Users,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Key,
  ShoppingCart,
  Package,
  BarChart3,
  Database,
  UserCog,
  Check,
  Lock,
  Save,
  Wand2,
  CalendarDays,
  Minus,
  DollarSign,
  Wallet,
  FileDown,
  CheckCircle2,
  AlertCircle,
  FileText
} from 'lucide-react';
import ExcelJS from 'exceljs';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../lib/utils';
import { Employee, EmployeePublic, Shift, Schedule } from '../types';
import {
  GetAllEmployeesWithPIN,
  CreateEmployee as WailsCreateEmployee,
  UpdateEmployee as WailsUpdateEmployee,
  DeleteEmployee as WailsDeleteEmployee,
  GetAllShifts,
  CreateShift as WailsCreateShift,
  UpdateShift as WailsUpdateShift,
  DeleteShift as WailsDeleteShift,
  SetSchedule as WailsSetSchedule,
  GetSchedulesByDate,
  GetAllRoles,
  CreateRole as WailsCreateRole,
  UpdateRole as WailsUpdateRole,
  DeleteRole as WailsDeleteRole,
  GenerateRandomSchedules
} from '../apiClient';
import { useUI } from '../UIContext';

type Tab = 'employees' | 'shifts' | 'schedules' | 'roles';

const ABSOLUTE_ROLES = ['Owner', 'Super Admin'];

const PERMISSIONS = [
  { id: 'POS_TRANSACTION', label: 'Point of Sale (Kasir)', icon: ShoppingCart },
  { id: 'INVENTORY_VIEW', label: 'Lihat Inventory', icon: Package },
  { id: 'INVENTORY_MANAGE', label: 'Kelola Inventory (Tambah Produk/Stok)', icon: Plus },
  { id: 'PRICE_EDIT', label: 'Ubah Harga Produk', icon: Settings },
  { id: 'REPORT_VIEW', label: 'Lihat Laporan Keuangan', icon: BarChart3 },
  { id: 'REPORT_HISTORY_VIEW', label: 'Lihat Riwayat Penjualan (Saja)', icon: FileText },
  { id: 'REPORT_EXPORT', label: 'Ekspor Laporan (Excel/PDF)', icon: Database },
  { id: 'STAFF_VIEW', label: 'Lihat Daftar Pegawai', icon: Users },
  { id: 'STAFF_MANAGE', label: 'Kelola Data Pegawai', icon: UserCog },
  { id: 'SCHEDULE_MANAGE', label: 'Atur Jadwal Kerja & Shift', icon: Calendar },
  { id: 'PAYROLL_MANAGE', label: 'Kelola Penggajian Karyawan', icon: DollarSign },
  { id: 'EXPENSE_MANAGE', label: 'Kelola Pengeluaran Kas', icon: Wallet },
  { id: 'EXPENSE_DELETE', label: 'Hapus Catatan Pengeluaran', icon: Trash2 },
  { id: 'SETTINGS_MANAGE', label: 'Atur Pajak & System', icon: ShieldCheck },
  { id: 'ROLE_MANAGE', label: 'Kelola Hak Akses / Role', icon: Key },
];

interface StaffManagementProps {
  currentUser: Employee | null;
  hasPermission: (perm: string) => boolean;
}

const StaffManagementView: React.FC<StaffManagementProps> = ({ currentUser, hasPermission }) => {
  const { showToast, confirmAction, logSystem } = useUI();
  const [activeTab, setActiveTab] = useState<Tab>(() => {
    if (hasPermission('STAFF_VIEW')) return 'employees';
    return 'schedules';
  });

  // Employee state
  const [employees, setEmployees] = useState<EmployeePublic[]>([]);
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [editingEmp, setEditingEmp] = useState<EmployeePublic | null>(null);
  const [empName, setEmpName] = useState('');
  const [empStaffId, setEmpStaffId] = useState('');
  const [empRoleId, setEmpRoleId] = useState<number>(3); // Default to Kasir
  const [empPin, setEmpPin] = useState('');
  const [empPassword, setEmpPassword] = useState('');
  const [empAvatar, setEmpAvatar] = useState('');

  // Role state
  const [roles, setRoles] = useState<any[]>([]);
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [editingRole, setEditingRole] = useState<any | null>(null);
  const [roleName, setRoleName] = useState('');
  const [rolePerms, setRolePerms] = useState<string[]>([]);

  // Shift state
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState<Shift | null>(null);
  const [shiftName, setShiftName] = useState('');
  const [shiftStart, setShiftStart] = useState('08:00');
  const [shiftEnd, setShiftEnd] = useState('16:00');

  // Schedule state — weekly grid
  const [weekSchedules, setWeekSchedules] = useState<Map<string, Schedule[]>>(new Map());
  const [scheduleDate, setScheduleDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [showRandomScheduleModal, setShowRandomScheduleModal] = useState(false);
  const [randomScheduleDays, setRandomScheduleDays] = useState('4');
  const [activeCell, setActiveCell] = useState<string | null>(null); // "empId-dateStr"
  const [weekLoading, setWeekLoading] = useState(false);



  // Compute Monday–Sunday from scheduleDate
  const getWeekDates = (baseDateStr: string): string[] => {
    const d = new Date(baseDateStr + 'T00:00:00');
    const day = d.getDay(); // 0=Sun
    const mondayOffset = day === 0 ? -6 : 1 - day;
    const monday = new Date(d);
    monday.setDate(d.getDate() + mondayOffset);
    const dates: string[] = [];
    for (let i = 0; i < 7; i++) {
      const dd = new Date(monday);
      dd.setDate(monday.getDate() + i);
      dates.push(dd.toISOString().split('T')[0]);
    }
    return dates;
  };

  const weekDates = getWeekDates(scheduleDate);
  const DAY_LABELS_SHORT = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

  const loadData = async () => {
    try {
      const e = await GetAllEmployeesWithPIN();
      setEmployees((e || []).filter((emp: any) => emp.role !== 'Super Admin'));
      const s = await GetAllShifts();
      setShifts(s || []);
      const r = await GetAllRoles();
      setRoles((r || []).filter((role: any) => role.name !== 'Super Admin'));
    } catch (e) {
      console.error(e);
    }
  };

  const loadWeekSchedules = async () => {
    setWeekLoading(true);
    try {
      const map = new Map<string, Schedule[]>();
      for (const dateStr of weekDates) {
        const sc = await GetSchedulesByDate(dateStr);
        map.set(dateStr, sc || []);
      }
      setWeekSchedules(map);
    } catch (e) {
      console.error(e);
    } finally {
      setWeekLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);
  useEffect(() => { loadWeekSchedules(); }, [scheduleDate]);

  // ---- Employee Handlers ----
  const openCreateEmp = () => {
    setEditingEmp(null);
    setEmpName(''); setEmpStaffId(''); setEmpRoleId(3); setEmpPin(''); setEmpPassword(''); setEmpAvatar('');
    setShowEmpModal(true);
  };

  const openEditEmp = (e: EmployeePublic) => {
    setEditingEmp(e);
    setEmpName(e.name); setEmpStaffId(e.staff_id); setEmpRoleId(e.role_id); setEmpPin(e.pin); setEmpPassword(e.password || ''); setEmpAvatar(e.avatar);
    setShowEmpModal(true);
  };

  const saveEmp = async () => {
    try {
      const selectedRole = roles.find(r => r.id === Number(empRoleId));
      const roleName = selectedRole ? selectedRole.name : 'Kasir';

      if (editingEmp) {
        await WailsUpdateEmployee(editingEmp.id, empName, empStaffId, roleName, Number(empRoleId), empPin, empPassword, empAvatar);
        logSystem('Karyawan', `Mengubah data karyawan: ${empName}`);
      } else {
        await WailsCreateEmployee(empName, empStaffId, roleName, Number(empRoleId), empPin, empPassword, empAvatar);
        logSystem('Karyawan', `Menambah karyawan baru: ${empName}`);
      }
      setShowEmpModal(false);
      loadData();
    } catch (e: any) {
      showToast("Error: " + e.toString(), 'error');
    }
  };

  // ---- Role Handlers ----
  const openCreateRole = () => {
    setEditingRole(null);
    setRoleName('');
    setRolePerms([]);
    setShowRoleModal(true);
  };

  const openEditRole = (r: any) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRolePerms(r.permissions ? r.permissions.split(',').filter(Boolean) : []);
    setShowRoleModal(true);
  };

  const togglePerm = (perm: string) => {
    setRolePerms(prev => prev.includes(perm) ? prev.filter(p => p !== perm) : [...prev, perm]);
  };

  const saveRole = async () => {
    try {
      const permsStr = rolePerms.join(',');
      if (editingRole) {
        await WailsUpdateRole(editingRole.id, roleName, permsStr);
        logSystem('Hak Akses', `Mengubah izin akses untuk role: ${roleName}`);
      } else {
        await WailsCreateRole(roleName, permsStr);
        logSystem('Hak Akses', `Membuat role baru: ${roleName}`);
      }
      setShowRoleModal(false);
      loadData();
    } catch (e: any) {
      showToast("Error: " + e.toString(), 'error');
    }
  };

  const deleteRole = async () => {
    if (!editingRole) return;
    if (editingRole.is_system) { 
      showToast("Role sistem tidak bisa dihapus!", 'error'); 
      return; 
    }
    
    confirmAction({
      title: 'Hapus Role',
      message: `Apakah Anda yakin ingin menghapus role "${editingRole.name}"? Karyawan dengan role ini mungkin akan kehilangan akses.`,
      onConfirm: async () => {
        try {
          await WailsDeleteRole(editingRole.id);
          logSystem('Hak Akses', `Menghapus role: ${editingRole.name}`);
          setShowRoleModal(false);
          loadData();
          showToast("Role berhasil dihapus", 'success');
        } catch (e: any) {
          showToast("Gagal menghapus role: " + e.toString(), 'error');
        }
      }
    });
  };

  const deleteEmp = async () => {
    if (!editingEmp) return;
    
    confirmAction({
      title: 'Hapus Karyawan',
      message: `Apakah Anda yakin ingin menghapus data "${editingEmp.name}" secara permanen?`,
      onConfirm: async () => {
        try {
          await WailsDeleteEmployee(editingEmp.id);
          logSystem('Karyawan', `Menghapus data karyawan: ${editingEmp.name}`);
          setShowEmpModal(false);
          loadData();
          showToast("Karyawan berhasil dihapus", 'success');
        } catch (e: any) {
          showToast("Gagal menghapus karyawan: " + e.toString(), 'error');
        }
      }
    });
  };

  // ---- Shift Handlers ----
  const openCreateShift = () => {
    setEditingShift(null);
    setShiftName(''); setShiftStart('08:00'); setShiftEnd('16:00');
    setShowShiftModal(true);
  };

  const openEditShift = (s: Shift) => {
    setEditingShift(s);
    setShiftName(s.name); setShiftStart(s.start_time); setShiftEnd(s.end_time);
    setShowShiftModal(true);
  };

  const saveShift = async () => {
    try {
      if (editingShift) {
        await WailsUpdateShift(editingShift.id, shiftName, shiftStart, shiftEnd);
        logSystem('Shift', `Mengubah jam kerja shift: ${shiftName}`);
      } else {
        await WailsCreateShift(shiftName, shiftStart, shiftEnd);
        logSystem('Shift', `Menambah shift baru: ${shiftName}`);
      }
      setShowShiftModal(false);
      loadData();
    } catch (e: any) {
      showToast("Error: " + e.toString(), 'error');
    }
  };

  const deleteShift = async () => {
    if (!editingShift) return;
    
    confirmAction({
      title: 'Hapus Shift',
      message: `Apakah Anda yakin ingin menghapus shift "${editingShift.name}"? Jadwal yang menggunakan shift ini akan terhapus.`,
      onConfirm: async () => {
        try {
          await WailsDeleteShift(editingShift.id);
          logSystem('Shift', `Menghapus shift: ${editingShift.name}`);
          setShowShiftModal(false);
          loadData();
          showToast("Shift berhasil dihapus", 'success');
        } catch (e: any) {
          showToast("Gagal menghapus shift: " + e.toString(), 'error');
        }
      }
    });
  };

  // ---- Weekly Schedule Handlers ----
  const getScheduleForEmpDate = (empId: number, dateStr: string): Schedule | undefined => {
    const daySchedules = weekSchedules.get(dateStr) || [];
    return daySchedules.find(s => s.employee_id === empId);
  };

  const handleSetScheduleForDate = async (employeeId: number, shiftId: number, dateStr: string, isOff: boolean) => {
    try {
      await WailsSetSchedule(employeeId, shiftId, dateStr, isOff);
      setActiveCell(null);
      loadWeekSchedules();
    } catch (e: any) {
      showToast("Error: " + e.toString(), 'error');
    }
  };

  const changeWeek = (delta: number) => {
    const d = new Date(scheduleDate);
    d.setDate(d.getDate() + (delta * 7));
    setScheduleDate(d.toISOString().split('T')[0]);
  };

  const goToThisWeek = () => {
    setScheduleDate(new Date().toISOString().split('T')[0]);
  };

  const handleGenerateRandom = () => {
    setShowRandomScheduleModal(true);
  };

  const confirmGenerateRandom = async () => {
    const month = new Date(scheduleDate).getMonth() + 1;
    const year = new Date(scheduleDate).getFullYear();
    const days = parseInt(randomScheduleDays) || 0;

    if (days > 0 && days < 28) {
      try {
        setShowRandomScheduleModal(false);
        await GenerateRandomSchedules(month, year, days);
        logSystem('Jadwal', `Membangkitkan absen libur acak untuk bulan ${month}/${year}`);
        showToast('Berhasil menghasilkan jadwal libur acak!', 'success');
        loadWeekSchedules();
      } catch (e: any) {
        showToast("Error: " + e.toString(), 'error');
      }
    }
  };

  // ---- Export Weekly Schedule to Excel ----
  const exportWeeklySchedule = async () => {
    try {
      const dayNames = ['SENIN', 'SELASA', 'RABU', 'KAMIS', "JUM'AT", 'SABTU', 'MINGGU'];
      const fmtDate = (ds: string) => {
        const [y, m, d] = ds.split('-');
        return `${d}-${m}-${y}`;
      };

      const startLabel = fmtDate(weekDates[0]);
      const endLabel = fmtDate(weekDates[6]);
      const title = `JADWAL SHIFT ${startLabel} — ${endLabel}`;

      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Jadwal Shift');

      // Filter relevant employees (exclude Owner/Super Admin)
      const relevantEmps = employees.filter(emp => !ABSOLUTE_ROLES.includes(emp.role));

      // Style constants
      const headerFill: ExcelJS.FillPattern = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E1E1E' } };
      const titleFont: Partial<ExcelJS.Font> = { bold: true, color: { argb: 'FFFFFFFF' }, size: 14 };
      const headerFont: Partial<ExcelJS.Font> = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
      const borderStyle: Partial<ExcelJS.Borders> = {
        top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' }
      };

      // Add Title
      const titleRow = ws.addRow([title]);
      ws.mergeCells(1, 1, 1, 8); // Merge across All columns (Name + 7 days)
      const titleCell = ws.getCell(1, 1);
      titleCell.font = titleFont;
      titleCell.fill = headerFill;
      titleRow.height = 35;
      titleCell.alignment = { vertical: 'middle', horizontal: 'center' };

      // Add Header Row (Days)
      const headerRow = ws.addRow([
        'KARYAWAN',
        ...weekDates.map((date, i) => `${dayNames[i]}\n${fmtDate(date)}`)
      ]);
      headerRow.height = 40;
      headerRow.eachCell((cell) => {
        cell.font = headerFont;
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFB17020' } };
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
        cell.border = borderStyle;
      });

      // Set Column Widths
      ws.getColumn(1).width = 25; // Name column
      for (let i = 2; i <= 8; i++) ws.getColumn(i).width = 20; // Day columns

      // Add Employee Data Rows
      relevantEmps.forEach(emp => {
        const rowValues = [emp.name.toUpperCase()];
        
        weekDates.forEach(dateStr => {
          const sc = getScheduleForEmpDate(emp.id, dateStr);
          if (sc?.is_off) {
            rowValues.push('🔴 OFF');
          } else if (sc) {
            const shift = shifts.find(s => s.id === sc.shift_id);
            if (shift) {
              rowValues.push(`${shift.name.toUpperCase()}\n${shift.start_time} - ${shift.end_time}`);
            } else {
              rowValues.push('- \n -');
            }
          } else {
            rowValues.push('- \n -');
          }
        });

        const row = ws.addRow(rowValues);
        row.height = 45;
        row.eachCell((cell, colNum) => {
          cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
          cell.border = borderStyle;
          
          if (colNum === 1) {
            cell.font = { bold: true, size: 10 };
            cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
          } else {
            if (cell.value === '🔴 OFF') {
              cell.font = { color: { argb: 'FFFF3B30' }, bold: true };
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEECEC' } };
            } else if (typeof cell.value === 'string' && cell.value.includes('-')) {
              cell.font = { size: 9 };
            }
          }
        });
      });

      // Final Buffer generation
      const buffer = await wb.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Jadwal_Shift_${startLabel}_${endLabel}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Jadwal berhasil diexport!\n${startLabel} — ${endLabel}`, 'success');
    } catch (e: any) {
      showToast('Gagal export jadwal: ' + e.toString(), 'error');
    }
  };

  const getInitials = (name: string) => name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

  const formatShortDate = (dateStr: string) => {
    const d = new Date(dateStr + 'T00:00:00');
    return d.getDate().toString();
  };

  const formatWeekRange = () => {
    const start = new Date(weekDates[0] + 'T00:00:00');
    const end = new Date(weekDates[6] + 'T00:00:00');
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    if (start.getMonth() === end.getMonth()) {
      return `${start.getDate()} – ${end.getDate()} ${monthNames[start.getMonth()]} ${start.getFullYear()}`;
    }
    return `${start.getDate()} ${monthNames[start.getMonth()]} – ${end.getDate()} ${monthNames[end.getMonth()]} ${end.getFullYear()}`;
  };

  const isToday = (dateStr: string) => dateStr === new Date().toISOString().split('T')[0];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-3xl font-bold mb-1">Staff Management</h2>
        <p className="text-slate-500">Kelola karyawan, shift kerja, dan jadwal harian.</p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 bg-white dark:bg-neutral-900 technical:bg-white p-1.5 rounded-2xl border border-slate-200 dark:border-neutral-800 technical:border-black w-fit">
        {[
          ...(hasPermission('STAFF_VIEW') ? [{ id: 'employees' as Tab, icon: Users, label: 'Karyawan' }] : []),
          { id: 'shifts' as Tab, icon: Clock, label: 'Shift' },
          { id: 'schedules' as Tab, icon: Calendar, label: 'Jadwal' },
          ...(hasPermission('ROLE_MANAGE') ? [{ id: 'roles' as Tab, icon: Key, label: 'Hak Akses' }] : []),
        ].map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={cn(
              "flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm transition-all",
              activeTab === t.id
                ? "bg-brand-600 text-white shadow-md"
                : "text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            )}
          >
            <t.icon size={16} />
            {t.label}
          </button>
        ))}
      </div>

      {/* ---- TAB: EMPLOYEES ---- */}
      {activeTab === 'employees' && hasPermission('STAFF_VIEW') && (
        <div className="space-y-6">
          {hasPermission('STAFF_MANAGE') && (
            <div className="flex justify-end">
              <button onClick={openCreateEmp} className="bg-brand-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-brand-700 transition-colors">
                <Plus size={20} /> Tambah Karyawan
              </button>
            </div>
          )}

          <div className="bg-white dark:bg-neutral-900 technical:bg-white rounded-3xl border border-slate-200 dark:border-neutral-800 technical:border-black shadow-sm overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-neutral-950 technical:bg-slate-100 border-b border-slate-200 dark:border-neutral-800">
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Karyawan</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Username</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Role</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">PIN</th>
                  <th className="px-6 py-4 text-xs font-bold uppercase tracking-wider text-slate-500">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-neutral-800">
                {employees.map(emp => (
                  <tr key={emp.id} className="hover:bg-slate-50 dark:hover:bg-neutral-800/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {emp.avatar ? (
                          <img src={emp.avatar} className="w-10 h-10 rounded-full object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-brand-600 flex items-center justify-center text-white text-xs font-bold">{getInitials(emp.name)}</div>
                        )}
                        <span className="font-medium">{emp.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-500">{emp.staff_id}</td>
                    <td className="px-6 py-4">
                      <span className={cn(
                        "px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider",
                        emp.role === 'Admin' ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400" : "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                      )}>{emp.role}</span>
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-400">••••</td>
                    <td className="px-6 py-4">
                      {hasPermission('STAFF_MANAGE') && (
                        <button onClick={() => openEditEmp(emp)} className="text-slate-400 hover:text-brand-500 transition-colors">
                          <Settings size={18} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Employee Modal */}
          {showEmpModal && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex justify-center items-center p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-neutral-900 technical:bg-white border border-slate-200 dark:border-neutral-800 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
                  <h3 className="text-xl font-bold">{editingEmp ? 'Edit Karyawan' : 'Karyawan Baru'}</h3>
                  <button onClick={() => setShowEmpModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-neutral-800 hover:bg-slate-300 dark:hover:bg-neutral-700 transition-colors text-slate-500">✕</button>
                </div>
                <div className="p-6 space-y-5 overflow-y-auto no-scrollbar">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Nama Lengkap</label>
                    <input value={empName} onChange={e => setEmpName(e.target.value)} placeholder="e.g. Budi Santoso" className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Username</label>
                      <input value={empStaffId} onChange={e => setEmpStaffId(e.target.value)} placeholder="e.g. kasir01" className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Role</label>
                      <select
                        value={empRoleId}
                        onChange={e => setEmpRoleId(Number(e.target.value))}
                        className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white appearance-none"
                      >
                        {roles.map(r => (
                          <option key={r.id} value={r.id}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">PIN (4 Digit)</label>
                      <input type="text" value={empPin} onChange={e => { const v = e.target.value.replace(/\D/g, '').slice(0, 4); setEmpPin(v); }} maxLength={4} placeholder="••••" className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white text-center text-xl tracking-[0.5em] font-mono" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Password Login</label>
                      <input type="text" value={empPassword} onChange={e => setEmpPassword(e.target.value)} placeholder="Password" className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Avatar URL (Opsional)</label>
                    <input value={empAvatar} onChange={e => setEmpAvatar(e.target.value)} placeholder="https://..." className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent text-slate-900 dark:text-white" />
                  </div>
                </div>
                <div className="p-6 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 flex gap-3 shrink-0">
                  {editingEmp && (
                    <button onClick={deleteEmp} className="px-6 py-4 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold rounded-xl hover:bg-red-200 dark:hover:bg-red-900/50 transition-colors">Hapus</button>
                  )}
                  <button onClick={saveEmp} className="flex-1 bg-brand-600 text-white font-bold py-4 rounded-xl hover:bg-brand-700 transition-colors shadow-md shadow-brand-500/20">Simpan</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---- TAB: SHIFTS ---- */}
      {activeTab === 'shifts' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button onClick={openCreateShift} className="bg-brand-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-brand-700 transition-colors">
              <Plus size={20} /> Tambah Shift
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {shifts.map(shift => (
              <div key={shift.id} className="bg-white dark:bg-neutral-900 technical:bg-white p-6 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h4 className="text-lg font-bold">{shift.name}</h4>
                  <button onClick={() => openEditShift(shift)} className="text-slate-400 hover:text-brand-500 transition-colors">
                    <Settings size={18} />
                  </button>
                </div>
                <div className="flex items-center gap-3 text-slate-500">
                  <Clock size={16} />
                  <span className="font-mono text-lg">{shift.start_time} — {shift.end_time}</span>
                </div>
              </div>
            ))}
          </div>

          {/* Shift Modal */}
          {showShiftModal && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex justify-center items-center p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
                  <h3 className="text-xl font-bold">{editingShift ? 'Edit Shift' : 'Shift Baru'}</h3>
                  <button onClick={() => setShowShiftModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-neutral-800 hover:bg-slate-300 dark:hover:bg-neutral-700 transition-colors text-slate-500">✕</button>
                </div>
                <div className="p-6 space-y-5">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Nama Shift</label>
                    <input value={shiftName} onChange={e => setShiftName(e.target.value)} placeholder="e.g. Pagi" className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Jam Mulai</label>
                      <input type="time" value={shiftStart} onChange={e => setShiftStart(e.target.value)} className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Jam Selesai</label>
                      <input type="time" value={shiftEnd} onChange={e => setShiftEnd(e.target.value)} className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white" />
                    </div>
                  </div>
                </div>
                <div className="p-6 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 flex gap-3">
                  {editingShift && (
                    <button onClick={deleteShift} className="px-6 py-4 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold rounded-xl hover:bg-red-200 transition-colors">Hapus</button>
                  )}
                  <button onClick={saveShift} className="flex-1 bg-brand-600 text-white font-bold py-4 rounded-xl hover:bg-brand-700 transition-colors shadow-md shadow-brand-500/20">Simpan</button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---- TAB: SCHEDULES (Weekly Grid) ---- */}
      {activeTab === 'schedules' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 bg-white dark:bg-neutral-900 p-4 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm">
            <div className="flex items-center gap-2">
              <button onClick={() => changeWeek(-1)} className="p-2 hover:bg-slate-100 dark:hover:bg-neutral-800 rounded-lg transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white" title="Minggu sebelumnya"><ChevronLeft size={18} /></button>
              <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 dark:bg-neutral-950 rounded-lg border border-slate-200 dark:border-neutral-800 min-w-[200px] justify-center">
                <CalendarDays size={15} className="text-brand-500" />
                <span className="font-bold text-sm text-slate-700 dark:text-slate-200">{formatWeekRange()}</span>
              </div>
              <button onClick={() => changeWeek(1)} className="p-2 hover:bg-slate-100 dark:hover:bg-neutral-800 rounded-lg transition-all text-slate-500 hover:text-slate-900 dark:hover:text-white" title="Minggu berikutnya"><ChevronRight size={18} /></button>
              <button onClick={goToThisWeek} className="px-3 py-1.5 text-xs font-bold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-900/20 border border-brand-200 dark:border-brand-800 rounded-lg hover:bg-brand-100 dark:hover:bg-brand-900/40 transition-colors">Hari Ini</button>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleGenerateRandom} className="flex items-center gap-2 px-3.5 py-2 bg-brand-600 hover:bg-brand-500 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95"><Wand2 size={14} /> Acak Libur</button>
              <button onClick={exportWeeklySchedule} className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95"><FileDown size={14} /> Export Excel</button>
            </div>
          </div>

          {/* Weekly Grid Table */}
          <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-slate-200 dark:border-neutral-800 shadow-sm overflow-hidden relative">
            {weekLoading && (
              <div className="absolute inset-0 bg-white/60 dark:bg-black/40 z-10 flex items-center justify-center rounded-2xl">
                <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            <div className="overflow-x-auto pb-48">
              <table className="w-full border-collapse min-w-[800px]">
                <thead>
                  <tr>
                    <th className="sticky left-0 z-10 bg-slate-100 dark:bg-neutral-800 px-4 py-3 text-left text-[11px] font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-neutral-700 w-[180px] min-w-[180px]">
                      Karyawan
                    </th>
                    {weekDates.map((dateStr, i) => (
                      <th
                        key={dateStr}
                        className={cn(
                          "px-2 py-3 text-center border-b border-l border-slate-200 dark:border-neutral-700 min-w-[110px]",
                          isToday(dateStr) ? "bg-brand-50 dark:bg-brand-900/20" : "bg-slate-50 dark:bg-neutral-800/50"
                        )}
                      >
                        <div className={cn(
                          "text-[11px] font-black uppercase tracking-wider",
                          isToday(dateStr) ? "text-brand-600 dark:text-brand-400" : "text-slate-500 dark:text-slate-400",
                          (i === 5 || i === 6) && !isToday(dateStr) && "text-orange-500 dark:text-orange-400"
                        )}>
                          {DAY_LABELS_SHORT[i]}
                        </div>
                        <div className={cn(
                          "text-lg font-black mt-0.5",
                          isToday(dateStr) ? "text-brand-600 dark:text-brand-400" : "text-slate-700 dark:text-slate-200"
                        )}>
                          {formatShortDate(dateStr)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {employees.filter(emp => !ABSOLUTE_ROLES.includes(emp.role)).map((emp, empIdx) => (
                    <tr key={emp.id} className={cn(
                      "group transition-colors",
                      empIdx % 2 === 0 ? "bg-white dark:bg-neutral-900" : "bg-slate-50/50 dark:bg-neutral-950/30"
                    )}>
                      <td className={cn(
                        "sticky left-0 z-[5] px-4 py-3 border-b border-slate-100 dark:border-neutral-800",
                        empIdx % 2 === 0 ? "bg-white dark:bg-neutral-900" : "bg-slate-50 dark:bg-neutral-950"
                      )}>
                        <div className="flex items-center gap-3">
                          {emp.avatar ? (
                            <img src={emp.avatar} className="w-8 h-8 rounded-full object-cover shrink-0" referrerPolicy="no-referrer" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-brand-600 flex items-center justify-center text-white text-[10px] font-bold shrink-0">
                              {getInitials(emp.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-slate-800 dark:text-white truncate">{emp.name}</p>
                            <p className="text-[10px] text-slate-400 truncate">{emp.role}</p>
                          </div>
                        </div>
                      </td>
                      {weekDates.map((dateStr) => {
                        const sc = getScheduleForEmpDate(emp.id, dateStr);
                        const cellKey = `${emp.id}-${dateStr}`;
                        const isActive = activeCell === cellKey;
                        const empIsOff = sc?.is_off;
                        const shift = sc && !sc.is_off ? shifts.find(s => s.id === sc.shift_id) : null;
                        return (
                          <td
                            key={dateStr}
                            className={cn(
                              "px-1.5 py-2 border-b border-l border-slate-100 dark:border-neutral-800 text-center align-top relative",
                              isToday(dateStr) && "bg-brand-50/30 dark:bg-brand-900/10"
                            )}
                          >
                            <button
                              onClick={() => setActiveCell(isActive ? null : cellKey)}
                              className={cn(
                                "w-full px-2 py-2 rounded-lg text-[11px] font-bold transition-all border cursor-pointer text-left",
                                empIsOff
                                  ? "bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800/40 text-red-500"
                                  : shift
                                    ? "bg-brand-50 dark:bg-brand-900/20 border-brand-200 dark:border-brand-800/40 text-brand-700 dark:text-brand-300"
                                    : "bg-slate-50 dark:bg-neutral-800/50 border-slate-200 dark:border-neutral-700 text-slate-400 hover:border-brand-300 dark:hover:border-brand-600 hover:bg-brand-50/50 dark:hover:bg-brand-900/10"
                              )}
                            >
                              {empIsOff ? (
                                <span className="flex items-center gap-1 justify-center">🔴 OFF</span>
                              ) : shift ? (
                                <div>
                                  <div className="font-black">{shift.name}</div>
                                  <div className="text-[9px] opacity-70 font-mono">{shift.start_time}–{shift.end_time}</div>
                                </div>
                              ) : (
                                <span className="flex items-center justify-center text-slate-300 dark:text-neutral-600">—</span>
                              )}
                            </button>
                            {isActive && (
                              <>
                                <div className="fixed inset-0 z-20" onClick={() => setActiveCell(null)} />
                                 <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1 z-30 bg-white dark:bg-neutral-800 border border-slate-200 dark:border-neutral-700 rounded-xl shadow-2xl shadow-black/20 p-1.5 min-w-[140px] max-h-[220px] overflow-y-auto">
                                  <button
                                    onClick={() => handleSetScheduleForDate(emp.id, 0, dateStr, true)}
                                    className={cn(
                                      "w-full px-3 py-2 rounded-lg text-xs font-bold text-left transition-colors flex items-center gap-2",
                                      empIsOff ? "bg-red-100 dark:bg-red-900/30 text-red-600" : "hover:bg-red-50 dark:hover:bg-red-900/20 text-red-500"
                                    )}
                                  >
                                    🔴 Libur / Off
                                    {empIsOff && <Check size={12} className="ml-auto" />}
                                  </button>
                                  <div className="h-px bg-slate-100 dark:bg-neutral-700 my-1" />
                                  {shifts.map(sh => {
                                    const isSelected = !empIsOff && sc?.shift_id === sh.id;
                                    return (
                                      <button
                                        key={sh.id}
                                        onClick={() => handleSetScheduleForDate(emp.id, sh.id, dateStr, false)}
                                        className={cn(
                                          "w-full px-3 py-2 rounded-lg text-xs font-bold text-left transition-colors flex items-center justify-between",
                                          isSelected
                                            ? "bg-brand-100 dark:bg-brand-900/30 text-brand-700 dark:text-brand-300"
                                            : "hover:bg-slate-50 dark:hover:bg-neutral-700 text-slate-700 dark:text-slate-200"
                                        )}
                                      >
                                        <div>
                                          <div>{sh.name}</div>
                                          <div className="text-[10px] opacity-60 font-mono">{sh.start_time}–{sh.end_time}</div>
                                        </div>
                                        {isSelected && <Check size={12} />}
                                      </button>
                                    );
                                  })}
                                </div>
                              </>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-3 border-t border-slate-100 dark:border-neutral-800 flex items-center gap-4 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-brand-100 dark:bg-brand-900/30 border border-brand-300 dark:border-brand-700" /> Shift Aktif</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-red-100 dark:bg-red-900/20 border border-red-300 dark:border-red-700" /> Libur / Off</span>
              <span className="flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-slate-100 dark:bg-neutral-800 border border-slate-300 dark:border-neutral-600" /> Belum Diatur</span>
            </div>
          </div>

          {/* Random Schedule Modal */}
          <AnimatePresence>
            {showRandomScheduleModal && (
              <motion.div
                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] flex justify-center items-center p-4"
              >
                <motion.div
                  initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, y: 20 }}
                  className="bg-white dark:bg-neutral-900 border border-slate-200 dark:border-neutral-800 w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden flex flex-col"
                >
                  <div className="bg-brand-600 p-8 flex flex-col items-center justify-center border-b border-brand-700 relative overflow-hidden group">
                    <div className="absolute -top-10 -right-10 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                    <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-black/10 rounded-full blur-2xl"></div>
                    <div className="w-20 h-20 bg-white/20 backdrop-blur-md text-white rounded-[2rem] flex items-center justify-center shadow-2xl mb-5 rotate-3 group-hover:rotate-12 transition-transform duration-500">
                      <Wand2 size={40} />
                    </div>
                    <h3 className="text-2xl font-black text-white text-center">Bagi Libur Otomatis</h3>
                    <div className="mt-3 bg-black/20 text-brand-50 px-4 py-1.5 rounded-full text-xs font-bold font-mono border border-brand-500 flex items-center gap-2 shadow-inner">
                      <CalendarDays size={14} />
                      Bulan {new Date(scheduleDate).getMonth() + 1} / {new Date(scheduleDate).getFullYear()}
                    </div>
                  </div>
                  <div className="p-8 pb-6">
                    <label className="text-[11px] font-black text-slate-400 uppercase mb-8 block text-center tracking-[0.2em]">
                      Jatah hari libur per staf bulan ini
                    </label>
                    <div className="flex items-center justify-center gap-6">
                      <button
                        onClick={() => setRandomScheduleDays(prev => Math.max(0, parseInt(prev || '0') - 1).toString())}
                        className="w-16 h-16 rounded-[2rem] flex justify-center items-center bg-slate-100 dark:bg-neutral-800 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-neutral-700 active:scale-90 transition-all font-black shadow-sm border-2 border-transparent hover:border-slate-300 dark:hover:border-neutral-600"
                      >
                        <Minus size={24} />
                      </button>
                      <div className="w-28 text-center flex flex-col items-center justify-center relative">
                        <input
                          type="text"
                          readOnly
                          value={randomScheduleDays}
                          className="w-full text-center text-6xl font-black bg-transparent outline-none text-brand-600 dark:text-brand-400"
                        />
                        <span className="text-slate-400 font-bold text-sm absolute -bottom-5">HARI</span>
                      </div>
                      <button
                        onClick={() => setRandomScheduleDays(prev => Math.min(28, parseInt(prev || '0') + 1).toString())}
                        className="w-16 h-16 rounded-[2rem] flex justify-center items-center bg-slate-100 dark:bg-neutral-800 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-neutral-700 active:scale-90 transition-all font-black shadow-sm border-2 border-transparent hover:border-slate-300 dark:hover:border-neutral-600"
                      >
                        <Plus size={24} />
                      </button>
                    </div>
                    <div className="mt-10 bg-blue-50 dark:bg-blue-900/20 border-2 border-blue-100 dark:border-blue-900/50 p-4 rounded-2xl flex gap-3 items-start">
                      <div className="p-1.5 bg-blue-100 dark:bg-blue-800 rounded-lg text-blue-600 dark:text-blue-300 shrink-0">
                        <Wand2 size={16} />
                      </div>
                      <p className="text-xs text-blue-800 dark:text-blue-300 font-medium leading-relaxed">
                        Sistem akan mengacak & mendistribusikan secara adil <strong>{randomScheduleDays} hari libur</strong> ke dalam jadwal setiap staf.
                      </p>
                    </div>
                  </div>
                  <div className="p-4 bg-slate-50 dark:bg-neutral-950 flex gap-3 border-t border-slate-100 dark:border-neutral-800">
                    <button
                      onClick={() => setShowRandomScheduleModal(false)}
                      className="flex-1 py-3 text-slate-500 font-bold hover:bg-slate-200 dark:hover:bg-neutral-800 rounded-xl transition-colors"
                    >
                      Batal
                    </button>
                    <button
                      onClick={confirmGenerateRandom}
                      className="flex-1 bg-brand-600 hover:bg-brand-700 text-white font-bold py-3 rounded-xl shadow-lg shadow-brand-500/20 transition-all active:scale-95"
                    >
                      Mulai Acak
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}

      {/* ---- TAB: ROLES ---- */}
      {activeTab === 'roles' && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button onClick={openCreateRole} className="bg-brand-600 text-white px-6 py-3 rounded-xl font-bold flex items-center gap-2 hover:bg-brand-700 transition-colors">
              <Plus size={20} /> Tambah Role Baru
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {roles.map(role => (
              <div key={role.id} className="bg-white dark:bg-neutral-900 p-6 rounded-3xl border border-slate-200 dark:border-neutral-800 shadow-sm relative overflow-hidden group">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "p-2 rounded-xl",
                      role.is_system ? "bg-amber-100 dark:bg-amber-900/30 text-amber-600" : "bg-brand-100 dark:bg-brand-900/30 text-brand-600"
                    )}>
                      <Key size={20} />
                    </div>
                    <h4 className="text-lg font-bold">{role.name}</h4>
                  </div>
                  <button onClick={() => openEditRole(role)} className="text-slate-400 hover:text-brand-500 transition-colors">
                    <Settings size={18} />
                  </button>
                </div>

                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Hak Akses Terpasang:</p>
                  <div className="flex flex-wrap gap-1">
                    {role.permissions.split(',').filter(Boolean).slice(0, 5).map((p: string) => (
                      <span key={p} className="px-2 py-0.5 bg-slate-100 dark:bg-neutral-800 rounded text-[9px] font-medium text-slate-500">{p}</span>
                    ))}
                    {role.permissions.split(',').filter(Boolean).length > 5 && (
                      <span className="px-2 py-0.5 bg-slate-100 dark:bg-neutral-800 rounded text-[9px] font-medium text-slate-500">+{role.permissions.split(',').filter(Boolean).length - 5} lainnya</span>
                    )}
                    {role.permissions.split(',').filter(Boolean).length === 0 && (
                      <span className="text-[10px] italic text-slate-400">Tidak ada hak akses</span>
                    )}
                  </div>
                </div>

                {role.is_system && (
                  <div className="absolute -right-6 -bottom-6 opacity-5 group-hover:opacity-10 transition-opacity rotate-12">
                    <ShieldCheck size={120} />
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Role Modal */}
          {showRoleModal && (
            <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[100] flex justify-center items-center p-4 animate-in fade-in duration-200">
              <div className="bg-white dark:bg-neutral-900 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200">
                <div className="flex justify-between items-center p-6 border-b border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-brand-500/10 rounded-xl text-brand-500">
                      <Key size={20} />
                    </div>
                    <h3 className="text-xl font-bold">{editingRole ? 'Atur Hak Akses: ' + roleName : 'Buat Role Baru'}</h3>
                  </div>
                  <button onClick={() => setShowRoleModal(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-200 dark:bg-neutral-800 hover:bg-slate-300 transition-colors text-slate-500">✕</button>
                </div>

                <div className="p-6 space-y-6 overflow-y-auto no-scrollbar">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase mb-2 block">Nama Role</label>
                    <input
                      value={roleName}
                      onChange={e => setRoleName(e.target.value)}
                      disabled={editingRole?.is_system}
                      placeholder="e.g. Supervisor"
                      className="w-full bg-slate-50/50 dark:bg-neutral-950/50 p-4 rounded-xl border border-slate-200 dark:border-neutral-800 outline-none focus:ring-2 focus:ring-brand-500 text-slate-900 dark:text-white disabled:opacity-50"
                    />
                    {editingRole?.is_system && <p className="text-[10px] text-amber-500 mt-1 font-bold">Role sistem tidak dapat diubah namanya.</p>}
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <label className="text-xs font-bold text-slate-500 uppercase block">Ceklis Izin Akses</label>
                      <span className="text-[10px] text-slate-400 italic">Klik untuk aktifkan/matikan fitur</span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {PERMISSIONS.map(p => {
                        const isChecked = rolePerms.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            onClick={() => togglePerm(p.id)}
                            className={cn(
                              "flex items-center gap-4 p-4 rounded-2xl border transition-all text-left group",
                              isChecked
                                ? "bg-brand-50 dark:bg-brand-900/20 border-brand-500 dark:border-brand-500 shadow-sm"
                                : "bg-white dark:bg-neutral-900 border-slate-100 dark:border-neutral-800 hover:border-slate-300"
                            )}
                          >
                            <div className={cn(
                              "p-2 rounded-xl transition-colors",
                              isChecked ? "bg-brand-500 text-white" : "bg-slate-50 dark:bg-neutral-800 text-slate-400 group-hover:text-slate-600"
                            )}>
                              <p.icon size={18} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className={cn("text-sm font-bold", isChecked ? "text-slate-900 dark:text-white" : "text-slate-500")}>{p.label}</p>
                              <p className="text-[10px] text-slate-400 font-mono">{p.id}</p>
                            </div>
                            {isChecked ? (
                              <div className="w-6 h-6 rounded-full bg-brand-500 flex items-center justify-center text-white shrink-0">
                                <Check size={14} strokeWidth={4} />
                              </div>
                            ) : (
                              <div className="w-6 h-6 rounded-full border border-slate-200 dark:border-neutral-700 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="p-6 border-t border-slate-100 dark:border-neutral-800 bg-slate-50 dark:bg-neutral-950 flex gap-3 shrink-0">
                  {editingRole && !editingRole.is_system && (
                    <button onClick={deleteRole} className="px-6 py-4 bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 font-bold rounded-xl hover:bg-red-200 transition-colors">Hapus</button>
                  )}
                  <button onClick={saveRole} className="flex-1 bg-brand-600 text-white font-bold py-4 rounded-xl hover:bg-brand-700 transition-colors shadow-lg shadow-brand-500/20 flex items-center justify-center gap-2">
                    <Save size={20} /> Simpan Hak Akses
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Custom Toast Notification */}
    </div>
  );
};

export default StaffManagementView;
