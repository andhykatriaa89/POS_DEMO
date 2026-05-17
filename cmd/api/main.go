package main

import (
	"log/slog"
	"os"
	"pos-desktop/database"
	"pos-desktop/services"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/logger"
)

func main() {
	// Initialize structured logging
	slogger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}))
	slog.SetDefault(slogger)

	err := database.InitDB()
	if err != nil {
		slog.Error("Error initializing database", "error", err)
		os.Exit(1)
	}
	defer database.CloseDB()

	app := fiber.New(fiber.Config{
		BodyLimit: 100 * 1024 * 1024, // 100 MB limit for images etc.
	})

	app.Use(logger.New())
	app.Use(cors.New(cors.Config{
		AllowOrigins: "*",
		AllowHeaders: "Origin, Content-Type, Accept, Authorization",
	}))

	prodSvc := services.NewProductService()
	staffSvc := services.NewStaffService()
	trxSvc := services.NewTransactionService()
	attSvc := services.NewAttendanceService()
	setSvc := services.NewSettingsService()
	roleSvc := services.NewRoleService()
	expSvc := services.NewExportService()
	rawSvc := services.NewRawMaterialService()
	expenseSvc := services.NewExpenseService()
	salarySvc := services.NewSalaryService()
	logSvc := services.NewLogService()
	stockOutSvc := services.NewStockOutService()

	api := app.Group("/api")

	// ================= SETTINGS =================
	api.Get("/settings", func(c *fiber.Ctx) error {
		settings, err := setSvc.GetAllSettings()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(settings)
	})
	api.Post("/settings", func(c *fiber.Ctx) error {
		type Req struct {
			Key   string `json:"key"`
			Value string `json:"value"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := setSvc.UpdateSetting(req.Key, req.Value); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= STAFF & ROLES =================
	api.Get("/roles", func(c *fiber.Ctx) error {
		res, err := roleSvc.GetAllRoles()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/roles", func(c *fiber.Ctx) error {
		type Req struct {
			Name        string `json:"name"`
			Permissions string `json:"permissions"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := roleSvc.CreateRole(req.Name, req.Permissions)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Put("/roles/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		type Req struct {
			Name        string `json:"name"`
			Permissions string `json:"permissions"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		err := roleSvc.UpdateRole(int64(id), req.Name, req.Permissions)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Delete("/roles/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := roleSvc.DeleteRole(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= SHIFTS =================
	api.Get("/shifts", func(c *fiber.Ctx) error {
		res, err := staffSvc.GetAllShifts()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/shifts", func(c *fiber.Ctx) error {
		type Req struct {
			Name      string `json:"name"`
			StartTime string `json:"start_time"`
			EndTime   string `json:"end_time"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := staffSvc.CreateShift(req.Name, req.StartTime, req.EndTime)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Put("/shifts/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		type Req struct {
			Name      string `json:"name"`
			StartTime string `json:"start_time"`
			EndTime   string `json:"end_time"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := staffSvc.UpdateShift(int64(id), req.Name, req.StartTime, req.EndTime)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/shifts/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := staffSvc.DeleteShift(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= SCHEDULES =================
	api.Get("/schedules", func(c *fiber.Ctx) error {
		date := c.Query("date", time.Now().Format("2006-01-02"))
		res, err := staffSvc.GetSchedulesByDate(date)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/schedules/random", func(c *fiber.Ctx) error {
		type Req struct {
			Month        int `json:"month"`
			Year         int `json:"year"`
			DaysPerMonth int `json:"days_per_month"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := staffSvc.GenerateRandomOffDays(req.Month, req.Year, req.DaysPerMonth); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Post("/schedules", func(c *fiber.Ctx) error {
		type Req struct {
			EmployeeID int64  `json:"employee_id"`
			ShiftID    int64  `json:"shift_id"`
			Date       string `json:"date"`
			IsOff      bool   `json:"is_off"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := staffSvc.SetSchedule(req.EmployeeID, req.ShiftID, req.Date, req.IsOff); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Get("/employees", func(c *fiber.Ctx) error {
		res, err := staffSvc.GetAllEmployees()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Get("/employees/admin", func(c *fiber.Ctx) error {
		res, err := staffSvc.GetAllEmployeesWithPIN()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/employees", func(c *fiber.Ctx) error {
		type Req struct {
			Name     string `json:"name"`
			StaffID  string `json:"staff_id"`
			Role     string `json:"role"`
			Pin      string `json:"pin"`
			Password string `json:"password"`
			Avatar   string `json:"avatar"`
			RoleID   int64  `json:"role_id"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := staffSvc.CreateEmployee(req.Name, req.StaffID, req.Role, req.RoleID, req.Pin, req.Password, req.Avatar)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Put("/employees/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		type Req struct {
			Name     string `json:"name"`
			StaffID  string `json:"staff_id"`
			Role     string `json:"role"`
			Pin      string `json:"pin"`
			Password string `json:"password"`
			Avatar   string `json:"avatar"`
			RoleID   int64  `json:"role_id"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := staffSvc.UpdateEmployee(int64(id), req.Name, req.StaffID, req.Role, req.RoleID, req.Pin, req.Password, req.Avatar)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/employees/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := staffSvc.DeleteEmployee(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Post("/login/password", func(c *fiber.Ctx) error {
		type Req struct {
			StaffID  string `json:"staff_id"`
			Password string `json:"password"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		emp, err := staffSvc.LoginByPassword(req.StaffID, req.Password)
		if err != nil {
			return c.Status(401).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(emp)
	})

	api.Post("/login/pin", func(c *fiber.Ctx) error {
		type Req struct {
			StaffID string `json:"staff_id"`
			PIN     string `json:"pin"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		emp, err := staffSvc.LoginByPin(req.StaffID, req.PIN)
		if err != nil {
			return c.Status(401).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(emp)
	})

	// ================= ATTENDANCE =================
	api.Get("/attendances/today", func(c *fiber.Ctx) error {
		res, err := attSvc.GetTodayAttendances()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/attendances/clock", func(c *fiber.Ctx) error {
		type Req struct {
			StaffID string `json:"staff_id"`
			PIN     string `json:"pin"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := attSvc.ClockIn(req.StaffID, req.PIN); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Delete("/attendances/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := attSvc.DeleteAttendance(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= PRODUCT =================
	api.Get("/products", func(c *fiber.Ctx) error {
		q := c.Query("q")
		if q != "" {
			res, err := prodSvc.SearchProducts(q)
			if err != nil {
				return c.Status(500).JSON(fiber.Map{"error": err.Error()})
			}
			return c.JSON(res)
		}
		products, err := prodSvc.GetAllProducts()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(products)
	})

	type ProdReq struct {
		Name     string  `json:"name"`
		SKU      string  `json:"sku"`
		Category string  `json:"category"`
		ImageURL string  `json:"image_url"`
		Price    float64 `json:"price"`
		Stock    int     `json:"stock"`
		MinStock int     `json:"min_stock"`
	}

	api.Post("/products", func(c *fiber.Ctx) error {
		var req ProdReq
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := prodSvc.CreateProduct(req.Name, req.SKU, req.Category, req.Price, req.Stock, req.MinStock, req.ImageURL)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Status(201).JSON(res)
	})

	api.Put("/products/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		var req ProdReq
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := prodSvc.UpdateProduct(int64(id), req.Name, req.SKU, req.Category, req.Price, req.Stock, req.MinStock, req.ImageURL)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/products/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := prodSvc.DeleteProduct(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= RAW MATERIALS =================
	api.Get("/raw-materials", func(c *fiber.Ctx) error {
		res, err := rawSvc.GetAllRawMaterials()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/raw-materials", func(c *fiber.Ctx) error {
		type Req struct {
			Name            string  `json:"name"`
			SKU             string  `json:"sku"`
			Price           float64 `json:"price"`
			Stock           int     `json:"stock"`
			MinStock        int     `json:"min_stock"`
			PaymentMethod   string  `json:"payment_method"`
			LinkedProductID *int64  `json:"linked_product_id"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := rawSvc.CreateRawMaterial(req.Name, req.SKU, req.Price, req.Stock, req.MinStock, req.PaymentMethod, req.LinkedProductID)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Status(201).JSON(res)
	})

	api.Put("/raw-materials/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		type Req struct {
			Name            string  `json:"name"`
			SKU             string  `json:"sku"`
			Price           float64 `json:"price"`
			Stock           int     `json:"stock"`
			MinStock        int     `json:"min_stock"`
			PaymentMethod   string  `json:"payment_method"`
			LinkedProductID *int64  `json:"linked_product_id"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := rawSvc.UpdateRawMaterial(int64(id), req.Name, req.SKU, req.Price, req.Stock, req.MinStock, req.PaymentMethod, req.LinkedProductID)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/raw-materials/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := rawSvc.DeleteRawMaterial(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= TRANSACTION =================
	api.Post("/checkout", func(c *fiber.Ctx) error {
		type Req struct {
			Items          []database.CartItem `json:"items"`
			TaxRate        float64             `json:"tax_rate"`
			PaymentMethod  string              `json:"payment_method"`
			ShippingFee    float64             `json:"shipping_fee"`
			OrderType      string              `json:"order_type"`
			CustomerName   string              `json:"customer_name"`
			AmountTendered float64             `json:"amount_tendered"`
			ApplyRounding  bool                `json:"apply_rounding"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		res, err := trxSvc.Checkout(req.Items, req.TaxRate, req.PaymentMethod, req.ShippingFee, req.OrderType, req.CustomerName, req.AmountTendered, req.ApplyRounding)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	// ================= PENDING ORDERS =================
	api.Post("/pending-orders", func(c *fiber.Ctx) error {
		type Req struct {
			CustomerName string  `json:"customer_name"`
			ItemsJson    string  `json:"items_json"`
			TaxRate      float64 `json:"tax_rate"`
			IsTaxEnabled bool    `json:"is_tax_enabled"`
			Notes        string  `json:"notes"`
			OrderType    string  `json:"order_type"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		id, err := trxSvc.SavePendingOrder(req.CustomerName, req.ItemsJson, req.TaxRate, req.IsTaxEnabled, req.Notes, req.OrderType)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(fiber.Map{"id": id})
	})

	api.Get("/pending-orders", func(c *fiber.Ctx) error {
		res, err := trxSvc.GetPendingOrders()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/pending-orders/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := trxSvc.DeletePendingOrder(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Put("/pending-orders/:id/notes", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		type Req struct {
			Notes string `json:"notes"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := trxSvc.UpdatePendingOrderNotes(int64(id), req.Notes); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Get("/transactions/today", func(c *fiber.Ctx) error {
		res, err := trxSvc.GetTodayTransactions()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Get("/transactions/summary", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		res, err := trxSvc.GetReportSummary(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/transactions/:id", func(c *fiber.Ctx) error {
		id, err := c.ParamsInt("id")
		if err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := trxSvc.DeleteTransaction(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Post("/transfer", func(c *fiber.Ctx) error {
		type Req struct {
			FromBank string  `json:"from_bank"`
			ToBank   string  `json:"to_bank"`
			Amount   float64 `json:"amount"`
			Notes    string  `json:"notes"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := trxSvc.TransferBalance(req.FromBank, req.ToBank, req.Amount, req.Notes); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= EXPENSES =================
	api.Get("/expenses", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		res, err := expenseSvc.GetExpensesByDateRange(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/expenses", func(c *fiber.Ctx) error {
		type Req struct {
			Description   string  `json:"description"`
			Amount        float64 `json:"amount"`
			PaymentMethod string  `json:"payment_method"`
			Category      string  `json:"category"`
			CreatedAt     string  `json:"created_at"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := expenseSvc.CreateExpense(req.Description, req.Amount, req.PaymentMethod, req.Category, req.CreatedAt); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(201)
	})

	api.Put("/expenses/:id", func(c *fiber.Ctx) error {
		id, err := c.ParamsInt("id")
		if err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		type Req struct {
			PaymentMethod string `json:"payment_method"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := expenseSvc.UpdateExpensePaymentMethod(int64(id), req.PaymentMethod); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Delete("/expenses/:id", func(c *fiber.Ctx) error {
		id, err := c.ParamsInt("id")
		if err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := expenseSvc.DeleteExpense(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= SALARIES =================
	api.Get("/salaries", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		res, err := salarySvc.GetSalaries(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/salaries", func(c *fiber.Ctx) error {
		type Req struct {
			EmployeeName  string  `json:"employee_name"`
			Amount        float64 `json:"amount"`
			Notes         string  `json:"notes"`
			PaidDate      string  `json:"paid_date"`
			PaymentMethod string  `json:"payment_method"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := salarySvc.CreateSalary(req.EmployeeName, req.Amount, req.Notes, req.PaidDate, req.PaymentMethod); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(201)
	})

	api.Delete("/salaries/:id", func(c *fiber.Ctx) error {
		id, _ := c.ParamsInt("id")
		if err := salarySvc.DeleteSalary(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= FINANCE =================
	api.Get("/finance/balances", func(c *fiber.Ctx) error {
		res, err := trxSvc.GetBankBalances()
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/finance/reset", func(c *fiber.Ctx) error {
		type Req struct {
			BankName string `json:"bank_name"`
			Reason   string `json:"reason"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := trxSvc.ResetBankBalance(req.BankName, req.Reason); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Post("/finance/reset-all", func(c *fiber.Ctx) error {
		type Req struct {
			Reason string `json:"reason"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := trxSvc.ResetAllBankBalances(req.Reason); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Post("/finance/add-saldo", func(c *fiber.Ctx) error {
		type Req struct {
			BankName string  `json:"bank_name"`
			Amount   float64 `json:"amount"`
			Notes    string  `json:"notes"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := trxSvc.AddBankBalance(req.BankName, req.Amount, req.Notes); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Get("/finance/transactions/:bank", func(c *fiber.Ctx) error {
		bank := c.Params("bank")
		if bank == "" {
			return c.Status(400).JSON(fiber.Map{"error": "bank name required"})
		}
		entries, err := trxSvc.GetBankTransactions(bank)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(entries)
	})

	api.Post("/export/daily", func(c *fiber.Ctx) error {
		type Req struct {
			Date   string `json:"date"`
			Format string `json:"format"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		filePath, err := expSvc.ExportToExcel(req.Date, req.Date)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(fiber.Map{"filePath": filePath})
	})

	api.Get("/export/excel", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))

		filePath, err := expSvc.ExportToExcel(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}

		return c.Download(filePath)
	})

	api.Get("/export/payroll", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		filePath, err := expSvc.ExportPayrollToExcel(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.Download(filePath)
	})

	api.Get("/export/inventory", func(c *fiber.Ctx) error {
		filePath, err := expSvc.ExportInventoryToExcel()
		if err != nil { return c.Status(500).JSON(fiber.Map{"error": err.Error()}) }
		return c.Download(filePath)
	})

	api.Get("/export/attendance", func(c *fiber.Ctx) error {
		filePath, err := expSvc.ExportAttendanceToExcel()
		if err != nil { return c.Status(500).JSON(fiber.Map{"error": err.Error()}) }
		return c.Download(filePath)
	})

	api.Get("/export/logs", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		filePath, err := expSvc.ExportSystemLogsToExcel(startDate, endDate)
		if err != nil { return c.Status(500).JSON(fiber.Map{"error": err.Error()}) }
		return c.Download(filePath)
	})

	// ================= LOGS =================
	api.Get("/logs", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		res, err := logSvc.GetLogs(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Post("/logs", func(c *fiber.Ctx) error {
		type Req struct {
			EmployeeName string `json:"employee_name"`
			RoleName     string `json:"role_name"`
			Module       string `json:"module"`
			Action       string `json:"action"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := logSvc.CreateLog(req.EmployeeName, req.RoleName, req.Module, req.Action); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(201)
	})

	api.Delete("/logs", func(c *fiber.Ctx) error {
		if err := logSvc.ClearLogs(); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	api.Delete("/logs/:id", func(c *fiber.Ctx) error {
		id, err := c.ParamsInt("id")
		if err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := logSvc.DeleteLog(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	// ================= STOCK OUTS =================
	api.Post("/stock-outs", func(c *fiber.Ctx) error {
		type Req struct {
			ItemType string `json:"item_type"`
			ItemID   int64  `json:"item_id"`
			Quantity int    `json:"quantity"`
			Reason   string `json:"reason"`
			Notes    string `json:"notes"`
		}
		var req Req
		if err := c.BodyParser(&req); err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := stockOutSvc.CreateStockOut(req.ItemType, req.ItemID, req.Quantity, req.Reason, req.Notes); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(201)
	})

	api.Get("/stock-outs", func(c *fiber.Ctx) error {
		startDate := c.Query("start_date", time.Now().Format("2006-01-02"))
		endDate := c.Query("end_date", time.Now().Format("2006-01-02"))
		res, err := stockOutSvc.GetStockOuts(startDate, endDate)
		if err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.JSON(res)
	})

	api.Delete("/stock-outs/:id", func(c *fiber.Ctx) error {
		id, err := c.ParamsInt("id")
		if err != nil {
			return c.Status(400).JSON(fiber.Map{"error": err.Error()})
		}
		if err := stockOutSvc.DeleteStockOut(int64(id)); err != nil {
			return c.Status(500).JSON(fiber.Map{"error": err.Error()})
		}
		return c.SendStatus(200)
	})

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	slog.Info("Server is starting...", "port", port)
	if err := app.Listen(":" + port); err != nil {
		slog.Error("Server failed to start", "error", err)
		os.Exit(1)
	}
}
