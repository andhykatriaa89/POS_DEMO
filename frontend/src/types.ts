export type Theme = 'light' | 'dark' | 'technical';
export type View = 'pos' | 'inventory' | 'analytics' | 'attendance' | 'staff' | 'settings' | 'expenses' | 'finance' | 'payroll';

export interface Product {
  id: number;
  name: string;
  price: number;
  sku: string;
  stock: number;
  min_stock: number;
  category: string;
  image_url: string;
  is_best_seller?: boolean;
}

export interface RawMaterial {
  id: number;
  name: string;
  sku: string; // Used as Unit (Kg, Liter, etc.)
  price: number;
  stock: number;
  min_stock: number;
  payment_method: string;
  linked_product_id?: number | null;
  linked_product_name?: string;
}

export interface Expense {
  id: number;
  description: string;
  category: string;
  amount: number;
  payment_method: string;
  created_at: string;
}

export interface Salary {
  id: number;
  employee_id: number;
  employee_name: string;
  amount: number;
  notes: string;
  paid_date: string;
  payment_method: string;
  created_at: string;
}

export interface CartItem extends Product {
  quantity: number;
}

export interface Employee {
  id: number;
  staff_id: string;
  name: string;
  role: string;
  role_id: number;
  permissions: string[];
  avatar: string;
  created_at: string;
}

export interface Role {
  id: number;
  name: string;
  permissions: string; // backend sends it as comma-separated
  is_system: boolean;
}

export interface EmployeePublic extends Employee {
  pin: string;
  password?: string;
}

export interface AttendanceRecord {
  id: number;
  employee_id: number;
  employee_name: string;
  staff_id: string;
  role: string;
  avatar: string;
  shift_name?: string;
  clock_in_time: string;
  clock_out_time: string;
  status: 'working' | 'completed';
  late_minutes?: number;
}

export interface Shift {
  id: number;
  name: string;
  start_time: string;
  end_time: string;
}

export interface Schedule {
  id: number;
  employee_id: number;
  employee_name: string;
  shift_id: number;
  shift_name: string;
  date: string;
  is_off: boolean;
}

export interface BankBalance {
  bank_name: string;
  total_revenue: number;
  total_expenses: number;
  balance: number;
  last_update: string;
}

export interface BankBalanceSummary {
  balances: BankBalance[];
  total_all_banks: number;
}

export interface BankTransactionEntry {
  id: number;
  type: 'masuk' | 'keluar';
  source: 'transaction' | 'expense';
  description: string;
  amount: number;
  created_at: string;
}

export interface SystemLog {
  id: number;
  employee_name: string;
  role_name: string;
  module: string;
  action: string;
  created_at: string;
}

export interface StockOut {
  id: number;
  item_type: string; // 'product' or 'raw_material'
  item_id: number;
  item_name: string;
  quantity: number;
  reason: string;
  notes: string;
  created_at: string;
}
