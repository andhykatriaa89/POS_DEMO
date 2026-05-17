//go:build windows

package services

import (
	"fmt"
	"os"
	"strings"
	"syscall"
	"unsafe"
)

var (
	winspool             = syscall.NewLazyDLL("winspool.drv")
	procOpenPrinter      = winspool.NewProc("OpenPrinterW")
	procClosePrinter     = winspool.NewProc("ClosePrinter")
	procStartDocPrinter  = winspool.NewProc("StartDocPrinterW")
	procEndDocPrinter    = winspool.NewProc("EndDocPrinter")
	procStartPagePrinter = winspool.NewProc("StartPagePrinter")
	procEndPagePrinter   = winspool.NewProc("EndPagePrinter")
	procWritePrinter     = winspool.NewProc("WritePrinter")
	procEnumPrinters     = winspool.NewProc("EnumPrintersW")
)

type docInfo1 struct {
	DocName    *uint16
	OutputFile *uint16
	Datatype   *uint16
}

type printerInfo2 struct {
	ServerName         *uint16
	PrinterName        *uint16
	ShareName          *uint16
	PortName           *uint16
	DriverName         *uint16
	Comment            *uint16
	Location           *uint16
	DevMode            uintptr
	SepFile            *uint16
	PrintProcessor     *uint16
	Datatype           *uint16
	Parameters         *uint16
	SecurityDescriptor uintptr
	Attributes         uint32
	Priority           uint32
	DefaultPriority    uint32
	StartTime          uint32
	UntilTime          uint32
	Status             uint32
	Jobs               uint32
	AveragePPM         uint32
}

// sendRawToPrinter sends raw bytes directly to a Windows printer.
// It tries 2 methods:
//   1. Windows Spooler API (winspool.drv) with RAW datatype
//   2. Shared printer path fallback (\\localhost\PrinterName)
func (p *PrinterService) sendRawToPrinter(printerName string, data []byte) error {
	fmt.Printf("[PRINTER] Attempting to print %d bytes to '%s'\n", len(data), printerName)

	// Method 1: Windows Spooler API (RAW mode)
	err := p.sendViaSpooler(printerName, data)
	if err == nil {
		fmt.Println("[PRINTER] Success via Windows Spooler API")
		return nil
	}
	fmt.Printf("[PRINTER] Spooler API failed: %v\n", err)

	// Method 2: Try shared printer path (\\localhost\PrinterName)
	fmt.Println("[PRINTER] Trying shared printer path fallback...")
	err2 := p.sendViaSharedPath(printerName, data)
	if err2 == nil {
		fmt.Println("[PRINTER] Success via shared printer path")
		return nil
	}
	fmt.Printf("[PRINTER] Shared path failed: %v\n", err2)

	// Both methods failed
	return fmt.Errorf("gagal mencetak struk.\nMetode 1 (Spooler): %v\nMetode 2 (Share): %v\n\nSolusi:\n1. Pastikan printer '%s' ON dan terhubung USB\n2. Cek nama printer di Windows > Printers & Scanners\n3. Coba share printer dan beri nama sederhana\n4. Restart Print Spooler (services.msc)", err, err2, printerName)
}

// sendViaSpooler uses winspool.drv to send raw bytes
func (p *PrinterService) sendViaSpooler(printerName string, data []byte) error {
	pName, err := syscall.UTF16PtrFromString(printerName)
	if err != nil {
		return fmt.Errorf("invalid printer name: %w", err)
	}

	var hPrinter uintptr
	ret, _, lastErr := procOpenPrinter.Call(
		uintptr(unsafe.Pointer(pName)),
		uintptr(unsafe.Pointer(&hPrinter)),
		0,
	)
	if ret == 0 {
		return fmt.Errorf("OpenPrinter gagal untuk '%s': %v", printerName, lastErr)
	}
	defer procClosePrinter.Call(hPrinter)
	fmt.Printf("[PRINTER] OpenPrinter OK, handle: %d\n", hPrinter)

	docName, _ := syscall.UTF16PtrFromString("PK POS Receipt")
	datatype, _ := syscall.UTF16PtrFromString("RAW")

	di := docInfo1{
		DocName:    docName,
		OutputFile: nil,
		Datatype:   datatype,
	}

	ret, _, lastErr = procStartDocPrinter.Call(
		hPrinter,
		1,
		uintptr(unsafe.Pointer(&di)),
	)
	if ret == 0 {
		return fmt.Errorf("StartDocPrinter gagal: %v. Coba restart Print Spooler", lastErr)
	}
	defer procEndDocPrinter.Call(hPrinter)
	fmt.Println("[PRINTER] StartDocPrinter OK")

	ret, _, lastErr = procStartPagePrinter.Call(hPrinter)
	if ret == 0 {
		return fmt.Errorf("StartPagePrinter gagal: %v", lastErr)
	}
	defer procEndPagePrinter.Call(hPrinter)
	fmt.Println("[PRINTER] StartPagePrinter OK")

	var written uint32
	ret, _, lastErr = procWritePrinter.Call(
		hPrinter,
		uintptr(unsafe.Pointer(&data[0])),
		uintptr(len(data)),
		uintptr(unsafe.Pointer(&written)),
	)
	if ret == 0 {
		return fmt.Errorf("WritePrinter gagal: %v. Cek koneksi USB", lastErr)
	}
	fmt.Printf("[PRINTER] WritePrinter OK, %d bytes written\n", written)

	if written != uint32(len(data)) {
		return fmt.Errorf("hanya %d dari %d bytes terkirim", written, len(data))
	}

	return nil
}

