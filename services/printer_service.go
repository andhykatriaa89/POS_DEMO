package services

import (
	"fmt"
	"strings"
	"time"
)

// PrinterService handles raw ESC/POS thermal printing
type PrinterService struct{}

// NewPrinterService creates a new PrinterService
func NewPrinterService() *PrinterService {
	return &PrinterService{}
}

// ReceiptData contains all data needed to print a receipt
type ReceiptData struct {
	StoreName     string         `json:"store_name"`
	StoreAddress  string         `json:"store_address"`
	TransactionID string         `json:"transaction_id"`
	CashierName   string         `json:"cashier_name"`
	Items         []ReceiptItem  `json:"items"`
	Subtotal      float64        `json:"subtotal"`
	TaxRate       float64        `json:"tax_rate"`
	TaxAmount     float64        `json:"tax_amount"`
	ShippingFee   float64        `json:"shipping_fee"`
	FinalTotal    float64        `json:"final_total"`
	PaymentMethod string         `json:"payment_method"`
	OrderType     string         `json:"order_type"`
	CustomerName  string         `json:"customer_name"`
}

// ReceiptItem represents a line item on a receipt
type ReceiptItem struct {
	Name     string  `json:"name"`
	Quantity int     `json:"quantity"`
	Price    float64 `json:"price"`
	Subtotal float64 `json:"subtotal"`
}

// ESC/POS command constants
var (
	escInit       = []byte{0x1B, 0x40}       // Initialize printer
	escCenter     = []byte{0x1B, 0x61, 0x01} // Center align
	escLeft       = []byte{0x1B, 0x61, 0x00} // Left align
	escRight      = []byte{0x1B, 0x61, 0x02} // Right align
	escBoldOn     = []byte{0x1B, 0x45, 0x01} // Bold on
	escBoldOff    = []byte{0x1B, 0x45, 0x00} // Bold off
	escDoubleOn   = []byte{0x1B, 0x21, 0x30} // Double size on
	escDoubleOff  = []byte{0x1B, 0x21, 0x00} // Double size off
	escCut        = []byte{0x1D, 0x56, 0x00} // Full cut
	escFeedLines  = []byte{0x1B, 0x64, 0x04} // Feed 4 lines
)

const lineWidth = 32 // Characters per line for 58mm printer

// formatMoney formats an integer as Indonesian Rupiah string
func formatMoney(amount float64) string {
	intAmount := int64(amount)
	if intAmount == 0 {
		return "0"
	}
	
	neg := intAmount < 0
	if neg {
		intAmount = -intAmount
	}
	
	s := fmt.Sprintf("%d", intAmount)
	// Add thousand separators
	n := len(s)
	if n <= 3 {
		if neg {
			return "-" + s
		}
		return s
	}
	
	var result strings.Builder
	firstGroup := n % 3
	if firstGroup > 0 {
		result.WriteString(s[:firstGroup])
	}
	for i := firstGroup; i < n; i += 3 {
		if result.Len() > 0 {
			result.WriteString(".")
		}
		result.WriteString(s[i : i+3])
	}
	
	if neg {
		return "-" + result.String()
	}
	return result.String()
}

// padRight pads a string on the right with spaces
func padRight(s string, width int) string {
	if len(s) >= width {
		return s[:width]
	}
	return s + strings.Repeat(" ", width-len(s))
}

// padLeft pads a string on the left with spaces
func padLeft(s string, width int) string {
	if len(s) >= width {
		return s[:width]
	}
	return strings.Repeat(" ", width-len(s)) + s
}

// wrapText splits a string into multiple lines at word boundaries, respecting the maximum width.
func wrapText(text string, maxWidth int) []string {
	var lines []string
	words := strings.Fields(text)
	if len(words) == 0 {
		return lines
	}

	currentLine := words[0]
	for _, word := range words[1:] {
		if len(currentLine)+1+len(word) <= maxWidth {
			currentLine += " " + word
		} else {
			lines = append(lines, currentLine)
			currentLine = word
		}
	}
	lines = append(lines, currentLine)
	return lines
}

