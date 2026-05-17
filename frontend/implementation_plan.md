# Desktop POS System — Implementation Plan

A complete, standalone Desktop POS System with token-based attendance, built with **Wails v2 (Go)**, **Next.js + Tailwind CSS**, and **SQLite**.

---

## User Review Required

> [!IMPORTANT]
> **Go and Wails CLI are NOT installed** on your system. They must be installed before we can proceed. I will install them as part of Step 0 below. Node.js v24.5.0 and npm 11.5.1 are ready.

> [!IMPORTANT]
> **Google Sheets Export** requires a Google Cloud service account with a `credentials.json` key file. You will need to:
> 1. Create a Google Cloud project & enable the Google Sheets API
> 2. Create a service account and download the JSON key
> 3. Share your target Google Sheet with the service account email (Editor permission)
> 4. Provide the **Spreadsheet ID** and place `credentials.json` next to the `.exe`
>
> **Should I implement this feature now with a placeholder config, or skip it until you have the credentials ready?**

> [!WARNING]
> **SQLite Driver Choice**: I will use `modernc.org/sqlite` (pure Go) instead of `mattn/go-sqlite3` (requires CGO + GCC). This avoids needing a C compiler on your Windows machine and simplifies the build. Performance is nearly identical for a POS app.

---

## Architecture Overview

```mermaid
graph TB
    subgraph "Windows Desktop App (.exe)"
        subgraph "Wails v2 Runtime"
            FE["Next.js Frontend<br/>(Tailwind CSS)"]
            BE["Go Backend<br/>(Wails Bindings)"]
            DB["SQLite Database<br/>(pos_data.db)"]
        end
        GS["Google Sheets API<br/>(Daily Export)"]
    end
    
    FE <-->|"Wails JS Bindings"| BE
    BE <-->|"database/sql"| DB
    BE -->|"sheets/v4 SDK"| GS
```

---

## Proposed Changes

### Step 0 — Prerequisites Installation

Install Go and Wails CLI on the system.

```powershell
# Install Go via winget
winget install GoLang.Go

# After restarting terminal, install Wails CLI
go install github.com/wailsapp/wails/v2/cmd/wails@latest

# Verify
go version
wails doctor
```

---

### Step 1 — Project Scaffolding

#### Scaffold with Wails CLI
```powershell
cd "c:\Users\andhy\OneDrive\Dokumen\Project POS"
wails init -n pos-desktop -t nextjs
cd pos-desktop
```

#### Configure Next.js with Tailwind CSS
The Next.js template ships with basic config. We will add Tailwind CSS, configure `next.config.js` for static export, and set up the design system.

```powershell
cd frontend
npm install tailwindcss @tailwindcss/postcss postcss
```

#### [MODIFY] `wails.json`
Configure the frontend build commands and app metadata (title, width, height).

---

### Step 2 — Database Schema (SQLite)

#### [NEW] `database/database.go`
- SQLite connection manager using `modernc.org/sqlite`
- `InitDB()` function that creates/opens `pos_data.db` in the executable's directory
- Auto-migration: creates all tables on first run
- WAL mode for better concurrency

#### [NEW] `database/models.go`
Go structs for all entities:

| Table | Fields |
|---|---|
| `products` | `id` (INTEGER PK), `name` (TEXT), `sku` (TEXT UNIQUE), `price` (REAL), `stock` (INTEGER), `image_url` (TEXT) |
| `transactions` | `id` (INTEGER PK), `total_amount` (REAL), `created_at` (DATETIME) |
| `transaction_items` | `id` (INTEGER PK), `transaction_id` (FK), `product_id` (FK), `quantity` (INTEGER), `subtotal` (REAL) |
| `attendance_tokens` | `id` (INTEGER PK), `token_code` (TEXT), `generated_date` (DATE UNIQUE), `is_active` (BOOLEAN) |
| `attendances` | `id` (INTEGER PK), `employee_name` (TEXT), `clock_in_time` (DATETIME), `token_used` (TEXT) |

---

### Step 3 — Backend Logic (Go / Wails Bindings)

#### [MODIFY] `app.go`
Refactor the auto-generated `App` struct to hold a `*sql.DB` reference. Add lifecycle hooks (`startup`, `beforeClose`).

#### [NEW] `services/product_service.go`
CRUD operations bound to Wails frontend:
- `GetAllProducts() []Product`
- `GetProductByID(id int) Product`
- `CreateProduct(p Product) error`
- `UpdateProduct(p Product) error`
- `DeleteProduct(id int) error`
- `SearchProducts(query string) []Product`

#### [NEW] `services/transaction_service.go`
- `Checkout(items []CartItem) (Transaction, error)` — records transaction, reduces stock in a single DB transaction (atomicity)
- `GetTransactions(date string) []Transaction`
- `GetTransactionDetails(id int) TransactionWithItems`
- `GetDailySummary(date string) DailySummary`

#### [NEW] `services/attendance_service.go`
- `GenerateDailyToken() (string, error)` — creates a random 6-char alphanumeric code, deactivates previous tokens
- `GetTodayToken() (string, error)` — admin function to view today's token
- `ClockIn(employeeName, tokenCode string) error` — validates token against today's active token
- `GetTodayAttendances() []Attendance`

