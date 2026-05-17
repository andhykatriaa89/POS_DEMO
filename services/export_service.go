package services

import (
	"context"
	"fmt"
	"os"
	"path/filepath"
	"pos-desktop/database"
	"time"

	"github.com/xuri/excelize/v2"
	"google.golang.org/api/option"
	"google.golang.org/api/sheets/v4"
)

// ExportService handles exporting data to Google Sheets
type ExportService struct{}

// NewExportService creates a new ExportService
func NewExportService() *ExportService {
	return &ExportService{}
}

// getCredentialsPath returns the path to the Google credentials file
func getCredentialsPath() string {
	exe, err := os.Executable()
	if err != nil {
		return "credentials.json"
	}
	return filepath.Join(filepath.Dir(exe), "credentials.json")
}

// ExportDailyRecap exports the daily recap to Google Sheets
func (s *ExportService) ExportDailyRecap(date string, spreadsheetID string) (string, error) {
	if spreadsheetID == "" {
		return "", fmt.Errorf("spreadsheet ID is required. Please configure it in the settings")
	}

	credPath := getCredentialsPath()
	if _, err := os.Stat(credPath); os.IsNotExist(err) {
		return "", fmt.Errorf("credentials.json not found. Please place it next to the application executable")
	}

	ctx := context.Background()
	srv, err := sheets.NewService(ctx, option.WithCredentialsFile(credPath))
	if err != nil {
		return "", fmt.Errorf("failed to create Sheets service: %w", err)
	}

	// Get daily summary data
	txService := NewTransactionService()
	summary, err := txService.GetReportSummary(date, date)
	if err != nil {
		return "", fmt.Errorf("failed to get report summary: %w", err)
	}

	// Prepare sheet name based on date
	sheetName := "Recap_" + date

	// Try to add a new sheet
	addSheetReq := &sheets.BatchUpdateSpreadsheetRequest{
		Requests: []*sheets.Request{
			{
				AddSheet: &sheets.AddSheetRequest{
					Properties: &sheets.SheetProperties{
						Title: sheetName,
					},
				},
			},
		},
	}
	_, _ = srv.Spreadsheets.BatchUpdate(spreadsheetID, addSheetReq).Do()

	// Clear existing data in the sheet
	clearRange := sheetName + "!A:Z"
	_, _ = srv.Spreadsheets.Values.Clear(spreadsheetID, clearRange, &sheets.ClearValuesRequest{}).Do()

	// Build the data rows
	var values [][]interface{}

	// Header section
	values = append(values, []interface{}{"DAILY RECAP - " + date})
	values = append(values, []interface{}{""})
	values = append(values, []interface{}{"SUMMARY"})
	values = append(values, []interface{}{"Total Transactions:", summary.TotalTransactions})
	values = append(values, []interface{}{"Total Revenue:", fmt.Sprintf("Rp %.0f", summary.TotalRevenue)})
	values = append(values, []interface{}{""})

	// Transactions section
	values = append(values, []interface{}{"TRANSACTIONS"})
	values = append(values, []interface{}{"ID", "Time", "Total Amount", "Items"})

	for _, tx := range summary.Transactions {
		var itemNames []string
		for _, item := range tx.Items {
			itemNames = append(itemNames, fmt.Sprintf("%s x%d", item.ProductName, item.Quantity))
		}
		values = append(values, []interface{}{
			tx.Transaction.ID,
			tx.Transaction.CreatedAt,
			fmt.Sprintf("Rp %.0f", tx.Transaction.TotalAmount),
			fmt.Sprintf("%v", itemNames),
		})
	}

	values = append(values, []interface{}{""})

	// Attendance section
	values = append(values, []interface{}{"ATTENDANCE"})
	values = append(values, []interface{}{"Employee ID", "Name", "Clock In Time", "Clock Out Time", "Status"})

	for _, att := range summary.Attendances {
		values = append(values, []interface{}{
			att.StaffID,
			att.EmployeeName,
			att.ClockInTime,
			att.ClockOutTime,
			att.Status,
		})
	}

	if len(summary.Attendances) == 0 {
		values = append(values, []interface{}{"No attendance records"})
	}

	// Write to sheet
	writeRange := sheetName + "!A1"
	vr := &sheets.ValueRange{
		Values: values,
	}

	_, err = srv.Spreadsheets.Values.Update(spreadsheetID, writeRange, vr).
		ValueInputOption("USER_ENTERED").
		Do()
	if err != nil {
		return "", fmt.Errorf("failed to write to Google Sheets: %w", err)
	}

	sheetURL := fmt.Sprintf("https://docs.google.com/spreadsheets/d/%s", spreadsheetID)
	return sheetURL, nil
}

