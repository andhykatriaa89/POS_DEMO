package services

import (
	"database/sql"
	"fmt"
	"pos-desktop/database"
	"strings"
	"time"
)

// StaffService handles employee, shift, and schedule management
type StaffService struct{}

// NewStaffService creates a new StaffService
func NewStaffService() *StaffService {
	return &StaffService{}
}

// ============================================================
// Login
// ============================================================

// LoginByPassword verifies staff password and returns the employee
func (s *StaffService) LoginByPassword(staffID, password string) (database.Employee, error) {
	staffID = strings.TrimSpace(staffID)
	password = strings.TrimSpace(password)

	if staffID == "" || password == "" {
		return database.Employee{}, fmt.Errorf("Staff ID dan Password wajib diisi")
	}

	var emp database.Employee
	var permsStr sql.NullString
	err := database.DB.QueryRow(
		`SELECT e.id, e.staff_id, e.name, e.role, e.role_id, e.avatar, e.created_at, r.permissions 
		 FROM employees e 
		 LEFT JOIN roles r ON e.role_id = r.id 
		 WHERE e.staff_id = $1 AND e.password = $2`,
		staffID, password,
	).Scan(&emp.ID, &emp.StaffID, &emp.Name, &emp.Role, &emp.RoleID, &emp.Avatar, &emp.CreatedAt, &permsStr)

	if err == sql.ErrNoRows {
		return database.Employee{}, fmt.Errorf("Staff ID tidak ditemukan atau password salah")
	} else if err != nil {
		return database.Employee{}, fmt.Errorf("Gagal memverifikasi login: %w", err)
	}

	if permsStr.Valid {
		emp.Permissions = strings.Split(permsStr.String, ",")
	} else {
		emp.Permissions = []string{}
	}
	return emp, nil
}

// LoginByPin verifies staff PIN and returns the employee (without PIN)
func (s *StaffService) LoginByPin(staffID, pin string) (database.Employee, error) {
	staffID = strings.TrimSpace(staffID)
	pin = strings.TrimSpace(pin)

	if staffID == "" || pin == "" {
		return database.Employee{}, fmt.Errorf("Staff ID dan PIN wajib diisi")
	}

	var emp database.Employee
	var permsStr sql.NullString
	err := database.DB.QueryRow(
		`SELECT e.id, e.staff_id, e.name, e.role, e.role_id, e.avatar, e.created_at, r.permissions 
		 FROM employees e 
		 LEFT JOIN roles r ON e.role_id = r.id 
		 WHERE e.staff_id = $1 AND e.pin = $2`,
		staffID, pin,
	).Scan(&emp.ID, &emp.StaffID, &emp.Name, &emp.Role, &emp.RoleID, &emp.Avatar, &emp.CreatedAt, &permsStr)

	if err == sql.ErrNoRows {
		return database.Employee{}, fmt.Errorf("Staff ID tidak ditemukan atau PIN salah")
	} else if err != nil {
		return database.Employee{}, fmt.Errorf("Gagal memverifikasi login: %w", err)
	}

	if permsStr.Valid {
		emp.Permissions = strings.Split(permsStr.String, ",")
	} else {
		emp.Permissions = []string{}
	}
	return emp, nil
}

// ============================================================
// Employee CRUD
// ============================================================

// GetAllEmployees returns all employees (without PIN/Password for display)
func (s *StaffService) GetAllEmployees() ([]database.Employee, error) {
	rows, err := database.DB.Query("SELECT id, staff_id, name, role, avatar, created_at FROM employees WHERE role_id != 99 ORDER BY name ASC")
	if err != nil {
		return nil, fmt.Errorf("failed to query employees: %w", err)
	}
	defer rows.Close()

	var employees []database.Employee
	for rows.Next() {
		var e database.Employee
		err := rows.Scan(&e.ID, &e.StaffID, &e.Name, &e.Role, &e.Avatar, &e.CreatedAt)
		if err != nil {
			return nil, fmt.Errorf("failed to scan employee: %w", err)
		}
		employees = append(employees, e)
	}

	if employees == nil {
		employees = []database.Employee{}
	}

	return employees, nil
}

