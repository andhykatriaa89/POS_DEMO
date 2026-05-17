package services

import (
	"fmt"
	"pos-desktop/database"
)

type SalaryService struct{}

func NewSalaryService() *SalaryService {
	return &SalaryService{}
}

func (s *SalaryService) CreateSalary(employeeName string, amount float64, notes string, paidDate string, paymentMethod string) error {
	expenseDesc := employeeName
	if notes != "" {
		expenseDesc = notes + " " + employeeName
	}

	// Create Expense atomically
	var expenseID int64
	err := database.DB.QueryRow(
		"INSERT INTO expenses (description, amount, payment_method, category, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id",
		expenseDesc, amount, paymentMethod, "Gaji Karyawan", paidDate+" 12:00:00",
	).Scan(&expenseID)
	if err != nil {
		return fmt.Errorf("failed to create expense for salary: %w", err)
	}

	_, err = database.DB.Exec(
		"INSERT INTO salaries (employee_name, expense_id, amount, notes, paid_date, payment_method) VALUES ($1, $2, $3, $4, $5, $6)",
		employeeName, expenseID, amount, notes, paidDate, paymentMethod,
	)
	if err != nil {
		return fmt.Errorf("failed to record salary: %w", err)
	}
	return nil
}

func (s *SalaryService) GetSalaries(startDate, endDate string) ([]database.Salary, error) {
	rows, err := database.DB.Query(
		`SELECT s.id, COALESCE(s.employee_id, 0), COALESCE(NULLIF(s.employee_name, ''), e.name, '') as employee_name, s.amount, s.notes, s.paid_date, s.payment_method, s.created_at 
		 FROM salaries s 
		 LEFT JOIN employees e ON s.employee_id = e.id 
		 WHERE s.paid_date BETWEEN $1 AND $2 
		 ORDER BY s.paid_date DESC`,
		startDate, endDate,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query salaries: %w", err)
	}
	defer rows.Close()

	var salaries []database.Salary
	for rows.Next() {
		var sal database.Salary
		err := rows.Scan(&sal.ID, &sal.EmployeeID, &sal.EmployeeName, &sal.Amount, &sal.Notes, &sal.PaidDate, &sal.PaymentMethod, &sal.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan salary: %w", err)
		}
		salaries = append(salaries, sal)
	}
	
	if salaries == nil {
		salaries = []database.Salary{}
	}
	return salaries, nil
}

func (s *SalaryService) DeleteSalary(id int64) error {
	var expenseID *int64
	err := database.DB.QueryRow("SELECT expense_id FROM salaries WHERE id = $1", id).Scan(&expenseID)
	
	// Delete salary
	_, err = database.DB.Exec("DELETE FROM salaries WHERE id = $1", id)
	if err != nil {
		return err
	}

	// Delete linked expense if exists
	if expenseID != nil {
		_, _ = database.DB.Exec("DELETE FROM expenses WHERE id = $1", *expenseID)
	}
	
	return nil
}