// GetTodayRecap returns a summary of today's operations (used for reports page)
func (s *ExportService) GetTodayRecap() (database.DailySummary, error) {
	txService := NewTransactionService()
	today := time.Now().Format("2006-01-02")
	return txService.GetReportSummary(today, today)
}

// ExportToExcel generates a professional Excel file and returns its path
func (s *ExportService) ExportToExcel(startDate, endDate string) (string, error) {
	summary, err := NewTransactionService().GetReportSummary(startDate, endDate)
	if err != nil {
		return "", fmt.Errorf("failed to get summary: %w", err)
	}

	f := excelize.NewFile()
	defer func() {
		if err := f.Close(); err != nil {
		}
	}()

	// 1. Setup Styles
	titleStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Size: 20, Color: "0F172A"},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	sectionHeaderStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Size: 14, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"1E293B"}, Pattern: 1}, // Slate-800
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center"},
	})
	tableHeaderStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"0284C7"}, Pattern: 1}, // brand-600 (sky-600)
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "000000", Style: 1},
			{Type: "bottom", Color: "000000", Style: 1},
			{Type: "left", Color: "000000", Style: 1},
			{Type: "right", Color: "000000", Style: 1},
		},
	})
	cellStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1},
			{Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1},
			{Type: "right", Color: "E2E8F0", Style: 1},
		},
	})
	currencyStyle, _ := f.NewStyle(&excelize.Style{
		NumFmt:    43, // Accounting format
		Alignment: &excelize.Alignment{Horizontal: "right", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1},
			{Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1},
			{Type: "right", Color: "E2E8F0", Style: 1},
		},
	})
	boldCurrencyStyle, _ := f.NewStyle(&excelize.Style{
		NumFmt:    43,
		Font:      &excelize.Font{Bold: true},
		Alignment: &excelize.Alignment{Horizontal: "right", Vertical: "center"},
	})

	mainSheet := "Laporan Keuangan"
	f.SetSheetName("Sheet1", mainSheet)

	// ============================================================
	// SHEET 1: LAPORAN KEUANGAN
	// ============================================================
	f.SetColWidth(mainSheet, "A", "A", 25)
	f.SetColWidth(mainSheet, "B", "B", 15)
	f.SetColWidth(mainSheet, "C", "C", 25)
	f.SetColWidth(mainSheet, "D", "D", 22)

	currentRow := 1
	// --- TITLE ---
	f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), "LAPORAN KEUANGAN PK POS")
	f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow))
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), titleStyle)
	f.SetRowHeight(mainSheet, currentRow, 40)
	currentRow++

	f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("Periode: %s s/d %s", startDate, endDate))
	f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow))
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), cellStyle)
	currentRow += 2

	// --- SECTION 1: RINCIAN TRANSAKSI PENJUALAN ---
	f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), " I. RINCIAN TRANSAKSI PENJUALAN")
	f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow))
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), sectionHeaderStyle)
	f.SetRowHeight(mainSheet, currentRow, 25)
	currentRow++

	headers := []string{"Waktu", "ID TRX", "Kategori Pesanan", "Sub Total"}
	for i, h := range headers {
		col, _ := excelize.ColumnNumberToName(i + 1)
		f.SetCellValue(mainSheet, fmt.Sprintf("%s%d", col, currentRow), h)
	}
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), tableHeaderStyle)
	currentRow++

	for _, tx := range summary.Transactions {
		tParsed, _ := time.Parse(time.RFC3339, tx.Transaction.CreatedAt)
		timeStr := tParsed.Format("02-01-2006 15:04")
		trxId := fmt.Sprintf("TRX-%d", tx.Transaction.ID)
		orderType := tx.Transaction.OrderType
		if orderType == "" {
			orderType = "Dine In"
		}

		f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), timeStr)
		f.SetCellValue(mainSheet, fmt.Sprintf("B%d", currentRow), trxId)
		f.SetCellValue(mainSheet, fmt.Sprintf("C%d", currentRow), orderType)
		f.SetCellValue(mainSheet, fmt.Sprintf("D%d", currentRow), tx.Transaction.TotalAmount)

		f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("C%d", currentRow), cellStyle)
		f.SetCellStyle(mainSheet, fmt.Sprintf("D%d", currentRow), fmt.Sprintf("D%d", currentRow), currencyStyle)
		currentRow++
	}
	currentRow += 2

	// --- SECTION 2: RINCIAN PENGELUARAN KAS ---
	f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), " II. RINCIAN PENGELUARAN KAS")
	f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow))
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), sectionHeaderStyle)
	f.SetRowHeight(mainSheet, currentRow, 25)
	currentRow++

	f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), "Waktu")
	f.SetCellValue(mainSheet, fmt.Sprintf("B%d", currentRow), "Kategori Pengeluaran")
	f.MergeCell(mainSheet, fmt.Sprintf("B%d", currentRow), fmt.Sprintf("C%d", currentRow))
	f.SetCellValue(mainSheet, fmt.Sprintf("D%d", currentRow), "Subtotal")
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), tableHeaderStyle)
	currentRow++

	for _, e := range summary.Expenses {
		tParsed, _ := time.Parse(time.RFC3339, e.CreatedAt)

		f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), tParsed.Format("02-01-2006 15:04"))
		f.SetCellValue(mainSheet, fmt.Sprintf("B%d", currentRow), e.Description)
		f.MergeCell(mainSheet, fmt.Sprintf("B%d", currentRow), fmt.Sprintf("C%d", currentRow))
		f.SetCellValue(mainSheet, fmt.Sprintf("D%d", currentRow), e.Amount)

		f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("C%d", currentRow), cellStyle)
		f.SetCellStyle(mainSheet, fmt.Sprintf("D%d", currentRow), fmt.Sprintf("D%d", currentRow), currencyStyle)
		currentRow++
	}
	currentRow += 2

	// --- SECTION 3: PENDAPATAN PER KATEGORI PESANAN ---
	if len(summary.CategoryBreakdown) > 0 {
		f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), " III. PENDAPATAN PER KATEGORI PESANAN")
		f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow))
		f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), sectionHeaderStyle)
		f.SetRowHeight(mainSheet, currentRow, 25)
		currentRow++

		for cat, amount := range summary.CategoryBreakdown {
			f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), cat)
			f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("C%d", currentRow))
			f.SetCellValue(mainSheet, fmt.Sprintf("D%d", currentRow), amount)

			f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("C%d", currentRow), cellStyle)
			f.SetCellStyle(mainSheet, fmt.Sprintf("D%d", currentRow), fmt.Sprintf("D%d", currentRow), currencyStyle)
			currentRow++
		}
		currentRow += 2
	}

	// --- SECTION 4: KESELURUHAN (RINGKASAN) ---
	f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), " IV. KESELURUHAN")
	f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow))
	f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("D%d", currentRow), sectionHeaderStyle)
	f.SetRowHeight(mainSheet, currentRow, 25)
	currentRow++

	summaryItems := []struct {
		Label string
		Value float64
	}{
		{"Total Pendapatan Kotor", summary.TotalRevenue},
		{"Total Kas Keluar (Operasional)", summary.TotalExpenses},
		{"Keuntungan Bersih (Net Profit)", summary.NetProfit},
	}

	for _, item := range summaryItems {
		f.SetCellValue(mainSheet, fmt.Sprintf("A%d", currentRow), item.Label)
		f.MergeCell(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("C%d", currentRow))
		f.SetCellValue(mainSheet, fmt.Sprintf("D%d", currentRow), item.Value)

		f.SetCellStyle(mainSheet, fmt.Sprintf("A%d", currentRow), fmt.Sprintf("C%d", currentRow), cellStyle)
		f.SetCellStyle(mainSheet, fmt.Sprintf("D%d", currentRow), fmt.Sprintf("D%d", currentRow), boldCurrencyStyle)
		currentRow++
	}

	// Save to user's Downloads directory
	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("failed to get home directory: %w", err)
	}
	downloadPath := filepath.Join(home, "Downloads")
	os.MkdirAll(downloadPath, os.ModePerm)

	filename := filepath.Join(downloadPath, fmt.Sprintf("Laporan_Lengkap_%s.xlsx", time.Now().Format("2006-01-02_150405")))
	if err := f.SaveAs(filename); err != nil {
		return "", err
	}

	absPath, _ := filepath.Abs(filename)
	return absPath, nil
}

