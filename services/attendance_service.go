package services

import (
	"database/sql"
	"fmt"
	"pos-desktop/database"
	"strings"
	"time"
)

// AttendanceService handles employee attendance
type AttendanceService struct{}

// NewAttendanceService creates a new AttendanceService
func NewAttendanceService() *AttendanceService {
	return &AttendanceService{}
}

// ClockIn validates the PIN and records clock-in or clock-out
func (s *AttendanceService) ClockIn(staffID, pin string) error {
	staffID = strings.TrimSpace(staffID)
	pin = strings.TrimSpace(pin)

	if staffID == "" || pin == "" {
		return fmt.Errorf("staff ID and PIN are required")
	}

	// 1. Verify Employee
	var emp database.Employee
	err := database.DB.QueryRow(
		"SELECT id, name, role, avatar FROM employees WHERE staff_id = $1 AND pin = $2",
		staffID, pin,
	).Scan(&emp.ID, &emp.Name, &emp.Role, &emp.Avatar)
	
	if err == sql.ErrNoRows {
		return fmt.Errorf("invalid staff ID or PIN")
	} else if err != nil {
		return fmt.Errorf("failed to verify employee: %w", err)
	}

	loc, _ := time.LoadLocation("Asia/Jakarta")
	now := time.Now().In(loc)
	today := now.Format("2006-01-02")

	// 1b. Check Schedule and calculate late minutes
	var shiftName sql.NullString
	var shiftStartTime sql.NullString
	var isOff sql.NullInt32
	
	_ = database.DB.QueryRow(
		`SELECT sh.name, sh.start_time, sc.is_off 
		 FROM schedules sc
		 LEFT JOIN shifts sh ON sc.shift_id = sh.id
		 WHERE sc.employee_id = $1 AND sc.date = $2`,
		emp.ID, today,
	).Scan(&shiftName, &shiftStartTime, &isOff)

	if isOff.Valid && isOff.Int32 == 1 {
		return fmt.Errorf("anda dijadwalkan libur hari ini")
	}

	lateMinutes := 0
	if shiftStartTime.Valid && shiftStartTime.String != "" {
		tStr := fmt.Sprintf("%s %s:00", today, shiftStartTime.String)
		shiftTimeObj, _ := time.ParseInLocation("2006-01-02 15:04:05", tStr, loc)
		
		diff := now.Sub(shiftTimeObj)
		if diff.Minutes() > 15 {
			lateMinutes = int(diff.Minutes())
		}
	}

	sName := ""
	if shiftName.Valid {
		sName = shiftName.String
	}

	// 2. Check current attendance status for today
	var attID int64
	var clockOutTime sql.NullString
	err = database.DB.QueryRow(
		"SELECT id, clock_out_time FROM attendances WHERE employee_id = $1 AND clock_in_time::date = $2 ORDER BY id DESC LIMIT 1",
		emp.ID, today,
	).Scan(&attID, &clockOutTime)

	if err == sql.ErrNoRows {
		// Needs to Clock In
		_, err = database.DB.Exec(
			`INSERT INTO attendances 
			(employee_id, employee_name, staff_id, role, avatar, status, shift_name, late_minutes, clock_in_time) 
			VALUES ($1, $2, $3, $4, $5, 'working', $6, $7, $8)`,
			emp.ID, emp.Name, staffID, emp.Role, emp.Avatar, sName, lateMinutes, now,
		)
		if err != nil {
			return fmt.Errorf("failed to clock in: %w", err)
		}
		return nil
	} else if err != nil {
		return fmt.Errorf("failed to check attendance: %w", err)
	}

	// 3. If already clocked in, check if need to clock out
	if !clockOutTime.Valid || clockOutTime.String == "" {
		// Clock out
		_, err = database.DB.Exec(
			"UPDATE attendances SET clock_out_time = $1, status = 'completed' WHERE id = $2",
			now, attID,
		)
		if err != nil {
			return fmt.Errorf("failed to clock out: %w", err)
		}
		return nil
	}

	return fmt.Errorf("you have already completed your shift today")
}

// GetTodayAttendances returns all attendances for today
func (s *AttendanceService) GetTodayAttendances() ([]database.Attendance, error) {
	loc, _ := time.LoadLocation("Asia/Jakarta")
	return s.GetAttendancesByDate(time.Now().In(loc).Format("2006-01-02"))
}

// GetAttendancesByDate returns all attendances for a specific date
func (s *AttendanceService) GetAttendancesByDate(date string) ([]database.Attendance, error) {
	rows, err := database.DB.Query(
		`SELECT id, employee_id, employee_name, staff_id, role, avatar, COALESCE(shift_name, ''), clock_in_time, COALESCE(clock_out_time::text, ''), status, COALESCE(late_minutes, 0) 
		 FROM attendances WHERE clock_in_time::date = $1 ORDER BY clock_in_time ASC`,
		date,
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query attendances: %w", err)
	}
	defer rows.Close()

	var attendances []database.Attendance
	for rows.Next() {
		var a database.Attendance
		err := rows.Scan(
			&a.ID, &a.EmployeeID, &a.EmployeeName, &a.StaffID, &a.Role, 
			&a.Avatar, &a.ShiftName, &a.ClockInTime, &a.ClockOutTime, &a.Status, &a.LateMinutes,
		)
		if err != nil {
			return nil, fmt.Errorf("failed to scan attendance: %w", err)
		}
		attendances = append(attendances, a)
	}

	if attendances == nil {
		attendances = []database.Attendance{}
	}

	return attendances, nil
}

// DeleteAttendance removes an attendance record by ID
func (s *AttendanceService) DeleteAttendance(id int64) error {
	_, err := database.DB.Exec("DELETE FROM attendances WHERE id = $1", id)
	return err
}
