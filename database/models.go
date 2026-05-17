package database

// Product represents a product in the inventory
type Product struct {
	ID        int64   `json:"id"`
	Name      string  `json:"name"`
	SKU       string  `json:"sku"`
	Price     float64 `json:"price"`
	Stock     int     `json:"stock"`
	MinStock  int     `json:"min_stock"`
	Category  string  `json:"category"`
	ImageURL  string  `json:"image_url"`
	CreatedAt string  `json:"created_at"`
	UpdatedAt string  `json:"updated_at"`
}

// RawMaterial represents raw materials used for production, not for direct sale
type RawMaterial struct {
	ID              int64   `json:"id"`
	Name            string  `json:"name"`
	SKU             string  `json:"sku"` // Used as Unit (Kg, Liter, etc.)
	Price           float64 `json:"price"` // Estimated or Purchase Price
	Stock           int     `json:"stock"`
	MinStock        int     `json:"min_stock"`
	PaymentMethod   string  `json:"payment_method"`
	LinkedProductID *int64  `json:"linked_product_id"` // Optional link to a product for auto stock sync
	LinkedProductName string `json:"linked_product_name"` // Populated from JOIN, not stored
	CreatedAt       string  `json:"created_at"`
	UpdatedAt       string  `json:"updated_at"`
}

// Expense represents an operational or purchasing expense
type Expense struct {
	ID            int64   `json:"id"`
	Description   string  `json:"description"`
	Category      string  `json:"category"` // e.g. Biaya Operasional, Pembelian Bahan Baku
	Amount        float64 `json:"amount"`
	PaymentMethod string  `json:"payment_method"` // Modal Kas, BCA, Mandiri, BNI, BRI
	CreatedAt     string  `json:"created_at"`
}

// Transaction represents a sales transaction
type Transaction struct {
	ID             int64   `json:"id"`
	TotalAmount    float64 `json:"total_amount"`
	ShippingFee    float64 `json:"shipping_fee"`
	AmountTendered float64 `json:"amount_tendered"` // Modal Kas: Nominal dibayar
	ChangeAmount   float64 `json:"change_amount"`   // Modal Kas: Kembalian
	PaymentMethod  string  `json:"payment_method"`  // Modal Kas, BCA, Mandiri, BNI, BRI
	OrderType      string  `json:"order_type"`      // Dine In, Kelas Masak, Online, Ojol
	CustomerName   string  `json:"customer_name"`
	CreatedAt      string  `json:"created_at"`
}

// Salary represents a manual salary/payroll record
type Salary struct {
	ID            int64   `json:"id"`
	EmployeeID    int64   `json:"employee_id"`
	EmployeeName  string  `json:"employee_name"`
	Amount        float64 `json:"amount"`
	Notes         string  `json:"notes"`
	PaidDate      string  `json:"paid_date"`
	PaymentMethod string  `json:"payment_method"`
	CreatedAt     string  `json:"created_at"`
}

// TransactionItem represents an item within a transaction
type TransactionItem struct {
	ID            int64   `json:"id"`
	TransactionID int64   `json:"transaction_id"`
	ProductID     int64   `json:"product_id"`
	ProductName   string  `json:"product_name"`
	ProductPrice  float64 `json:"product_price"`
	Quantity      int     `json:"quantity"`
	Subtotal      float64 `json:"subtotal"`
}

// CartItem is used by the frontend to send checkout data
type CartItem struct {
	ProductID int64 `json:"product_id"`
	Quantity  int   `json:"quantity"`
}

// TransactionWithItems combines a transaction with its items
type TransactionWithItems struct {
	Transaction Transaction       `json:"transaction"`
	Items       []TransactionItem `json:"items"`
}

// Role represents a user access level with specific permissions
type Role struct {
	ID          int64  `json:"id"`
	Name        string `json:"name"`
	Permissions string `json:"permissions"` // Stored as comma-separated string or JSON
	IsSystem    bool   `json:"is_system"`   // System roles cannot be deleted
}

// Employee represents a staff member in the system
type Employee struct {
	ID          int64    `json:"id"`
	StaffID     string   `json:"staff_id"`
	Name        string   `json:"name"`
	Role        string   `json:"role"`
	RoleID      int64    `json:"role_id"`
	Permissions []string `json:"permissions"` // Parsed array for frontend
	PIN         string   `json:"-"`          // don't send to frontend
	Password    string   `json:"-"`          // don't send to frontend
	Avatar      string   `json:"avatar"`
	CreatedAt   string   `json:"created_at"`
}