// GetAllEmployeesWithPIN returns all employees (with PIN and Password for admin management)
func (s *StaffService) GetAllEmployeesWithPIN() ([]database.EmployeePublic, error) {
	rows, err := database.DB.Query(
		`SELECT e.id, e.staff_id, e.name, e.role, e.role_id, e.pin, e.password, e.avatar, e.created_at, r.permissions 
		 FROM employees e 
		 LEFT JOIN roles r ON e.role_id = r.id 
		 WHERE e.role_id != 99
		 ORDER BY e.name ASC`,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query employees: %w", err)
	}
	defer rows.Close()

	var employees []database.EmployeePublic
	for rows.Next() {
		var e database.EmployeePublic
		var permsStr sql.NullString
		err := rows.Scan(&e.ID, &e.StaffID, &e.Name, &e.Role, &e.RoleID, &e.PIN, &e.Password, &e.Avatar, &e.CreatedAt, &permsStr)
		if err != nil {
			return nil, fmt.Errorf("failed to scan employee: %w", err)
		}
		if permsStr.Valid {
			e.Permissions = strings.Split(permsStr.String, ",")
		} else {
			e.Permissions = []string{}
		}
		employees = append(employees, e)
	}

	if employees == nil {
		employees = []database.EmployeePublic{}
	}

	return employees, nil
}

// CreateEmployee creates a new employee
func (s *StaffService) CreateEmployee(name, staffID, role string, roleID int64, pin, password, avatar string) (database.Employee, error) {
	name = strings.TrimSpace(name)
	staffID = strings.TrimSpace(staffID)
	pin = strings.TrimSpace(pin)
	password = strings.TrimSpace(password)

	if name == "" || staffID == "" || pin == "" || password == "" {
		return database.Employee{}, fmt.Errorf("name, staff ID, PIN, and Password are required")
	}

	if len(pin) != 4 {
		return database.Employee{}, fmt.Errorf("PIN must be exactly 4 digits")
	}

	var id int64
	err := database.DB.QueryRow(
		"INSERT INTO employees (staff_id, name, role, role_id, pin, password, avatar) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
		staffID, name, role, roleID, pin, password, avatar,
	).Scan(&id)
	
	if err != nil {
		return database.Employee{}, fmt.Errorf("failed to create employee (Staff ID mungkin sudah dipakai): %w", err)
	}

	return s.getEmployeeWithPerms(id)
}

// UpdateEmployee updates an existing employee
func (s *StaffService) UpdateEmployee(id int64, name, staffID, role string, roleID int64, pin, password, avatar string) (database.Employee, error) {
	name = strings.TrimSpace(name)
	staffID = strings.TrimSpace(staffID)
	pin = strings.TrimSpace(pin)
	password = strings.TrimSpace(password)

	if name == "" || staffID == "" || pin == "" || password == "" {
		return database.Employee{}, fmt.Errorf("name, staff ID, PIN, and Password are required")
	}

	if len(pin) != 4 {
		return database.Employee{}, fmt.Errorf("PIN must be exactly 4 digits")
	}

	_, err := database.DB.Exec(
		"UPDATE employees SET name = $1, staff_id = $2, role = $3, role_id = $4, pin = $5, password = $6, avatar = $7 WHERE id = $8",
		name, staffID, role, roleID, pin, password, avatar, id,
	)
	if err != nil {
		return database.Employee{}, fmt.Errorf("failed to update employee: %w", err)
	}

	return s.getEmployeeWithPerms(id)
}

func (s *StaffService) getEmployeeWithPerms(id int64) (database.Employee, error) {
	var emp database.Employee
	var permsStr sql.NullString
	err := database.DB.QueryRow(
		`SELECT e.id, e.staff_id, e.name, e.role, e.role_id, e.avatar, e.created_at, r.permissions 
		 FROM employees e 
		 LEFT JOIN roles r ON e.role_id = r.id 
		 WHERE e.id = $1`, id,
	).Scan(&emp.ID, &emp.StaffID, &emp.Name, &emp.Role, &emp.RoleID, &emp.Avatar, &emp.CreatedAt, &permsStr)
	
	if err != nil {
		return emp, err
	}
	if permsStr.Valid {
		emp.Permissions = strings.Split(permsStr.String, ",")
	}
	return emp, nil
}

// DeleteEmployee deletes an employee by ID
func (s *StaffService) DeleteEmployee(id int64) error {
	_, err := database.DB.Exec("DELETE FROM employees WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete employee: %w", err)
	}
	return nil
}

// ============================================================
// Shift CRUD
// ============================================================

// GetAllShifts returns all shifts
func (s *StaffService) GetAllShifts() ([]database.Shift, error) {
	rows, err := database.DB.Query("SELECT id, name, start_time, end_time FROM shifts ORDER BY start_time ASC")
	if err != nil {
		return nil, fmt.Errorf("failed to query shifts: %w", err)
	}
	defer rows.Close()

	var shifts []database.Shift
	for rows.Next() {
		var sh database.Shift
		err := rows.Scan(&sh.ID, &sh.Name, &sh.StartTime, &sh.EndTime)
		if err != nil {
			return nil, fmt.Errorf("failed to scan shift: %w", err)
		}
		shifts = append(shifts, sh)
	}

	if shifts == nil {
		shifts = []database.Shift{}
	}

	return shifts, nil
}