// ExportPayrollToExcel generates an Excel file for payroll records
func (s *ExportService) ExportPayrollToExcel(startDate, endDate string) (string, error) {
	salaryService := NewSalaryService()
	salaries, err := salaryService.GetSalaries(startDate, endDate)
	if err != nil {
		return "", fmt.Errorf("failed to get salaries: %w", err)
	}

	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	titleStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Size: 20, Color: "0F172A"},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	tableHeaderStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"0284C7"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "000000", Style: 1}, {Type: "bottom", Color: "000000", Style: 1},
			{Type: "left", Color: "000000", Style: 1}, {Type: "right", Color: "000000", Style: 1},
		},
	})
	cellStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1}, {Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1}, {Type: "right", Color: "E2E8F0", Style: 1},
		},
	})
	currencyStyle, _ := f.NewStyle(&excelize.Style{
		NumFmt: 43, Alignment: &excelize.Alignment{Horizontal: "right", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1}, {Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1}, {Type: "right", Color: "E2E8F0", Style: 1},
		},
	})

	sheet := "Penggajian"
	f.SetSheetName("Sheet1", sheet)
	f.SetColWidth(sheet, "A", "A", 20)
	f.SetColWidth(sheet, "B", "B", 30)
	f.SetColWidth(sheet, "C", "C", 20)
	f.SetColWidth(sheet, "D", "D", 40)

	row := 1
	f.SetCellValue(sheet, "A1", "LAPORAN PENGGAJIAN KARYAWAN")
	f.MergeCell(sheet, "A1", "D1")
	f.SetCellStyle(sheet, "A1", "D1", titleStyle)
	f.SetRowHeight(sheet, 1, 40)
	row++
	f.SetCellValue(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("Periode: %s s/d %s", startDate, endDate))
	f.MergeCell(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("D%d", row))
	f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("D%d", row), cellStyle)
	row += 2

	f.SetCellValue(sheet, fmt.Sprintf("A%d", row), "Tanggal")
	f.SetCellValue(sheet, fmt.Sprintf("B%d", row), "Nama Karyawan")
	f.SetCellValue(sheet, fmt.Sprintf("C%d", row), "Nominal")
	f.SetCellValue(sheet, fmt.Sprintf("D%d", row), "Catatan")
	f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("D%d", row), tableHeaderStyle)
	row++

	for _, sal := range salaries {
		// Format tanggal dari 2026-05-02T... menjadi 02-05-2026
		tParsed, _ := time.Parse(time.RFC3339, sal.PaidDate)
		formattedDate := tParsed.Format("02-01-2006")
		if sal.PaidDate == "" || len(sal.PaidDate) < 10 {
			formattedDate = sal.PaidDate // Fallback jika format tidak sesuai
		}

		f.SetCellValue(sheet, fmt.Sprintf("A%d", row), formattedDate)
		f.SetCellValue(sheet, fmt.Sprintf("B%d", row), sal.EmployeeName)
		f.SetCellValue(sheet, fmt.Sprintf("C%d", row), sal.Amount)
		f.SetCellValue(sheet, fmt.Sprintf("D%d", row), sal.Notes)

		f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("B%d", row), cellStyle)
		f.SetCellStyle(sheet, fmt.Sprintf("C%d", row), fmt.Sprintf("C%d", row), currencyStyle)
		f.SetCellStyle(sheet, fmt.Sprintf("D%d", row), fmt.Sprintf("D%d", row), cellStyle)
		row++
	}

	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("failed to get home directory: %w", err)
	}
	downloadPath := filepath.Join(home, "Downloads")
	os.MkdirAll(downloadPath, os.ModePerm)
	filename := filepath.Join(downloadPath, fmt.Sprintf("Penggajian_%s.xlsx", time.Now().Format("2006-01-02_150405")))
	if err := f.SaveAs(filename); err != nil {
		return "", err
	}
	absPath, _ := filepath.Abs(filename)
	return absPath, nil
}