// sendViaSharedPath opens the printer as a shared file path
func (p *PrinterService) sendViaSharedPath(printerName string, data []byte) error {
	// Try various path formats
	paths := []string{
		`\\localhost\` + printerName,
		`\\.\` + printerName,
	}

	// Also try the printer port directly if it's a USB port
	printerPorts := p.getPrinterPort(printerName)
	for _, port := range printerPorts {
		if strings.HasPrefix(strings.ToUpper(port), "USB") {
			// USB ports can't be opened as files normally
			continue
		}
		paths = append(paths, port)
	}

	var lastErr error
	for _, path := range paths {
		fmt.Printf("[PRINTER] Trying path: %s\n", path)
		f, err := os.OpenFile(path, os.O_WRONLY, 0)
		if err != nil {
			lastErr = fmt.Errorf("os.OpenFile(%s): %v", path, err)
			continue
		}
		defer f.Close()

		n, err := f.Write(data)
		if err != nil {
			lastErr = fmt.Errorf("write to %s: %v", path, err)
			continue
		}
		fmt.Printf("[PRINTER] Wrote %d bytes to %s\n", n, path)
		return nil
	}

	if lastErr != nil {
		return lastErr
	}
	return fmt.Errorf("no valid printer path found")
}

// getPrinterPort returns the port name(s) for a given printer
func (p *PrinterService) getPrinterPort(printerName string) []string {
	const PRINTER_ENUM_LOCAL = 0x00000002
	const PRINTER_ENUM_CONNECTIONS = 0x00000004

	flags := uint32(PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS)

	var needed, returned uint32
	procEnumPrinters.Call(
		uintptr(flags), 0, 2, 0, 0,
		uintptr(unsafe.Pointer(&needed)),
		uintptr(unsafe.Pointer(&returned)),
	)
	if needed == 0 {
		return nil
	}

	buf := make([]byte, needed)
	ret, _, _ := procEnumPrinters.Call(
		uintptr(flags), 0, 2,
		uintptr(unsafe.Pointer(&buf[0])),
		uintptr(needed),
		uintptr(unsafe.Pointer(&needed)),
		uintptr(unsafe.Pointer(&returned)),
	)
	if ret == 0 {
		return nil
	}

	pSize := unsafe.Sizeof(printerInfo2{})
	for i := uint32(0); i < returned; i++ {
		pi := (*printerInfo2)(unsafe.Pointer(&buf[uintptr(i)*pSize]))
		if pi.PrinterName != nil {
			name := syscall.UTF16ToString((*[256]uint16)(unsafe.Pointer(pi.PrinterName))[:])
			if strings.EqualFold(name, printerName) && pi.PortName != nil {
				port := syscall.UTF16ToString((*[256]uint16)(unsafe.Pointer(pi.PortName))[:])
				fmt.Printf("[PRINTER] Found port '%s' for printer '%s'\n", port, printerName)
				return []string{port}
			}
		}
	}
	return nil
}

// getInstalledPrinters returns installed printers on Windows
func getInstalledPrinters() ([]string, error) {
	const PRINTER_ENUM_LOCAL = 0x00000002
	const PRINTER_ENUM_CONNECTIONS = 0x00000004

	flags := uint32(PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS)

	// First call to get needed buffer size
	var needed, returned uint32
	procEnumPrinters.Call(
		uintptr(flags),
		0,
		2,
		0,
		0,
		uintptr(unsafe.Pointer(&needed)),
		uintptr(unsafe.Pointer(&returned)),
	)

	if needed == 0 {
		return []string{}, nil
	}

	buf := make([]byte, needed)
	ret, _, _ := procEnumPrinters.Call(
		uintptr(flags),
		0,
		2,
		uintptr(unsafe.Pointer(&buf[0])),
		uintptr(needed),
		uintptr(unsafe.Pointer(&needed)),
		uintptr(unsafe.Pointer(&returned)),
	)
	if ret == 0 {
		return nil, fmt.Errorf("gagal mengenumerasi printer")
	}

	printers := make([]string, 0, returned)
	pSize := unsafe.Sizeof(printerInfo2{})
	for i := uint32(0); i < returned; i++ {
		pi := (*printerInfo2)(unsafe.Pointer(&buf[uintptr(i)*pSize]))
		if pi.PrinterName != nil {
			name := syscall.UTF16ToString((*[256]uint16)(unsafe.Pointer(pi.PrinterName))[:])
			printers = append(printers, name)
		}
	}

	return printers, nil
}