// CreateShift creates a new shift
func (s *StaffService) CreateShift(name, startTime, endTime string) (database.Shift, error) {
	var id int64
	err := database.DB.QueryRow(
		"INSERT INTO shifts (name, start_time, end_time) VALUES ($1, $2, $3) RETURNING id",
		name, startTime, endTime,
	).Scan(&id)
	
	if err != nil {
		return database.Shift{}, fmt.Errorf("failed to create shift: %w", err)
	}

	return database.Shift{ID: id, Name: name, StartTime: startTime, EndTime: endTime}, nil
}

// UpdateShift updates an existing shift
func (s *StaffService) UpdateShift(id int64, name, startTime, endTime string) (database.Shift, error) {
	_, err := database.DB.Exec(
		"UPDATE shifts SET name = $1, start_time = $2, end_time = $3 WHERE id = $4",
		name, startTime, endTime, id,
	)
	if err != nil {
		return database.Shift{}, fmt.Errorf("failed to update shift: %w", err)
	}
	return database.Shift{ID: id, Name: name, StartTime: startTime, EndTime: endTime}, nil
}

// DeleteShift deletes a shift
func (s *StaffService) DeleteShift(id int64) error {
	_, err := database.DB.Exec("DELETE FROM shifts WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete shift: %w", err)
	}
	return nil
}

// ============================================================
// Schedule CRUD
// ============================================================

// SetSchedule upserts a schedule for an employee on a date
func (s *StaffService) SetSchedule(employeeID int64, shiftID int64, date string, isOff bool) error {
	// Delete existing schedule for this employee on this date
	_, _ = database.DB.Exec("DELETE FROM schedules WHERE employee_id = $1 AND date = $2", employeeID, date)

	isOffInt := 0
	if isOff {
		isOffInt = 1
	}

	var shiftIDPtr *int64
	if !isOff && shiftID > 0 {
		shiftIDPtr = &shiftID
	}

	_, err := database.DB.Exec(
		"INSERT INTO schedules (employee_id, shift_id, date, is_off) VALUES ($1, $2, $3, $4)",
		employeeID, shiftIDPtr, date, isOffInt,
	)
	if err != nil {
		return fmt.Errorf("failed to set schedule: %w", err)
	}

	return nil
}

// GetSchedulesByDate returns all schedules for a specific date (with employee names and shift names)
func (s *StaffService) GetSchedulesByDate(date string) ([]database.Schedule, error) {
	rows, err := database.DB.Query(
		`SELECT sc.id, sc.employee_id, e.name, COALESCE(sc.shift_id, 0), COALESCE(sh.name, ''), sc.date, sc.is_off
		 FROM schedules sc
		 JOIN employees e ON sc.employee_id = e.id
		 LEFT JOIN shifts sh ON sc.shift_id = sh.id
		 WHERE sc.date = $1
		 ORDER BY e.name ASC`,
		date,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query schedules: %w", err)
	}
	defer rows.Close()

	var schedules []database.Schedule
	for rows.Next() {
		var sc database.Schedule
		err := rows.Scan(&sc.ID, &sc.EmployeeID, &sc.EmployeeName, &sc.ShiftID, &sc.ShiftName, &sc.Date, &sc.IsOff)
		if err != nil {
			return nil, fmt.Errorf("failed to scan schedule: %w", err)
		}
		schedules = append(schedules, sc)
	}

	if schedules == nil {
		schedules = []database.Schedule{}
	}

	return schedules, nil
}

// GenerateRandomOffDays automatically assigns random off days for all employees
func (s *StaffService) GenerateRandomOffDays(month int, year int, daysPerMonth int) error {
	employees, err := s.GetAllEmployees()
	if err != nil {
		return err
	}

	daysInMonth := time.Date(year, time.Month(month+1), 0, 0, 0, 0, 0, time.UTC).Day()
	
	// Create transaction
	tx, err := database.DB.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// Build query
	stmt, err := tx.Prepare("INSERT INTO schedules (employee_id, date, is_off) VALUES ($1, $2, 1) ON CONFLICT (employee_id, date) DO UPDATE SET is_off = 1, shift_id = NULL")
	if err != nil {
		return err
	}
	defer stmt.Close()

	for _, emp := range employees {
		// Very simple pseudo-random generation logic
		// In real world we would use actual RNG, but relying on employee ID + iteration is simple and sufficient for demo
		offset := int(emp.ID) * 7
		
		for i := 0; i < daysPerMonth; i++ {
			day := ((offset + (i * 13)) % daysInMonth) + 1
			dateStr := fmt.Sprintf("%04d-%02d-%02d", year, month, day)
			
			_, err = stmt.Exec(emp.ID, dateStr)
			if err != nil {
				return err
			}
		}
	}

	return tx.Commit()
}