// BuildReceiptBytes generates raw ESC/POS byte data for a receipt
func (p *PrinterService) BuildReceiptBytes(data ReceiptData) []byte {
	var buf []byte

	// Initialize
	buf = append(buf, escInit...)

	// === HEADER ===
	buf = append(buf, escCenter...)
	buf = append(buf, escDoubleOn...)
	buf = append(buf, []byte(data.StoreName+"\n")...)
	buf = append(buf, escDoubleOff...)
	
	addressLines := wrapText(data.StoreAddress, lineWidth)
	for _, line := range addressLines {
		buf = append(buf, []byte(line+"\n")...)
	}
	buf = append(buf, []byte(time.Now().Format("02/01/2006 15:04")+"\n")...)
	buf = append(buf, []byte("TX: #"+data.TransactionID+"\n")...)
	if data.CustomerName != "" {
		buf = append(buf, []byte("Cust: "+data.CustomerName+"\n")...)
	}
	if data.CashierName != "" {
		buf = append(buf, []byte("Kasir: "+data.CashierName+"\n")...)
	}

	// Separator
	buf = append(buf, escLeft...)
	buf = append(buf, []byte(strings.Repeat("-", lineWidth)+"\n")...)

	// === ITEMS ===
	for _, item := range data.Items {
		// Line 1: Product name
		buf = append(buf, escBoldOn...)
		name := item.Name
		if len(name) > lineWidth {
			name = name[:lineWidth]
		}
		buf = append(buf, []byte(name+"\n")...)
		buf = append(buf, escBoldOff...)

		// Line 2: qty x price = subtotal
		qtyPrice := fmt.Sprintf("%dx %s", item.Quantity, formatMoney(item.Price))
		subtotalStr := formatMoney(item.Subtotal)
		spaces := lineWidth - len(qtyPrice) - len(subtotalStr)
		if spaces < 1 {
			spaces = 1
		}
		buf = append(buf, []byte(qtyPrice+strings.Repeat(" ", spaces)+subtotalStr+"\n")...)
	}

	// Separator
	buf = append(buf, []byte(strings.Repeat("-", lineWidth)+"\n")...)

	// === TOTALS ===
	writeTotalLine := func(label string, amount float64) {
		amtStr := formatMoney(amount)
		spaces := lineWidth - len(label) - len(amtStr)
		if spaces < 1 {
			spaces = 1
		}
		buf = append(buf, []byte(label+strings.Repeat(" ", spaces)+amtStr+"\n")...)
	}

	writeTotalLine("Subtotal", data.Subtotal)
	if data.TaxRate > 0 && data.TaxAmount > 0 {
		taxLabel := fmt.Sprintf("Pajak (%.0f%%)", data.TaxRate)
		writeTotalLine(taxLabel, data.TaxAmount)
	}
	if data.ShippingFee > 0 {
		writeTotalLine("Ongkir", data.ShippingFee)
	}

	buf = append(buf, escBoldOn...)
	writeTotalLine("TOTAL", data.FinalTotal)
	buf = append(buf, escBoldOff...)

	// Payment method
	writeTotalLine("Bayar", 0)
	buf = append(buf, []byte(padRight("", lineWidth-len(data.PaymentMethod))+data.PaymentMethod+"\n")...)

	// Separator
	buf = append(buf, []byte(strings.Repeat("-", lineWidth)+"\n")...)

	// === FOOTER ===
	buf = append(buf, escCenter...)
	buf = append(buf, escBoldOn...)
	buf = append(buf, []byte("TERIMA KASIH\n")...)
	buf = append(buf, escBoldOff...)
	buf = append(buf, []byte("Silakan datang kembali!\n")...)

	// Feed and cut
	buf = append(buf, escFeedLines...)
	buf = append(buf, escCut...)

	return buf
}

// PrintReceipt sends a receipt to the thermal printer
func (p *PrinterService) PrintReceipt(printerName string, data ReceiptData) error {
	if printerName == "" {
		return fmt.Errorf("nama printer belum dikonfigurasi. Silakan atur di Pengaturan Sistem")
	}

	receiptBytes := p.BuildReceiptBytes(data)

	// Use Windows printer API to send raw data
	return p.sendRawToPrinter(printerName, receiptBytes)
}

// GetInstalledPrinters returns a list of installed printers on the system
func (p *PrinterService) GetInstalledPrinters() ([]string, error) {
	return getInstalledPrinters()
}

// PrintTestPage sends a test receipt to verify printer connection
func (p *PrinterService) PrintTestPage(printerName string) error {
	if printerName == "" {
		return fmt.Errorf("nama printer belum dikonfigurasi")
	}

	testData := ReceiptData{
		StoreName:     "** TEST PRINT **",
		StoreAddress:  "Printer berfungsi!",
		TransactionID: "TEST",
		Items: []ReceiptItem{
			{Name: "Test Item 1", Quantity: 2, Price: 15000, Subtotal: 30000},
			{Name: "Test Item 2", Quantity: 1, Price: 25000, Subtotal: 25000},
		},
		Subtotal:      55000,
		TaxRate:       10,
		TaxAmount:     5500,
		FinalTotal:    60500,
		PaymentMethod: "Tunai",
		OrderType:     "Dine In",
	}

	return p.PrintReceipt(printerName, testData)
}

// PrintSimpleTest sends the smallest possible raw data to test basic connectivity
func (p *PrinterService) PrintSimpleTest(printerName string) error {
	if printerName == "" {
		return fmt.Errorf("nama printer belum dikonfigurasi")
	}

	// Minimal test: Init + simple text + feed + cut
	data := []byte{
		0x1B, 0x40,                                     // ESC @ = Initialize
		'T', 'e', 's', 't', ' ', 'O', 'K', 0x0A,       // "Test OK\n"
		0x1B, 0x64, 0x04,                                // Feed 4 lines
		0x1D, 0x56, 0x00,                                // Cut
	}

	fmt.Printf("[PRINTER] PrintSimpleTest: sending %d bytes to '%s'\n", len(data), printerName)
	return p.sendRawToPrinter(printerName, data)
}
