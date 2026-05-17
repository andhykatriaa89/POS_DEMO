package main

import (
	"context"
	"pos-desktop/database"
	"pos-desktop/services"
)

// App struct holds all application state and services
type App struct {
	ctx                context.Context
	ProductService     *services.ProductService
	TransactionService *services.TransactionService
	AttendanceService  *services.AttendanceService
	ExportService      *services.ExportService
	StaffService       *services.StaffService
	ExpenseService     *services.ExpenseService
	SettingsService    *services.SettingsService
	RoleService        *services.RoleService
	RawMaterialService *services.RawMaterialService
	SalaryService      *services.SalaryService
	LogService         *services.LogService
	UpdaterService     *services.UpdaterService
	StockOutService    *services.StockOutService
	PrinterService     *services.PrinterService
}

// NewApp creates a new App application struct
func NewApp() *App {
	return &App{
		ProductService:     services.NewProductService(),
		TransactionService: services.NewTransactionService(),
		AttendanceService:  services.NewAttendanceService(),
		ExportService:      services.NewExportService(),
		StaffService:       services.NewStaffService(),
		ExpenseService:     services.NewExpenseService(),
		SettingsService:    services.NewSettingsService(),
		RoleService:        services.NewRoleService(),
		RawMaterialService: services.NewRawMaterialService(),
		SalaryService:      services.NewSalaryService(),
		LogService:         services.NewLogService(),
		UpdaterService:     services.NewUpdaterService(),
		StockOutService:    services.NewStockOutService(),
		PrinterService:     services.NewPrinterService(),
	}
}

// startup is called when the app starts
func (a *App) startup(ctx context.Context) {
	a.ctx = ctx

	// Initialize database connection for local Wails bindings (e.g. ExportToExcel)
	if err := database.InitDB(); err != nil {
		println("Warning: DB init failed:", err.Error())
	}
}

// beforeClose is called before the app is closed
func (a *App) beforeClose(ctx context.Context) bool {
	return false
}

// ============================================================
// Product Bindings
// ============================================================

func (a *App) GetAllProducts() ([]database.Product, error) {
	return a.ProductService.GetAllProducts()
}

func (a *App) GetProductByID(id int64) (database.Product, error) {
	return a.ProductService.GetProductByID(id)
}

func (a *App) CreateProduct(name, sku, category string, price float64, stock, minStock int, imageURL string) (database.Product, error) {
	return a.ProductService.CreateProduct(name, sku, category, price, stock, minStock, imageURL)
}

func (a *App) UpdateProduct(id int64, name, sku, category string, price float64, stock, minStock int, imageURL string) (database.Product, error) {
	return a.ProductService.UpdateProduct(id, name, sku, category, price, stock, minStock, imageURL)
}

func (a *App) DeleteProduct(id int64) error {
	return a.ProductService.DeleteProduct(id)
}

func (a *App) SearchProducts(query string) ([]database.Product, error) {
	return a.ProductService.SearchProducts(query)
}

// ============================================================
// Transaction Bindings
// ============================================================

func (a *App) Checkout(items []database.CartItem, taxRate float64, paymentMethod string, shippingFee float64, orderType string, customerName string, amountTendered float64, applyRounding bool) (database.TransactionWithItems, error) {
	return a.TransactionService.Checkout(items, taxRate, paymentMethod, shippingFee, orderType, customerName, amountTendered, applyRounding)
}

func (a *App) GetTransactions(date string) ([]database.Transaction, error) {
	return a.TransactionService.GetTransactions(date)
}

func (a *App) GetTodayTransactions() ([]database.Transaction, error) {
	return a.TransactionService.GetTodayTransactions()
}

func (a *App) GetTransactionDetails(id int64) (database.TransactionWithItems, error) {
	return a.TransactionService.GetTransactionDetails(id)
}

func (a *App) DeleteTransaction(id int64) error {
	return a.TransactionService.DeleteTransaction(id)
}

func (a *App) GetReportSummary(startDate, endDate string) (database.DailySummary, error) {
	return a.TransactionService.GetReportSummary(startDate, endDate)
}

func (a *App) GetBankBalances() (database.BankBalanceSummary, error) {
	return a.TransactionService.GetBankBalances()
}

func (a *App) ResetBankBalance(bankName, reason string) error {
	return a.TransactionService.ResetBankBalance(bankName, reason)
}

func (a *App) ResetAllBankBalances(reason string) error {
	return a.TransactionService.ResetAllBankBalances(reason)
}

func (a *App) TransferBalance(fromBank, toBank string, amount float64, notes string) error {
	return a.TransactionService.TransferBalance(fromBank, toBank, amount, notes)
}

func (a *App) GetBankTransactions(bankName string) ([]services.BankTransactionEntry, error) {
	return a.TransactionService.GetBankTransactions(bankName)
}

// ============================================================
// Pending Orders Bindings
// ============================================================

