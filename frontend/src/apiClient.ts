import {
  Product,
  CartItem,
  Employee,
  EmployeePublic,
  Role,
  AttendanceRecord,
  Shift,
  Schedule,
  RawMaterial,
  Expense,
  BankBalanceSummary,
  BankTransactionEntry,
  Salary,
  StockOut
} from './types';

// Menggunakan Environment Variable dari Vite di produksi, dengan fallback ke API lokal/VPS default
export const API_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:8080/api';

async function fetchAPI(endpoint: string, options: RequestInit = {}) {
  const url = `${API_URL}${endpoint}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  });

  // Jika response bukan tipe JSON (misalnya text biasa), ini akan dilewati
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Terjadi kesalahan pada server');
    }
    return data;
  }

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || 'Network response was not ok');
  }

  return response.text();
}

// ================= PRODUCT =================
export function GetAllProducts(): Promise<Array<Product>> {
  return fetchAPI('/products');
}

export function CreateProduct(name: string, sku: string, category: string, price: number, stock: number, minStock: number, imageURL: string): Promise<Product> {
  return fetchAPI('/products', {
    method: 'POST',
    body: JSON.stringify({ name, sku, category, price, stock, min_stock: minStock, image_url: imageURL })
  });
}

export function UpdateProduct(id: number, name: string, sku: string, category: string, price: number, stock: number, minStock: number, imageURL: string): Promise<Product> {
  return fetchAPI(`/products/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name, sku, category, price, stock, min_stock: minStock, image_url: imageURL })
  });
}

export function DeleteProduct(id: number): Promise<void> {
  return fetchAPI(`/products/${id}`, { method: 'DELETE' });
}

export function SearchProducts(query: string): Promise<Array<Product>> {
  return fetchAPI(`/products?q=${encodeURIComponent(query)}`);
}

// ================= STAFF & ROLES =================
export function LoginByPassword(staff_id: string, password: string): Promise<Employee> {
  return fetchAPI('/login/password', {
    method: 'POST',
    body: JSON.stringify({ staff_id, password })
  });
}

export function LoginByPin(staff_id: string, pin: string): Promise<Employee> {
  return fetchAPI('/login/pin', {
    method: 'POST',
    body: JSON.stringify({ staff_id, pin })
  });
}

export function GetAllEmployees(): Promise<Array<Employee>> {
  return fetchAPI('/employees');
}

export function GetAllEmployeesWithPIN(): Promise<Array<EmployeePublic>> {
  return fetchAPI('/employees/admin');
}

export function CreateEmployee(name: string, staff_id: string, role: string, role_id: number, pin: string, password: string, avatar: string): Promise<Employee> {
  return fetchAPI('/employees', {
    method: 'POST',
    body: JSON.stringify({ name, staff_id, role, role_id, pin, password, avatar })
  });
}

export function UpdateEmployee(id: number, name: string, staff_id: string, role: string, role_id: number, pin: string, password: string, avatar: string): Promise<Employee> {
  return fetchAPI(`/employees/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name, staff_id, role, role_id, pin, password, avatar })
  });
}

export function DeleteEmployee(id: number): Promise<void> {
  return fetchAPI(`/employees/${id}`, { method: 'DELETE' });
}

export function GetAllRoles(): Promise<Array<Role>> {
  return fetchAPI('/roles');
}

export function CreateRole(name: string, permissions: string): Promise<Role> {
  return fetchAPI('/roles', {
    method: 'POST',
    body: JSON.stringify({ name, permissions })
  });
}

export function UpdateRole(id: number, name: string, permissions: string): Promise<void> {
  return fetchAPI(`/roles/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name, permissions })
  });
}

export function DeleteRole(id: number): Promise<void> {
  return fetchAPI(`/roles/${id}`, { method: 'DELETE' });
}

export function GetAllShifts(): Promise<Array<Shift>> {
  return fetchAPI('/shifts');
}

export function CreateShift(name: string, startTime: string, endTime: string): Promise<Shift> {
  return fetchAPI('/shifts', {
    method: 'POST',
    body: JSON.stringify({ name, start_time: startTime, end_time: endTime })
  });
}

