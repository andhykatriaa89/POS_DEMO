package services

import (
	"fmt"
	"pos-desktop/database"
)

// LogService handles audit trail operations.
type LogService struct{}

// NewLogService creates a new LogService instance.
func NewLogService() *LogService {
	return &LogService{}
}

// CreateLog records a new system action.
func (s *LogService) CreateLog(employeeName, roleName, module, action string) error {
	_, err := database.DB.Exec(
		"INSERT INTO system_logs (employee_name, role_name, module, action) VALUES ($1, $2, $3, $4)",
		employeeName, roleName, module, action,
	)
	if err != nil {
		return fmt.Errorf("failed to create log: %w", err)
	}
	return nil
}

// GetLogs returns system logs for a given date range.
func (s *LogService) GetLogs(startDate, endDate string) ([]database.SystemLog, error) {
	rows, err := database.DB.Query(
		`SELECT id, employee_name, role_name, module, action, created_at 
		 FROM system_logs 
		 WHERE created_at >= $1 AND created_at <= $2 
		 ORDER BY created_at DESC`,
		startDate+" 00:00:00", endDate+" 23:59:59",
	)
	if err != nil {
		return nil, fmt.Errorf("failed to query logs: %w", err)
	}
	defer rows.Close()

	var logs []database.SystemLog
	for rows.Next() {
		var log database.SystemLog
		if err := rows.Scan(&log.ID, &log.EmployeeName, &log.RoleName, &log.Module, &log.Action, &log.CreatedAt); err != nil {
			return nil, fmt.Errorf("failed to scan log: %w", err)
		}
		logs = append(logs, log)
	}

	if logs == nil {
		logs = []database.SystemLog{}
	}

	return logs, nil
}

// DeleteLog removes a specific log by ID.
func (s *LogService) DeleteLog(id int64) error {
	_, err := database.DB.Exec("DELETE FROM system_logs WHERE id = $1", id)
	if err != nil {
		return fmt.Errorf("failed to delete log: %w", err)
	}
	return nil
}

// ClearLogs removes all logs from the database.
func (s *LogService) ClearLogs() error {
	_, err := database.DB.Exec("DELETE FROM system_logs")
	if err != nil {
		return fmt.Errorf("failed to clear logs: %w", err)
	}
	return nil
}