func (a *App) SavePendingOrder(customerName string, itemsJson string, taxRate float64, isTaxEnabled bool, notes string, orderType string) (int64, error) {
	return a.TransactionService.SavePendingOrder(customerName, itemsJson, taxRate, isTaxEnabled, notes, orderType)
}

func (a *App) UpdatePendingOrderNotes(id int64, notes string) error {
	return a.TransactionService.UpdatePendingOrderNotes(id, notes)
}

func (a *App) GetPendingOrders() ([]database.PendingOrder, error) {
	return a.TransactionService.GetPendingOrders()
}

func (a *App) DeletePendingOrder(id int64) error {
	return a.TransactionService.DeletePendingOrder(id)
}

// ============================================================
// Expense Bindings
// ============================================================

func (a *App) GetExpenses(startDate, endDate string) ([]database.Expense, error) {
	return a.ExpenseService.GetExpensesByDateRange(startDate, endDate)
}

func (a *App) CreateExpense(description string, amount float64, paymentMethod string, category string, createdAt string) error {
	return a.ExpenseService.CreateExpense(description, amount, paymentMethod, category, createdAt)
}

func (a *App) DeleteExpense(id int64) error {
	return a.ExpenseService.DeleteExpense(id)
}

// ============================================================
// Attendance Bindings
// ============================================================

func (a *App) ClockIn(staffID, pin string) error {
	return a.AttendanceService.ClockIn(staffID, pin)
}

func (a *App) GetTodayAttendances() ([]database.Attendance, error) {
	return a.AttendanceService.GetTodayAttendances()
}

// ============================================================
// Raw Material Bindings
// ============================================================

func (a *App) GetAllRawMaterials() ([]database.RawMaterial, error) {
	return a.RawMaterialService.GetAllRawMaterials()
}

func (a *App) CreateRawMaterial(name, sku string, price float64, stock, minStock int, paymentMethod string, linkedProductID *int64) (database.RawMaterial, error) {
	return a.RawMaterialService.CreateRawMaterial(name, sku, price, stock, minStock, paymentMethod, linkedProductID)
}

func (a *App) UpdateRawMaterial(id int64, name, sku string, price float64, stock, minStock int, paymentMethod string, linkedProductID *int64) (database.RawMaterial, error) {
	return a.RawMaterialService.UpdateRawMaterial(id, name, sku, price, stock, minStock, paymentMethod, linkedProductID)
}

func (a *App) DeleteRawMaterial(id int64) error {
	return a.RawMaterialService.DeleteRawMaterial(id)
}

// ============================================================
// Salary / Payroll Bindings
// ============================================================

func (a *App) CreateSalary(employeeName string, amount float64, notes, paidDate string, paymentMethod string) error {
	return a.SalaryService.CreateSalary(employeeName, amount, notes, paidDate, paymentMethod)
}

func (a *App) GetSalaries(startDate, endDate string) ([]database.Salary, error) {
	return a.SalaryService.GetSalaries(startDate, endDate)
}

func (a *App) DeleteSalary(id int64) error {
	return a.SalaryService.DeleteSalary(id)
}

// ============================================================
// Export Bindings
// ============================================================

func (a *App) ExportDailyRecap(date string, spreadsheetID string) (string, error) {
	return a.ExportService.ExportDailyRecap(date, spreadsheetID)
}

func (a *App) GetTodayRecap() (database.DailySummary, error) {
	return a.ExportService.GetTodayRecap()
}

func (a *App) ExportPayrollToExcel(startDate, endDate string) (string, error) {
	return a.ExportService.ExportPayrollToExcel(startDate, endDate)
}

// ============================================================
// Staff & Auth Bindings
// ============================================================

func (a *App) LoginByPassword(staffID, password string) (database.Employee, error) {
	return a.StaffService.LoginByPassword(staffID, password)
}

func (a *App) LoginByPin(staffID, pin string) (database.Employee, error) {
	return a.StaffService.LoginByPin(staffID, pin)
}

func (a *App) GetAllEmployees() ([]database.Employee, error) {
	return a.StaffService.GetAllEmployees()
}

func (a *App) GetAllEmployeesWithPIN() ([]database.EmployeePublic, error) {
	return a.StaffService.GetAllEmployeesWithPIN()
}

func (a *App) CreateEmployee(name, staffID, role string, roleID int64, pin, password, avatar string) (database.Employee, error) {
	return a.StaffService.CreateEmployee(name, staffID, role, roleID, pin, password, avatar)
}

func (a *App) UpdateEmployee(id int64, name, staffID, role string, roleID int64, pin, password, avatar string) (database.Employee, error) {
	return a.StaffService.UpdateEmployee(id, name, staffID, role, roleID, pin, password, avatar)
}

func (a *App) DeleteEmployee(id int64) error {
	return a.StaffService.DeleteEmployee(id)
}

// ============================================================
// Shift Bindings
// ============================================================