#### [NEW] `services/export_service.go`
- `ExportDailyRecap(date string) error` — exports transactions + attendances to Google Sheets
- Uses `google.golang.org/api/sheets/v4` with service account credentials

---

### Step 4 — Frontend UI/UX (Next.js + Tailwind CSS)

Design philosophy: **Modern, dark-themed POS** inspired by Olsera/Square/Toast with glassmorphism, smooth transitions, and touch-friendly buttons.

#### [MODIFY] `frontend/src/app/globals.css`
Design system with CSS custom properties, dark theme colors, glassmorphism utilities.

#### [NEW] `frontend/src/app/layout.tsx`
Root layout with Inter font, sidebar navigation, global providers.

#### [NEW] `frontend/src/app/page.tsx` — POS Dashboard
Two-column layout:
- **Left pane (65%)**: Product grid with search bar, category filters, product cards showing image + name + price
- **Right pane (35%)**: Cart summary with item list, quantity controls, subtotals, total, and large "Checkout" button

#### [NEW] `frontend/src/app/attendance/page.tsx` — Attendance Screen
- Clean card-based UI for employee clock-in
- Input fields for employee name + 6-digit token
- Today's attendance log table
- Admin section to generate/view daily token

#### [NEW] `frontend/src/app/inventory/page.tsx` — Inventory Management
- Product table with inline editing
- Add/Edit product modal with image upload
- Stock level indicators (low stock warnings)

#### [NEW] `frontend/src/app/reports/page.tsx` — Reports & Export
- Daily transaction summary with charts
- Attendance report
- "Export to Google Sheets" button

#### [NEW] `frontend/src/components/`
Reusable components:
- `Sidebar.tsx` — Navigation sidebar
- `ProductCard.tsx` — Grid product card
- `CartPanel.tsx` — Shopping cart sidebar
- `Modal.tsx` — Reusable modal component
- `Toast.tsx` — Notification toasts
- `TokenInput.tsx` — 6-digit token input with individual boxes

---

### Step 5 — Compilation Target (Windows)

#### [MODIFY] `wails.json`
Ensure build config targets Windows with proper metadata:
```json
{
  "name": "POS Desktop",
  "outputfilename": "POSDesktop",
  "frontend:install": "npm install",
  "frontend:build": "npm run build && npm run export",
  "author": { "name": "Developer" }
}
```

#### Database file location
In production, the `.db` file is stored next to the `.exe`:
```go
func getDBPath() string {
    exe, _ := os.Executable()
    return filepath.Join(filepath.Dir(exe), "pos_data.db")
}
```

#### Build command
```powershell
wails build
# Output: build/bin/POSDesktop.exe
```

---

## File Tree (Final Structure)

```
pos-desktop/
├── build/
│   └── bin/                    # Compiled .exe output
├── database/
│   ├── database.go             # DB connection & migrations
│   └── models.go               # Go structs
├── services/
│   ├── product_service.go      # Product CRUD
│   ├── transaction_service.go  # Checkout & transactions
│   ├── attendance_service.go   # Token & clock-in
│   └── export_service.go       # Google Sheets export
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── globals.css     # Design system
│   │   │   ├── layout.tsx      # Root layout + sidebar
│   │   │   ├── page.tsx        # POS Dashboard
│   │   │   ├── attendance/
│   │   │   │   └── page.tsx    # Attendance screen
│   │   │   ├── inventory/
│   │   │   │   └── page.tsx    # Inventory management
│   │   │   └── reports/
│   │   │       └── page.tsx    # Reports & export
│   │   ├── components/
│   │   │   ├── Sidebar.tsx
│   │   │   ├── ProductCard.tsx
│   │   │   ├── CartPanel.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Toast.tsx
│   │   │   └── TokenInput.tsx
│   │   └── wailsjs/            # Auto-generated bindings
│   ├── next.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   └── package.json
├── main.go                     # Wails entry point
├── app.go                      # App struct + bindings
├── go.mod
├── go.sum
└── wails.json                  # Wails project config
```

---

## Open Questions

> [!IMPORTANT]
> 1. **Google Sheets**: Do you have a Google Cloud service account ready, or should I implement the export with a placeholder that you'll configure later?

> [!IMPORTANT]
> 2. **Product Images**: How would you like to handle product images? Options:
>    - **A)** Store images as files in a local `images/` folder next to the .exe (recommended for desktop)
>    - **B)** Store images as base64 in the SQLite database
>    - **C)** Use URL references to external images

> [!WARNING]
> 3. **Go + Wails Installation**: I need to install Go and Wails CLI on your system via `winget install GoLang.Go` and `go install github.com/wailsapp/wails/v2/cmd/wails@latest`. Is this OK?

---

## Verification Plan

### Automated Tests
1. `wails doctor` — Verify build environment is ready
2. `wails dev` — Run the app in development mode, verify frontend loads
3. Test all CRUD operations via the UI
4. Test checkout flow: add products to cart → checkout → verify stock reduction
5. Test attendance: generate token → clock in → verify attendance log

### Manual Verification
1. `wails build` — Compile to `.exe`, run standalone
2. Verify `.db` file is created next to `.exe`
3. Test all screens on a real touch display (if available)
