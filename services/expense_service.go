package services

import (
	"fmt"
	"pos-desktop/database"
)

// ExpenseService handles expense operations
type ExpenseService struct{}

// NewExpenseService creates a new ExpenseService
func NewExpenseService() *ExpenseService {
	return &ExpenseService{}
}

// GetExpensesByDateRange returns expenses within a date range
func (s *ExpenseService) GetExpensesByDateRange(startDate, endDate string) ([]database.Expense, error) {
	rows, err := database.DB.Query(
		"SELECT id, description, category, amount, payment_method, created_at FROM expenses WHERE created_at >= $1 AND created_at <= $2 AND category NOT IN ('Transfer', 'Adjustment') ORDER BY created_at DESC",
		startDate+" 00:00:00", endDate+" 23:59:59",
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query expenses: %w", err)
	}
	defer rows.Close()

	var expenses []database.Expense
	for rows.Next() {
		var e database.Expense
		err := rows.Scan(&e.ID, &e.Description, &e.Category, &e.Amount, &e.PaymentMethod, &e.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan expense: %w", err)
		}
		expenses = append(expenses, e)
	}

	if expenses == nil {
		expenses = []database.Expense{}
	}

	return expenses, nil
}

// CreateExpense creates a new expense with category
func (s *ExpenseService) CreateExpense(description string, amount float64, paymentMethod string, category string, createdAt string) error {
	if paymentMethod == "" {
		paymentMethod = "BCA"
	}
	if category == "" {
		category = "Biaya Operasional"
	}
	
	var err error
	if createdAt != "" {
		// Ensure time is appended if only date is provided
		if len(createdAt) == 10 {
			createdAt += " 12:00:00"
		}
		_, err = database.DB.Exec(
			"INSERT INTO expenses (description, category, amount, payment_method, created_at) VALUES ($1, $2, $3, $4, $5)",
			description, category, amount, paymentMethod, createdAt,
		)
	} else {
		_, err = database.DB.Exec(
			"INSERT INTO expenses (description, category, amount, payment_method) VALUES ($1, $2, $3, $4)",
			description, category, amount, paymentMethod,
		)
	}
	
	if err != nil {
		return fmt.Errorf("failed to create expense: %w", err)
	}
	return nil
}

// DeleteExpense deletes an expense
func (s *ExpenseService) DeleteExpense(id int64) error {
	_, err := database.DB.Exec("DELETE FROM expenses WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete expense: %w", err)
	}
	return nil
}

// UpdateExpensePaymentMethod updates the payment method of an existing expense
func (s *ExpenseService) UpdateExpensePaymentMethod(id int64, paymentMethod string) error {
	_, err := database.DB.Exec(
		"UPDATE expenses SET payment_method = $1 WHERE id = $2",
		paymentMethod, id,
	)
	if err != nil {
		return fmt.Errorf("failed to update expense payment method: %w", err)
	}
	return nil
}
