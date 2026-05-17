package database

import (
	"bufio"
	"database/sql"
	"fmt"
	"os"
	"strings"

	_ "github.com/lib/pq"
)

var DB *sql.DB

// loadEnv parses a local .env file if it exists and sets environment variables
func loadEnv() {
	file, err := os.Open(".env")
	if err != nil {
		// Jika .env tidak ditemukan (misal di VPS/Production), lewati saja
		return
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		// Lewati baris kosong atau komentar
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			key := strings.TrimSpace(parts[0])
			val := strings.TrimSpace(parts[1])
			os.Setenv(key, val)
		}
	}
}

// InitDB initializes the PostgreSQL database connection for cloud sync
func InitDB() error {
	// Muat file .env lokal jika ada
	loadEnv()

	// Membaca dari Environment Variable (Default ke localhost untuk keamanan portofolio)
	host := os.Getenv("DB_HOST")
	if host == "" {
		host = "127.0.0.1"
	}

	user := os.Getenv("DB_USER")
	if user == "" {
		user = "postgres"
	}

	pass := os.Getenv("DB_PASS")
	if pass == "" {
		pass = "password"
	}

	dbname := os.Getenv("DB_NAME")
	if dbname == "" {
		dbname = "jpos_db"
	}

	connStr := fmt.Sprintf("host=%s port=5432 user=%s password=%s dbname=%s sslmode=disable", host, user, pass, dbname)

	var err error
	DB, err = sql.Open("postgres", connStr)
	if err != nil {
		return fmt.Errorf("failed to open database: %w", err)
	}

	// Test connection
	err = DB.Ping()
	if err != nil {
		return fmt.Errorf("failed to connect to local database server (127.0.0.1): %w. Pastikan PostgreSQL lokal / Docker Anda sudah menyala.", err)
	}

	// 1. Create tables (Schema only)
	err = createTables()
	if err != nil {
		return fmt.Errorf("failed to create tables: %w", err)
	}

	// 2. Migrations
	migrate()

	// 3. Initialize default data
	fmt.Println("DB: Initializing default data...")
	err = initDefaultData()
	if err != nil {
		fmt.Printf("DB: Seeding warning: %v\n", err)
	}

	fmt.Println("DB: Initialization complete!")
	return nil
}

