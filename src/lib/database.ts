import Database from "@tauri-apps/plugin-sql";
import { appConfigDir } from "@tauri-apps/api/path";
import { SCHEMA_SQL } from "./schema-sql";

let db: Database | null = null;

export async function getDb() {
  if (db) return db;

  // Prefer a writable location under the app's config directory
  try {
    // Only available in Tauri; guard for web builds
    const cfgDir = await appConfigDir();
    const normalized = cfgDir.endsWith("/") ? cfgDir : cfgDir + "/";
    // Open in read-write-create mode
    db = await Database.load(`sqlite:${normalized}pos.db?mode=rwc`);
  } catch {
    // Fallback: relative path (dev/web), attempt read-write-create
    db = await Database.load("sqlite:pos.db?mode=rwc");
  }
  return db;
}

export async function initDb() {
  try {
    const database = await getDb();

    // Improved splitting logic to handle statements correctly
    const statements = SCHEMA_SQL.replace(/\r/g, "")
      .replace(/--.*$/gm, "") // Remove comments
      .split(/;(?:\s*\n|$)/g) // Split by semicolon at end of line or EOF
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    console.log(`Executing ${statements.length} schema statements...`);
    for (const [index, statement] of statements.entries()) {
      try {
        await database.execute(statement);
      } catch (err) {
        // Log errors for debugging, but keep going for IF NOT EXISTS
        if (!statement.includes("IF NOT EXISTS")) {
          console.error(`Statement ${index + 1} failed:`, err);
          console.error("Statement content:", statement);
        }
      }
    }

    // Run Migrations (Add missing columns for existing tables)
    await runMigrations(database);

    // Check if we need to seed
    const products = await database.select<any[]>(
      "SELECT product_id FROM products LIMIT 1",
    );
    if (products.length === 0) {
      console.log("Database empty, running comprehensive seeding...");
      await seedData(database);
    }

    console.log("Database initialized successfully");
  } catch (error) {
    console.error("Failed to initialize database:", error);
    throw error;
  }
}