// EmployeePublic is the same as Employee but includes PIN and Password for admin management
type EmployeePublic struct {
	ID          int64    `json:"id"`
	StaffID     string   `json:"staff_id"`
	Name        string   `json:"name"`
	Role        string   `json:"role"`
	RoleID      int64    `json:"role_id"`
	Permissions []string `json:"permissions"`
	PIN         string   `json:"pin"`
	Password    string   `json:"password"`
	Avatar      string   `json:"avatar"`
	CreatedAt   string   `json:"created_at"`
}

// Attendance represents an employee clock-in/out record
type Attendance struct {
	ID           int64  `json:"id"`
	EmployeeID   int64  `json:"employee_id"`
	EmployeeName string `json:"employee_name"`
	StaffID      string `json:"staff_id"`
	Role         string `json:"role"`
	Avatar       string `json:"avatar"`
	ShiftName    string `json:"shift_name"`
	ClockInTime  string `json:"clock_in_time"`
	ClockOutTime string `json:"clock_out_time"`
	Status       string `json:"status"`
	LateMinutes  int    `json:"late_minutes"`
}

// Shift represents a work shift
type Shift struct {
	ID        int64  `json:"id"`
	Name      string `json:"name"`
	StartTime string `json:"start_time"`
	EndTime   string `json:"end_time"`
}

// Schedule represents an employee's daily schedule
type Schedule struct {
	ID           int64  `json:"id"`
	EmployeeID   int64  `json:"employee_id"`
	EmployeeName string `json:"employee_name"`
	ShiftID      int64  `json:"shift_id"`
	ShiftName    string `json:"shift_name"`
	Date         string `json:"date"`
	IsOff        bool   `json:"is_off"`
}

// DailySummary contains a summary of daily operations
type DailySummary struct {
	Date              string                 `json:"date"`
	TotalTransactions int                    `json:"total_transactions"`
	TotalRevenue      float64                `json:"total_revenue"`
	TotalExpenses     float64                `json:"total_expenses"`
	TotalSalaries     float64                `json:"total_salaries"`
	NetProfit         float64                `json:"net_profit"`
	Transactions      []TransactionWithItems `json:"transactions"`
	Attendances       []Attendance           `json:"attendances"`
	Expenses          []Expense              `json:"expenses"`
	Salaries          []Salary               `json:"salaries"`
	CategoryBreakdown map[string]float64     `json:"category_breakdown"`
}

// BankBalance represents the balance status of a specific account
type BankBalance struct {
	BankName      string  `json:"bank_name"`
	TotalRevenue  float64 `json:"total_revenue"`
	TotalExpenses float64 `json:"total_expenses"`
	Balance       float64 `json:"balance"`
	LastUpdate    string  `json:"last_update"`
}

// BankBalanceSummary contains balances for all banks
type BankBalanceSummary struct {
	Balances      []BankBalance `json:"balances"`
	TotalAllBanks float64       `json:"total_all_banks"`

}

type SystemLog struct {
	ID           int64  `json:"id"`
	EmployeeName string `json:"employee_name"`
	RoleName     string `json:"role_name"`
	Module       string `json:"module"`
	Action       string `json:"action"`
	CreatedAt    string `json:"created_at"`
}

// PendingOrder stores an online order that hasn't been checked out yet
type PendingOrder struct {
	ID           int64   `json:"id"`
	CustomerName string  `json:"customer_name"`
	ItemsJSON    string  `json:"items_json"`
	TaxRate      float64 `json:"tax_rate"`
	IsTaxEnabled bool    `json:"is_tax_enabled"`
	Notes        string  `json:"notes"`
	OrderType    string  `json:"order_type"`
	CreatedAt    string  `json:"created_at"`
}

// StockOut represents a stock removal without checkout (production, free, expired, etc.)
type StockOut struct {
	ID        int64  `json:"id"`
	ItemType  string `json:"item_type"`  // "product" or "raw_material"
	ItemID    int64  `json:"item_id"`
	ItemName  string `json:"item_name"`
	Quantity  int    `json:"quantity"`
	Reason    string `json:"reason"`     // Produksi, Promosi/Gratis, Rusak/Expired, Lainnya
	Notes     string `json:"notes"`
	CreatedAt string `json:"created_at"`
}