func migrate() {
	// PostgreSQL ADD COLUMN structure (no need for DEFAULT '' IF NOT EXISTS is handled by checking later or letting it error)
	// For production, we would check column existence, but for this migration we'll just run them.

	// Add password column to employees if it doesn't exist
	_, _ = DB.Exec("ALTER TABLE employees ADD COLUMN IF NOT EXISTS password TEXT NOT NULL DEFAULT ''")

	// Add role_id column to employees if it doesn't exist
	_, _ = DB.Exec("ALTER TABLE employees ADD COLUMN IF NOT EXISTS role_id INTEGER")

	// Add category and min_stock to products
	_, _ = DB.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Produk Jadi'")
	_, _ = DB.Exec("ALTER TABLE products ADD COLUMN IF NOT EXISTS min_stock INTEGER NOT NULL DEFAULT 10")

	// Add price to raw materials
	_, _ = DB.Exec("ALTER TABLE raw_materials ADD COLUMN IF NOT EXISTS price NUMERIC(15,2) NOT NULL DEFAULT 0")

	// Drop unique constraint on sku for raw_materials since it's used as Satuan
	_, _ = DB.Exec("ALTER TABLE raw_materials DROP CONSTRAINT IF EXISTS raw_materials_sku_key;")

	// Add payment_method to raw materials
	_, _ = DB.Exec("ALTER TABLE raw_materials ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'BCA'")

	// Add missing columns if they don't exist
	_, _ = DB.Exec(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS shift_name TEXT DEFAULT ''`)
	_, _ = DB.Exec(`ALTER TABLE attendances ADD COLUMN IF NOT EXISTS late_minutes INTEGER DEFAULT 0`)

	// DATA MIGRATION: Map old text roles to new default role IDs
	_, _ = DB.Exec("UPDATE employees SET role_id = 1 WHERE role = 'Admin' OR role = 'Owner' OR role = 'Super Admin'")
	_, _ = DB.Exec("UPDATE employees SET role_id = 2 WHERE role = 'Manager' OR role = 'Kepala Toko'")
	_, _ = DB.Exec("UPDATE employees SET role_id = 3 WHERE role = 'Staff' OR role = 'Kasir' OR role_id IS NULL")

	// DATA MIGRATION: Move Raw Materials from products table to raw_materials table if they exist
	_, _ = DB.Exec(`INSERT INTO raw_materials (name, sku, stock, min_stock) 
		SELECT name, sku, stock, min_stock FROM products 
		WHERE category = 'Bahan Baku' 
		ON CONFLICT (sku) DO NOTHING;`)

	// Remove old raw materials from products table
	_, _ = DB.Exec("DELETE FROM products WHERE category = 'Bahan Baku'")

	// Add unique index for schedules so ON CONFLICT (employee_id, date) works
	_, _ = DB.Exec("CREATE UNIQUE INDEX IF NOT EXISTS schedules_unique_employee_date ON schedules (employee_id, date);")

	// ========== PERFORMANCE INDEXES ==========
	// Without these, PostgreSQL does full table scans on every query
	_, _ = DB.Exec("CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions (created_at);")
	_, _ = DB.Exec("CREATE INDEX IF NOT EXISTS idx_transaction_items_tid ON transaction_items (transaction_id);")
	_, _ = DB.Exec("CREATE INDEX IF NOT EXISTS idx_attendances_clock_in ON attendances (clock_in_time);")
	_, _ = DB.Exec("CREATE INDEX IF NOT EXISTS idx_expenses_created_at ON expenses (created_at);")
	_, _ = DB.Exec("CREATE INDEX IF NOT EXISTS idx_schedules_date ON schedules (date);")

	// ========== BANK BALANCE MIGRATIONS ==========
	_, _ = DB.Exec("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'BCA'")
	_, _ = DB.Exec("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC(15,2) NOT NULL DEFAULT 0")
	_, _ = DB.Exec("ALTER TABLE transactions ADD COLUMN IF NOT EXISTS customer_name TEXT DEFAULT ''")
	_, _ = DB.Exec("ALTER TABLE expenses ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'BCA'")
	_, _ = DB.Exec("ALTER TABLE expenses ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Biaya Operasional'")
	_, _ = DB.Exec("ALTER TABLE pending_orders ADD COLUMN IF NOT EXISTS notes TEXT DEFAULT ''")
	_, _ = DB.Exec("ALTER TABLE salaries ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'BCA'")

	// ========== SKU NULLABILITY MIGRATIONS ==========
	// Allow NULL SKUs to prevent duplicate errors on empty SKU strings
	_, _ = DB.Exec("ALTER TABLE products ALTER COLUMN sku DROP NOT NULL")
	_, _ = DB.Exec("ALTER TABLE raw_materials ALTER COLUMN sku DROP NOT NULL")
	// Convert existing empty SKUs to NULL to allow multiple items without SKUs
	_, _ = DB.Exec("UPDATE products SET sku = NULL WHERE sku = ''")

	// ========== LINKED PRODUCT MIGRATION ==========
	_, _ = DB.Exec("ALTER TABLE raw_materials ADD COLUMN IF NOT EXISTS linked_product_id INTEGER REFERENCES products(id) ON DELETE SET NULL")

	// ========== EXPENSE CATEGORY MIGRATION ==========
	_, _ = DB.Exec("ALTER TABLE expenses ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Biaya Operasional'")

	// ========== EXPENSE_DELETE PERMISSION MIGRATION ==========
	// Add EXPENSE_DELETE to Owner and Kepala Toko roles (but NOT to Kasir)
	_, _ = DB.Exec(`UPDATE roles SET permissions = permissions || ',EXPENSE_DELETE' WHERE name IN ('Owner', 'Super Admin') AND permissions NOT LIKE '%EXPENSE_DELETE%'`)
	_, _ = DB.Exec(`UPDATE roles SET permissions = permissions || ',EXPENSE_DELETE' WHERE name = 'Kepala Toko' AND permissions NOT LIKE '%EXPENSE_DELETE%'`)

	// ========== SALARY MIGRATION ==========
	// Add employee_name and expense_id to salaries
	_, _ = DB.Exec("ALTER TABLE salaries ADD COLUMN IF NOT EXISTS expense_id INTEGER REFERENCES expenses(id) ON DELETE SET NULL")

	// Update existing salary expenses to "Gaji Karyawan"
	_, _ = DB.Exec("UPDATE expenses SET category = 'Gaji Karyawan' WHERE id IN (SELECT expense_id FROM salaries WHERE expense_id IS NOT NULL)")
}

// CloseDB closes the database connection
func CloseDB() {
	if DB != nil {
		DB.Close()
	}
}

// createTables creates all database tables if they don't exist
func createTables() error {
	queries := []string{
		`CREATE TABLE IF NOT EXISTS roles (
			id SERIAL PRIMARY KEY,
			name TEXT UNIQUE NOT NULL,
			permissions TEXT NOT NULL,
			is_system INTEGER DEFAULT 0
		);`,

		`CREATE TABLE IF NOT EXISTS products (
			id SERIAL PRIMARY KEY,
			name TEXT NOT NULL,
			sku TEXT UNIQUE, -- Nullable to allow multiple items without SKUs
			price NUMERIC(15,2) NOT NULL DEFAULT 0,
			stock INTEGER NOT NULL DEFAULT 0,
			min_stock INTEGER NOT NULL DEFAULT 10,
			category TEXT NOT NULL DEFAULT 'Produk Jadi',
			image_url TEXT DEFAULT '',
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS raw_materials (
			id SERIAL PRIMARY KEY,
			name TEXT NOT NULL,
			sku TEXT, -- Dianggap sebagai Satuan (Kg, Liter, dll), nullable
			price NUMERIC(15,2) NOT NULL DEFAULT 0,
			stock INTEGER NOT NULL DEFAULT 0,
			min_stock INTEGER NOT NULL DEFAULT 10,
			payment_method TEXT NOT NULL DEFAULT 'BCA',
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
			updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS expenses (
			id SERIAL PRIMARY KEY,
			description TEXT NOT NULL,
			amount NUMERIC(15,2) NOT NULL DEFAULT 0,
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS transactions (
			id SERIAL PRIMARY KEY,
			total_amount NUMERIC(15,2) NOT NULL DEFAULT 0,
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS transaction_items (
			id SERIAL PRIMARY KEY,
			transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
			product_id INTEGER NOT NULL REFERENCES products(id),
			product_name TEXT NOT NULL,
			product_price NUMERIC(15,2) NOT NULL,
			quantity INTEGER NOT NULL DEFAULT 1,
			subtotal NUMERIC(15,2) NOT NULL DEFAULT 0
		);`,

		`CREATE TABLE IF NOT EXISTS employees (
			id SERIAL PRIMARY KEY,
			staff_id TEXT UNIQUE NOT NULL,
			name TEXT NOT NULL,
			role TEXT NOT NULL DEFAULT 'Kasir',
			role_id INTEGER REFERENCES roles(id),
			pin TEXT NOT NULL,
			password TEXT NOT NULL DEFAULT '',
			avatar TEXT DEFAULT '',
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS attendances (
			id SERIAL PRIMARY KEY,
			employee_id INTEGER NOT NULL,
			employee_name TEXT NOT NULL,
			staff_id TEXT NOT NULL,
			role TEXT NOT NULL,
			avatar TEXT,
			shift_name TEXT DEFAULT '',
			clock_in_time TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
			clock_out_time TIMESTAMPTZ,
			status TEXT NOT NULL, -- 'working', 'completed'
			late_minutes INTEGER DEFAULT 0,
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS salaries (
			id SERIAL PRIMARY KEY,
			employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
			employee_name TEXT NOT NULL DEFAULT '',
			expense_id INTEGER REFERENCES expenses(id) ON DELETE SET NULL,
			amount NUMERIC(15,2) NOT NULL DEFAULT 0,
			notes TEXT DEFAULT '',
			paid_date DATE NOT NULL DEFAULT CURRENT_DATE,
			payment_method TEXT NOT NULL DEFAULT 'BCA',
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,

		`CREATE TABLE IF NOT EXISTS shifts (
			id SERIAL PRIMARY KEY,
			name TEXT NOT NULL,
			start_time TEXT NOT NULL,
			end_time TEXT NOT NULL
		);`,

		`CREATE TABLE IF NOT EXISTS schedules (
			id SERIAL PRIMARY KEY,
			employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
			shift_id INTEGER REFERENCES shifts(id) ON DELETE SET NULL,
			date TEXT NOT NULL,
			is_off INTEGER DEFAULT 0,
			UNIQUE(employee_id, date)
		);`,

		`CREATE TABLE IF NOT EXISTS settings (
			key TEXT PRIMARY KEY,
			value TEXT NOT NULL
		);`,

		`CREATE TABLE IF NOT EXISTS system_logs (
			id SERIAL PRIMARY KEY,
			employee_name TEXT NOT NULL,
			role_name TEXT NOT NULL,
			module TEXT NOT NULL,
			action TEXT NOT NULL,
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE TABLE IF NOT EXISTS pending_orders (
			id SERIAL PRIMARY KEY,
			customer_name TEXT NOT NULL DEFAULT 'Pesanan Online',
			items_json TEXT NOT NULL,
			tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0,
			is_tax_enabled INTEGER DEFAULT 1,
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,
		`CREATE TABLE IF NOT EXISTS stock_outs (
			id SERIAL PRIMARY KEY,
			item_type TEXT NOT NULL,
			item_id INTEGER NOT NULL,
			item_name TEXT NOT NULL,
			quantity INTEGER NOT NULL,
			reason TEXT NOT NULL DEFAULT 'Lainnya',
			notes TEXT DEFAULT '',
			created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
		);`,
	}

	for _, query := range queries {
		_, err := DB.Exec(query)
		if err != nil {
			return fmt.Errorf("failed to create schema: %w\nQuery: %s", err, query)
		}
	}

	// Migrations: add new columns to existing tables
	migrations := []string{
		`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS order_type TEXT DEFAULT 'Dine In'`,
		`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS amount_tendered NUMERIC(15,2) NOT NULL DEFAULT 0`,
		`ALTER TABLE transactions ADD COLUMN IF NOT EXISTS change_amount NUMERIC(15,2) NOT NULL DEFAULT 0`,
	}
	for _, m := range migrations {
		_, _ = DB.Exec(m)
	}

	return nil
}

func initDefaultData() error {
	// 1. Insert Default Roles only if table is empty
	var roleCount int
	_ = DB.QueryRow("SELECT COUNT(*) FROM roles").Scan(&roleCount)

	if roleCount == 0 {
		allPerms := "POS_TRANSACTION,INVENTORY_VIEW,INVENTORY_MANAGE,PRICE_EDIT,REPORT_VIEW,REPORT_EXPORT,STAFF_VIEW,STAFF_MANAGE,SCHEDULE_MANAGE,SETTINGS_MANAGE,ROLE_MANAGE,PAYROLL_MANAGE,EXPENSE_MANAGE,EXPENSE_DELETE"
		managerPerms := "POS_TRANSACTION,INVENTORY_VIEW,INVENTORY_MANAGE,PRICE_EDIT,REPORT_VIEW,SCHEDULE_MANAGE,EXPENSE_MANAGE,EXPENSE_DELETE"
		staffPerms := "POS_TRANSACTION,EXPENSE_MANAGE"

		roles := []struct {
			id    int
			name  string
			perms string
			sys   int
		}{
			{1, "Owner", allPerms, 1},
			{2, "Kepala Toko", managerPerms, 0},
			{3, "Kasir", staffPerms, 0},
			{99, "Super Admin", allPerms, 1},
		}

		for _, r := range roles {
			_, _ = DB.Exec(`INSERT INTO roles (id, name, permissions, is_system) 
				VALUES ($1, $2, $3, $4) 
				ON CONFLICT (name) DO NOTHING;`,
				r.id, r.name, r.perms, r.sys)
		}
	}

	// 2. Fetch role IDs dynamically (needed for Super Admin sync)
	var superAdminRoleID int
	_ = DB.QueryRow("SELECT id FROM roles WHERE name = 'Super Admin'").Scan(&superAdminRoleID)
	if superAdminRoleID == 0 {
		superAdminRoleID = 99
	}

	// 2b. Default Super Admin (Hidden System Admin) - Always sync to ensure access
	fmt.Println("DB: Syncing 'superadmin' user...")
	_, errS := DB.Exec(`INSERT INTO employees (staff_id, name, role, role_id, pin, password, avatar) 
		VALUES ('superadmin', 'System Admin', 'Super Admin', $1, '9999', 'superadmin123', '') 
		ON CONFLICT (staff_id) DO UPDATE SET 
			role_id = EXCLUDED.role_id,
			role = EXCLUDED.role;`, superAdminRoleID)
	if errS != nil {
		fmt.Printf("DB: SuperAdmin sync failed: %v\n", errS)
	}

	// 3. Default shifts only if table is empty
	var shiftCount int
	_ = DB.QueryRow("SELECT COUNT(*) FROM shifts").Scan(&shiftCount)

	if shiftCount == 0 {
		shifts := []struct {
			id    int
			name  string
			start string
			end   string
		}{
			{1, "Pagi", "08:00", "16:00"},
			{2, "Siang", "16:00", "00:00"},
			{3, "Malam", "00:00", "08:00"},
		}

		for _, s := range shifts {
			_, _ = DB.Exec(`INSERT INTO shifts (id, name, start_time, end_time) 
				VALUES ($1, $2, $3, $4) ON CONFLICT (id) DO NOTHING;`, s.id, s.name, s.start, s.end)
		}
	}

	// 4. Default Settings
	settings := map[string]string{
		"tax_rate":                  "10",
		"tax_enabled":               "true",
		"store_name":                "Pempek Kapten",
		"store_address":             "Jl. Contoh Alamat No. 123",
		"receipt_width":             "58mm",
		"promo_images":              "",
		"promo_title":               "Seasonal Special Offer",
		"promo_subtitle":            "Get up to 20% off on all artisanal tea sets this week.",
		"expense_categories":        "Biaya Operasional,Gaji Karyawan",
		"stock_out_expense_enabled": "true",
		"order_types":               "Dine In,Kelas Masak,Online,Ojol",
		"printer_name":              "RP58 Printer",
	}

	for k, v := range settings {
		_, _ = DB.Exec(`INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO NOTHING;`, k, v)
	}

	return nil
}

// WipeDatabase clears all operational and inventory data while keeping users and settings.
func WipeDatabase() error {
	fmt.Println("DB: Starting Factory Reset (WipeDatabase)...")
	// Tables to wipe in correct order for FK constraints
	tables := []string{
		"transaction_items",
		"transactions",
		"expenses",
		"salaries",
		"attendances",
		"system_logs",
		"stock_outs",
		"products",
		"raw_materials",
	}

	tx, err := DB.Begin()
	if err != nil {
		fmt.Printf("DB Error: Failed to begin transaction: %v\n", err)
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	for _, table := range tables {
		fmt.Printf("DB: Clearing table %s...\n", table)
		// Using DELETE instead of TRUNCATE as it's safer for permissions/constraints in some environments
		_, err := tx.Exec(fmt.Sprintf("DELETE FROM %s", table))
		if err != nil {
			fmt.Printf("DB Error: Failed to clear table %s: %v\n", table, err)
			return fmt.Errorf("failed to clear table %s: %v", table, err)
		}

		// Reset sequence (PostgreSQL specific)
		seqQuery := fmt.Sprintf("SELECT setval(pg_get_serial_sequence('%s', 'id'), 1, false)", table)
		_, _ = tx.Exec(seqQuery)
	}

	err = tx.Commit()
	if err != nil {
		fmt.Printf("DB Error: Failed to commit transaction: %v\n", err)
		return err
	}

	fmt.Println("DB: Factory Reset complete!")
	return nil
}

// WipeReportsOnly clears only operational/report data while keeping master data (products, materials, employees).
func WipeReportsOnly() error {
	fmt.Println("DB: Starting Report Reset (WipeReportsOnly)...")
	// Tables to wipe in correct order for FK constraints
	tables := []string{
		"transaction_items",
		"transactions",
		"expenses",
		"salaries",
		"attendances",
		"system_logs",
		"pending_orders",
	}

	tx, err := DB.Begin()
	if err != nil {
		fmt.Printf("DB Error: Failed to begin transaction: %v\n", err)
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	for _, table := range tables {
		fmt.Printf("DB: Clearing table %s...\n", table)
		// Using DELETE instead of TRUNCATE for safety and consistency with WipeDatabase
		_, err := tx.Exec(fmt.Sprintf("DELETE FROM %s", table))
		if err != nil {
			fmt.Printf("DB Error: Failed to clear table %s: %v\n", table, err)
			return fmt.Errorf("failed to clear table %s: %v", table, err)
		}

		// Reset sequence (PostgreSQL specific)
		seqQuery := fmt.Sprintf("SELECT setval(pg_get_serial_sequence('%s', 'id'), 1, false)", table)
		_, _ = tx.Exec(seqQuery)
	}

	err = tx.Commit()
	if err != nil {
		fmt.Printf("DB Error: Failed to commit transaction: %v\n", err)
		return err
	}

	fmt.Println("DB: Report Reset complete!")
	return nil
}
