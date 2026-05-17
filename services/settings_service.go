package services

import (
	"fmt"
	"pos-desktop/database"
)

type SettingsService struct{}

func NewSettingsService() *SettingsService {
	return &SettingsService{}
}

func (s *SettingsService) GetSetting(key string) (string, error) {
	var value string
	err := database.DB.QueryRow("SELECT value FROM settings WHERE key = $1", key).Scan(&value)
	if err != nil {
		return "", fmt.Errorf("failed to get setting %s: %w", key, err)
	}
	return value, nil
}

func (s *SettingsService) GetAllSettings() (map[string]string, error) {
	rows, err := database.DB.Query("SELECT key, value FROM settings")
	if err != nil {
		return nil, fmt.Errorf("failed to get all settings: %w", err)
	}
	defer rows.Close()

	settings := make(map[string]string)
	for rows.Next() {
		var key, value string
		if err := rows.Scan(&key, &value); err != nil {
			return nil, err
		}
		settings[key] = value
	}
	return settings, nil
}

func (s *SettingsService) UpdateSetting(key, value string) error {
	_, err := database.DB.Exec(`
		INSERT INTO settings (key, value) 
		VALUES ($1, $2) 
		ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, 
		key, value)
	if err != nil {
		return fmt.Errorf("failed to update setting %s: %w", key, err)
	}
	return nil
}

func (s *SettingsService) GetTaxRate() (float64, error) {
	var rate float64
	err := database.DB.QueryRow("SELECT CAST(value AS NUMERIC) FROM settings WHERE key = 'tax_rate'").Scan(&rate)
	if err != nil {
		return 10.0, nil // Default fallback
	}
	return rate, nil
}