export function UpdateShift(id: number, name: string, startTime: string, endTime: string): Promise<Shift> {
  return fetchAPI(`/shifts/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name, start_time: startTime, end_time: endTime })
  });
}

export function DeleteShift(id: number): Promise<void> {
  return fetchAPI(`/shifts/${id}`, { method: 'DELETE' });
}

// ================= SCHEDULES =================
export function GetSchedulesByDate(dateStr: string): Promise<Array<Schedule>> {
  return fetchAPI(`/schedules?date=${dateStr}`);
}

export function SetSchedule(employeeId: number, shiftId: number, dateStr: string, isOff: boolean): Promise<void> {
  return fetchAPI('/schedules', {
    method: 'POST',
    body: JSON.stringify({ employee_id: employeeId, shift_id: shiftId, date: dateStr, is_off: isOff })
  });
}

export function GenerateRandomSchedules(month: number, year: number, daysPerMonth: number): Promise<void> {
  return fetchAPI('/schedules/random', {
    method: 'POST',
    body: JSON.stringify({ month, year, days_per_month: daysPerMonth })
  });
}

// ================= RAW MATERIALS =================
export function GetAllRawMaterials(): Promise<Array<RawMaterial>> {
  return fetchAPI('/raw-materials');
}

export function CreateRawMaterial(name: string, sku: string, price: number, stock: number, minStock: number, paymentMethod: string, linkedProductId?: number | null): Promise<RawMaterial> {
  return fetchAPI('/raw-materials', {
    method: 'POST',
    body: JSON.stringify({ name, sku, price, stock, min_stock: minStock, payment_method: paymentMethod, linked_product_id: linkedProductId || null })
  });
}

export function UpdateRawMaterial(id: number, name: string, sku: string, price: number, stock: number, minStock: number, paymentMethod: string, linkedProductId?: number | null): Promise<RawMaterial> {
  return fetchAPI(`/raw-materials/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name, sku, price, stock, min_stock: minStock, payment_method: paymentMethod, linked_product_id: linkedProductId || null })
  });
}

export function DeleteRawMaterial(id: number): Promise<void> {
  return fetchAPI(`/raw-materials/${id}`, { method: 'DELETE' });
}

// ================= TRANSACTION =================
export function Checkout(items: Array<CartItem>, taxRate: number, paymentMethod: string, shippingFee: number, orderType: string = 'Dine In', customerName: string = '', amountTendered: number = 0, applyRounding: boolean = true): Promise<any> {
  return fetchAPI('/checkout', {
    method: 'POST',
    body: JSON.stringify({ items, tax_rate: taxRate, payment_method: paymentMethod, shipping_fee: shippingFee, order_type: orderType, customer_name: customerName, amount_tendered: amountTendered, apply_rounding: applyRounding })
  });
}

// ================= PENDING ORDERS =================
export function SavePendingOrder(customerName: string, itemsJson: string, taxRate: number, isTaxEnabled: boolean, notes: string = '', orderType: string = 'Online'): Promise<{ id: number }> {
  return fetchAPI('/pending-orders', {
    method: 'POST',
    body: JSON.stringify({ customer_name: customerName, items_json: itemsJson, tax_rate: taxRate, is_tax_enabled: isTaxEnabled, notes, order_type: orderType })
  });
}

export function GetPendingOrders(): Promise<Array<any>> {
  return fetchAPI('/pending-orders');
}

export function DeletePendingOrder(id: number): Promise<void> {
  return fetchAPI(`/pending-orders/${id}`, { method: 'DELETE' });
}

export function UpdatePendingOrderNotes(id: number, notes: string): Promise<void> {
  return fetchAPI(`/pending-orders/${id}/notes`, {
    method: 'PUT',
    body: JSON.stringify({ notes })
  });
}

export function GetTodayTransactions(): Promise<Array<any>> {
  return fetchAPI('/transactions/today');
}

export function GetReportSummary(startDate: string, endDate: string): Promise<any> {
  return fetchAPI(`/transactions/summary?start_date=${startDate}&end_date=${endDate}`);
}

export function DeleteTransaction(id: number): Promise<void> {
  return fetchAPI(`/transactions/${id}`, { method: 'DELETE' });
}

export function TransferBalance(fromBank: string, toBank: string, amount: number, notes: string): Promise<void> {
  return fetchAPI('/transfer', {
    method: 'POST',
    body: JSON.stringify({ from_bank: fromBank, to_bank: toBank, amount, notes })
  });
}

// ================= EXPENSES =================
export function GetExpenses(startDate: string, endDate: string): Promise<Array<Expense>> {
  return fetchAPI(`/expenses?start_date=${startDate}&end_date=${endDate}`);
}

export function CreateExpense(description: string, amount: number, paymentMethod: string, category: string = 'Biaya Operasional', createdAt: string = ''): Promise<void> {
  return fetchAPI('/expenses', {
    method: 'POST',
    body: JSON.stringify({ description, amount, payment_method: paymentMethod, category, created_at: createdAt })
  });
}

