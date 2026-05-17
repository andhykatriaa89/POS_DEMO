package services

import (
	"context"
	"fmt"
	"math"
	"pos-desktop/database"
	"time"
)

// TransactionService handles transaction operations
type TransactionService struct{}

// NewTransactionService creates a new TransactionService
func NewTransactionService() *TransactionService {
	return &TransactionService{}
}

// Checkout processes a checkout by creating a transaction and reducing stock
func (s *TransactionService) Checkout(items []database.CartItem, taxRate float64, paymentMethod string, shippingFee float64, orderType string, customerName string, amountTendered float64, applyRounding bool) (database.TransactionWithItems, error) {
	var result database.TransactionWithItems

	if len(items) == 0 {
		return result, fmt.Errorf("cart is empty")
	}

	if paymentMethod == "" {
		paymentMethod = "BCA"
	}

	// Start a database transaction
	tx, err := database.DB.Begin()
	if err != nil {
		return result, fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	var totalAmount float64
	var transactionItems []database.TransactionItem

	// Validate and calculate each item
	for _, item := range items {
		if item.Quantity <= 0 {
			return result, fmt.Errorf("invalid quantity for product %d", item.ProductID)
		}

		// Get product details and check stock
		var productName string
		var productPrice float64
		var currentStock int
		err := tx.QueryRow("SELECT name, price, stock FROM products WHERE id = $1", item.ProductID).
			Scan(&productName, &productPrice, &currentStock)
		if err != nil {
			return result, fmt.Errorf("product %d not found", item.ProductID)
		}

		if currentStock < item.Quantity {
			return result, fmt.Errorf("insufficient stock for %s (available: %d, requested: %d)", productName, currentStock, item.Quantity)
		}

		subtotal := productPrice * float64(item.Quantity)
		totalAmount += subtotal

		transactionItems = append(transactionItems, database.TransactionItem{
			ProductID:    item.ProductID,
			ProductName:  productName,
			ProductPrice: productPrice,
			Quantity:     item.Quantity,
			Subtotal:     subtotal,
		})

		// Reduce stock
		_, err = tx.Exec("UPDATE products SET stock = stock - $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", item.Quantity, item.ProductID)
		if err != nil {
			return result, fmt.Errorf("failed to update stock for product %d: %w", item.ProductID, err)
		}
	}

	if orderType == "" {
		orderType = "Dine In"
	}

	// Create the transaction record
	finalTotal := (totalAmount * (1 + taxRate/100)) + shippingFee
	changeAmount := float64(0)
	if paymentMethod == "Modal Kas" && amountTendered >= finalTotal {
		changeAmount = amountTendered - finalTotal
		
		if applyRounding {
			var roundingMode string
			err := tx.QueryRow("SELECT value FROM settings WHERE key = 'change_rounding'").Scan(&roundingMode)
			if err == nil {
				if roundingMode == "500" {
					changeAmount = math.Floor(changeAmount/500) * 500
				} else if roundingMode == "1000" {
					changeAmount = math.Floor(changeAmount/1000) * 1000
				}
			}
		}
	}

	var transactionID int64
	err = tx.QueryRow("INSERT INTO transactions (total_amount, shipping_fee, payment_method, order_type, customer_name, amount_tendered, change_amount) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id", finalTotal, shippingFee, paymentMethod, orderType, customerName, amountTendered, changeAmount).Scan(&transactionID)
	if err != nil {
		return result, fmt.Errorf("failed to create transaction: %w", err)
	}

	// Create transaction items
	for i, item := range transactionItems {
		var itemID int64
		err = tx.QueryRow(
			"INSERT INTO transaction_items (transaction_id, product_id, product_name, product_price, quantity, subtotal) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
			transactionID, item.ProductID, item.ProductName, item.ProductPrice, item.Quantity, item.Subtotal,
		).Scan(&itemID)
		
		if err != nil {
			return result, fmt.Errorf("failed to create transaction item: %w", err)
		}
		transactionItems[i].ID = itemID
		transactionItems[i].TransactionID = transactionID
	}

	// Commit the database transaction
	err = tx.Commit()
	if err != nil {
		return result, fmt.Errorf("failed to commit transaction: %w", err)
	}

	result.Transaction = database.Transaction{
		ID:             transactionID,
		TotalAmount:    finalTotal,
		ShippingFee:    shippingFee,
		AmountTendered: amountTendered,
		ChangeAmount:   changeAmount,
		PaymentMethod:  paymentMethod,
		OrderType:      orderType,
		CustomerName:   customerName,
		CreatedAt:      time.Now().Format("2006-01-02 15:04:05"),
	}
	result.Items = transactionItems

	return result, nil
}

// GetTransactionsByDateRange returns all transactions for a specific date range
func (s *TransactionService) GetTransactionsByDateRange(startDate, endDate string) ([]database.Transaction, error) {
	rows, err := database.DB.Query(
		"SELECT id, total_amount, shipping_fee, payment_method, COALESCE(order_type, 'Dine In'), COALESCE(customer_name, ''), amount_tendered, change_amount, created_at FROM transactions WHERE created_at >= $1 AND created_at <= $2 ORDER BY created_at DESC",
		startDate+" 00:00:00", endDate+" 23:59:59",
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query transactions: %w", err)
	}
	defer rows.Close()

	var transactions []database.Transaction
	for rows.Next() {
		var t database.Transaction
		err := rows.Scan(&t.ID, &t.TotalAmount, &t.ShippingFee, &t.PaymentMethod, &t.OrderType, &t.CustomerName, &t.AmountTendered, &t.ChangeAmount, &t.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan transaction: %w", err)
		}
		transactions = append(transactions, t)
	}

	if transactions == nil {
		transactions = []database.Transaction{}
	}

	return transactions, nil
}

// GetTransactions returns all transactions for a specific date
func (s *TransactionService) GetTransactions(date string) ([]database.Transaction, error) {
	return s.GetTransactionsByDateRange(date, date)
}

// GetTodayTransactions returns all transactions for today
func (s *TransactionService) GetTodayTransactions() ([]database.Transaction, error) {
	return s.GetTransactionsByDateRange(time.Now().Format("2006-01-02"), time.Now().Format("2006-01-02"))
}

// GetTransactionDetails returns a transaction with its items
func (s *TransactionService) GetTransactionDetails(id int64) (database.TransactionWithItems, error) {
	var result database.TransactionWithItems

	// Get transaction
	err := database.DB.QueryRow("SELECT id, total_amount, shipping_fee, payment_method, COALESCE(order_type, 'Dine In'), COALESCE(customer_name, ''), amount_tendered, change_amount, created_at FROM transactions WHERE id = $1", id).
		Scan(&result.Transaction.ID, &result.Transaction.TotalAmount, &result.Transaction.ShippingFee, &result.Transaction.PaymentMethod, &result.Transaction.OrderType, &result.Transaction.CustomerName, &result.Transaction.AmountTendered, &result.Transaction.ChangeAmount, &result.Transaction.CreatedAt)
	if err != nil {
		return result, fmt.Errorf("transaction not found: %w", err)
	}

	// Get items
	rows, err := database.DB.Query(
		"SELECT id, transaction_id, product_id, product_name, product_price, quantity, subtotal FROM transaction_items WHERE transaction_id = $1",
		id,
	)
	if err != nil {
		return result, fmt.Errorf("failed to query transaction items: %w", err)
	}
	defer rows.Close()

	for rows.Next() {
		var item database.TransactionItem
		err := rows.Scan(&item.ID, &item.TransactionID, &item.ProductID, &item.ProductName, &item.ProductPrice, &item.Quantity, &item.Subtotal)
		if err != nil {
			return result, fmt.Errorf("failed to scan transaction item: %w", err)
		}
		result.Items = append(result.Items, item)
	}

	if result.Items == nil {
		result.Items = []database.TransactionItem{}
	}

	return result, nil
}

// GetReportSummary returns a summary of operations for a specific date range
// Optimized: Uses a single JOIN query instead of N+1 individual queries
func (s *TransactionService) GetReportSummary(startDate, endDate string) (database.DailySummary, error) {
	summary := database.DailySummary{
		Date: startDate + " to " + endDate,
	}

	// === OPTIMIZED: Single JOIN query for transactions + items ===
	rows, err := database.DB.Query(
		`SELECT t.id, t.total_amount, t.shipping_fee, t.payment_method, COALESCE(t.order_type, 'Dine In'), COALESCE(t.customer_name, ''), t.amount_tendered, t.change_amount, t.created_at,
		        COALESCE(ti.id, 0), COALESCE(ti.product_id, 0), COALESCE(ti.product_name, ''), 
		        COALESCE(ti.product_price, 0), COALESCE(ti.quantity, 0), COALESCE(ti.subtotal, 0)
		 FROM transactions t
		 LEFT JOIN transaction_items ti ON t.id = ti.transaction_id
		 WHERE t.created_at >= $1 AND t.created_at <= $2
		 ORDER BY t.created_at DESC, ti.id ASC`,
		startDate+" 00:00:00", endDate+" 23:59:59",
	)
	if err != nil {
		return summary, fmt.Errorf("failed to query report: %w", err)
	}
	defer rows.Close()

	// Group by transaction ID
	txMap := make(map[int64]*database.TransactionWithItems)
	var txOrder []int64

	for rows.Next() {
		var tID int64
		var tAmount, tShippingFee float64
		var tPaymentMethod string
		var tOrderType string
		var tCustomerName string
		var tAmountTendered, tChangeAmount float64
		var tCreatedAt string
		var tiID, tiProductID int64
		var tiProductName string
		var tiProductPrice float64
		var tiQuantity int
		var tiSubtotal float64

		err := rows.Scan(&tID, &tAmount, &tShippingFee, &tPaymentMethod, &tOrderType, &tCustomerName, &tAmountTendered, &tChangeAmount, &tCreatedAt,
			&tiID, &tiProductID, &tiProductName, &tiProductPrice, &tiQuantity, &tiSubtotal)
		if err != nil {
			return summary, fmt.Errorf("failed to scan report row: %w", err)
		}

		if _, exists := txMap[tID]; !exists {
			txMap[tID] = &database.TransactionWithItems{
				Transaction: database.Transaction{
					ID:             tID,
					TotalAmount:    tAmount,
					ShippingFee:    tShippingFee,
					PaymentMethod:  tPaymentMethod,
					OrderType:      tOrderType,
					CustomerName:   tCustomerName,
					AmountTendered: tAmountTendered,
					ChangeAmount:   tChangeAmount,
					CreatedAt:      tCreatedAt,
				},
				Items: []database.TransactionItem{},
			}
			txOrder = append(txOrder, tID)
			summary.TotalRevenue += tAmount
		}

		if tiID > 0 {
			txMap[tID].Items = append(txMap[tID].Items, database.TransactionItem{
				ID:           tiID,
				TransactionID: tID,
				ProductID:    tiProductID,
				ProductName:  tiProductName,
				ProductPrice: tiProductPrice,
				Quantity:     tiQuantity,
				Subtotal:     tiSubtotal,
			})
		}
	}

	for _, id := range txOrder {
		summary.Transactions = append(summary.Transactions, *txMap[id])
	}
	summary.TotalTransactions = len(txOrder)

	if summary.Transactions == nil {
		summary.Transactions = []database.TransactionWithItems{}
	}

	// Get Expenses
	expenseService := NewExpenseService()
	expenses, err := expenseService.GetExpensesByDateRange(startDate, endDate)
	if err != nil {
		return summary, err
	}
	summary.Expenses = expenses

	for _, e := range expenses {
		summary.TotalExpenses += e.Amount
	}

	// Get Salaries
	salaryService := NewSalaryService()
	salaries, err := salaryService.GetSalaries(startDate, endDate)
	if err == nil {
		summary.Salaries = salaries
		for _, s := range salaries {
			summary.TotalSalaries += s.Amount
		}
	}

	summary.NetProfit = summary.TotalRevenue - summary.TotalExpenses
	summary.Attendances = []database.Attendance{}

	// Build category breakdown
	summary.CategoryBreakdown = make(map[string]float64)
	for _, twi := range summary.Transactions {
		cat := twi.Transaction.OrderType
		if cat == "" {
			cat = "Dine In"
		}
		summary.CategoryBreakdown[cat] += twi.Transaction.TotalAmount
	}

	return summary, nil
}

// GetBankBalances returns the current balances for all banks
func (s *TransactionService) GetBankBalances() (database.BankBalanceSummary, error) {
	summary := database.BankBalanceSummary{
		Balances: []database.BankBalance{},
	}

	banks := []string{"BCA", "Mandiri", "BNI", "BRI", "DANA", "ShopeePay", "GoPay", "OVO", "QRIS", "Grab", "Modal Kas"}
	
	for _, bank := range banks {
		var totalRev, totalExp float64
		var lastResetDate string
		
		// 1. Find latest reset date for this bank
		// Reset description format: "Reset Saldo (BANKNAME): REASON"
		err := database.DB.QueryRow("SELECT created_at FROM expenses WHERE description LIKE 'Reset Saldo (' || $1 || '): %' ORDER BY created_at DESC LIMIT 1", bank).Scan(&lastResetDate)
		if err != nil {
			// No reset found, use a very old date
			lastResetDate = "1970-01-01 00:00:00"
		}

		// 2. Sum revenues since last reset (Transactions + Negative Expenses)
		var trxRev float64
		err = database.DB.QueryRow("SELECT COALESCE(SUM(total_amount), 0) FROM transactions WHERE payment_method = $1 AND created_at > $2", bank, lastResetDate).Scan(&trxRev)
		if err != nil {
			return summary, fmt.Errorf("failed to get revenue for %s: %w", bank, err)
		}
		
		var expRev float64
		// Negative expenses are inflows (like receiving a transfer)
		_ = database.DB.QueryRow("SELECT COALESCE(SUM(ABS(amount)), 0) FROM expenses WHERE payment_method = $1 AND created_at > $2 AND amount < 0 AND description NOT LIKE 'Reset Saldo (' || $1 || '): %'", bank, lastResetDate).Scan(&expRev)
		
		totalRev = trxRev + expRev
		
		// 3. Sum expenses since last reset (EXCLUDING the reset entry itself and ONLY counting positive outflows)
		err = database.DB.QueryRow("SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE payment_method = $1 AND created_at > $2 AND amount > 0 AND description NOT LIKE 'Reset Saldo (' || $1 || '): %'", bank, lastResetDate).Scan(&totalExp)
		if err != nil {
			return summary, fmt.Errorf("failed to get expenses for %s: %w", bank, err)
		}
		
		// 4. Calculate real balance (Total All History)
		// Note: To get the actual balance at any time, we still need full history or subtract resets.
		// However, for the UI "Masuk/Keluar" display, we use the ones calculated above.
		// BUT the 'balance' field MUST be the actual current ledger balance.
		var actualRev, actualExp float64
		_ = database.DB.QueryRow("SELECT COALESCE(SUM(total_amount), 0) FROM transactions WHERE payment_method = $1", bank).Scan(&actualRev)
		_ = database.DB.QueryRow("SELECT COALESCE(SUM(amount), 0) FROM expenses WHERE payment_method = $1", bank).Scan(&actualExp)
		balance := actualRev - actualExp

		summary.Balances = append(summary.Balances, database.BankBalance{
			BankName:      bank,
			TotalRevenue:  totalRev,
			TotalExpenses: totalExp,
			Balance:       balance,
			LastUpdate:    time.Now().Format("2006-01-02 15:04:05"),
		})
	}
	
	// Calculate global TotalAllBanks by summing the individual balances calculated above
	var totalAllBanks float64
	for _, b := range summary.Balances {
		totalAllBanks += b.Balance
	}
	summary.TotalAllBanks = totalAllBanks
	
	return summary, nil
}

// BankTransactionEntry represents a single transaction line for a specific bank
type BankTransactionEntry struct {
	ID          int64   `json:"id"`
	Type        string  `json:"type"`   // "masuk" or "keluar"
	Source      string  `json:"source"` // "transaction" or "expense"
	Description string  `json:"description"`
	Amount      float64 `json:"amount"`
	CreatedAt   string  `json:"created_at"`
}

// GetBankTransactions returns all income and expense transactions for a specific bank
func (s *TransactionService) GetBankTransactions(bankName string) ([]BankTransactionEntry, error) {
	var entries []BankTransactionEntry

	// 1. Income: Transactions (POS sales) for this bank
	rows, err := database.DB.Query(
		`SELECT id, total_amount, created_at FROM transactions 
		 WHERE payment_method = $1 
		 ORDER BY created_at DESC`,
		bankName,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query transactions for %s: %w", bankName, err)
	}
	defer rows.Close()

	for rows.Next() {
		var e BankTransactionEntry
		if err := rows.Scan(&e.ID, &e.Amount, &e.CreatedAt); err != nil {
			return nil, err
		}
		e.Type = "masuk"
		e.Source = "transaction"
		e.Description = fmt.Sprintf("Penjualan POS #%d", e.ID)
		entries = append(entries, e)
	}
	rows.Close()

	// 2. Expenses: Both outflows (positive) and inflows (negative, e.g. transfers in)
	expRows, err := database.DB.Query(
		`SELECT id, description, amount, created_at FROM expenses 
		 WHERE payment_method = $1 
		 ORDER BY created_at DESC`,
		bankName,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query expenses for %s: %w", bankName, err)
	}
	defer expRows.Close()

	for expRows.Next() {
		var e BankTransactionEntry
		if err := expRows.Scan(&e.ID, &e.Description, &e.Amount, &e.CreatedAt); err != nil {
			return nil, err
		}
		e.Source = "expense"
		if e.Amount < 0 {
			e.Type = "masuk"
			e.Amount = -e.Amount // make positive for display
		} else {
			e.Type = "keluar"
		}
		entries = append(entries, e)
	}

	// Sort all entries by created_at descending
	// Simple insertion sort since entries are already partially sorted
	for i := 1; i < len(entries); i++ {
		for j := i; j > 0 && entries[j].CreatedAt > entries[j-1].CreatedAt; j-- {
			entries[j], entries[j-1] = entries[j-1], entries[j]
		}
	}

	if entries == nil {
		entries = []BankTransactionEntry{}
	}
	return entries, nil
}

// ResetBankBalance resets a specific bank balance to zero by adding an adjustment expense
func (s *TransactionService) ResetBankBalance(bankName string, reason string) error {
	balances, err := s.GetBankBalances()
	if err != nil {
		return err
	}
	
	var currentBalance float64
	found := false
	for _, b := range balances.Balances {
		if b.BankName == bankName {
			currentBalance = b.Balance
			found = true
			break
		}
	}
	
	if !found || currentBalance == 0 {
		return nil // No need to reset
	}
	
	description := fmt.Sprintf("Reset Saldo (%s): %s", bankName, reason)
	
	expenseService := NewExpenseService()
	return expenseService.CreateExpense(description, currentBalance, bankName, "Adjustment", "")
}

// ResetAllBankBalances resets all active bank balances to zero
func (s *TransactionService) ResetAllBankBalances(reason string) error {
	balances, err := s.GetBankBalances()
	if err != nil {
		return err
	}
	
	// Start a transaction for bulk reset
	tx, err := database.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	
	for _, b := range balances.Balances {
		if b.Balance != 0 {
			description := fmt.Sprintf("Reset Saldo (%s): %s", b.BankName, reason)
			// Create expense directly in transaction to ensure all succeed or fail together
			_, err = tx.Exec(
				"INSERT INTO expenses (description, amount, payment_method, category, created_at) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)",
				description, b.Balance, b.BankName, "Adjustment",
			)
			if err != nil {
				return fmt.Errorf("failed to reset %s: %w", b.BankName, err)
			}
		}
	}
	
	return tx.Commit()
}

// AddBankBalance manually adds balance to a specific bank (used for Modal Kas)
func (s *TransactionService) AddBankBalance(bankName string, amount float64, notes string) error {
	if amount <= 0 {
		return fmt.Errorf("amount must be greater than zero")
	}
	
	expenseService := NewExpenseService()
	desc := "Setor Saldo"
	if notes != "" {
		desc = fmt.Sprintf("Setor Saldo: %s", notes)
	}
	
	// A negative expense acts as an inflow
	return expenseService.CreateExpense(desc, -amount, bankName, "Adjustment", "")
}

// TransferBalance moves money between two banks/payment methods
func (s *TransactionService) TransferBalance(fromBank string, toBank string, amount float64, notes string) error {
	if amount <= 0 {
		return fmt.Errorf("amount must be greater than zero")
	}
	if fromBank == toBank {
		return fmt.Errorf("cannot transfer to the same bank")
	}

	expenseService := NewExpenseService()

	// 1. Withdraw from the source bank (Positive Expense)
	descOut := fmt.Sprintf("Keluar: Pindah saldo ke %s", toBank)
	if notes != "" {
		descOut = fmt.Sprintf("Transfer ke %s: %s", toBank, notes)
	}
	err := expenseService.CreateExpense(descOut, amount, fromBank, "Transfer", "")
	if err != nil {
		return fmt.Errorf("failed to deduct source bank: %w", err)
	}

	// 2. Deposit to the destination bank (Negative Expense)
	descIn := fmt.Sprintf("Terima transfer dari %s: %s", fromBank, notes)
	if notes == "" {
		descIn = fmt.Sprintf("Terima transfer dari %s", fromBank)
	}
	err = expenseService.CreateExpense(descIn, -amount, toBank, "Transfer", "")
	if err != nil {
		return fmt.Errorf("failed to add to destination bank: %w", err)
	}

	return nil
}

// ================= Pending Orders =================

// SavePendingOrder saves an active cart as a pending online order
func (s *TransactionService) SavePendingOrder(customerName string, itemsJson string, taxRate float64, isTaxEnabled bool, notes string, orderType string) (int64, error) {
	taxEnabledInt := 0
	if isTaxEnabled {
		taxEnabledInt = 1
	}

	var id int64
	err := database.DB.QueryRow(`
		INSERT INTO pending_orders (customer_name, items_json, tax_rate, is_tax_enabled, notes, order_type) 
		VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
		customerName, itemsJson, taxRate, taxEnabledInt, notes, orderType).Scan(&id)
	
	if err != nil {
		return 0, fmt.Errorf("failed to save pending order: %w", err)
	}

	return id, nil
}

// GetPendingOrders retrieves all pending online orders
func (s *TransactionService) GetPendingOrders() ([]database.PendingOrder, error) {
	rows, err := database.DB.Query(`
		SELECT id, customer_name, items_json, tax_rate, is_tax_enabled, notes, created_at, order_type 
		FROM pending_orders 
		ORDER BY created_at DESC`)
	if err != nil {
		return nil, fmt.Errorf("failed to get pending orders: %w", err)
	}
	defer rows.Close()

	var orders []database.PendingOrder
	for rows.Next() {
		var o database.PendingOrder
		var isTaxEnabledInt int
		err := rows.Scan(&o.ID, &o.CustomerName, &o.ItemsJSON, &o.TaxRate, &isTaxEnabledInt, &o.Notes, &o.CreatedAt, &o.OrderType)
		if err != nil {
			return nil, err
		}
		o.IsTaxEnabled = isTaxEnabledInt == 1
		orders = append(orders, o)
	}
	
	if orders == nil {
		return []database.PendingOrder{}, nil
	}
	return orders, nil
}

// UpdatePendingOrderNotes updates the notes for a pending order
func (s *TransactionService) UpdatePendingOrderNotes(id int64, notes string) error {
	_, err := database.DB.Exec(`UPDATE pending_orders SET notes = $1 WHERE id = $2`, notes, id)
	return err
}

// DeletePendingOrder removes a pending order after checkout or cancellation
func (s *TransactionService) DeletePendingOrder(id int64) error {
	_, err := database.DB.Exec(`DELETE FROM pending_orders WHERE id = $1`, id)
	return err
}

// DeleteTransaction removes a completed transaction and restores product stock
func (s *TransactionService) DeleteTransaction(id int64) error {
	ctx := context.Background()
	tx, err := database.DB.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// 1. Get all items for this transaction to restore stock
	rows, err := tx.QueryContext(ctx, "SELECT product_id, quantity FROM transaction_items WHERE transaction_id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to get items for restoration: %w", err)
	}
	
	type RestorableItem struct {
		ProductID int64
		Quantity  int
	}
	var items []RestorableItem
	for rows.Next() {
		var item RestorableItem
		if err := rows.Scan(&item.ProductID, &item.Quantity); err != nil {
			rows.Close()
			return err
		}
		items = append(items, item)
	}
	rows.Close()

	// 2. Restore stock for each item
	for _, item := range items {
		_, err = tx.ExecContext(ctx, "UPDATE products SET stock = stock + $1 WHERE id = $2", item.Quantity, item.ProductID)
		if err != nil {
			return fmt.Errorf("failed to restore stock for product %d: %w", item.ProductID, err)
		}
	}

	// 3. Delete transaction items
	_, err = tx.ExecContext(ctx, "DELETE FROM transaction_items WHERE transaction_id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete transaction items: %w", err)
	}

	// 4. Delete transaction
	_, err = tx.ExecContext(ctx, "DELETE FROM transactions WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete transaction: %w", err)
	}

	return tx.Commit()
}
