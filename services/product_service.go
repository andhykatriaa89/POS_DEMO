package services

import (
	"fmt"
	"pos-desktop/database"
)

// ProductService handles product CRUD operations
type ProductService struct{}

// NewProductService creates a new ProductService
func NewProductService() *ProductService {
	return &ProductService{}
}

// GetAllProducts returns all products
func (s *ProductService) GetAllProducts() ([]database.Product, error) {
	rows, err := database.DB.Query("SELECT id, name, COALESCE(sku, '') as sku, price, stock, min_stock, category, image_url, created_at, updated_at FROM products ORDER BY name ASC")
	if err != nil {
		return nil, fmt.Errorf("failed to query products: %w", err)
	}
	defer rows.Close()

	var products []database.Product
	for rows.Next() {
		var p database.Product
		err := rows.Scan(&p.ID, &p.Name, &p.SKU, &p.Price, &p.Stock, &p.MinStock, &p.Category, &p.ImageURL, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan product: %w", err)
		}
		products = append(products, p)
	}

	if products == nil {
		products = []database.Product{}
	}

	return products, nil
}

// GetProductByID returns a product by its ID
func (s *ProductService) GetProductByID(id int64) (database.Product, error) {
	var p database.Product
	err := database.DB.QueryRow("SELECT id, name, COALESCE(sku, '') as sku, price, stock, min_stock, category, image_url, created_at, updated_at FROM products WHERE id = $1", id).
		Scan(&p.ID, &p.Name, &p.SKU, &p.Price, &p.Stock, &p.MinStock, &p.Category, &p.ImageURL, &p.CreatedAt, &p.UpdatedAt)
	if err != nil {
		return p, fmt.Errorf("failed to get product: %w", err)
	}
	return p, nil
}

// CreateProduct creates a new product
func (s *ProductService) CreateProduct(name, sku, category string, price float64, stock, minStock int, imageURL string) (database.Product, error) {
	if category == "" {
		category = "Produk Jadi"
	}
	
	var id int64
	err := database.DB.QueryRow(
		"INSERT INTO products (name, sku, price, stock, min_stock, category, image_url) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
		name, emptyToNull(sku), price, stock, minStock, category, imageURL,
	).Scan(&id)
	
	if err != nil {
		return database.Product{}, fmt.Errorf("failed to create product: %w", err)
	}

	return s.GetProductByID(id)
}

// UpdateProduct updates an existing product
func (s *ProductService) UpdateProduct(id int64, name, sku, category string, price float64, stock, minStock int, imageURL string) (database.Product, error) {
	if category == "" {
		category = "Produk Jadi"
	}
	_, err := database.DB.Exec(
		"UPDATE products SET name = $1, sku = $2, price = $3, stock = $4, min_stock = $5, category = $6, image_url = $7, updated_at = CURRENT_TIMESTAMP WHERE id = $8",
		name, emptyToNull(sku), price, stock, minStock, category, imageURL, id,
	)
	if err != nil {
		return database.Product{}, fmt.Errorf("failed to update product: %w", err)
	}

	return s.GetProductByID(id)
}

// DeleteProduct deletes a product by ID
func (s *ProductService) DeleteProduct(id int64) error {
	_, err := database.DB.Exec("DELETE FROM products WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete product: %w", err)
	}
	return nil
}

// SearchProducts searches products by name or SKU
func (s *ProductService) SearchProducts(query string) ([]database.Product, error) {
	searchQuery := "%" + query + "%"
	rows, err := database.DB.Query(
		"SELECT id, name, COALESCE(sku, '') as sku, price, stock, min_stock, category, image_url, created_at, updated_at FROM products WHERE name LIKE $1 OR sku LIKE $2 ORDER BY name ASC",
		searchQuery, searchQuery,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to search products: %w", err)
	}
	defer rows.Close()

	var products []database.Product
	for rows.Next() {
		var p database.Product
		err := rows.Scan(&p.ID, &p.Name, &p.SKU, &p.Price, &p.Stock, &p.MinStock, &p.Category, &p.ImageURL, &p.CreatedAt, &p.UpdatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan product: %w", err)
		}
		products = append(products, p)
	}

	if products == nil {
		products = []database.Product{}
	}

	return products, nil
}