export function UpdateExpensePaymentMethod(id: number, paymentMethod: string): Promise<void> {
  return fetchAPI(`/expenses/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ payment_method: paymentMethod })
  });
}

export function GetBankBalances(): Promise<BankBalanceSummary> {
  return fetchAPI('/finance/balances');
}

export function GetBankTransactions(bankName: string): Promise<BankTransactionEntry[]> {
  return fetchAPI(`/finance/transactions/${encodeURIComponent(bankName)}`);
}

export function ResetBankBalance(bankName: string, reason: string): Promise<void> {
  return fetchAPI('/finance/reset', {
    method: 'POST',
    body: JSON.stringify({ bank_name: bankName, reason })
  });
}

export function ResetAllBankBalances(reason: string): Promise<void> {
  return fetchAPI('/finance/reset-all', {
    method: 'POST',
    body: JSON.stringify({ reason })
  });
}

export function AddBankBalance(bankName: string, amount: number, notes: string): Promise<void> {
  return fetchAPI('/finance/add-saldo', {
    method: 'POST',
    body: JSON.stringify({ bank_name: bankName, amount, notes })
  });
}

export function DeleteExpense(id: number): Promise<void> {
  return fetchAPI(`/expenses/${id}`, { method: 'DELETE' });
}

// ================= SETTINGS =================
export function GetSettings(): Promise<Record<string, string>> {
  return fetchAPI('/settings');
}

export function UpdateSetting(key: string, value: string): Promise<void> {
  return fetchAPI('/settings', {
    method: 'POST',
    body: JSON.stringify({ key, value })
  });
}

export function ExportDailyRecap(date: string, format: string): Promise<string> {
  return fetchAPI('/export/daily', {
    method: 'POST',
    body: JSON.stringify({ date, format })
  }).then(res => res.filePath);
}

// ================= ATTENDANCE =================
export function ClockIn(staff_id: string, pin: string): Promise<void> {
  return fetchAPI('/attendances/clock', {
    method: 'POST',
    body: JSON.stringify({ staff_id, pin })
  });
}

export function DeleteAttendance(id: number): Promise<void> {
  return fetchAPI(`/attendances/${id}`, { method: 'DELETE' });
}

export function GetTodayAttendances(): Promise<Array<AttendanceRecord>> {
  return fetchAPI('/attendances/today');
}

export function GetAttendancesByDate(date: string): Promise<Array<AttendanceRecord>> {
  return fetchAPI(`/attendances/date?d=${date}`);
}

// ================= SALARIES =================
export function GetSalaries(startDate: string, endDate: string): Promise<Array<Salary>> {
  return fetchAPI(`/salaries?start_date=${startDate}&end_date=${endDate}`);
}

export function CreateSalary(employeeName: string, amount: number, notes: string, paidDate: string, paymentMethod: string): Promise<void> {
  return fetchAPI('/salaries', {
    method: 'POST',
    body: JSON.stringify({ employee_name: employeeName, amount, notes, paid_date: paidDate, payment_method: paymentMethod })
  });
}

export function DeleteSalary(id: number): Promise<void> {
  return fetchAPI(`/salaries/${id}`, { method: 'DELETE' });
}

// ================= SYSTEM LOGS =================
export function GetSystemLogs(startDate: string, endDate: string): Promise<Array<any>> {
  return fetchAPI(`/logs?start_date=${startDate}&end_date=${endDate}`);
}

export function PostSystemLog(employeeName: string, roleName: string, module: string, action: string): Promise<void> {
  return fetchAPI('/logs', {
    method: 'POST',
    body: JSON.stringify({ employee_name: employeeName, role_name: roleName, module, action })
  });
}

export function DeleteSystemLog(id: number): Promise<void> {
  return fetchAPI(`/logs/${id}`, { method: 'DELETE' });
}

export function ClearSystemLogs(): Promise<void> {
  return fetchAPI('/logs', { method: 'DELETE' });
}

// Note: Fungsi create role, create shift, delete shift juga belum dibuatkan endpoint
// jika dibutuhkan, buatkan fungsi fallback default ke fetchAPI('/roles' ...)

// ================= STOCK OUTS =================
export function CreateStockOut(itemType: string, itemId: number, quantity: number, reason: string, notes: string = ''): Promise<void> {
  return fetchAPI('/stock-outs', {
    method: 'POST',
    body: JSON.stringify({ item_type: itemType, item_id: itemId, quantity, reason, notes })
  });
}

export function GetStockOuts(startDate: string, endDate: string): Promise<Array<StockOut>> {
  return fetchAPI(`/stock-outs?start_date=${startDate}&end_date=${endDate}`);
}

export function DeleteStockOut(id: number): Promise<void> {
  return fetchAPI(`/stock-outs/${id}`, { method: 'DELETE' });
}