// ExportInventoryToExcel generates an Excel file for current stock records
func (s *ExportService) ExportInventoryToExcel() (string, error) {
	prodSvc := NewProductService()
	rawSvc := NewRawMaterialService()

	products, err := prodSvc.GetAllProducts()
	if err != nil {
		return "", fmt.Errorf("failed to get products: %w", err)
	}
	rawMaterials, err := rawSvc.GetAllRawMaterials()
	if err != nil {
		return "", fmt.Errorf("failed to get raw materials: %w", err)
	}

	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	titleStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Size: 18, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"1E293B"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"B17020"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "000000", Style: 1}, {Type: "bottom", Color: "000000", Style: 1},
			{Type: "left", Color: "000000", Style: 1}, {Type: "right", Color: "000000", Style: 1},
		},
	})
	cellStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1}, {Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1}, {Type: "right", Color: "E2E8F0", Style: 1},
		},
	})
	leftCellStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1}, {Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1}, {Type: "right", Color: "E2E8F0", Style: 1},
		},
	})

	sheet := "Data Stok"
	f.SetSheetName("Sheet1", sheet)
	f.SetColWidth(sheet, "A", "A", 8)
	f.SetColWidth(sheet, "B", "B", 18)
	f.SetColWidth(sheet, "C", "C", 40)
	f.SetColWidth(sheet, "D", "D", 15)

	f.SetCellValue(sheet, "A1", fmt.Sprintf("LAPORAN STOK TANGGAL %s", time.Now().Format("02-01-2006")))
	f.MergeCell(sheet, "A1", "D1")
	f.SetCellStyle(sheet, "A1", "D1", titleStyle)
	f.SetRowHeight(sheet, 1, 40)

	f.SetCellValue(sheet, "A2", "NO")
	f.SetCellValue(sheet, "B2", "KATEGORI")
	f.SetCellValue(sheet, "C2", "NAMA ITEM")
	f.SetCellValue(sheet, "D2", "STOK")
	f.SetCellStyle(sheet, "A2", "D2", headerStyle)

	row := 3
	for i, p := range products {
		f.SetCellValue(sheet, fmt.Sprintf("A%d", row), i+1)
		f.SetCellValue(sheet, fmt.Sprintf("B%d", row), "Produk Jadi")
		f.SetCellValue(sheet, fmt.Sprintf("C%d", row), p.Name)
		f.SetCellValue(sheet, fmt.Sprintf("D%d", row), p.Stock)
		f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("B%d", row), cellStyle)
		f.SetCellStyle(sheet, fmt.Sprintf("C%d", row), fmt.Sprintf("C%d", row), leftCellStyle)
		f.SetCellStyle(sheet, fmt.Sprintf("D%d", row), fmt.Sprintf("D%d", row), cellStyle)
		row++
	}
	for i, m := range rawMaterials {
		f.SetCellValue(sheet, fmt.Sprintf("A%d", row), i+1+len(products))
		f.SetCellValue(sheet, fmt.Sprintf("B%d", row), "Bahan Baku")
		f.SetCellValue(sheet, fmt.Sprintf("C%d", row), m.Name)
		f.SetCellValue(sheet, fmt.Sprintf("D%d", row), m.Stock)
		f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("B%d", row), cellStyle)
		f.SetCellStyle(sheet, fmt.Sprintf("C%d", row), fmt.Sprintf("C%d", row), leftCellStyle)
		f.SetCellStyle(sheet, fmt.Sprintf("D%d", row), fmt.Sprintf("D%d", row), cellStyle)
		row++
	}

	home, _ := os.UserHomeDir()
	downloadPath := filepath.Join(home, "Downloads")
	os.MkdirAll(downloadPath, os.ModePerm)
	filename := filepath.Join(downloadPath, fmt.Sprintf("Stock_%s.xlsx", time.Now().Format("2006-01-02_150405")))
	f.SaveAs(filename)
	absPath, _ := filepath.Abs(filename)
	return absPath, nil
}

