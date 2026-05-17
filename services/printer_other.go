//go:build !windows

package services

import "fmt"

// sendRawToPrinter is not supported on non-Windows platforms
func (p *PrinterService) sendRawToPrinter(printerName string, data []byte) error {
	return fmt.Errorf("printing is only supported on Windows desktop")
}

// getInstalledPrinters is not supported on non-Windows platforms
func getInstalledPrinters() ([]string, error) {
	return []string{}, nil
}
