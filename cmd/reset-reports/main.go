package main

import (
	"fmt"
	"log"
	"pos-desktop/database"
)

func main() {
	fmt.Println("--- POS System: Report Reset Utility ---")
	
	// Initialize DB connection
	err := database.InitDB()
	if err != nil {
		log.Fatalf("Critical: Could not connect to database: %v", err)
	}
	defer database.CloseDB()

	// Execute WipeReportsOnly
	err = database.WipeReportsOnly()
	if err != nil {
		log.Fatalf("Error: Failed to reset reports: %v", err)
	}

	fmt.Println("Success: All reports and financial data have been cleared.")
	fmt.Println("Master Data (Products, Raw Materials, Employees, Settings) are PRESERVED.")
}
