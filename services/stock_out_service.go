package services

import (
	"database/sql"
	"fmt"
	"pos-desktop/database"
)

// StockOutService handles stock removal operations without checkout
type StockOutService struct{}

// NewStockOutService creates a new StockOutService
func NewStockOutService() *StockOutService {
	return &StockOutService{}
}

// CreateStockOut removes stock from a product or raw material, syncs linked products, and records an expense
func (s *StockOutService) CreateStockOut(itemType string, itemID int64, quantity int, reason, notes string) error {
	if quantity <= 0 {
		return fmt.Errorf("jumlah harus lebih dari 0")
	}
	if reason == "" {
		reason = "Lainnya"
	}

	// Get the item name, stock, price, and linked product info
	var itemName string
	var currentStock int
	var itemPrice float64
	var linkedProductID sql.NullInt64

	if itemType == "product" {
		err := database.DB.QueryRow("SELECT name, stock, COALESCE(price, 0) FROM products WHERE id = $1", itemID).Scan(&itemName, &currentStock, &itemPrice)
		if err != nil {
			return fmt.Errorf("produk tidak ditemukan: %w", err)
		}
	} else if itemType == "raw_material" {
		err := database.DB.QueryRow("SELECT name, stock, COALESCE(price, 0), linked_product_id FROM raw_materials WHERE id = $1", itemID).Scan(&itemName, &currentStock, &itemPrice, &linkedProductID)
		if err != nil {
			return fmt.Errorf("bahan baku tidak ditemukan: %w", err)
		}
	} else {
		return fmt.Errorf("tipe item tidak valid: %s", itemType)
	}

	if currentStock < quantity {
		return fmt.Errorf("stok tidak cukup. Stok saat ini: %d, diminta: %d", currentStock, quantity)
	}

	// Begin transaction
	tx, err := database.DB.Begin()
	if err != nil {
		return fmt.Errorf("failed to begin transaction: %w", err)
	}
	defer tx.Rollback()

	// 1. Reduce stock of the item itself
	if itemType == "product" {
		_, err = tx.Exec("UPDATE products SET stock = stock - $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", quantity, itemID)
	} else {
		_, err = tx.Exec("UPDATE raw_materials SET stock = stock - $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", quantity, itemID)
	}
	if err != nil {
		return fmt.Errorf("gagal mengurangi stok: %w", err)
	}

	// 2. If raw_material has a linked product, also reduce the linked product's stock
	if itemType == "raw_material" && linkedProductID.Valid && linkedProductID.Int64 > 0 {
		_, err = tx.Exec("UPDATE products SET stock = stock - $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", quantity, linkedProductID.Int64)
		if err != nil {
			fmt.Printf("Warning: gagal mengurangi stok produk terkait %d: %v\n", linkedProductID.Int64, err)
		}
	}

	// 3. Record the stock out
	_, err = tx.Exec(
		"INSERT INTO stock_outs (item_type, item_id, item_name, quantity, reason, notes) VALUES ($1, $2, $3, $4, $5, $6)",
		itemType, itemID, itemName, quantity, reason, notes,
	)
	if err != nil {
		return fmt.Errorf("gagal mencatat pengeluaran stok: %w", err)
	}

	// 4. Record an expense entry so it appears in Pengeluaran (always log, but Rp 0 if disabled)
	settingsService := NewSettingsService()
	expenseEnabled, _ := settingsService.GetSetting("stock_out_expense_enabled")

	expenseAmount := itemPrice * float64(quantity)
	if expenseEnabled == "false" {
		expenseAmount = 0
	}

	expenseDesc := fmt.Sprintf("Stok Keluar: %s (%dx) - %s", itemName, quantity, reason)
	if notes != "" {
		expenseDesc += " | " + notes
	}
	_, err = tx.Exec(
		"INSERT INTO expenses (description, amount, payment_method, category, created_at) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)",
		expenseDesc, expenseAmount, "Stok Keluar", "Stok Keluar",
	)
	if err != nil {
		fmt.Printf("Warning: gagal mencatat expense untuk stok keluar: %v\n", err)
	}

	return tx.Commit()
}

// GetStockOuts returns stock out records within a date range
func (s *StockOutService) GetStockOuts(startDate, endDate string) ([]database.StockOut, error) {
	rows, err := database.DB.Query(
		"SELECT id, item_type, item_id, item_name, quantity, reason, COALESCE(notes, '') as notes, created_at FROM stock_outs WHERE created_at >= $1 AND created_at <= $2 ORDER BY created_at DESC",
		startDate+" 00:00:00", endDate+" 23:59:59",
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query stock outs: %w", err)
	}
	defer rows.Close()

	var records []database.StockOut
	for rows.Next() {
		var r database.StockOut
		err := rows.Scan(&r.ID, &r.ItemType, &r.ItemID, &r.ItemName, &r.Quantity, &r.Reason, &r.Notes, &r.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan stock out: %w", err)
		}
		records = append(records, r)
	}

	if records == nil {
		records = []database.StockOut{}
	}

	return records, nil
}

// DeleteStockOut deletes a stock out record (does NOT restore stock)
func (s *StockOutService) DeleteStockOut(id int64) error {
	_, err := database.DB.Exec("DELETE FROM stock_outs WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete stock out record: %w", err)
	}
	return nil
}