func (a *App) GetAllShifts() ([]database.Shift, error) {
	return a.StaffService.GetAllShifts()
}

func (a *App) CreateShift(name, startTime, endTime string) (database.Shift, error) {
	return a.StaffService.CreateShift(name, startTime, endTime)
}

func (a *App) UpdateShift(id int64, name, startTime, endTime string) (database.Shift, error) {
	return a.StaffService.UpdateShift(id, name, startTime, endTime)
}

func (a *App) DeleteShift(id int64) error {
	return a.StaffService.DeleteShift(id)
}

// ============================================================
// Schedule Bindings
// ============================================================

func (a *App) SetSchedule(employeeID int64, shiftID int64, date string, isOff bool) error {
	return a.StaffService.SetSchedule(employeeID, shiftID, date, isOff)
}

func (a *App) GetSchedulesByDate(date string) ([]database.Schedule, error) {
	return a.StaffService.GetSchedulesByDate(date)
}

// ============================================================
// Settings Bindings
// ============================================================

func (a *App) GetSettings() (map[string]string, error) {
	return a.SettingsService.GetAllSettings()
}

func (a *App) UpdateSetting(key, value string) error {
	return a.SettingsService.UpdateSetting(key, value)
}

// ============================================================
// Role Bindings
// ============================================================

func (a *App) GetAllRoles() ([]database.Role, error) {
	return a.RoleService.GetAllRoles()
}

func (a *App) CreateRole(name, permissions string) (database.Role, error) {
	return a.RoleService.CreateRole(name, permissions)
}

func (a *App) UpdateRole(id int64, name, permissions string) error {
	return a.RoleService.UpdateRole(id, name, permissions)
}

func (a *App) DeleteRole(id int64) error {
	return a.RoleService.DeleteRole(id)
}

// ============================================================
// Export Bindings
// ============================================================

func (a *App) ExportToExcel(startDate, endDate string) (string, error) {
	return a.ExportService.ExportToExcel(startDate, endDate)
}

func (a *App) ExportInventoryToExcel() (string, error) {
	return a.ExportService.ExportInventoryToExcel()
}

func (a *App) ExportAttendanceToExcel() (string, error) {
	return a.ExportService.ExportAttendanceToExcel()
}

func (a *App) ExportSystemLogsToExcel(startDate, endDate string) (string, error) {
	return a.ExportService.ExportSystemLogsToExcel(startDate, endDate)
}


// ============================================================
// System Log Bindings
// ============================================================

func (a *App) CreateSystemLog(employeeName, roleName, module, action string) error {
	return a.LogService.CreateLog(employeeName, roleName, module, action)
}

func (a *App) GetSystemLogs(startDate, endDate string) ([]database.SystemLog, error) {
	return a.LogService.GetLogs(startDate, endDate)
}

// ============================================================
// Maintenance Bindings
// ============================================================

func (a *App) WipeDatabase() error {
	return database.WipeDatabase()
}

// ============================================================
// Updater Bindings
// ============================================================

func (a *App) GetCurrentVersion() string {
	return a.UpdaterService.GetCurrentVersion()
}

func (a *App) CheckForUpdate() (services.UpdateInfo, error) {
	return a.UpdaterService.CheckForUpdate()
}

func (a *App) ApplyUpdate(downloadURL string) error {
	return a.UpdaterService.ApplyUpdate(downloadURL)
}

func (a *App) RestartApp() error {
	return a.UpdaterService.RestartApp()
}

func (a *App) SetUpdateToken(token string) {
	a.UpdaterService.SetToken(token)
}

// ============================================================
// Stock Out Bindings
// ============================================================

func (a *App) CreateStockOut(itemType string, itemID int64, quantity int, reason, notes string) error {
	return a.StockOutService.CreateStockOut(itemType, itemID, quantity, reason, notes)
}

func (a *App) GetStockOuts(startDate, endDate string) ([]database.StockOut, error) {
	return a.StockOutService.GetStockOuts(startDate, endDate)
}

func (a *App) DeleteStockOut(id int64) error {
	return a.StockOutService.DeleteStockOut(id)
}

// ============================================================
// Printer Bindings
// ============================================================

func (a *App) PrintReceipt(data services.ReceiptData) error {
	settingsService := services.NewSettingsService()
	printerName, _ := settingsService.GetSetting("printer_name")
	return a.PrinterService.PrintReceipt(printerName, data)
}

func (a *App) GetInstalledPrinters() ([]string, error) {
	return a.PrinterService.GetInstalledPrinters()
}

func (a *App) PrintTestPage() error {
	settingsService := services.NewSettingsService()
	printerName, _ := settingsService.GetSetting("printer_name")
	return a.PrinterService.PrintTestPage(printerName)
}

func (a *App) PrintSimpleTest() error {
	settingsService := services.NewSettingsService()
	printerName, _ := settingsService.GetSetting("printer_name")
	return a.PrinterService.PrintSimpleTest(printerName)
}