// ExportAttendanceToExcel generates an Excel file for attendance records
func (s *ExportService) ExportAttendanceToExcel() (string, error) {
	attService := NewAttendanceService()
	attendances, err := attService.GetTodayAttendances()
	if err != nil {
		return "", fmt.Errorf("failed to get attendances: %w", err)
	}

	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	titleStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Size: 18, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"1E3A8A"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"475569"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	cellStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1}, {Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1}, {Type: "right", Color: "E2E8F0", Style: 1},
		},
	})

	sheet := "Log Absensi"
	f.SetSheetName("Sheet1", sheet)
	f.SetColWidth(sheet, "A", "A", 8)
	f.SetColWidth(sheet, "B", "B", 35)
	f.SetColWidth(sheet, "C", "C", 15)
	f.SetColWidth(sheet, "D", "D", 15)
	f.SetColWidth(sheet, "E", "E", 35)

	f.SetCellValue(sheet, "A1", "LAPORAN LOG ABSENSI HARIAN")
	f.MergeCell(sheet, "A1", "E1")
	f.SetCellStyle(sheet, "A1", "E1", titleStyle)
	f.SetRowHeight(sheet, 1, 40)

	headers := []string{"NO", "NAMA KARYAWAN", "SHIFT", "JAM MASUK", "STATUS KETERLAMBATAN"}
	for i, h := range headers {
		col, _ := excelize.ColumnNumberToName(i + 1)
		f.SetCellValue(sheet, fmt.Sprintf("%s2", col), h)
	}
	f.SetCellStyle(sheet, "A2", "E2", headerStyle)

	for i, a := range attendances {
		row := i + 3
		tParsed, _ := time.Parse(time.RFC3339, a.ClockInTime)
		clockIn := tParsed.Format("15:04")
		statusText := "✅ TEPAT WAKTU"
		if a.LateMinutes > 0 {
			statusText = fmt.Sprintf("⚠️ TERLAMBAT %d menit", a.LateMinutes)
		}

		f.SetCellValue(sheet, fmt.Sprintf("A%d", row), i+1)
		f.SetCellValue(sheet, fmt.Sprintf("B%d", row), a.EmployeeName)
		f.SetCellValue(sheet, fmt.Sprintf("C%d", row), a.ShiftName)
		f.SetCellValue(sheet, fmt.Sprintf("D%d", row), clockIn)
		f.SetCellValue(sheet, fmt.Sprintf("E%d", row), statusText)
		f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("E%d", row), cellStyle)
	}

	home, _ := os.UserHomeDir()
	downloadPath := filepath.Join(home, "Downloads")
	os.MkdirAll(downloadPath, os.ModePerm)
	filename := filepath.Join(downloadPath, fmt.Sprintf("Absensi_%s.xlsx", time.Now().Format("2006-01-02_150405")))
	f.SaveAs(filename)
	absPath, _ := filepath.Abs(filename)
	return absPath, nil
}