async function runMigrations(db: Database) {
  try {
    console.log("Running database migrations...");

    // Ensure pos_settings table exists
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS pos_settings (
          settings_id INTEGER PRIMARY KEY AUTOINCREMENT,
          store_id INTEGER NOT NULL,
          printer_paper_width_mm INTEGER DEFAULT 80,
          font_scale DECIMAL(3,2) DEFAULT 1.0,
          margin_top_mm INTEGER DEFAULT 5,
          margin_bottom_mm INTEGER DEFAULT 5,
          layout_style VARCHAR(50) DEFAULT 'compact',
          header_text TEXT,
          footer_text TEXT,
          logo_url TEXT,
          item_columns TEXT,
          include_barcode BOOLEAN DEFAULT 0,
          include_qr BOOLEAN DEFAULT 0,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } catch (err) {
      console.error("Failed to ensure pos_settings table:", err);
    }

    // Migration helper to add columns safely
    const addColumnIfNeeded = async (
      tableName: string,
      columnName: string,
      columnDef: string,
    ) => {
      try {
        const columns = await db.select<any[]>(
          `PRAGMA table_info(${tableName})`,
        );
        if (!columns.some((c) => c.name === columnName)) {
          console.log(`Migrating: Adding ${columnName} to ${tableName}`);
          await db.execute(
            `ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`,
          );
          console.log(
            `Column ${columnName} added to ${tableName} successfully`,
          );
        }
      } catch (err) {
        console.error(`Failed to migrate ${tableName}.${columnName}:`, err);
      }
    };

    // 0. inventory_transactions migrations (Legacy check)
    try {
      const columns = await db.select<any[]>("PRAGMA table_info(inventory_transactions)");
      const hasInventoryId = columns.some(c => c.name === 'inventory_id');
      const hasQuantityColumn = columns.some(c => c.name === 'quantity');
      
      if (columns.length > 0 && (hasInventoryId || !hasQuantityColumn)) {
        console.log("Migrating inventory_transactions: Schema mismatch detected. Recreating table...");
        await db.execute("DROP TABLE IF EXISTS inventory_transactions");
        await db.execute(`
          CREATE TABLE inventory_transactions (
            transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
            product_id INTEGER NOT NULL,
            store_id INTEGER NOT NULL,
            transaction_type VARCHAR(50) NOT NULL,
            quantity INTEGER NOT NULL,
            quantity_before INTEGER NOT NULL,
            quantity_after INTEGER NOT NULL,
            reason VARCHAR(255),
            notes TEXT,
            created_by INTEGER,
            transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (product_id) REFERENCES products(product_id),
            FOREIGN KEY (store_id) REFERENCES stores(store_id),
            FOREIGN KEY (created_by) REFERENCES users(user_id)
          )
        `);
      }
    } catch (err) {
      console.error("Inventory transactions migration failed:", err);
    }

    // 0.1 Pricing tables migrations
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS price_lists (
          price_list_id INTEGER PRIMARY KEY AUTOINCREMENT,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          customer_type VARCHAR(50),
          priority INTEGER DEFAULT 0,
          is_active BOOLEAN DEFAULT 1,
          start_date DATE,
          end_date DATE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`
        CREATE TABLE IF NOT EXISTS price_list_items (
          price_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
          price_list_id INTEGER NOT NULL,
          product_id INTEGER NOT NULL,
          variant_id INTEGER,
          price DECIMAL(10, 2) NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (price_list_id) REFERENCES price_lists(price_list_id),
          FOREIGN KEY (product_id) REFERENCES products(product_id),
          FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
        )
      `);
    } catch (err) {
       console.error("Pricing tables migration failed:", err);
    }

    // 1. sales_orders migrations
    await addColumnIfNeeded("sales_orders", "cashier_id", "INTEGER");
    await addColumnIfNeeded("sales_orders", "sales_associate_id", "INTEGER");
    await addColumnIfNeeded("sales_orders", "promotion_id", "INTEGER");
    await addColumnIfNeeded(
      "sales_orders",
      "order_date",
      "TIMESTAMP DEFAULT CURRENT_TIMESTAMP",
    );
    await addColumnIfNeeded(
      "sales_orders",
      "points_earned",
      "INTEGER DEFAULT 0",
    );
    await addColumnIfNeeded(
      "sales_orders",
      "points_redeemed",
      "INTEGER DEFAULT 0",
    );
     // 1.1 sales_order_items migrations
    await addColumnIfNeeded("sales_order_items", "variant_id", "INTEGER");

    // 2. categories migrations
    await addColumnIfNeeded(
      "categories",
      "color",
      "VARCHAR(50) DEFAULT '#10b981'",
    );
    await addColumnIfNeeded(
      "categories",
      "icon",
      "VARCHAR(50) DEFAULT 'Package'",
    );

    // 3. stores migrations
    await addColumnIfNeeded("stores", "organization_id", "INTEGER");
    await addColumnIfNeeded("stores", "address", "TEXT");
    await addColumnIfNeeded("stores", "phone", "VARCHAR(50)");
    await addColumnIfNeeded("stores", "email", "VARCHAR(255)");
    await addColumnIfNeeded("stores", "is_active", "BOOLEAN DEFAULT 1");
    await addColumnIfNeeded("stores", "store_type", "VARCHAR(50)");
    await addColumnIfNeeded("stores", "address_line1", "TEXT");
    await addColumnIfNeeded("stores", "city", "VARCHAR(100)");
    await addColumnIfNeeded("stores", "postal_code", "VARCHAR(20)");
    await addColumnIfNeeded("stores", "logo_url", "TEXT");

    // 4. customers migrations
    await addColumnIfNeeded(
      "customers",
      "customer_type",
      "VARCHAR(20) DEFAULT 'retail'",
    );

    // 4.1 customer_addresses migrations
    await addColumnIfNeeded("customer_addresses", "address_line2", "TEXT");
    await addColumnIfNeeded("customer_addresses", "state_province", "VARCHAR(100)");

    // 5. products migrations
    await addColumnIfNeeded("products", "image_url", "TEXT");
    await addColumnIfNeeded("products", "has_warranty", "BOOLEAN DEFAULT 0");
    await addColumnIfNeeded("products", "has_variants", "BOOLEAN DEFAULT 0");
    await addColumnIfNeeded("products", "is_bundle", "BOOLEAN DEFAULT 0");

    // 6. users migrations
    await addColumnIfNeeded("users", "role", "VARCHAR(50)");
    await addColumnIfNeeded("users", "status", "VARCHAR(20) DEFAULT 'active'");
    
    // Migrate is_active to status if is_active exists
    try {
      const userColumns = await db.select<any[]>("PRAGMA table_info(users)");
      if (userColumns.some(c => c.name === 'is_active')) {
        console.log("Migrating users.is_active to users.status...");
        await db.execute("UPDATE users SET status = 'active' WHERE is_active = 1 AND (status IS NULL OR status = 'active')");
        await db.execute("UPDATE users SET status = 'inactive' WHERE is_active = 0 AND (status IS NULL OR status = 'active')");
      }
    } catch (err) {
      console.error("Failed to migrate users.status:", err);
    }

    // 7. employees migrations
    await addColumnIfNeeded("employees", "organization_id", "INTEGER");
    await addColumnIfNeeded(
      "employees",
      "employment_status",
      "VARCHAR(20) DEFAULT 'active'",
    );
    await addColumnIfNeeded("employees", "position", "VARCHAR(100)");

    // 8. employee_time_clock migrations
    await addColumnIfNeeded("employee_time_clock", "store_id", "INTEGER");
    await addColumnIfNeeded("employee_time_clock", "break_start", "TIMESTAMP");
    await addColumnIfNeeded("employee_time_clock", "break_end", "TIMESTAMP");
    await addColumnIfNeeded(
      "employee_time_clock",
      "total_hours",
      "DECIMAL(10,2)",
    );

    // 9. promotions migrations
    await addColumnIfNeeded("promotions", "promotion_type", "VARCHAR(50)");
    await addColumnIfNeeded("promotions", "discount_value", "DECIMAL(10, 2)");
    await addColumnIfNeeded("promotions", "total_usage_limit", "INTEGER");
    await addColumnIfNeeded("promotions", "times_used", "INTEGER DEFAULT 0");
    await addColumnIfNeeded("promotions", "created_at", "TIMESTAMP DEFAULT CURRENT_TIMESTAMP");
    await addColumnIfNeeded("promotions", "updated_at", "TIMESTAMP DEFAULT CURRENT_TIMESTAMP");

    // Migrate legacy promotions columns
    try {
      const promoColumns = await db.select<any[]>("PRAGMA table_info(promotions)");
      if (promoColumns.some(c => c.name === 'discount_type') && !promoColumns.some(c => c.name === 'promotion_type_migrated')) {
         console.log("Migrating legacy promotions data...");
         await db.execute("UPDATE promotions SET promotion_type = discount_type WHERE promotion_type IS NULL");
         // Mark as migrated to avoid repeat
         await addColumnIfNeeded("promotions", "promotion_type_migrated", "BOOLEAN DEFAULT 1");
      }
      if (promoColumns.some(c => c.name === 'usage_limit')) {
         await db.execute("UPDATE promotions SET total_usage_limit = usage_limit WHERE total_usage_limit IS NULL");
      }
    } catch (err) {
      console.error("Promotions data migration failed:", err);
    }

    // 10. gift_cards migrations
    await addColumnIfNeeded(
      "gift_cards",
      "status",
      "VARCHAR(20) DEFAULT 'active'",
    );

    // 11. pos_settings customization migrations
    await addColumnIfNeeded(
      "pos_settings",
      "show_store_info",
      "BOOLEAN DEFAULT 1",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "show_customer_info",
      "BOOLEAN DEFAULT 1",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "show_cashier",
      "BOOLEAN DEFAULT 1",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "show_order_number",
      "BOOLEAN DEFAULT 1",
    );
    await addColumnIfNeeded("pos_settings", "show_prices", "BOOLEAN DEFAULT 1");
    await addColumnIfNeeded("pos_settings", "show_taxes", "BOOLEAN DEFAULT 0");
    await addColumnIfNeeded(
      "pos_settings",
      "show_discounts",
      "BOOLEAN DEFAULT 1",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "print_to_pdf",
      "BOOLEAN DEFAULT 1",
    );
    await addColumnIfNeeded("pos_settings", "return_policy", "TEXT");
    await addColumnIfNeeded("pos_settings", "custom_sections", "TEXT");
    await addColumnIfNeeded(
      "pos_settings",
      "content_spacing_mm",
      "INTEGER DEFAULT 2",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "section_spacing_mm",
      "INTEGER DEFAULT 3",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "item_row_padding_px",
      "INTEGER DEFAULT 4",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "separator_style",
      "VARCHAR(20) DEFAULT 'dashed'",
    );
    await addColumnIfNeeded(
      "pos_settings",
      "separator_thickness",
      "INTEGER DEFAULT 1",
    );

    // 12. Hardware settings table
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS pos_hardware_settings (
          hardware_id INTEGER PRIMARY KEY AUTOINCREMENT,
          store_id INTEGER NOT NULL,
          printer_type VARCHAR(20) DEFAULT 'thermal_80',
          printer_interface VARCHAR(20) DEFAULT 'system',
          printer_address TEXT,
          printer_vendor_id VARCHAR(10),
          printer_product_id VARCHAR(10),
          scanner_mode VARCHAR(20) DEFAULT 'keyboard_wedge',
          scanner_vendor_id VARCHAR(10),
          scanner_product_id VARCHAR(10),
          cash_drawer_enabled BOOLEAN DEFAULT 0,
          cash_drawer_pulse_ms INTEGER DEFAULT 100,
          scale_port TEXT,
          scale_baud_rate INTEGER DEFAULT 9600,
          card_reader_device TEXT,
          driver_notes TEXT,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
    } catch (err) {
      console.error("Failed to ensure pos_hardware_settings table:", err);
    }

    // 6. Ensure critical records exist
    try {
      await db.execute(
        "INSERT OR IGNORE INTO organizations (organization_id, org_code, name, status) VALUES (1, 'ORG001', 'Main Organization', 'active')",
      );
      await db.execute(
        "INSERT OR IGNORE INTO branches (branch_id, organization_id, branch_code, name, status) VALUES (1, 1, 'BR001', 'Main Branch', 'active')",
      );
      await db.execute(
        "INSERT OR IGNORE INTO customers (customer_id, organization_id, customer_code, first_name, last_name, customer_type) VALUES (1, 1, 'GUEST', 'Guest', 'Customer', 'retail')",
      );
      await db.execute(
        "INSERT OR IGNORE INTO stores (store_id, store_code, name, address, phone, is_active) VALUES (1, 'MAIN', 'Main Store', 'Headquarters', '555-0100', 1)",
      );
    } catch (err) {
      console.error("Critical records seeding failed:", err);
    }
  
    // Helper for table existence check
    const tableExists = async (tableName: string) => {
      const result = await db.select<any[]>(
        "SELECT name FROM sqlite_master WHERE type='table' AND name=?",
        [tableName]
      );
      return result.length > 0;
    };

    // 13. Finance Module Tables Migration
    if (!(await tableExists('account_types'))) {
      console.log('Migrating: Creating account_types table');
      await db.execute(`
        CREATE TABLE IF NOT EXISTS account_types (
          account_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
          type_code VARCHAR(50) UNIQUE NOT NULL,
          name VARCHAR(100) NOT NULL,
          category VARCHAR(50) NOT NULL,
          normal_balance VARCHAR(20) NOT NULL,
          is_system_type BOOLEAN DEFAULT 0
        )
      `);
      // Seed default account types immediately
      await db.execute(`
        INSERT OR IGNORE INTO account_types (type_code, name, category, normal_balance, is_system_type) VALUES
        ('CASH', 'Cash', 'asset', 'debit', 1),
        ('BANK', 'Bank', 'asset', 'debit', 1),
        ('AR', 'Accounts Receivable', 'asset', 'debit', 1),
        ('INV', 'Inventory', 'asset', 'debit', 1),
        ('FA', 'Fixed Assets', 'asset', 'debit', 1),
        ('AP', 'Accounts Payable', 'liability', 'credit', 1),
        ('STL', 'Short Term Liability', 'liability', 'credit', 1),
        ('LTL', 'Long Term Liability', 'liability', 'credit', 1),
        ('EQ', 'Owner Equity', 'equity', 'credit', 1),
        ('RE', 'Retained Earnings', 'equity', 'credit', 1),
        ('REV', 'Revenue', 'revenue', 'credit', 1),
        ('COGS', 'Cost of Goods Sold', 'expense', 'debit', 1),
        ('EXP', 'Operating Expense', 'expense', 'debit', 1)
      `);
    }

    if (!(await tableExists('chart_of_accounts'))) {
       console.log('Migrating: Creating chart_of_accounts table');
       await db.execute(`
        CREATE TABLE IF NOT EXISTS chart_of_accounts (
            account_id INTEGER PRIMARY KEY AUTOINCREMENT,
            organization_id INTEGER NOT NULL,
            parent_account_id INTEGER,
            account_code VARCHAR(50) UNIQUE NOT NULL,
            account_name VARCHAR(255) NOT NULL,
            account_type_id INTEGER NOT NULL,
            account_type VARCHAR(50) NOT NULL,
            account_subtype VARCHAR(100),
            normal_balance VARCHAR(20) NOT NULL,
            level INTEGER DEFAULT 1,
            description TEXT,
            opening_balance DECIMAL(15, 2) DEFAULT 0,
            current_balance DECIMAL(15, 2) DEFAULT 0,
            is_system_account BOOLEAN DEFAULT 0,
            is_active BOOLEAN DEFAULT 1,
            is_bank_account BOOLEAN DEFAULT 0,
            bank_account_id INTEGER,
            tax_id INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
            FOREIGN KEY (parent_account_id) REFERENCES chart_of_accounts(account_id),
            FOREIGN KEY (account_type_id) REFERENCES account_types(account_type_id),
            FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(bank_account_id),
            FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id)
        )
       `);
    }
    
    if (!(await tableExists('tax_rates'))) {
       console.log('Migrating: Creating tax_rates table');
       await db.execute(`
        CREATE TABLE IF NOT EXISTS tax_rates (
            tax_id INTEGER PRIMARY KEY AUTOINCREMENT,
            organization_id INTEGER NOT NULL,
            tax_name VARCHAR(100) NOT NULL,
            tax_code VARCHAR(50) UNIQUE NOT NULL,
            rate DECIMAL(5, 4) NOT NULL,
            tax_type VARCHAR(50) DEFAULT 'percentage',
            is_compound BOOLEAN DEFAULT 0,
            is_active BOOLEAN DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
        )
       `);
    }

    if (!(await tableExists('bank_accounts'))) {
       console.log('Migrating: Creating bank_accounts table');
       await db.execute(`
        CREATE TABLE IF NOT EXISTS bank_accounts (
            bank_account_id INTEGER PRIMARY KEY AUTOINCREMENT,
            organization_id INTEGER NOT NULL,
            account_name VARCHAR(100) NOT NULL,
            account_number VARCHAR(50),
            bank_name VARCHAR(100),
            branch_name VARCHAR(100),
            swift_code VARCHAR(50),
            currency_code VARCHAR(3) DEFAULT 'USD',
            current_balance DECIMAL(15, 2) DEFAULT 0,
            opening_balance DECIMAL(15, 2) DEFAULT 0,
            opening_date DATE,
            is_active BOOLEAN DEFAULT 1,
            description TEXT,
            last_reconciled_date DATE,
            last_reconciled_balance DECIMAL(15, 2),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
        )
       `);
    }

    if (!(await tableExists('journal_entries'))) {
       console.log('Migrating: Creating journal_entries table');
       await db.execute(`
        CREATE TABLE IF NOT EXISTS journal_entries (
            journal_id INTEGER PRIMARY KEY AUTOINCREMENT,
            journal_number VARCHAR(100) UNIQUE NOT NULL,
            organization_id INTEGER NOT NULL,
            branch_id INTEGER,
            fiscal_period_id INTEGER,
            entry_date DATE NOT NULL,
            entry_type VARCHAR(50) DEFAULT 'general',
            reference_type VARCHAR(50),
            reference_id INTEGER,
            reference_number VARCHAR(100),
            description TEXT,
            total_debit DECIMAL(15, 2) DEFAULT 0,
            total_credit DECIMAL(15, 2) DEFAULT 0,
            status VARCHAR(50) DEFAULT 'draft',
            posted_date TIMESTAMP,
            posted_by INTEGER,
            reversed_by_journal_id INTEGER,
            reversal_date DATE,
            notes TEXT,
            created_by INTEGER,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
            FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
            FOREIGN KEY (posted_by) REFERENCES users(user_id),
            FOREIGN KEY (created_by) REFERENCES users(user_id)
        )
       `);
    }

    // Ensure is_balanced exists (even if already exists)
    await addColumnIfNeeded("journal_entries", "is_balanced", "BOOLEAN GENERATED ALWAYS AS (total_debit = total_credit) VIRTUAL");

    if (!(await tableExists('journal_entry_lines'))) {
       console.log('Migrating: Creating journal_entry_lines table');
       await db.execute(`
        CREATE TABLE IF NOT EXISTS journal_entry_lines (
            line_id INTEGER PRIMARY KEY AUTOINCREMENT,
            journal_id INTEGER NOT NULL,
            account_id INTEGER NOT NULL,
            line_number INTEGER NOT NULL,
            description TEXT,
            debit_amount DECIMAL(15, 2) DEFAULT 0,
            credit_amount DECIMAL(15, 2) DEFAULT 0,
            FOREIGN KEY (journal_id) REFERENCES journal_entries(journal_id),
            FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id)
        )
       `);
    } else {
       // Migration for existing journal_entry_lines table
       await addColumnIfNeeded("journal_entry_lines", "line_number", "INTEGER");
       await addColumnIfNeeded("journal_entry_lines", "debit_amount", "DECIMAL(15, 2) DEFAULT 0");
       await addColumnIfNeeded("journal_entry_lines", "credit_amount", "DECIMAL(15, 2) DEFAULT 0");
    }
    
    if (!(await tableExists('expenses'))) {
       console.log('Migrating: Creating expenses table');
       if (!(await tableExists('expense_categories'))) {
           await db.execute(`
                CREATE TABLE IF NOT EXISTS expense_categories (
                    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
                    organization_id INTEGER,
                    parent_category_id INTEGER,
                    category_code VARCHAR(50) UNIQUE NOT NULL,
                    name VARCHAR(100) NOT NULL,
                    description TEXT,
                    account_id INTEGER,
                    requires_approval BOOLEAN DEFAULT 0,
                    is_active BOOLEAN DEFAULT 1,
                    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
                );
           `);
       }
       await db.execute(`
            CREATE TABLE IF NOT EXISTS expenses (
                expense_id INTEGER PRIMARY KEY AUTOINCREMENT,
                expense_number VARCHAR(100) UNIQUE NOT NULL,
                organization_id INTEGER NOT NULL,
                branch_id INTEGER,
                category_id INTEGER NOT NULL,
                employee_id INTEGER,
                supplier_id INTEGER,
                account_id INTEGER,
                expense_date DATE NOT NULL,
                amount DECIMAL(15, 2) NOT NULL,
                currency_code VARCHAR(3) DEFAULT 'USD',
                exchange_rate DECIMAL(15, 6) DEFAULT 1,
                base_amount DECIMAL(15, 2),
                tax_id INTEGER,
                tax_amount DECIMAL(12, 2) DEFAULT 0,
                payment_method_id INTEGER,
                payment_method VARCHAR(50),
                bank_account_id INTEGER,
                payment_reference VARCHAR(100),
                payment_status VARCHAR(50) DEFAULT 'unpaid',
                reimbursable BOOLEAN DEFAULT 0,
                reimbursed BOOLEAN DEFAULT 0,
                reimbursement_date DATE,
                receipt_url TEXT,
                receipt_number VARCHAR(100),
                vendor_name VARCHAR(255),
                description TEXT,
                status VARCHAR(20) DEFAULT 'pending',
                submitted_by INTEGER,
                approved_by INTEGER,
                approved_date TIMESTAMP,
                rejection_reason TEXT,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (category_id) REFERENCES expense_categories(category_id)
            )
       `);
    }

    if (!(await tableExists('loyalty_programs'))) {
        console.log('Migrating: Creating loyalty_programs table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS loyalty_programs (
                program_id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER NOT NULL,
                program_code VARCHAR(50) UNIQUE NOT NULL,
                name VARCHAR(100) NOT NULL,
                description TEXT,
                program_type VARCHAR(50) DEFAULT 'points',
                points_per_dollar DECIMAL(5, 2) DEFAULT 1,
                points_redemption_value DECIMAL(10, 4) DEFAULT 0.01,
                minimum_points_to_redeem INTEGER DEFAULT 100,
                is_active BOOLEAN DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
            )
        `);
    }

    if (!(await tableExists('customer_loyalty'))) {
        console.log('Migrating: Creating customer_loyalty table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS customer_loyalty (
                loyalty_id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_id INTEGER NOT NULL,
                program_id INTEGER NOT NULL,
                member_number VARCHAR(50) UNIQUE NOT NULL,
                enrollment_date DATE DEFAULT (DATE('now')),
                points_balance INTEGER DEFAULT 0,
                points_earned_lifetime INTEGER DEFAULT 0,
                points_redeemed_lifetime INTEGER DEFAULT 0,
                status VARCHAR(20) DEFAULT 'active',
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
                FOREIGN KEY (program_id) REFERENCES loyalty_programs(program_id),
                UNIQUE(customer_id, program_id)
            )
        `);
    }
    
    if (!(await tableExists('notification_templates'))) {
        console.log('Migrating: Creating notification tables');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS notification_templates (
                template_id INTEGER PRIMARY KEY AUTOINCREMENT,
                organization_id INTEGER,
                template_code VARCHAR(50) UNIQUE NOT NULL,
                template_name VARCHAR(255) NOT NULL,
                template_type VARCHAR(50) NOT NULL,
                event_trigger VARCHAR(100) NOT NULL,
                subject VARCHAR(255),
                body_template TEXT NOT NULL,
                variables TEXT,
                is_active BOOLEAN DEFAULT 1,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        await db.execute(`
            CREATE TABLE IF NOT EXISTS notification_logs (
                log_id INTEGER PRIMARY KEY AUTOINCREMENT,
                template_id INTEGER,
                recipient_type VARCHAR(50) NOT NULL,
                notification_type VARCHAR(50) NOT NULL,
                subject VARCHAR(255),
                message TEXT,
                status VARCHAR(50) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
    }

    // 14. Sales, Returns & Repairs Migration
    if (!(await tableExists('customer_addresses'))) {
        console.log('Migrating: Creating customer_addresses table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS customer_addresses (
                address_id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_id INTEGER NOT NULL,
                address_type VARCHAR(50) DEFAULT 'billing',
                is_default BOOLEAN DEFAULT 0,
                address_line1 TEXT,
                address_line2 TEXT,
                city VARCHAR(100),
                state_province VARCHAR(100),
                postal_code VARCHAR(20),
                country VARCHAR(100),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
            )
        `);
    }

    if (!(await tableExists('sales_returns'))) {
        console.log('Migrating: Creating sales_returns table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS sales_returns (
                return_id INTEGER PRIMARY KEY AUTOINCREMENT,
                return_number VARCHAR(100) UNIQUE NOT NULL,
                organization_id INTEGER NOT NULL,
                branch_id INTEGER NOT NULL,
                order_id INTEGER NOT NULL,
                customer_id INTEGER,
                return_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                return_reason VARCHAR(255),
                return_type VARCHAR(50) DEFAULT 'full',
                subtotal DECIMAL(15, 2) DEFAULT 0,
                tax_amount DECIMAL(12, 2) DEFAULT 0,
                total_amount DECIMAL(15, 2) DEFAULT 0,
                refund_amount DECIMAL(15, 2) DEFAULT 0,
                refund_method VARCHAR(50),
                status VARCHAR(50) DEFAULT 'pending',
                processed_by INTEGER,
                approved_by INTEGER,
                restocked BOOLEAN DEFAULT 0,
                restock_date TIMESTAMP,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
    }

    if (!(await tableExists('sales_return_items'))) {
        console.log('Migrating: Creating sales_return_items table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS sales_return_items (
                return_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
                return_id INTEGER NOT NULL,
                order_item_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                variant_id INTEGER,
                quantity_returned DECIMAL(10, 2) NOT NULL,
                unit_price DECIMAL(12, 4) NOT NULL,
                tax_rate DECIMAL(5, 2) DEFAULT 0,
                tax_amount DECIMAL(12, 4) DEFAULT 0,
                line_total DECIMAL(15, 2) NOT NULL,
                condition VARCHAR(50),
                FOREIGN KEY (return_id) REFERENCES sales_returns(return_id)
            )
        `);
    }

    if (!(await tableExists('credit_notes'))) {
        console.log('Migrating: Creating credit_notes table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS credit_notes (
                credit_note_id INTEGER PRIMARY KEY AUTOINCREMENT,
                credit_note_number VARCHAR(100) UNIQUE NOT NULL,
                organization_id INTEGER NOT NULL,
                customer_id INTEGER NOT NULL,
                order_id INTEGER,
                return_id INTEGER,
                credit_date DATE NOT NULL,
                reason VARCHAR(255),
                total_amount DECIMAL(15, 2) DEFAULT 0,
                balance DECIMAL(15, 2) DEFAULT 0,
                status VARCHAR(50) DEFAULT 'draft',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
    }

    if (!(await tableExists('repair_orders'))) {
        console.log('Migrating: Creating repair_orders table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS repair_orders (
                repair_id INTEGER PRIMARY KEY AUTOINCREMENT,
                repair_number VARCHAR(100) UNIQUE NOT NULL,
                organization_id INTEGER NOT NULL,
                branch_id INTEGER,
                customer_id INTEGER NOT NULL,
                device_type VARCHAR(100),
                device_brand VARCHAR(100),
                device_model VARCHAR(255) NOT NULL,
                device_serial_number VARCHAR(100),
                device_imei VARCHAR(50),
                problem_description TEXT NOT NULL,
                diagnostic_notes TEXT,
                estimated_cost DECIMAL(12, 2),
                actual_cost DECIMAL(12, 2),
                status VARCHAR(50) DEFAULT 'received',
                priority VARCHAR(20) DEFAULT 'normal',
                warranty_status VARCHAR(50),
                received_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                estimated_completion_date DATE,
                technician_id INTEGER,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
    }

    if (!(await tableExists('warranties'))) {
        console.log('Migrating: Creating warranties table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS warranties (
                warranty_id INTEGER PRIMARY KEY AUTOINCREMENT,
                warranty_number VARCHAR(100) UNIQUE NOT NULL,
                organization_id INTEGER NOT NULL,
                product_id INTEGER NOT NULL,
                customer_id INTEGER,
                order_id INTEGER,
                serial_number VARCHAR(100),
                warranty_type VARCHAR(50) NOT NULL,
                warranty_start_date DATE NOT NULL,
                warranty_end_date DATE NOT NULL,
                warranty_status VARCHAR(20) DEFAULT 'active',
                claim_count INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
    } else {
        // Migration for existing warranties table
        const warrantyCols = await db.select<any[]>("PRAGMA table_info(warranties)");
        if (!warrantyCols.some(c => c.name === 'warranty_status')) {
            console.log("Migrating: Adding warranty_status to warranties");
            // Check if 'status' exists to migrate data
            if (warrantyCols.some(c => c.name === 'status')) {
                 await db.execute("ALTER TABLE warranties ADD COLUMN warranty_status VARCHAR(20)");
                 await db.execute("UPDATE warranties SET warranty_status = status");
            } else {
                 await db.execute("ALTER TABLE warranties ADD COLUMN warranty_status VARCHAR(20) DEFAULT 'active'");
            }
        }
        if (!warrantyCols.some(c => c.name === 'claim_count')) {
            await db.execute("ALTER TABLE warranties ADD COLUMN claim_count INTEGER DEFAULT 0");
        }
    }

    if (!(await tableExists('warranty_claims'))) {
        console.log('Migrating: Creating warranty_claims table');
        await db.execute(`
            CREATE TABLE IF NOT EXISTS warranty_claims (
                claim_id INTEGER PRIMARY KEY AUTOINCREMENT,
                claim_number VARCHAR(100) UNIQUE NOT NULL,
                warranty_id INTEGER NOT NULL,
                customer_id INTEGER NOT NULL,
                claim_date DATE DEFAULT (DATE('now')),
                issue_description TEXT NOT NULL,
                status VARCHAR(50) DEFAULT 'submitted',
                FOREIGN KEY (warranty_id) REFERENCES warranties(warranty_id)
            )
        `);
    }

  } catch (err) {
      console.error("Database extensions migration failed:", err);
  }
}

export async function seedData(db: Database) {
  try {
    console.log("Starting data seeding...");

    // 1. Brands
    const brands = [
      ["APPLE", "Apple Inc."],
      ["SAMSUNG", "Samsung Electronics"],
      ["NIKE", "Nike Lifestyle"],
      ["LEGO", "Lego Group"],
      ["NESTLE", "Nestle Foods"],
    ];
    for (const b of brands) {
      await db.execute(
        "INSERT OR IGNORE INTO brands (brand_code, name, is_active) VALUES (?, ?, 1)",
        b,
      );
    }

    // 2. Categories
    const categories = [
      ["Electronics", "CAT001", "#3b82f6", "Laptop", 1],
      ["Smartphones", "CAT002", "#10b981", "Smartphone", 2],
      ["Clothing", "CAT003", "#f59e0b", "Shirt", 3],
      ["Toys", "CAT004", "#ef4444", "Package", 4],
      ["Groceries", "CAT005", "#8b5cf6", "Coffee", 5],
    ];
    for (const c of categories) {
      await db.execute(
        "INSERT OR IGNORE INTO categories (name, category_code, color, icon, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)",
        c,
      );
    }

    // 3. Suppliers
    const suppliers = [
      ["SUP001", "Global Tech Distro", "contact@globaltech.com", "555-1001"],
      ["SUP002", "Fashion Hub", "sales@fashionhub.com", "555-2002"],
      ["SUP003", "Brick Masters", "info@brickmasters.com", "555-3003"],
    ];
    for (const s of suppliers) {
      await db.execute(
        "INSERT OR IGNORE INTO suppliers (supplier_code, name, email, phone, status) VALUES (?, ?, ?, ?, 'active')",
        s,
      );
    }

    // 4. Products
    const products = [
      [
        1,
        1,
        "SKU-MBP14",
        "123456789001",
        'MacBook Pro 14"',
        "M3 Pro chip, 16GB RAM, 512GB SSD",
        1599.0,
        1999.0,
        7.5,
        "pcs",
        "https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=400&auto=format&fit=crop&q=60",
      ],
      [
        2,
        2,
        "SKU-S23U",
        "123456789002",
        "Galaxy S23 Ultra",
        "Phantom Black, 512GB",
        899.0,
        1199.0,
        7.5,
        "pcs",
        "https://images.unsplash.com/photo-1678911820864-e2c567c655d7?w=400&auto=format&fit=crop&q=60",
      ],
      [
        3,
        3,
        "SKU-AM90",
        "123456789003",
        "Air Max 90",
        "Classic White/Black, Size 10",
        85.0,
        130.0,
        5.0,
        "pairs",
        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400&auto=format&fit=crop&q=60",
      ],
      [
        4,
        4,
        "SKU-LMF",
        "123456789004",
        "Millennium Falcon",
        "Star Wars Series, 7500+ pieces",
        650.0,
        799.0,
        5.0,
        "pcs",
        "https://images.unsplash.com/photo-1594736797933-d0501ba2fe65?w=400&auto=format&fit=crop&q=60",
      ],
      [
        5,
        5,
        "SKU-NESC",
        "123456789005",
        "Nescafe Classic",
        "200g Instant Coffee Rich Aroma",
        4.5,
        7.5,
        2.0,
        "pcs",
        "https://images.unsplash.com/photo-1610632380989-680fe40816c6?w=400&auto=format&fit=crop&q=60",
      ],
    ];
    for (const p of products) {
      await db.execute(
        `
        INSERT OR IGNORE INTO products 
        (category_id, brand_id, sku, barcode, product_name, description, cost_price, retail_price, tax_rate, unit_of_measure, image_url, status) 
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `,
        p,
      );
    }

    // 5. Inventory (Stock levels)
    const inventory = [
      [1, 1, 10, 10],
      [2, 1, 15, 15],
      [3, 1, 50, 50],
      [4, 1, 5, 5],
      [5, 1, 100, 100],
    ];
    for (const i of inventory) {
      await db.execute(
        "INSERT OR IGNORE INTO inventory (product_id, store_id, quantity_on_hand, quantity_available) VALUES (?, ?, ?, ?)",
        i,
      );
    }

    // 6. Promotions
    const promotions = [
      [
        "SPRING24",
        "Spring Equinox Sale",
        "10% off everything",
        "percentage_discount",
        10,
        "2024-01-01",
        "2024-12-31",
      ],
      [
        "SUMMER23",
        "Summer Clearance",
        "$50 off orders over $500",
        "fixed_amount",
        50,
        "2023-06-01",
        "2023-12-31",
      ],
    ];
    for (const pr of promotions) {
      await db.execute(
        "INSERT OR IGNORE INTO promotions (promotion_code, name, description, promotion_type, discount_value, start_date, end_date, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)",
        pr,
      );
    }

    // 7. Customers
    const testCustomers = [
      ["CUST002", "John", "Doe", "john@example.com", "555-9001", "vip"],
      ["CUST003", "Jane", "Smith", "jane@example.com", "555-9002", "retail"],
    ];
    for (const tc of testCustomers) {
      await db.execute(
        "INSERT OR IGNORE INTO customers (customer_code, first_name, last_name, email, phone, customer_type) VALUES (?, ?, ?, ?, ?, ?)",
        tc,
      );
    }

    // 8. Loyalty Program
    await db.execute(`
      INSERT OR IGNORE INTO loyalty_programs (program_name, points_per_dollar, points_redemption_value, is_active)
      VALUES ('Global Rewards', 1, 0.01, 1)
    `);

    // 9. Gift Cards
    await db.execute(`
      INSERT OR IGNORE INTO gift_cards (card_number, initial_balance, current_balance, status)
      VALUES ('GC-1234-5678', 100, 100, 'active')
    `);

    // 10. POS Settings Defaults (store 1)
    await db.execute(`
      INSERT OR IGNORE INTO pos_settings (
        settings_id, store_id, printer_paper_width_mm, font_scale, margin_top_mm, margin_bottom_mm,
        layout_style, header_text, footer_text, logo_url, item_columns, include_barcode, include_qr
      ) VALUES (
        1, 1, 80, 1.0, 5, 5, 'compact', 'Thanks for shopping!', 'Visit again!', NULL,
        '{"quantity":true,"sku":true,"price":true,"tax":false,"discount":true}', 1, 0
      )
    `);

    console.log("Seeding completed successfully.");
  } catch (error) {
    console.error("Seeding failed:", error);
  }
}

export async function execute(query: string, bindValues?: any[]) {
  const database = await getDb();
  return await database.execute(query, bindValues);
}

export async function select<T>(
  query: string,
  bindValues?: any[],
): Promise<T[]> {
  const database = await getDb();
  return await database.select<T[]>(query, bindValues);
}
