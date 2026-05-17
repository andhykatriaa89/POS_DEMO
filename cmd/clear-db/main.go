package main

import (
	"fmt"
	"log"

	"pos-desktop/database"
)

func main() {
	err := database.InitDB()
	if err != nil {
		log.Fatal(err)
	}
	defer database.CloseDB()

	// Eksekusi TRUNCATE
	_, err = database.DB.Exec(`
		TRUNCATE TABLE 
			transaction_items, transactions, attendances, schedules, 
			salaries, expenses, products, raw_materials 
		RESTART IDENTITY CASCADE;
	`)

	if err != nil {
		log.Fatalf("Gagal menghapus data dummy: %v", err)
	}

	fmt.Println("Berhasil menghapus semua data dummy! Data user tetap aman.")
}