// ExportSystemLogsToExcel generates an Excel file for system audit logs
func (s *ExportService) ExportSystemLogsToExcel(startDate, endDate string) (string, error) {
	logService := NewLogService()
	logs, err := logService.GetLogs(startDate, endDate)
	if err != nil {
		return "", fmt.Errorf("failed to get logs: %w", err)
	}

	f := excelize.NewFile()
	defer func() { _ = f.Close() }()

	headerStyle, _ := f.NewStyle(&excelize.Style{
		Font:      &excelize.Font{Bold: true, Color: "FFFFFF"},
		Fill:      excelize.Fill{Type: "pattern", Color: []string{"1E293B"}, Pattern: 1},
		Alignment: &excelize.Alignment{Horizontal: "center", Vertical: "center"},
	})
	cellStyle, _ := f.NewStyle(&excelize.Style{
		Alignment: &excelize.Alignment{Horizontal: "left", Vertical: "center"},
		Border: []excelize.Border{
			{Type: "top", Color: "E2E8F0", Style: 1}, {Type: "bottom", Color: "E2E8F0", Style: 1},
			{Type: "left", Color: "E2E8F0", Style: 1}, {Type: "right", Color: "E2E8F0", Style: 1},
		},
	})

	sheet := "System Logs"
	f.SetSheetName("Sheet1", sheet)
	f.SetColWidth(sheet, "A", "A", 25)
	f.SetColWidth(sheet, "B", "B", 25)
	f.SetColWidth(sheet, "C", "C", 15)
	f.SetColWidth(sheet, "D", "D", 20)
	f.SetColWidth(sheet, "E", "E", 50)

	headers := []string{"WAKTU", "KARYAWAN", "ROLE", "MODUL", "AKTIVITAS"}
	for i, h := range headers {
		col, _ := excelize.ColumnNumberToName(i + 1)
		f.SetCellValue(sheet, fmt.Sprintf("%s1", col), h)
	}
	f.SetCellStyle(sheet, "A1", "E1", headerStyle)

	for i, log := range logs {
		row := i + 2
		tParsed, _ := time.Parse(time.RFC3339, log.CreatedAt)
		f.SetCellValue(sheet, fmt.Sprintf("A%d", row), tParsed.Format("02-01-2006 15:04:05"))
		f.SetCellValue(sheet, fmt.Sprintf("B%d", row), log.EmployeeName)
		f.SetCellValue(sheet, fmt.Sprintf("C%d", row), log.RoleName)
		f.SetCellValue(sheet, fmt.Sprintf("D%d", row), log.Module)
		f.SetCellValue(sheet, fmt.Sprintf("E%d", row), log.Action)
		f.SetCellStyle(sheet, fmt.Sprintf("A%d", row), fmt.Sprintf("E%d", row), cellStyle)
	}

	home, _ := os.UserHomeDir()
	downloadPath := filepath.Join(home, "Downloads")
	os.MkdirAll(downloadPath, os.ModePerm)
	filename := filepath.Join(downloadPath, fmt.Sprintf("SystemLog_%s_%s.xlsx", startDate, endDate))
	f.SaveAs(filename)
	absPath, _ := filepath.Abs(filename)
	return absPath, nil
}
