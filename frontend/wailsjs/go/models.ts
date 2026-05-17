export namespace database {
	
	export class Attendance {
	    id: number;
	    employee_id: number;
	    employee_name: string;
	    staff_id: string;
	    role: string;
	    avatar: string;
	    shift_name: string;
	    clock_in_time: string;
	    clock_out_time: string;
	    status: string;
	    late_minutes: number;
	
	    static createFrom(source: any = {}) {
	        return new Attendance(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.employee_id = source["employee_id"];
	        this.employee_name = source["employee_name"];
	        this.staff_id = source["staff_id"];
	        this.role = source["role"];
	        this.avatar = source["avatar"];
	        this.shift_name = source["shift_name"];
	        this.clock_in_time = source["clock_in_time"];
	        this.clock_out_time = source["clock_out_time"];
	        this.status = source["status"];
	        this.late_minutes = source["late_minutes"];
	    }
	}
	export class BankBalance {
	    bank_name: string;
	    total_revenue: number;
	    total_expenses: number;
	    balance: number;
	    last_update: string;
	
	    static createFrom(source: any = {}) {
	        return new BankBalance(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.bank_name = source["bank_name"];
	        this.total_revenue = source["total_revenue"];
	        this.total_expenses = source["total_expenses"];
	        this.balance = source["balance"];
	        this.last_update = source["last_update"];
	    }
	}
	export class BankBalanceSummary {
	    balances: BankBalance[];
	    total_all_banks: number;
	
	    static createFrom(source: any = {}) {
	        return new BankBalanceSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.balances = this.convertValues(source["balances"], BankBalance);
	        this.total_all_banks = source["total_all_banks"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CartItem {
	    product_id: number;
	    quantity: number;
	
	    static createFrom(source: any = {}) {
	        return new CartItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.product_id = source["product_id"];
	        this.quantity = source["quantity"];
	    }
	}
	export class Salary {
	    id: number;
	    employee_id: number;
	    employee_name: string;
	    amount: number;
	    notes: string;
	    paid_date: string;
	    payment_method: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new Salary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.employee_id = source["employee_id"];
	        this.employee_name = source["employee_name"];
	        this.amount = source["amount"];
	        this.notes = source["notes"];
	        this.paid_date = source["paid_date"];
	        this.payment_method = source["payment_method"];
	        this.created_at = source["created_at"];
	    }
	}
	export class Expense {
	    id: number;
	    description: string;
	    category: string;
	    amount: number;
	    payment_method: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new Expense(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.description = source["description"];
	        this.category = source["category"];
	        this.amount = source["amount"];
	        this.payment_method = source["payment_method"];
	        this.created_at = source["created_at"];
	    }
	}
	export class TransactionItem {
	    id: number;
	    transaction_id: number;
	    product_id: number;
	    product_name: string;
	    product_price: number;
	    quantity: number;
	    subtotal: number;
	
	    static createFrom(source: any = {}) {
	        return new TransactionItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.transaction_id = source["transaction_id"];
	        this.product_id = source["product_id"];
	        this.product_name = source["product_name"];
	        this.product_price = source["product_price"];
	        this.quantity = source["quantity"];
	        this.subtotal = source["subtotal"];
	    }
	}
	export class Transaction {
	    id: number;
	    total_amount: number;
	    shipping_fee: number;
	    amount_tendered: number;
	    change_amount: number;
	    payment_method: string;
	    order_type: string;
	    customer_name: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new Transaction(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.total_amount = source["total_amount"];
	        this.shipping_fee = source["shipping_fee"];
	        this.amount_tendered = source["amount_tendered"];
	        this.change_amount = source["change_amount"];
	        this.payment_method = source["payment_method"];
	        this.order_type = source["order_type"];
	        this.customer_name = source["customer_name"];
	        this.created_at = source["created_at"];
	    }
	}
	export class TransactionWithItems {
	    transaction: Transaction;
	    items: TransactionItem[];
	
	    static createFrom(source: any = {}) {
	        return new TransactionWithItems(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.transaction = this.convertValues(source["transaction"], Transaction);
	        this.items = this.convertValues(source["items"], TransactionItem);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class DailySummary {
	    date: string;
	    total_transactions: number;
	    total_revenue: number;
	    total_expenses: number;
	    total_salaries: number;
	    net_profit: number;
	    transactions: TransactionWithItems[];
	    attendances: Attendance[];
	    expenses: Expense[];
	    salaries: Salary[];
	    category_breakdown: Record<string, number>;
	
	    static createFrom(source: any = {}) {
	        return new DailySummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.date = source["date"];
	        this.total_transactions = source["total_transactions"];
	        this.total_revenue = source["total_revenue"];
	        this.total_expenses = source["total_expenses"];
	        this.total_salaries = source["total_salaries"];
	        this.net_profit = source["net_profit"];
	        this.transactions = this.convertValues(source["transactions"], TransactionWithItems);
	        this.attendances = this.convertValues(source["attendances"], Attendance);
	        this.expenses = this.convertValues(source["expenses"], Expense);
	        this.salaries = this.convertValues(source["salaries"], Salary);
	        this.category_breakdown = source["category_breakdown"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Employee {
	    id: number;
	    staff_id: string;
	    name: string;
	    role: string;
	    role_id: number;
	    permissions: string[];
	    avatar: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new Employee(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.staff_id = source["staff_id"];
	        this.name = source["name"];
	        this.role = source["role"];
	        this.role_id = source["role_id"];
	        this.permissions = source["permissions"];
	        this.avatar = source["avatar"];
	        this.created_at = source["created_at"];
	    }
	}
	export class EmployeePublic {
	    id: number;
	    staff_id: string;
	    name: string;
	    role: string;
	    role_id: number;
	    permissions: string[];
	    pin: string;
	    password: string;
	    avatar: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new EmployeePublic(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.staff_id = source["staff_id"];
	        this.name = source["name"];
	        this.role = source["role"];
	        this.role_id = source["role_id"];
	        this.permissions = source["permissions"];
	        this.pin = source["pin"];
	        this.password = source["password"];
	        this.avatar = source["avatar"];
	        this.created_at = source["created_at"];
	    }
	}
	
	export class PendingOrder {
	    id: number;
	    customer_name: string;
	    items_json: string;
	    tax_rate: number;
	    is_tax_enabled: boolean;
	    notes: string;
	    order_type: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new PendingOrder(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.customer_name = source["customer_name"];
	        this.items_json = source["items_json"];
	        this.tax_rate = source["tax_rate"];
	        this.is_tax_enabled = source["is_tax_enabled"];
	        this.notes = source["notes"];
	        this.order_type = source["order_type"];
	        this.created_at = source["created_at"];
	    }
	}
	export class Product {
	    id: number;
	    name: string;
	    sku: string;
	    price: number;
	    stock: number;
	    min_stock: number;
	    category: string;
	    image_url: string;
	    created_at: string;
	    updated_at: string;
	
	    static createFrom(source: any = {}) {
	        return new Product(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.sku = source["sku"];
	        this.price = source["price"];
	        this.stock = source["stock"];
	        this.min_stock = source["min_stock"];
	        this.category = source["category"];
	        this.image_url = source["image_url"];
	        this.created_at = source["created_at"];
	        this.updated_at = source["updated_at"];
	    }
	}
	export class RawMaterial {
	    id: number;
	    name: string;
	    sku: string;
	    price: number;
	    stock: number;
	    min_stock: number;
	    payment_method: string;
	    linked_product_id?: number;
	    linked_product_name: string;
	    created_at: string;
	    updated_at: string;
	
	    static createFrom(source: any = {}) {
	        return new RawMaterial(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.sku = source["sku"];
	        this.price = source["price"];
	        this.stock = source["stock"];
	        this.min_stock = source["min_stock"];
	        this.payment_method = source["payment_method"];
	        this.linked_product_id = source["linked_product_id"];
	        this.linked_product_name = source["linked_product_name"];
	        this.created_at = source["created_at"];
	        this.updated_at = source["updated_at"];
	    }
	}
	export class Role {
	    id: number;
	    name: string;
	    permissions: string;
	    is_system: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Role(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.permissions = source["permissions"];
	        this.is_system = source["is_system"];
	    }
	}
	
	export class Schedule {
	    id: number;
	    employee_id: number;
	    employee_name: string;
	    shift_id: number;
	    shift_name: string;
	    date: string;
	    is_off: boolean;
	
	    static createFrom(source: any = {}) {
	        return new Schedule(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.employee_id = source["employee_id"];
	        this.employee_name = source["employee_name"];
	        this.shift_id = source["shift_id"];
	        this.shift_name = source["shift_name"];
	        this.date = source["date"];
	        this.is_off = source["is_off"];
	    }
	}
	export class Shift {
	    id: number;
	    name: string;
	    start_time: string;
	    end_time: string;
	
	    static createFrom(source: any = {}) {
	        return new Shift(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.start_time = source["start_time"];
	        this.end_time = source["end_time"];
	    }
	}
	export class StockOut {
	    id: number;
	    item_type: string;
	    item_id: number;
	    item_name: string;
	    quantity: number;
	    reason: string;
	    notes: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new StockOut(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.item_type = source["item_type"];
	        this.item_id = source["item_id"];
	        this.item_name = source["item_name"];
	        this.quantity = source["quantity"];
	        this.reason = source["reason"];
	        this.notes = source["notes"];
	        this.created_at = source["created_at"];
	    }
	}
	export class SystemLog {
	    id: number;
	    employee_name: string;
	    role_name: string;
	    module: string;
	    action: string;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new SystemLog(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.employee_name = source["employee_name"];
	        this.role_name = source["role_name"];
	        this.module = source["module"];
	        this.action = source["action"];
	        this.created_at = source["created_at"];
	    }
	}
	
	

}

export namespace services {
	
	export class BankTransactionEntry {
	    id: number;
	    type: string;
	    source: string;
	    description: string;
	    amount: number;
	    created_at: string;
	
	    static createFrom(source: any = {}) {
	        return new BankTransactionEntry(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.type = source["type"];
	        this.source = source["source"];
	        this.description = source["description"];
	        this.amount = source["amount"];
	        this.created_at = source["created_at"];
	    }
	}
	export class ReceiptItem {
	    name: string;
	    quantity: number;
	    price: number;
	    subtotal: number;
	
	    static createFrom(source: any = {}) {
	        return new ReceiptItem(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.quantity = source["quantity"];
	        this.price = source["price"];
	        this.subtotal = source["subtotal"];
	    }
	}
	export class ReceiptData {
	    store_name: string;
	    store_address: string;
	    transaction_id: string;
	    cashier_name: string;
	    items: ReceiptItem[];
	    subtotal: number;
	    tax_rate: number;
	    tax_amount: number;
	    shipping_fee: number;
	    final_total: number;
	    payment_method: string;
	    order_type: string;
	    customer_name: string;
	
	    static createFrom(source: any = {}) {
	        return new ReceiptData(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.store_name = source["store_name"];
	        this.store_address = source["store_address"];
	        this.transaction_id = source["transaction_id"];
	        this.cashier_name = source["cashier_name"];
	        this.items = this.convertValues(source["items"], ReceiptItem);
	        this.subtotal = source["subtotal"];
	        this.tax_rate = source["tax_rate"];
	        this.tax_amount = source["tax_amount"];
	        this.shipping_fee = source["shipping_fee"];
	        this.final_total = source["final_total"];
	        this.payment_method = source["payment_method"];
	        this.order_type = source["order_type"];
	        this.customer_name = source["customer_name"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class UpdateInfo {
	    available: boolean;
	    current_version: string;
	    latest_version: string;
	    download_url: string;
	    release_notes: string;
	    published_at: string;
	    file_size: number;
	
	    static createFrom(source: any = {}) {
	        return new UpdateInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.available = source["available"];
	        this.current_version = source["current_version"];
	        this.latest_version = source["latest_version"];
	        this.download_url = source["download_url"];
	        this.release_notes = source["release_notes"];
	        this.published_at = source["published_at"];
	        this.file_size = source["file_size"];
	    }
	}

}

