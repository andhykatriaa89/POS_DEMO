package services

import (
	"database/sql"
	"fmt"
	"pos-desktop/database"
)

// RawMaterialService handles raw materials CRUD operations
type RawMaterialService struct{}

// NewRawMaterialService creates a new RawMaterialService
func NewRawMaterialService() *RawMaterialService {
	return &RawMaterialService{}
}

// GetAllRawMaterials returns all raw materials with linked product names
func (s *RawMaterialService) GetAllRawMaterials() ([]database.RawMaterial, error) {
	rows, err := database.DB.Query(`
		SELECT rm.id, rm.name, COALESCE(rm.sku, '') as sku, rm.price, rm.stock, rm.min_stock, rm.payment_method, 
		       rm.linked_product_id, COALESCE(p.name, '') as linked_product_name,
		       rm.created_at, rm.updated_at 
		FROM raw_materials rm
		LEFT JOIN products p ON rm.linked_product_id = p.id
		ORDER BY rm.name ASC`)
	if err != nil {
		return nil, fmt.Errorf("failed to query raw materials: %w", err)
	}
	defer rows.Close()

	var materials []database.RawMaterial
	for rows.Next() {
		var m database.RawMaterial
		var linkedID sql.NullInt64
		err := rows.Scan(&m.ID, &m.Name, &m.SKU, &m.Price, &m.Stock, &m.MinStock, &m.PaymentMethod,
			&linkedID, &m.LinkedProductName,
			&m.CreatedAt, &m.UpdatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan raw material: %w", err)
		}
		if linkedID.Valid {
			m.LinkedProductID = &linkedID.Int64
		}
		materials = append(materials, m)
	}

	if materials == nil {
		materials = []database.RawMaterial{}
	}

	return materials, nil
}

// GetRawMaterialByID returns a raw material by its ID
func (s *RawMaterialService) GetRawMaterialByID(id int64) (database.RawMaterial, error) {
	var m database.RawMaterial
	var linkedID sql.NullInt64
	err := database.DB.QueryRow(`
		SELECT rm.id, rm.name, COALESCE(rm.sku, '') as sku, rm.price, rm.stock, rm.min_stock, rm.payment_method,
		       rm.linked_product_id, COALESCE(p.name, '') as linked_product_name,
		       rm.created_at, rm.updated_at
		FROM raw_materials rm
		LEFT JOIN products p ON rm.linked_product_id = p.id
		WHERE rm.id = $1`, id).
		Scan(&m.ID, &m.Name, &m.SKU, &m.Price, &m.Stock, &m.MinStock, &m.PaymentMethod,
			&linkedID, &m.LinkedProductName,
			&m.CreatedAt, &m.UpdatedAt)
	if err != nil {
		return m, fmt.Errorf("failed to get raw material: %w", err)
	}
	if linkedID.Valid {
		m.LinkedProductID = &linkedID.Int64
	}
	return m, nil
}

// CreateRawMaterial creates a new raw material and optionally syncs stock to linked product
func (s *RawMaterialService) CreateRawMaterial(name, sku string, price float64, stock, minStock int, paymentMethod string, linkedProductID *int64) (database.RawMaterial, error) {
	var id int64
	err := database.DB.QueryRow(
		"INSERT INTO raw_materials (name, sku, price, stock, min_stock, payment_method, linked_product_id) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
		name, emptyToNull(sku), price, stock, minStock, paymentMethod, linkedProductID,
	).Scan(&id)
	
	if err != nil {
		return database.RawMaterial{}, fmt.Errorf("failed to create raw material: %w", err)
	}

	// If linked to a product, add the stock to the product as well
	if linkedProductID != nil && *linkedProductID > 0 && stock > 0 {
		_, err = database.DB.Exec("UPDATE products SET stock = stock + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", stock, *linkedProductID)
		if err != nil {
			fmt.Printf("Warning: failed to sync stock to linked product %d: %v\n", *linkedProductID, err)
		}
	}

	return s.GetRawMaterialByID(id)
}

// UpdateRawMaterial updates an existing raw material
func (s *RawMaterialService) UpdateRawMaterial(id int64, name, sku string, price float64, stock, minStock int, paymentMethod string, linkedProductID *int64) (database.RawMaterial, error) {
	// Get the old stock to calculate the delta for linked product sync
	var oldStock int
	var oldLinkedID sql.NullInt64
	_ = database.DB.QueryRow("SELECT stock, linked_product_id FROM raw_materials WHERE id = $1", id).Scan(&oldStock, &oldLinkedID)

	_, err := database.DB.Exec(
		"UPDATE raw_materials SET name = $1, sku = $2, price = $3, stock = $4, min_stock = $5, payment_method = $6, linked_product_id = $7, updated_at = CURRENT_TIMESTAMP WHERE id = $8",
		name, emptyToNull(sku), price, stock, minStock, paymentMethod, linkedProductID, id,
	)
	if err != nil {
		return database.RawMaterial{}, fmt.Errorf("failed to update raw material: %w", err)
	}

	// If linked product, sync the stock delta
	stockDelta := stock - oldStock
	if linkedProductID != nil && *linkedProductID > 0 && stockDelta > 0 {
		_, err = database.DB.Exec("UPDATE products SET stock = stock + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", stockDelta, *linkedProductID)
		if err != nil {
			fmt.Printf("Warning: failed to sync stock delta to linked product %d: %v\n", *linkedProductID, err)
		}
	}

	return s.GetRawMaterialByID(id)
}

// DeleteRawMaterial deletes a raw material by ID
func (s *RawMaterialService) DeleteRawMaterial(id int64) error {
	_, err := database.DB.Exec("DELETE FROM raw_materials WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete raw material: %w", err)
	}
	return nil
}
