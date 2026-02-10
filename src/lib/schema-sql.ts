export const SCHEMA_SQL = `
-- =====================================================
-- COMPREHENSIVE BILLING SOFTWARE - PRODUCTION SCHEMA
-- SQLite Database Schema with Advanced Features
-- =====================================================

-- =========================
-- CORE SYSTEM & ORGANIZATION
-- =========================

CREATE TABLE IF NOT EXISTS organizations (
    organization_id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    registration_number VARCHAR(100),
    tax_id VARCHAR(100),
    currency_code VARCHAR(3) DEFAULT 'USD',
    fiscal_year_start_month INTEGER DEFAULT 1, -- 1=January
    date_format VARCHAR(20) DEFAULT 'YYYY-MM-DD',
    time_zone VARCHAR(50) DEFAULT 'UTC',
    logo_url TEXT,
    website VARCHAR(255),
    industry VARCHAR(100),
    company_size VARCHAR(50),
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS fiscal_years (
    fiscal_year_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    year_name VARCHAR(50) NOT NULL, -- "FY 2024-25"
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_closed BOOLEAN DEFAULT 0,
    closed_date TIMESTAMP,
    closed_by INTEGER,
    status VARCHAR(20) DEFAULT 'active',
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (closed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS fiscal_periods (
    period_id INTEGER PRIMARY KEY AUTOINCREMENT,
    fiscal_year_id INTEGER NOT NULL,
    period_name VARCHAR(50) NOT NULL, -- "January 2024", "Q1 2024"
    period_number INTEGER NOT NULL, -- 1-12 for months
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_closed BOOLEAN DEFAULT 0,
    closed_date TIMESTAMP,
    FOREIGN KEY (fiscal_year_id) REFERENCES fiscal_years(fiscal_year_id)
);

CREATE TABLE IF NOT EXISTS branches (
    branch_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    parent_branch_id INTEGER,
    branch_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    branch_type VARCHAR(50) DEFAULT 'retail', -- retail, warehouse, office, franchise
    address_line1 TEXT,
    address_line2 TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100) DEFAULT 'USA',
    postal_code VARCHAR(20),
    phone VARCHAR(50),
    email VARCHAR(255),
    fax VARCHAR(50),
    tax_number VARCHAR(100),
    manager_id INTEGER,
    opening_date DATE,
    is_active BOOLEAN DEFAULT 1,
    is_headquarters BOOLEAN DEFAULT 0,
    latitude DECIMAL(10, 8),
    longitude DECIMAL(11, 8),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (parent_branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (manager_id) REFERENCES employees(employee_id)
);

-- =========================
-- USER MANAGEMENT & SECURITY
-- =========================

CREATE TABLE IF NOT EXISTS roles (
    role_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    role_name VARCHAR(50) NOT NULL,
    role_code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    is_system_role BOOLEAN DEFAULT 0, -- admin, cashier, manager roles
    permissions TEXT, -- JSON string of permissions
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS users (
    user_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255),
    role_id INTEGER,
    employee_id INTEGER,
    phone VARCHAR(50),
    profile_picture_url TEXT,
    status VARCHAR(20) DEFAULT 'active', -- active, inactive, suspended, locked
    email_verified BOOLEAN DEFAULT 0,
    phone_verified BOOLEAN DEFAULT 0,
    two_factor_enabled BOOLEAN DEFAULT 0,
    two_factor_secret VARCHAR(100),
    failed_login_attempts INTEGER DEFAULT 0,
    last_login TIMESTAMP,
    last_login_ip VARCHAR(50),
    password_changed_at TIMESTAMP,
    must_change_password BOOLEAN DEFAULT 0,
    session_timeout_minutes INTEGER DEFAULT 30,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (role_id) REFERENCES roles(role_id),
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id)
);

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    session_token VARCHAR(255) UNIQUE NOT NULL,
    ip_address VARCHAR(50),
    user_agent TEXT,
    device_info TEXT,
    last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS password_history (
    history_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS user_permissions (
    permission_id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    permission_key VARCHAR(100) NOT NULL, -- 'sales.create', 'inventory.view'
    granted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    granted_by INTEGER,
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (granted_by) REFERENCES users(user_id),
    UNIQUE(user_id, permission_key)
);

-- =========================
-- EMPLOYEE & HR MANAGEMENT
-- =========================

CREATE TABLE IF NOT EXISTS departments (
    department_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    parent_department_id INTEGER,
    department_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    manager_id INTEGER,
    budget_allocated DECIMAL(15, 2),
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (parent_department_id) REFERENCES departments(department_id),
    FOREIGN KEY (manager_id) REFERENCES employees(employee_id)
);

CREATE TABLE IF NOT EXISTS employees (
    employee_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    department_id INTEGER,
    employee_code VARCHAR(50) UNIQUE NOT NULL,
    first_name VARCHAR(100) NOT NULL,
    middle_name VARCHAR(100),
    last_name VARCHAR(100) NOT NULL,
    full_name VARCHAR(255) GENERATED ALWAYS AS (first_name || ' ' || COALESCE(middle_name || ' ', '') || last_name) VIRTUAL,
    designation VARCHAR(100),
    position VARCHAR(100),
    email VARCHAR(255),
    phone VARCHAR(50),
    mobile VARCHAR(50),
    date_of_birth DATE,
    gender VARCHAR(20),
    marital_status VARCHAR(20),
    address_line1 TEXT,
    address_line2 TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    national_id VARCHAR(100), -- SSN, NID, etc.
    passport_number VARCHAR(50),
    hire_date DATE NOT NULL,
    probation_end_date DATE,
    confirmation_date DATE,
    employment_type VARCHAR(50) DEFAULT 'full_time', -- full_time, part_time, contract, intern
    employment_status VARCHAR(20) DEFAULT 'active', -- active, resigned, terminated, retired
    termination_date DATE,
    termination_reason TEXT,
    reporting_to INTEGER, -- supervisor/manager employee_id
    work_schedule VARCHAR(50), -- day_shift, night_shift, flexible
    salary DECIMAL(12, 2),
    salary_currency VARCHAR(3) DEFAULT 'USD',
    pay_frequency VARCHAR(20), -- hourly, daily, weekly, biweekly, monthly
    bank_name VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_routing_number VARCHAR(50),
    tax_id VARCHAR(100),
    emergency_contact_name VARCHAR(255),
    emergency_contact_relationship VARCHAR(50),
    emergency_contact_phone VARCHAR(50),
    profile_photo_url TEXT,
    resume_url TEXT,
    notes TEXT,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (department_id) REFERENCES departments(department_id),
    FOREIGN KEY (reporting_to) REFERENCES employees(employee_id)
);

CREATE TABLE IF NOT EXISTS employee_attendance (
    attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    branch_id INTEGER,
    attendance_date DATE NOT NULL,
    clock_in_time TIMESTAMP,
    clock_out_time TIMESTAMP,
    break_start_time TIMESTAMP,
    break_end_time TIMESTAMP,
    total_hours DECIMAL(5, 2),
    break_duration_minutes INTEGER DEFAULT 0,
    regular_hours DECIMAL(5, 2),
    overtime_hours DECIMAL(5, 2),
    status VARCHAR(20) DEFAULT 'present', -- present, absent, late, half_day, leave, holiday
    check_in_method VARCHAR(50), -- biometric, manual, qr_code, face_recognition
    check_in_location TEXT,
    check_in_ip VARCHAR(50),
    approved_by INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id),
    UNIQUE(employee_id, attendance_date)
);

CREATE TABLE IF NOT EXISTS employee_leave_types (
    leave_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    leave_type_name VARCHAR(100) NOT NULL,
    leave_code VARCHAR(50) UNIQUE NOT NULL,
    description TEXT,
    days_per_year INTEGER DEFAULT 0,
    is_paid BOOLEAN DEFAULT 1,
    requires_approval BOOLEAN DEFAULT 1,
    max_consecutive_days INTEGER,
    carry_forward_allowed BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS employee_leaves (
    leave_id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    leave_type_id INTEGER NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_days DECIMAL(4, 1) NOT NULL,
    reason TEXT,
    status VARCHAR(20) DEFAULT 'pending', -- pending, approved, rejected, cancelled
    applied_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_by INTEGER,
    approved_date TIMESTAMP,
    rejection_reason TEXT,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (leave_type_id) REFERENCES employee_leave_types(leave_type_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS employee_schedules (
    schedule_id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    branch_id INTEGER,
    shift_date DATE NOT NULL,
    shift_start_time TIME NOT NULL,
    shift_end_time TIME NOT NULL,
    position VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id)
);

CREATE TABLE IF NOT EXISTS employee_commission_rules (
    rule_id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    product_id INTEGER,
    category_id INTEGER,
    commission_type VARCHAR(50) NOT NULL, -- percentage, fixed_amount
    commission_value DECIMAL(10, 2) NOT NULL,
    minimum_sales_amount DECIMAL(10, 2),
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (category_id) REFERENCES categories(category_id)
);

CREATE TABLE IF NOT EXISTS employee_commissions (
    commission_id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL,
    order_id INTEGER,
    commission_amount DECIMAL(10, 2) NOT NULL,
    commission_date DATE NOT NULL,
    payment_status VARCHAR(20) DEFAULT 'pending', -- pending, paid, cancelled
    paid_date DATE,
    notes TEXT,
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

-- =========================
-- PRODUCT CATALOG & INVENTORY
-- =========================

CREATE TABLE IF NOT EXISTS categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    parent_category_id INTEGER,
    category_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    display_order INTEGER DEFAULT 0,
    image_url TEXT,
    color VARCHAR(50) DEFAULT '#10b981',
    icon VARCHAR(50) DEFAULT 'Package',
    commission_rate DECIMAL(5, 2) DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    seo_title VARCHAR(255),
    seo_description TEXT,
    seo_keywords TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (parent_category_id) REFERENCES categories(category_id)
);

CREATE TABLE IF NOT EXISTS brands (
    brand_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    brand_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    logo_url TEXT,
    website VARCHAR(255),
    contact_email VARCHAR(255),
    contact_phone VARCHAR(50),
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS units_of_measure (
    uom_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    uom_code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    uom_type VARCHAR(50), -- weight, length, volume, quantity
    base_unit VARCHAR(20), -- for conversion (kg for grams)
    conversion_factor DECIMAL(15, 6), -- how many base units
    is_base_unit BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS products (
    product_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    category_id INTEGER,
    brand_id INTEGER,
    sku VARCHAR(100) UNIQUE NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    description TEXT,
    product_type VARCHAR(50) DEFAULT 'standard', -- standard, service, digital, bundle, kit
    cost_price DECIMAL(12, 4) NOT NULL,
    retail_price DECIMAL(12, 4) NOT NULL,
    wholesale_price DECIMAL(12, 4),
    min_price DECIMAL(12, 4), -- minimum selling price
    max_price DECIMAL(12, 4), -- maximum selling price
    tax_id INTEGER,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    is_taxable BOOLEAN DEFAULT 1,
    tax_inclusive BOOLEAN DEFAULT 0, -- price includes tax
    unit_of_measure_id INTEGER,
    unit_of_measure VARCHAR(20) DEFAULT 'pcs',
    pack_size INTEGER DEFAULT 1, -- items per pack
    weight DECIMAL(10, 4),
    weight_unit VARCHAR(20),
    length DECIMAL(10, 2),
    width DECIMAL(10, 2),
    height DECIMAL(10, 2),
    dimension_unit VARCHAR(20),
    reorder_level INTEGER DEFAULT 5,
    reorder_quantity INTEGER DEFAULT 10,
    min_stock_level INTEGER DEFAULT 0,
    max_stock_level INTEGER,
    lead_time_days INTEGER DEFAULT 0,
    barcode VARCHAR(100),
    barcode_type VARCHAR(50), -- EAN13, UPC, CODE128
    qr_code TEXT,
    hs_code VARCHAR(50), -- Harmonized System code for customs
    country_of_origin VARCHAR(100),
    manufacturer VARCHAR(255),
    warranty_period INTEGER DEFAULT 0, -- in months
    has_warranty BOOLEAN DEFAULT 0,
    has_serial_number BOOLEAN DEFAULT 0,
    has_batch_number BOOLEAN DEFAULT 0,
    has_expiry_date BOOLEAN DEFAULT 0,
    shelf_life_days INTEGER,
    track_inventory BOOLEAN DEFAULT 1,
    allow_negative_stock BOOLEAN DEFAULT 0,
    has_variants BOOLEAN DEFAULT 0,
    is_bundle BOOLEAN DEFAULT 0,
    status VARCHAR(20) DEFAULT 'active', -- active, discontinued, archived, out_of_stock
    is_featured BOOLEAN DEFAULT 0,
    is_online_selling_enabled BOOLEAN DEFAULT 1,
    image_url TEXT,
    gallery_images TEXT, -- JSON array of image URLs
    tags TEXT, -- JSON array of tags
    meta_title VARCHAR(255),
    meta_description TEXT,
    meta_keywords TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (category_id) REFERENCES categories(category_id),
    FOREIGN KEY (brand_id) REFERENCES brands(brand_id),
    FOREIGN KEY (unit_of_measure_id) REFERENCES units_of_measure(uom_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS product_variants (
    variant_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    variant_sku VARCHAR(100) UNIQUE NOT NULL,
    variant_name VARCHAR(255),
    option1_name VARCHAR(50), -- e.g. Color
    option1_value VARCHAR(100), -- e.g. Red
    option2_name VARCHAR(50), -- e.g. Size
    option2_value VARCHAR(100), -- e.g. XL
    option3_name VARCHAR(50), -- e.g. Material
    option3_value VARCHAR(100), -- e.g. Cotton
    additional_price DECIMAL(10, 4) DEFAULT 0,
    cost_adjustment DECIMAL(10, 4) DEFAULT 0,
    weight_adjustment DECIMAL(10, 4) DEFAULT 0,
    barcode VARCHAR(100),
    image_url TEXT,
    status VARCHAR(20) DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS product_attributes (
    attribute_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    UNIQUE(organization_id, name)
);

CREATE TABLE IF NOT EXISTS product_attribute_values (
    attribute_value_id INTEGER PRIMARY KEY AUTOINCREMENT,
    attribute_id INTEGER NOT NULL,
    value VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (attribute_id) REFERENCES product_attributes(attribute_id),
    UNIQUE(attribute_id, value)
);

CREATE TABLE IF NOT EXISTS product_variant_attribute_values (
    variant_id INTEGER NOT NULL,
    attribute_value_id INTEGER NOT NULL,
    PRIMARY KEY (variant_id, attribute_value_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (attribute_value_id) REFERENCES product_attribute_values(attribute_value_id)
);

CREATE TABLE IF NOT EXISTS product_images (
    image_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    image_url TEXT NOT NULL,
    is_primary BOOLEAN DEFAULT 0,
    display_order INTEGER DEFAULT 0,
    alt_text VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

CREATE TABLE IF NOT EXISTS product_bundles (
    bundle_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL UNIQUE, -- the bundle product
    bundle_name VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS product_bundle_items (
    bundle_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    bundle_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL, -- component product
    variant_id INTEGER,
    quantity INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (bundle_id) REFERENCES product_bundles(bundle_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

CREATE TABLE IF NOT EXISTS serial_numbers (
    serial_id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    serial_number VARCHAR(100) UNIQUE NOT NULL,
    batch_number VARCHAR(100),
    manufacturing_date DATE,
    expiry_date DATE,
    warranty_start_date DATE,
    warranty_end_date DATE,
    status VARCHAR(50) DEFAULT 'available', -- available, sold, defective, returned
    current_branch_id INTEGER,
    purchase_order_id INTEGER,
    sale_order_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (current_branch_id) REFERENCES branches(branch_id)
);

CREATE TABLE IF NOT EXISTS inventory (
    inventory_id INTEGER PRIMARY KEY AUTOINCREMENT,
    branch_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    batch_number VARCHAR(100),
    quantity_on_hand INTEGER DEFAULT 0,
    quantity_available INTEGER DEFAULT 0, -- on_hand - reserved - damaged
    quantity_reserved INTEGER DEFAULT 0, -- for pending orders
    quantity_damaged INTEGER DEFAULT 0,
    quantity_in_transit INTEGER DEFAULT 0,
    quantity_on_order INTEGER DEFAULT 0, -- in POs not yet received
    reorder_point INTEGER DEFAULT 5,
    reorder_quantity INTEGER DEFAULT 10,
    bin_location VARCHAR(100),
    zone VARCHAR(50),
    aisle VARCHAR(50),
    shelf VARCHAR(50),
    last_counted_date DATE,
    last_counted_by INTEGER,
    next_reorder_date DATE,
    average_cost DECIMAL(12, 4), -- weighted average cost
    last_cost DECIMAL(12, 4), -- most recent purchase cost
    valuation_method VARCHAR(20) DEFAULT 'FIFO', -- FIFO, LIFO, Average
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (last_counted_by) REFERENCES users(user_id),
    UNIQUE(branch_id, product_id, variant_id, batch_number)
);

CREATE TABLE IF NOT EXISTS inventory_transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_number VARCHAR(100) UNIQUE NOT NULL,
    branch_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    batch_number VARCHAR(100),
    transaction_type VARCHAR(50) NOT NULL, -- purchase, sale, return, adjustment_in, adjustment_out, transfer_in, transfer_out, damaged, write_off
    quantity INTEGER NOT NULL,
    unit_cost DECIMAL(12, 4),
    total_cost DECIMAL(15, 2),
    quantity_before INTEGER NOT NULL,
    quantity_after INTEGER NOT NULL,
    reference_type VARCHAR(50), -- purchase_order, sale_order, transfer, adjustment
    reference_id INTEGER,
    reference_number VARCHAR(100),
    reason VARCHAR(255),
    notes TEXT,
    created_by INTEGER,
    transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS physical_inventory_counts (
    count_id INTEGER PRIMARY KEY AUTOINCREMENT,
    count_number VARCHAR(100) UNIQUE NOT NULL,
    branch_id INTEGER NOT NULL,
    count_date DATE NOT NULL,
    count_type VARCHAR(50) DEFAULT 'full', -- full, partial, cycle
    status VARCHAR(50) DEFAULT 'draft', -- draft, in_progress, completed, approved
    counted_by INTEGER,
    approved_by INTEGER,
    approved_date TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (counted_by) REFERENCES employees(employee_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS physical_inventory_count_items (
    count_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    count_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    expected_quantity INTEGER NOT NULL,
    counted_quantity INTEGER NOT NULL,
    variance INTEGER GENERATED ALWAYS AS (counted_quantity - expected_quantity) VIRTUAL,
    notes TEXT,
    FOREIGN KEY (count_id) REFERENCES physical_inventory_counts(count_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

-- =========================
-- SUPPLIERS & PURCHASING
-- =========================

CREATE TABLE IF NOT EXISTS suppliers (
    supplier_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    supplier_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    legal_name VARCHAR(255),
    contact_person VARCHAR(255),
    email VARCHAR(255),
    phone VARCHAR(50),
    mobile VARCHAR(50),
    fax VARCHAR(50),
    website VARCHAR(255),
    address_line1 TEXT,
    address_line2 TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    tax_id VARCHAR(100),
    registration_number VARCHAR(100),
    payment_terms_id INTEGER,
    payment_terms VARCHAR(100), -- Net 30, Net 60, COD
    credit_limit DECIMAL(15, 2) DEFAULT 0,
    current_balance DECIMAL(15, 2) DEFAULT 0,
    bank_name VARCHAR(255),
    bank_account_number VARCHAR(100),
    bank_routing_number VARCHAR(50),
    supplier_category VARCHAR(100),
    rating INTEGER, -- 1-5 stars
    lead_time_days INTEGER DEFAULT 0,
    minimum_order_value DECIMAL(12, 2),
    status VARCHAR(20) DEFAULT 'active', -- active, inactive, blocked
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (payment_terms_id) REFERENCES payment_terms(term_id)
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    purchase_order_id INTEGER PRIMARY KEY AUTOINCREMENT,
    po_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    supplier_id INTEGER NOT NULL,
    branch_id INTEGER NOT NULL,
    order_date DATE DEFAULT (DATE('now')),
    expected_delivery_date DATE,
    delivery_address TEXT,
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    subtotal DECIMAL(15, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    shipping_cost DECIMAL(12, 2) DEFAULT 0,
    other_charges DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    paid_amount DECIMAL(15, 2) DEFAULT 0,
    balance_due DECIMAL(15, 2) DEFAULT 0,
    payment_status VARCHAR(50) DEFAULT 'unpaid', -- unpaid, partial, paid
    status VARCHAR(50) DEFAULT 'draft', -- draft, sent, approved, received, partial, cancelled, closed
    approved_by INTEGER,
    approved_date TIMESTAMP,
    received_date TIMESTAMP,
    received_by INTEGER,
    payment_terms_id INTEGER,
    payment_due_date DATE,
    notes TEXT,
    terms_and_conditions TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id),
    FOREIGN KEY (received_by) REFERENCES users(user_id),
    FOREIGN KEY (payment_terms_id) REFERENCES payment_terms(term_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
    po_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    purchase_order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    batch_number VARCHAR(100),
    description TEXT,
    quantity_ordered INTEGER NOT NULL,
    quantity_received INTEGER DEFAULT 0,
    quantity_cancelled INTEGER DEFAULT 0,
    unit_cost DECIMAL(12, 4) NOT NULL,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 4) DEFAULT 0,
    tax_id INTEGER,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 4) DEFAULT 0,
    line_total DECIMAL(15, 2) NOT NULL,
    received_date DATE,
    notes TEXT,
    FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id)
);

CREATE TABLE IF NOT EXISTS goods_received_notes (
    grn_id INTEGER PRIMARY KEY AUTOINCREMENT,
    grn_number VARCHAR(100) UNIQUE NOT NULL,
    purchase_order_id INTEGER,
    supplier_id INTEGER NOT NULL,
    branch_id INTEGER NOT NULL,
    received_date DATE NOT NULL,
    received_by INTEGER NOT NULL,
    delivery_note_number VARCHAR(100),
    vehicle_number VARCHAR(50),
    transporter_name VARCHAR(255),
    quality_check_status VARCHAR(50), -- pending, passed, failed, partial
    quality_checked_by INTEGER,
    status VARCHAR(50) DEFAULT 'draft', -- draft, approved, rejected
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (received_by) REFERENCES users(user_id),
    FOREIGN KEY (quality_checked_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS goods_received_note_items (
    grn_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    grn_id INTEGER NOT NULL,
    po_item_id INTEGER,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    batch_number VARCHAR(100),
    quantity_received INTEGER NOT NULL,
    quantity_accepted INTEGER NOT NULL,
    quantity_rejected INTEGER DEFAULT 0,
    rejection_reason TEXT,
    unit_cost DECIMAL(12, 4),
    manufacturing_date DATE,
    expiry_date DATE,
    notes TEXT,
    FOREIGN KEY (grn_id) REFERENCES goods_received_notes(grn_id),
    FOREIGN KEY (po_item_id) REFERENCES purchase_order_items(po_item_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

CREATE TABLE IF NOT EXISTS inventory_transfers (
    transfer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    transfer_number VARCHAR(100) UNIQUE NOT NULL,
    from_branch_id INTEGER NOT NULL,
    to_branch_id INTEGER NOT NULL,
    transfer_date DATE NOT NULL,
    status VARCHAR(50) DEFAULT 'pending', -- pending, in_transit, received, cancelled
    requested_by INTEGER,
    approved_by INTEGER,
    shipped_date TIMESTAMP,
    shipped_by INTEGER,
    received_date TIMESTAMP,
    received_by INTEGER,
    tracking_number VARCHAR(100),
    shipping_method VARCHAR(100),
    shipping_cost DECIMAL(12, 2) DEFAULT 0,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (from_branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (to_branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (requested_by) REFERENCES users(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id),
    FOREIGN KEY (shipped_by) REFERENCES users(user_id),
    FOREIGN KEY (received_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS inventory_transfer_items (
    transfer_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    transfer_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    batch_number VARCHAR(100),
    quantity_requested INTEGER NOT NULL,
    quantity_shipped INTEGER DEFAULT 0,
    quantity_received INTEGER DEFAULT 0,
    serial_numbers TEXT, -- JSON array
    notes TEXT,
    FOREIGN KEY (transfer_id) REFERENCES inventory_transfers(transfer_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

-- =========================
-- CUSTOMERS & SALES
-- =========================

CREATE TABLE IF NOT EXISTS customer_groups (
    group_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    group_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    price_list_id INTEGER,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (price_list_id) REFERENCES price_lists(price_list_id)
);

CREATE TABLE IF NOT EXISTS customers (
    customer_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    customer_group_id INTEGER,
    customer_code VARCHAR(50) UNIQUE NOT NULL,
    customer_type VARCHAR(20) DEFAULT 'retail', -- retail, wholesale, vip, corporate
    company_name VARCHAR(255), -- for corporate customers
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    full_name VARCHAR(255) GENERATED ALWAYS AS (
        CASE 
            WHEN company_name IS NOT NULL THEN company_name
            ELSE first_name || ' ' || COALESCE(last_name, '')
        END
    ) VIRTUAL,
    email VARCHAR(255),
    phone VARCHAR(50),
    mobile VARCHAR(50),
    date_of_birth DATE,
    gender VARCHAR(20),
    tax_id VARCHAR(100),
    registration_number VARCHAR(100),
    address_line1 TEXT,
    address_line2 TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    country VARCHAR(100),
    postal_code VARCHAR(20),
    billing_address_line1 TEXT,
    billing_address_line2 TEXT,
    billing_city VARCHAR(100),
    billing_state VARCHAR(100),
    billing_country VARCHAR(100),
    billing_postal_code VARCHAR(20),
    shipping_address_line1 TEXT,
    shipping_address_line2 TEXT,
    shipping_city VARCHAR(100),
    shipping_state VARCHAR(100),
    shipping_country VARCHAR(100),
    shipping_postal_code VARCHAR(20),
    credit_limit DECIMAL(15, 2) DEFAULT 0,
    current_balance DECIMAL(15, 2) DEFAULT 0, -- outstanding balance
    payment_terms_id INTEGER,
    price_list_id INTEGER,
    assigned_sales_rep INTEGER, -- employee_id
    source VARCHAR(100), -- walk_in, online, referral, advertisement
    preferred_contact_method VARCHAR(50), -- email, phone, sms
    language_preference VARCHAR(50),
    notes TEXT,
    status VARCHAR(20) DEFAULT 'active', -- active, inactive, blocked
    is_email_verified BOOLEAN DEFAULT 0,
    is_phone_verified BOOLEAN DEFAULT 0,
    total_purchases DECIMAL(15, 2) DEFAULT 0,
    total_orders INTEGER DEFAULT 0,
    average_order_value DECIMAL(12, 2) DEFAULT 0,
    last_purchase_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (customer_group_id) REFERENCES customer_groups(group_id),
    FOREIGN KEY (payment_terms_id) REFERENCES payment_terms(term_id),
    FOREIGN KEY (price_list_id) REFERENCES price_lists(price_list_id),
    FOREIGN KEY (assigned_sales_rep) REFERENCES employees(employee_id)
);

CREATE TABLE IF NOT EXISTS customer_addresses (
    address_id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    address_type VARCHAR(50) DEFAULT 'billing', -- billing, shipping, other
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
);

CREATE TABLE IF NOT EXISTS quotations (
    quotation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    quotation_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    customer_id INTEGER,
    quotation_date DATE DEFAULT (DATE('now')),
    valid_until_date DATE,
    reference_number VARCHAR(100),
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    subtotal DECIMAL(15, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', -- draft, sent, accepted, declined, expired, converted
    sales_order_id INTEGER, -- if converted to sale
    prepared_by INTEGER,
    approved_by INTEGER,
    notes TEXT,
    terms_and_conditions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (sales_order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (prepared_by) REFERENCES users(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS quotation_items (
    quotation_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    quotation_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    description TEXT,
    quantity DECIMAL(10, 2) NOT NULL,
    unit_price DECIMAL(12, 4) NOT NULL,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 4) DEFAULT 0,
    tax_id INTEGER,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 4) DEFAULT 0,
    line_total DECIMAL(15, 2) NOT NULL,
    notes TEXT,
    FOREIGN KEY (quotation_id) REFERENCES quotations(quotation_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id)
);

CREATE TABLE IF NOT EXISTS sales_orders (
    order_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER NOT NULL,
    customer_id INTEGER,
    quotation_id INTEGER,
    cashier_id INTEGER,
    sales_associate_id INTEGER,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    order_type VARCHAR(50) DEFAULT 'pos', -- pos, online, phone, email
    order_source VARCHAR(50), -- walk_in, website, app, phone
    reference_number VARCHAR(100),
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    subtotal DECIMAL(15, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    discount_reason TEXT,
    coupon_code VARCHAR(50),
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    shipping_amount DECIMAL(12, 2) DEFAULT 0,
    other_charges DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    paid_amount DECIMAL(15, 2) DEFAULT 0,
    balance_due DECIMAL(15, 2) DEFAULT 0,
    change_given DECIMAL(12, 2) DEFAULT 0,
    rounding_adjustment DECIMAL(10, 2) DEFAULT 0,
    order_status VARCHAR(20) DEFAULT 'completed', -- draft, pending, confirmed, processing, shipped, delivered, completed, cancelled
    payment_status VARCHAR(20) DEFAULT 'paid', -- unpaid, partial, paid, refunded, overpaid
    fulfillment_status VARCHAR(50) DEFAULT 'fulfilled', -- unfulfilled, partial, fulfilled
    shipping_status VARCHAR(50), -- pending, shipped, in_transit, delivered
    points_earned INTEGER DEFAULT 0,
    points_redeemed INTEGER DEFAULT 0,
    loyalty_discount DECIMAL(12, 2) DEFAULT 0,
    promotion_id INTEGER,
    delivery_date DATE,
    delivery_time_slot VARCHAR(50),
    shipping_address TEXT,
    billing_address TEXT,
    tracking_number VARCHAR(100),
    shipping_method VARCHAR(100),
    payment_method VARCHAR(50), -- cash, card, multiple
    ip_address VARCHAR(50),
    device_info TEXT,
    channel VARCHAR(50), -- pos, web, mobile_app
    notes TEXT,
    internal_notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (quotation_id) REFERENCES quotations(quotation_id),
    FOREIGN KEY (cashier_id) REFERENCES employees(employee_id),
    FOREIGN KEY (sales_associate_id) REFERENCES employees(employee_id),
    FOREIGN KEY (promotion_id) REFERENCES promotions(promotion_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS sales_order_items (
    order_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    serial_number VARCHAR(100),
    batch_number VARCHAR(100),
    description TEXT,
    quantity DECIMAL(10, 2) NOT NULL DEFAULT 1,
    unit_price DECIMAL(12, 4) NOT NULL,
    cost_price DECIMAL(12, 4),
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 4) DEFAULT 0,
    tax_id INTEGER,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 4) DEFAULT 0,
    line_total DECIMAL(15, 2) NOT NULL,
    commission_amount DECIMAL(12, 2) DEFAULT 0,
    commission_employee_id INTEGER,
    return_status VARCHAR(20) DEFAULT 'none', -- none, partial, fully_returned
    quantity_returned DECIMAL(10, 2) DEFAULT 0,
    warranty_id INTEGER,
    notes TEXT,
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id),
    FOREIGN KEY (commission_employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (warranty_id) REFERENCES warranties(warranty_id)
);

CREATE TABLE IF NOT EXISTS sales_returns (
    return_id INTEGER PRIMARY KEY AUTOINCREMENT,
    return_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER NOT NULL,
    order_id INTEGER NOT NULL,
    customer_id INTEGER,
    return_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    return_reason VARCHAR(255),
    return_type VARCHAR(50) DEFAULT 'full', -- full, partial
    subtotal DECIMAL(15, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    refund_amount DECIMAL(15, 2) DEFAULT 0,
    refund_method VARCHAR(50), -- cash, card, store_credit, exchange
    status VARCHAR(50) DEFAULT 'pending', -- pending, approved, rejected, completed
    processed_by INTEGER,
    approved_by INTEGER,
    restocked BOOLEAN DEFAULT 0,
    restock_date TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (processed_by) REFERENCES users(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS sales_return_items (
    return_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    return_id INTEGER NOT NULL,
    order_item_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    serial_number VARCHAR(100),
    quantity_returned DECIMAL(10, 2) NOT NULL,
    unit_price DECIMAL(12, 4) NOT NULL,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 4) DEFAULT 0,
    line_total DECIMAL(15, 2) NOT NULL,
    condition VARCHAR(50), -- unopened, opened, damaged, defective
    restock_status VARCHAR(50) DEFAULT 'pending', -- pending, restocked, disposed, sent_to_supplier
    notes TEXT,
    FOREIGN KEY (return_id) REFERENCES sales_returns(return_id),
    FOREIGN KEY (order_item_id) REFERENCES sales_order_items(order_item_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

-- =========================
-- PAYMENTS & BANKING
-- =========================

CREATE TABLE IF NOT EXISTS payment_terms (
    term_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    term_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL, -- "Net 30", "2/10 Net 30", "COD"
    description TEXT,
    due_days INTEGER NOT NULL, -- days until payment is due
    discount_percentage DECIMAL(5, 2) DEFAULT 0, -- early payment discount
    discount_days INTEGER DEFAULT 0, -- days to qualify for discount
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS payment_methods (
    method_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    method_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL, -- Cash, Credit Card, Bank Transfer, etc.
    method_type VARCHAR(50) NOT NULL, -- cash, card, bank_transfer, mobile_payment, cheque, gift_card
    is_active BOOLEAN DEFAULT 1,
    requires_reference BOOLEAN DEFAULT 0, -- requires transaction ID
    processing_fee_percentage DECIMAL(5, 2) DEFAULT 0,
    processing_fee_fixed DECIMAL(10, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS bank_accounts (
    bank_account_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    account_number VARCHAR(100) UNIQUE NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    bank_name VARCHAR(255) NOT NULL,
    bank_branch VARCHAR(255),
    account_type VARCHAR(50), -- checking, savings, credit_card, merchant
    currency_code VARCHAR(3) DEFAULT 'USD',
    routing_number VARCHAR(50),
    swift_code VARCHAR(50),
    iban VARCHAR(100),
    opening_balance DECIMAL(15, 2) DEFAULT 0,
    current_balance DECIMAL(15, 2) DEFAULT 0,
    opening_date DATE,
    is_primary BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id)
);

CREATE TABLE IF NOT EXISTS payments (
    payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    payment_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    payment_type VARCHAR(50) NOT NULL, -- received, made
    payment_for VARCHAR(50) NOT NULL, -- sale, purchase, expense, salary, refund
    reference_type VARCHAR(50), -- sales_order, purchase_order, expense, salary
    reference_id INTEGER,
    reference_number VARCHAR(100),
    customer_id INTEGER,
    supplier_id INTEGER,
    employee_id INTEGER,
    payment_method_id INTEGER,
    payment_method VARCHAR(50) NOT NULL, -- cash, credit_card, debit_card, bank_transfer, cheque, mobile_payment
    bank_account_id INTEGER,
    payment_date DATE NOT NULL,
    amount DECIMAL(15, 2) NOT NULL,
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    base_amount DECIMAL(15, 2), -- amount in base currency
    payment_status VARCHAR(20) DEFAULT 'completed', -- pending, completed, failed, cancelled, refunded
    transaction_id VARCHAR(100), -- from payment gateway
    authorization_code VARCHAR(100),
    card_last_four VARCHAR(4),
    card_brand VARCHAR(50),
    card_holder_name VARCHAR(255),
    cheque_number VARCHAR(50),
    cheque_date DATE,
    bank_name VARCHAR(255),
    gateway VARCHAR(50), -- stripe, square, paypal, razorpay
    gateway_response TEXT, -- JSON
    processing_fee DECIMAL(12, 2) DEFAULT 0,
    processed_at TIMESTAMP,
    processed_by INTEGER,
    reconciled BOOLEAN DEFAULT 0,
    reconciliation_date DATE,
    refunded_amount DECIMAL(15, 2) DEFAULT 0,
    refund_date TIMESTAMP,
    refund_reason TEXT,
    notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(method_id),
    FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(bank_account_id),
    FOREIGN KEY (processed_by) REFERENCES users(user_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS bank_reconciliations (
    reconciliation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    bank_account_id INTEGER NOT NULL,
    reconciliation_date DATE NOT NULL,
    statement_date DATE NOT NULL,
    opening_balance DECIMAL(15, 2) NOT NULL,
    closing_balance DECIMAL(15, 2) NOT NULL,
    statement_closing_balance DECIMAL(15, 2) NOT NULL,
    difference DECIMAL(15, 2) GENERATED ALWAYS AS (closing_balance - statement_closing_balance) VIRTUAL,
    is_reconciled BOOLEAN DEFAULT 0,
    reconciled_by INTEGER,
    reconciled_at TIMESTAMP,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(bank_account_id),
    FOREIGN KEY (reconciled_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS bank_reconciliation_items (
    item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    reconciliation_id INTEGER NOT NULL,
    payment_id INTEGER,
    transaction_date DATE NOT NULL,
    description TEXT,
    debit_amount DECIMAL(15, 2) DEFAULT 0,
    credit_amount DECIMAL(15, 2) DEFAULT 0,
    is_matched BOOLEAN DEFAULT 0,
    FOREIGN KEY (reconciliation_id) REFERENCES bank_reconciliations(reconciliation_id),
    FOREIGN KEY (payment_id) REFERENCES payments(payment_id)
);

-- =========================
-- TAX MANAGEMENT
-- =========================

CREATE TABLE IF NOT EXISTS tax_authorities (
    authority_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    authority_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    registration_number VARCHAR(100),
    address TEXT,
    phone VARCHAR(50),
    email VARCHAR(255),
    website VARCHAR(255),
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS tax_categories (
    tax_category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    category_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS tax_rates (
    tax_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    tax_authority_id INTEGER,
    tax_category_id INTEGER,
    tax_code VARCHAR(50) UNIQUE NOT NULL,
    tax_name VARCHAR(100) NOT NULL,
    tax_type VARCHAR(50) NOT NULL, -- VAT, GST, sales_tax, excise, custom_duty
    rate DECIMAL(5, 2) NOT NULL,
    is_compound BOOLEAN DEFAULT 0, -- tax on tax
    is_inclusive BOOLEAN DEFAULT 0, -- price includes tax
    effective_from DATE NOT NULL,
    effective_to DATE,
    applies_to VARCHAR(50) DEFAULT 'both', -- sales, purchases, both
    is_active BOOLEAN DEFAULT 1,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (tax_authority_id) REFERENCES tax_authorities(authority_id),
    FOREIGN KEY (tax_category_id) REFERENCES tax_categories(tax_category_id)
);

CREATE TABLE IF NOT EXISTS tax_exemptions (
    exemption_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    customer_id INTEGER,
    supplier_id INTEGER,
    product_id INTEGER,
    exemption_code VARCHAR(50) UNIQUE NOT NULL,
    exemption_type VARCHAR(50) NOT NULL, -- customer, product, transaction
    tax_id INTEGER,
    exemption_percentage DECIMAL(5, 2) DEFAULT 100, -- 100 = fully exempt
    certificate_number VARCHAR(100),
    effective_from DATE NOT NULL,
    effective_to DATE,
    is_active BOOLEAN DEFAULT 1,
    notes TEXT,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id)
);

CREATE TABLE IF NOT EXISTS tax_reports (
    report_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    report_type VARCHAR(50) NOT NULL, -- vat_return, gst_return, sales_tax_return
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    filing_frequency VARCHAR(50), -- monthly, quarterly, annually
    total_sales DECIMAL(15, 2) DEFAULT 0,
    taxable_sales DECIMAL(15, 2) DEFAULT 0,
    exempt_sales DECIMAL(15, 2) DEFAULT 0,
    total_purchases DECIMAL(15, 2) DEFAULT 0,
    taxable_purchases DECIMAL(15, 2) DEFAULT 0,
    output_tax DECIMAL(15, 2) DEFAULT 0, -- tax collected on sales
    input_tax DECIMAL(15, 2) DEFAULT 0, -- tax paid on purchases
    tax_payable DECIMAL(15, 2) DEFAULT 0, -- output - input
    tax_refundable DECIMAL(15, 2) DEFAULT 0,
    adjustments DECIMAL(15, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', -- draft, filed, paid
    filed_date DATE,
    filed_by INTEGER,
    payment_date DATE,
    payment_reference VARCHAR(100),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (filed_by) REFERENCES users(user_id)
);

-- =========================
-- ACCOUNTING & FINANCE
-- =========================

CREATE TABLE IF NOT EXISTS account_types (
    account_type_id INTEGER PRIMARY KEY AUTOINCREMENT,
    type_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL, -- asset, liability, equity, revenue, expense
    normal_balance VARCHAR(20) NOT NULL, -- debit, credit
    is_system_type BOOLEAN DEFAULT 0
);

-- Insert default account types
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
('EXP', 'Operating Expense', 'expense', 'debit', 1);

CREATE TABLE IF NOT EXISTS chart_of_accounts (
    account_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    parent_account_id INTEGER,
    account_code VARCHAR(50) UNIQUE NOT NULL,
    account_name VARCHAR(255) NOT NULL,
    account_type_id INTEGER NOT NULL,
    account_type VARCHAR(50) NOT NULL, -- asset, liability, equity, revenue, expense
    account_subtype VARCHAR(100), -- current_asset, fixed_asset, current_liability, etc.
    normal_balance VARCHAR(20) NOT NULL, -- debit, credit
    level INTEGER DEFAULT 1, -- hierarchy level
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
);

CREATE TABLE IF NOT EXISTS journal_entries (
    journal_id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    fiscal_period_id INTEGER,
    entry_date DATE NOT NULL,
    entry_type VARCHAR(50) DEFAULT 'general', -- general, opening, closing, adjusting, reversing
    reference_type VARCHAR(50), -- sale, purchase, payment, expense
    reference_id INTEGER,
    reference_number VARCHAR(100),
    description TEXT,
    total_debit DECIMAL(15, 2) DEFAULT 0,
    total_credit DECIMAL(15, 2) DEFAULT 0,
    is_balanced BOOLEAN GENERATED ALWAYS AS (total_debit = total_credit) VIRTUAL,
    status VARCHAR(50) DEFAULT 'draft', -- draft, posted, reversed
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
    FOREIGN KEY (fiscal_period_id) REFERENCES fiscal_periods(period_id),
    FOREIGN KEY (posted_by) REFERENCES users(user_id),
    FOREIGN KEY (reversed_by_journal_id) REFERENCES journal_entries(journal_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS journal_entry_lines (
    line_id INTEGER PRIMARY KEY AUTOINCREMENT,
    journal_id INTEGER NOT NULL,
    account_id INTEGER NOT NULL,
    line_number INTEGER NOT NULL,
    description TEXT,
    debit_amount DECIMAL(15, 2) DEFAULT 0,
    credit_amount DECIMAL(15, 2) DEFAULT 0,
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    base_debit_amount DECIMAL(15, 2) DEFAULT 0,
    base_credit_amount DECIMAL(15, 2) DEFAULT 0,
    cost_center VARCHAR(100),
    project_code VARCHAR(100),
    FOREIGN KEY (journal_id) REFERENCES journal_entries(journal_id),
    FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id)
);

CREATE TABLE IF NOT EXISTS invoices (
    invoice_id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    customer_id INTEGER NOT NULL,
    order_id INTEGER, -- linked sales order
    invoice_date DATE NOT NULL,
    due_date DATE NOT NULL,
    payment_terms_id INTEGER,
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    subtotal DECIMAL(15, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    paid_amount DECIMAL(15, 2) DEFAULT 0,
    balance_due DECIMAL(15, 2) DEFAULT 0,
    payment_status VARCHAR(50) DEFAULT 'unpaid', -- unpaid, partial, paid, overdue, cancelled
    status VARCHAR(50) DEFAULT 'draft', -- draft, sent, viewed, paid, overdue, cancelled
    sent_date DATE,
    viewed_date DATE,
    paid_date DATE,
    last_reminder_date DATE,
    reminder_count INTEGER DEFAULT 0,
    notes TEXT,
    terms_and_conditions TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (payment_terms_id) REFERENCES payment_terms(term_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS invoice_items (
    invoice_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    invoice_id INTEGER NOT NULL,
    product_id INTEGER,
    description TEXT NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL,
    unit_price DECIMAL(12, 4) NOT NULL,
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    discount_amount DECIMAL(12, 4) DEFAULT 0,
    tax_id INTEGER,
    tax_rate DECIMAL(5, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 4) DEFAULT 0,
    line_total DECIMAL(15, 2) NOT NULL,
    account_id INTEGER, -- revenue account
    FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id),
    FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id)
);

CREATE TABLE IF NOT EXISTS credit_notes (
    credit_note_id INTEGER PRIMARY KEY AUTOINCREMENT,
    credit_note_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    customer_id INTEGER NOT NULL,
    invoice_id INTEGER,
    order_id INTEGER,
    return_id INTEGER,
    credit_date DATE NOT NULL,
    reason VARCHAR(255),
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    subtotal DECIMAL(15, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    applied_amount DECIMAL(15, 2) DEFAULT 0, -- amount applied to invoices
    balance DECIMAL(15, 2) DEFAULT 0, -- remaining credit
    status VARCHAR(50) DEFAULT 'draft', -- draft, issued, applied, refunded
    notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (invoice_id) REFERENCES invoices(invoice_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (return_id) REFERENCES sales_returns(return_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS debit_notes (
    debit_note_id INTEGER PRIMARY KEY AUTOINCREMENT,
    debit_note_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    supplier_id INTEGER NOT NULL,
    purchase_order_id INTEGER,
    debit_date DATE NOT NULL,
    reason VARCHAR(255),
    currency_code VARCHAR(3) DEFAULT 'USD',
    exchange_rate DECIMAL(15, 6) DEFAULT 1,
    subtotal DECIMAL(15, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_amount DECIMAL(15, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'draft', -- draft, issued, applied
    notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (purchase_order_id) REFERENCES purchase_orders(purchase_order_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

-- =========================
-- EXPENSES & BUDGET
-- =========================

CREATE TABLE IF NOT EXISTS expense_categories (
    category_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    parent_category_id INTEGER,
    category_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    account_id INTEGER, -- default expense account
    requires_approval BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (parent_category_id) REFERENCES expense_categories(category_id),
    FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id)
);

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
    payment_status VARCHAR(50) DEFAULT 'unpaid', -- unpaid, paid, partially_paid
    reimbursable BOOLEAN DEFAULT 0,
    reimbursed BOOLEAN DEFAULT 0,
    reimbursement_date DATE,
    receipt_url TEXT,
    receipt_number VARCHAR(100),
    vendor_name VARCHAR(255),
    description TEXT,
    status VARCHAR(20) DEFAULT 'pending', -- pending, approved, rejected, paid
    submitted_by INTEGER,
    approved_by INTEGER,
    approved_date TIMESTAMP,
    rejection_reason TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (category_id) REFERENCES expense_categories(category_id),
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id),
    FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id),
    FOREIGN KEY (tax_id) REFERENCES tax_rates(tax_id),
    FOREIGN KEY (payment_method_id) REFERENCES payment_methods(method_id),
    FOREIGN KEY (bank_account_id) REFERENCES bank_accounts(bank_account_id),
    FOREIGN KEY (submitted_by) REFERENCES users(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS budgets (
    budget_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    department_id INTEGER,
    budget_name VARCHAR(255) NOT NULL,
    budget_type VARCHAR(50) DEFAULT 'annual', -- annual, quarterly, monthly, project
    fiscal_year_id INTEGER,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    total_budget DECIMAL(15, 2) NOT NULL,
    allocated_amount DECIMAL(15, 2) DEFAULT 0,
    spent_amount DECIMAL(15, 2) DEFAULT 0,
    remaining_amount DECIMAL(15, 2) GENERATED ALWAYS AS (total_budget - spent_amount) VIRTUAL,
    status VARCHAR(50) DEFAULT 'draft', -- draft, approved, active, closed
    approved_by INTEGER,
    approved_date TIMESTAMP,
    notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (department_id) REFERENCES departments(department_id),
    FOREIGN KEY (fiscal_year_id) REFERENCES fiscal_years(fiscal_year_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS budget_allocations (
    allocation_id INTEGER PRIMARY KEY AUTOINCREMENT,
    budget_id INTEGER NOT NULL,
    category_id INTEGER,
    account_id INTEGER,
    allocated_amount DECIMAL(15, 2) NOT NULL,
    spent_amount DECIMAL(15, 2) DEFAULT 0,
    remaining_amount DECIMAL(15, 2) GENERATED ALWAYS AS (allocated_amount - spent_amount) VIRTUAL,
    notes TEXT,
    FOREIGN KEY (budget_id) REFERENCES budgets(budget_id),
    FOREIGN KEY (category_id) REFERENCES expense_categories(category_id),
    FOREIGN KEY (account_id) REFERENCES chart_of_accounts(account_id)
);

-- =========================
-- PROMOTIONS, LOYALTY & GIFT CARDS
-- =========================

CREATE TABLE IF NOT EXISTS price_lists (
    price_list_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    price_list_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    customer_group_id INTEGER,
    customer_type VARCHAR(50), -- retail, wholesale, vip
    priority INTEGER DEFAULT 0, -- higher priority wins
    currency_code VARCHAR(3) DEFAULT 'USD',
    is_active BOOLEAN DEFAULT 1,
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (customer_group_id) REFERENCES customer_groups(group_id)
);

CREATE TABLE IF NOT EXISTS price_list_items (
    price_item_id INTEGER PRIMARY KEY AUTOINCREMENT,
    price_list_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    price DECIMAL(12, 4) NOT NULL,
    min_quantity INTEGER DEFAULT 1,
    max_quantity INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (price_list_id) REFERENCES price_lists(price_list_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id)
);

CREATE TABLE IF NOT EXISTS promotions (
    promotion_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    promotion_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    promotion_type VARCHAR(50) NOT NULL, -- percentage_discount, fixed_amount, buy_x_get_y, bundle, free_shipping
    discount_type VARCHAR(50), -- percentage, fixed_amount
    discount_value DECIMAL(10, 2),
    applies_to VARCHAR(50) DEFAULT 'all', -- all, specific_products, specific_categories
    min_purchase_amount DECIMAL(12, 2) DEFAULT 0,
    min_purchase_quantity INTEGER DEFAULT 0,
    max_discount_amount DECIMAL(12, 2),
    buy_quantity INTEGER, -- for buy X get Y
    get_quantity INTEGER,
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    customer_eligibility VARCHAR(50) DEFAULT 'all', -- all, new_customers, specific_customers, customer_groups
    max_uses_per_customer INTEGER,
    total_usage_limit INTEGER,
    times_used INTEGER DEFAULT 0,
    is_stackable BOOLEAN DEFAULT 0, -- can combine with other promotions
    priority INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS promotion_products (
    promo_product_id INTEGER PRIMARY KEY AUTOINCREMENT,
    promotion_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    FOREIGN KEY (promotion_id) REFERENCES promotions(promotion_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    UNIQUE(promotion_id, product_id, variant_id)
);

CREATE TABLE IF NOT EXISTS promotion_usage (
    usage_id INTEGER PRIMARY KEY AUTOINCREMENT,
    promotion_id INTEGER NOT NULL,
    customer_id INTEGER,
    order_id INTEGER,
    discount_amount DECIMAL(12, 2) NOT NULL,
    used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (promotion_id) REFERENCES promotions(promotion_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

CREATE TABLE IF NOT EXISTS coupons (
    coupon_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    promotion_id INTEGER,
    coupon_code VARCHAR(50) UNIQUE NOT NULL,
    coupon_type VARCHAR(50) DEFAULT 'generic', -- generic, unique, referral
    discount_type VARCHAR(50) NOT NULL, -- percentage, fixed_amount, free_shipping
    discount_value DECIMAL(10, 2) NOT NULL,
    min_purchase_amount DECIMAL(12, 2) DEFAULT 0,
    max_discount_amount DECIMAL(12, 2),
    start_date TIMESTAMP NOT NULL,
    end_date TIMESTAMP NOT NULL,
    max_uses INTEGER, -- total uses allowed
    max_uses_per_customer INTEGER DEFAULT 1,
    times_used INTEGER DEFAULT 0,
    customer_id INTEGER, -- if assigned to specific customer
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (promotion_id) REFERENCES promotions(promotion_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
);

CREATE TABLE IF NOT EXISTS coupon_usage (
    usage_id INTEGER PRIMARY KEY AUTOINCREMENT,
    coupon_id INTEGER NOT NULL,
    customer_id INTEGER,
    order_id INTEGER NOT NULL,
    discount_amount DECIMAL(12, 2) NOT NULL,
    used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (coupon_id) REFERENCES coupons(coupon_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

CREATE TABLE IF NOT EXISTS loyalty_programs (
    program_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    program_code VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    program_type VARCHAR(50) DEFAULT 'points', -- points, tiers, cash_back, visits
    points_per_dollar DECIMAL(5, 2) DEFAULT 1,
    points_redemption_value DECIMAL(10, 4) DEFAULT 0.01, -- each point worth $0.01
    minimum_points_to_redeem INTEGER DEFAULT 100,
    points_expiry_months INTEGER, -- points expire after X months
    enrollment_bonus_points INTEGER DEFAULT 0,
    birthday_bonus_points INTEGER DEFAULT 0,
    referral_bonus_points INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    start_date DATE,
    end_date DATE,
    terms_and_conditions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS loyalty_tiers (
    tier_id INTEGER PRIMARY KEY AUTOINCREMENT,
    program_id INTEGER NOT NULL,
    tier_name VARCHAR(100) NOT NULL,
    tier_level INTEGER NOT NULL, -- 1, 2, 3 (bronze, silver, gold)
    min_points_required INTEGER DEFAULT 0,
    min_spend_required DECIMAL(12, 2) DEFAULT 0,
    points_multiplier DECIMAL(5, 2) DEFAULT 1.0, -- 1.5x points
    discount_percentage DECIMAL(5, 2) DEFAULT 0,
    benefits TEXT, -- JSON or text description
    FOREIGN KEY (program_id) REFERENCES loyalty_programs(program_id)
);

CREATE TABLE IF NOT EXISTS customer_loyalty (
    loyalty_id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    program_id INTEGER NOT NULL,
    member_number VARCHAR(50) UNIQUE NOT NULL,
    enrollment_date DATE DEFAULT (DATE('now')),
    points_balance INTEGER DEFAULT 0,
    points_earned_lifetime INTEGER DEFAULT 0,
    points_redeemed_lifetime INTEGER DEFAULT 0,
    points_expired_lifetime INTEGER DEFAULT 0,
    current_tier_id INTEGER,
    current_tier VARCHAR(50),
    tier_start_date DATE,
    tier_expiry_date DATE,
    total_spend DECIMAL(15, 2) DEFAULT 0,
    visit_count INTEGER DEFAULT 0,
    last_activity_date DATE,
    status VARCHAR(20) DEFAULT 'active', -- active, suspended, expired
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (program_id) REFERENCES loyalty_programs(program_id),
    FOREIGN KEY (current_tier_id) REFERENCES loyalty_tiers(tier_id),
    UNIQUE(customer_id, program_id)
);

CREATE TABLE IF NOT EXISTS loyalty_transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    loyalty_id INTEGER NOT NULL,
    transaction_type VARCHAR(50) NOT NULL, -- earned, redeemed, expired, adjustment, bonus, referral
    points INTEGER NOT NULL,
    reference_type VARCHAR(50), -- sale, return, manual, birthday, referral
    reference_id INTEGER,
    reference_number VARCHAR(100),
    balance_before INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    expiry_date DATE,
    notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (loyalty_id) REFERENCES customer_loyalty(loyalty_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS gift_cards (
    gift_card_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    card_number VARCHAR(100) UNIQUE NOT NULL,
    pin_code VARCHAR(50),
    card_type VARCHAR(50) DEFAULT 'physical', -- physical, digital
    initial_balance DECIMAL(12, 2) NOT NULL,
    current_balance DECIMAL(12, 2) NOT NULL,
    currency_code VARCHAR(3) DEFAULT 'USD',
    issue_date DATE DEFAULT (DATE('now')),
    expiry_date DATE,
    status VARCHAR(20) DEFAULT 'active', -- active, inactive, expired, depleted
    customer_id INTEGER, -- recipient
    purchaser_customer_id INTEGER, -- who bought it
    order_id INTEGER, -- purchase order
    activation_date DATE,
    last_transaction_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (purchaser_customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

CREATE TABLE IF NOT EXISTS gift_card_transactions (
    transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    gift_card_id INTEGER NOT NULL,
    transaction_type VARCHAR(50) NOT NULL, -- issued, redemption, refund, reload, adjustment, activation
    amount DECIMAL(12, 2) NOT NULL,
    balance_before DECIMAL(12, 2) NOT NULL,
    balance_after DECIMAL(12, 2) NOT NULL,
    order_id INTEGER,
    branch_id INTEGER,
    processed_by INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (gift_card_id) REFERENCES gift_cards(gift_card_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (processed_by) REFERENCES users(user_id)
);

-- =========================
-- REPAIRS & WARRANTIES
-- =========================

CREATE TABLE IF NOT EXISTS repair_orders (
    repair_id INTEGER PRIMARY KEY AUTOINCREMENT,
    repair_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER,
    customer_id INTEGER NOT NULL,
    device_type VARCHAR(100), -- phone, laptop, tablet
    device_brand VARCHAR(100),
    device_model VARCHAR(255) NOT NULL,
    device_serial_number VARCHAR(100),
    device_imei VARCHAR(50),
    problem_description TEXT NOT NULL,
    diagnostic_notes TEXT,
    estimated_cost DECIMAL(12, 2),
    actual_cost DECIMAL(12, 2),
    parts_cost DECIMAL(12, 2) DEFAULT 0,
    labor_cost DECIMAL(12, 2) DEFAULT 0,
    tax_amount DECIMAL(12, 2) DEFAULT 0,
    total_cost DECIMAL(12, 2) DEFAULT 0,
    deposit_amount DECIMAL(12, 2) DEFAULT 0,
    balance_due DECIMAL(12, 2) DEFAULT 0,
    status VARCHAR(50) DEFAULT 'received', -- received, diagnosing, quoted, approved, awaiting_parts, repairing, testing, ready, picked_up, cancelled
    priority VARCHAR(20) DEFAULT 'normal', -- low, normal, high, urgent
    warranty_status VARCHAR(50), -- in_warranty, out_of_warranty, extended_warranty
    received_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    estimated_completion_date DATE,
    promised_date DATE,
    actual_completion_date TIMESTAMP,
    pickup_date TIMESTAMP,
    technician_id INTEGER,
    assigned_date TIMESTAMP,
    customer_approval_required BOOLEAN DEFAULT 0,
    customer_approved BOOLEAN DEFAULT 0,
    approval_date TIMESTAMP,
    device_condition TEXT, -- physical condition notes
    accessories_received TEXT, -- charger, case, etc.
    backup_data_requested BOOLEAN DEFAULT 0,
    notes TEXT,
    internal_notes TEXT,
    created_by INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (technician_id) REFERENCES employees(employee_id),
    FOREIGN KEY (created_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS repair_order_parts (
    part_id INTEGER PRIMARY KEY AUTOINCREMENT,
    repair_id INTEGER NOT NULL,
    product_id INTEGER,
    part_name VARCHAR(255) NOT NULL,
    quantity DECIMAL(10, 2) NOT NULL,
    unit_cost DECIMAL(12, 4) NOT NULL,
    line_total DECIMAL(15, 2) NOT NULL,
    status VARCHAR(50) DEFAULT 'required', -- required, ordered, received, installed
    FOREIGN KEY (repair_id) REFERENCES repair_orders(repair_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id)
);

CREATE TABLE IF NOT EXISTS repair_status_history (
    history_id INTEGER PRIMARY KEY AUTOINCREMENT,
    repair_id INTEGER NOT NULL,
    from_status VARCHAR(50),
    to_status VARCHAR(50) NOT NULL,
    changed_by INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (repair_id) REFERENCES repair_orders(repair_id),
    FOREIGN KEY (changed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS warranties (
    warranty_id INTEGER PRIMARY KEY AUTOINCREMENT,
    warranty_number VARCHAR(100) UNIQUE NOT NULL,
    organization_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    customer_id INTEGER,
    order_id INTEGER,
    order_item_id INTEGER,
    serial_number VARCHAR(100),
    warranty_type VARCHAR(50) NOT NULL, -- manufacturer, store, extended
    warranty_provider VARCHAR(255), -- company providing warranty
    coverage_type VARCHAR(50), -- full, limited, parts_only, labor_only
    warranty_start_date DATE NOT NULL,
    warranty_end_date DATE NOT NULL,
    purchase_date DATE,
    registration_date DATE DEFAULT (DATE('now')),
    warranty_terms TEXT,
    claim_procedure TEXT,
    proof_of_purchase_url TEXT,
    is_transferable BOOLEAN DEFAULT 0,
    warranty_status VARCHAR(20) DEFAULT 'active', -- active, expired, claimed, cancelled
    claim_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id),
    FOREIGN KEY (order_item_id) REFERENCES sales_order_items(order_item_id)
);

CREATE TABLE IF NOT EXISTS warranty_claims (
    claim_id INTEGER PRIMARY KEY AUTOINCREMENT,
    claim_number VARCHAR(100) UNIQUE NOT NULL,
    warranty_id INTEGER NOT NULL,
    customer_id INTEGER NOT NULL,
    claim_date DATE DEFAULT (DATE('now')),
    issue_description TEXT NOT NULL,
    resolution VARCHAR(50), -- repair, replace, refund
    status VARCHAR(50) DEFAULT 'submitted', -- submitted, under_review, approved, rejected, completed
    approved_date DATE,
    approved_by INTEGER,
    rejection_reason TEXT,
    resolution_date DATE,
    repair_id INTEGER,
    replacement_order_id INTEGER,
    refund_amount DECIMAL(12, 2),
    notes TEXT,
    FOREIGN KEY (warranty_id) REFERENCES warranties(warranty_id),
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id),
    FOREIGN KEY (repair_id) REFERENCES repair_orders(repair_id),
    FOREIGN KEY (replacement_order_id) REFERENCES sales_orders(order_id)
);

-- =========================
-- POS & REGISTER MANAGEMENT
-- =========================

CREATE TABLE IF NOT EXISTS pos_terminals (
    terminal_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER NOT NULL,
    terminal_code VARCHAR(50) UNIQUE NOT NULL,
    terminal_name VARCHAR(255) NOT NULL,
    mac_address VARCHAR(50),
    ip_address VARCHAR(50),
    receipt_printer_name VARCHAR(255),
    barcode_scanner_connected BOOLEAN DEFAULT 0,
    cash_drawer_connected BOOLEAN DEFAULT 0,
    card_reader_connected BOOLEAN DEFAULT 0,
    is_active BOOLEAN DEFAULT 1,
    last_active_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id)
);

CREATE TABLE IF NOT EXISTS register_sessions (
    session_id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_number VARCHAR(100) UNIQUE NOT NULL,
    branch_id INTEGER NOT NULL,
    terminal_id INTEGER,
    employee_id INTEGER NOT NULL,
    opening_balance DECIMAL(12, 2) DEFAULT 0,
    expected_balance DECIMAL(12, 2) DEFAULT 0,
    closing_balance DECIMAL(12, 2),
    cash_sales DECIMAL(12, 2) DEFAULT 0,
    card_sales DECIMAL(12, 2) DEFAULT 0,
    other_sales DECIMAL(12, 2) DEFAULT 0,
    total_sales DECIMAL(12, 2) DEFAULT 0,
    cash_in DECIMAL(12, 2) DEFAULT 0, -- additional cash added
    cash_out DECIMAL(12, 2) DEFAULT 0, -- cash removed
    discrepancy DECIMAL(12, 2) DEFAULT 0,
    transaction_count INTEGER DEFAULT 0,
    start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    end_time TIMESTAMP,
    status VARCHAR(20) DEFAULT 'open', -- open, closed, reconciled
    notes TEXT,
    closed_by INTEGER,
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    FOREIGN KEY (terminal_id) REFERENCES pos_terminals(terminal_id),
    FOREIGN KEY (employee_id) REFERENCES employees(employee_id),
    FOREIGN KEY (closed_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS register_transactions (
    register_transaction_id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id INTEGER NOT NULL,
    transaction_type VARCHAR(50) NOT NULL, -- sale, refund, cash_in, cash_out, payout
    amount DECIMAL(12, 2) NOT NULL,
    payment_method VARCHAR(50),
    order_id INTEGER,
    reason TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (session_id) REFERENCES register_sessions(session_id),
    FOREIGN KEY (order_id) REFERENCES sales_orders(order_id)
);

CREATE TABLE IF NOT EXISTS pos_settings (
    settings_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    branch_id INTEGER,
    printer_paper_width_mm INTEGER DEFAULT 80,
    font_scale DECIMAL(3, 2) DEFAULT 1.0,
    margin_top_mm INTEGER DEFAULT 5,
    margin_bottom_mm INTEGER DEFAULT 5,
    layout_style VARCHAR(50) DEFAULT 'compact',
    header_text TEXT,
    footer_text TEXT,
    logo_url TEXT,
    show_customer_info BOOLEAN DEFAULT 1,
    show_barcode BOOLEAN DEFAULT 0,
    show_qr_code BOOLEAN DEFAULT 0,
    auto_print_receipt BOOLEAN DEFAULT 1,
    ask_for_email_receipt BOOLEAN DEFAULT 0,
    default_payment_method VARCHAR(50) DEFAULT 'cash',
    enable_customer_display BOOLEAN DEFAULT 0,
    enable_offline_mode BOOLEAN DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id)
);

-- =========================
-- REPORTING & ANALYTICS
-- =========================

CREATE TABLE IF NOT EXISTS daily_sales_summary (
    summary_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    branch_id INTEGER NOT NULL,
    summary_date DATE NOT NULL,
    total_transactions INTEGER DEFAULT 0,
    total_items_sold INTEGER DEFAULT 0,
    total_customers INTEGER DEFAULT 0,
    new_customers INTEGER DEFAULT 0,
    gross_sales DECIMAL(15, 2) DEFAULT 0,
    discounts DECIMAL(12, 2) DEFAULT 0,
    coupons_discount DECIMAL(12, 2) DEFAULT 0,
    loyalty_discount DECIMAL(12, 2) DEFAULT 0,
    returns DECIMAL(12, 2) DEFAULT 0,
    net_sales DECIMAL(15, 2) DEFAULT 0,
    tax_collected DECIMAL(12, 2) DEFAULT 0,
    shipping_charges DECIMAL(12, 2) DEFAULT 0,
    total_revenue DECIMAL(15, 2) DEFAULT 0,
    cost_of_goods_sold DECIMAL(15, 2) DEFAULT 0,
    gross_profit DECIMAL(15, 2) DEFAULT 0,
    gross_profit_margin DECIMAL(5, 2) DEFAULT 0,
    average_transaction_value DECIMAL(12, 2) DEFAULT 0,
    average_items_per_transaction DECIMAL(5, 2) DEFAULT 0,
    cash_sales DECIMAL(12, 2) DEFAULT 0,
    card_sales DECIMAL(12, 2) DEFAULT 0,
    mobile_payment_sales DECIMAL(12, 2) DEFAULT 0,
    other_payment_sales DECIMAL(12, 2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id),
    UNIQUE(organization_id, branch_id, summary_date)
);

CREATE TABLE IF NOT EXISTS product_performance (
    performance_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    variant_id INTEGER,
    branch_id INTEGER,
    period_type VARCHAR(50) NOT NULL, -- daily, weekly, monthly, yearly
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    units_sold INTEGER DEFAULT 0,
    units_returned INTEGER DEFAULT 0,
    net_units_sold INTEGER DEFAULT 0,
    gross_revenue DECIMAL(15, 2) DEFAULT 0,
    returns_value DECIMAL(12, 2) DEFAULT 0,
    net_revenue DECIMAL(15, 2) DEFAULT 0,
    cost_of_goods_sold DECIMAL(15, 2) DEFAULT 0,
    gross_profit DECIMAL(15, 2) DEFAULT 0,
    profit_margin DECIMAL(5, 2) DEFAULT 0,
    average_selling_price DECIMAL(12, 4) DEFAULT 0,
    inventory_turnover DECIMAL(10, 2),
    stock_out_days INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (product_id) REFERENCES products(product_id),
    FOREIGN KEY (variant_id) REFERENCES product_variants(variant_id),
    FOREIGN KEY (branch_id) REFERENCES branches(branch_id)
);

CREATE TABLE IF NOT EXISTS customer_analytics (
    analytics_id INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER NOT NULL,
    first_purchase_date DATE,
    last_purchase_date DATE,
    total_orders INTEGER DEFAULT 0,
    total_revenue DECIMAL(15, 2) DEFAULT 0,
    total_profit DECIMAL(15, 2) DEFAULT 0,
    average_order_value DECIMAL(12, 2) DEFAULT 0,
    lifetime_value DECIMAL(15, 2) DEFAULT 0,
    purchase_frequency DECIMAL(5, 2) DEFAULT 0,
    days_since_last_purchase INTEGER,
    customer_segment VARCHAR(50), -- high_value, medium_value, low_value, at_risk, lost
    rfm_score VARCHAR(10), -- Recency, Frequency, Monetary score
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
    UNIQUE(customer_id)
);

-- =========================
-- NOTIFICATIONS & COMMUNICATION
-- =========================

CREATE TABLE IF NOT EXISTS notification_templates (
    template_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    template_code VARCHAR(50) UNIQUE NOT NULL,
    template_name VARCHAR(255) NOT NULL,
    template_type VARCHAR(50) NOT NULL, -- email, sms, push
    event_trigger VARCHAR(100) NOT NULL, -- order_placed, payment_received, stock_low
    subject VARCHAR(255), -- for email
    body_template TEXT NOT NULL,
    variables TEXT, -- JSON array of available variables
    is_active BOOLEAN DEFAULT 1,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id)
);

CREATE TABLE IF NOT EXISTS notification_logs (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    template_id INTEGER,
    recipient_type VARCHAR(50) NOT NULL, -- customer, employee, supplier
    recipient_id INTEGER,
    recipient_email VARCHAR(255),
    recipient_phone VARCHAR(50),
    notification_type VARCHAR(50) NOT NULL, -- email, sms, push
    subject VARCHAR(255),
    message TEXT,
    status VARCHAR(50) DEFAULT 'pending', -- pending, sent, delivered, failed, bounced
    sent_at TIMESTAMP,
    delivered_at TIMESTAMP,
    opened_at TIMESTAMP,
    clicked_at TIMESTAMP,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (template_id) REFERENCES notification_templates(template_id)
);

-- =========================
-- AUDIT & COMPLIANCE
-- =========================

CREATE TABLE IF NOT EXISTS audit_log (
    log_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    user_id INTEGER,
    action_type VARCHAR(100) NOT NULL, -- create, update, delete, login, logout, export, import, void
    module VARCHAR(100), -- sales, inventory, accounting, users
    table_name VARCHAR(100),
    record_id INTEGER,
    old_value TEXT, -- JSON of old values
    new_value TEXT, -- JSON of new values
    changes_summary TEXT, -- human readable summary
    ip_address VARCHAR(50),
    user_agent TEXT,
    session_id INTEGER,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS data_exports (
    export_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    export_type VARCHAR(100) NOT NULL, -- sales_report, inventory_report, customer_list
    file_format VARCHAR(20) NOT NULL, -- csv, xlsx, pdf, json
    filters TEXT, -- JSON of applied filters
    file_name VARCHAR(255),
    file_size_kb INTEGER,
    file_url TEXT,
    row_count INTEGER,
    status VARCHAR(50) DEFAULT 'processing', -- processing, completed, failed
    requested_by INTEGER NOT NULL,
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    expires_at TIMESTAMP,
    error_message TEXT,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (requested_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS data_imports (
    import_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    import_type VARCHAR(100) NOT NULL, -- products, customers, inventory
    file_name VARCHAR(255),
    file_format VARCHAR(20), -- csv, xlsx
    total_rows INTEGER,
    successful_rows INTEGER DEFAULT 0,
    failed_rows INTEGER DEFAULT 0,
    status VARCHAR(50) DEFAULT 'processing', -- processing, completed, failed, partial
    validation_errors TEXT, -- JSON array of errors
    imported_by INTEGER NOT NULL,
    imported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (imported_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS approval_workflows (
    workflow_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER NOT NULL,
    workflow_name VARCHAR(255) NOT NULL,
    entity_type VARCHAR(50) NOT NULL, -- expense, purchase_order, discount, credit_note
    min_amount DECIMAL(15, 2),
    max_amount DECIMAL(15, 2),
    requires_approval BOOLEAN DEFAULT 1,
    approver_role_id INTEGER,
    approver_user_id INTEGER,
    approval_levels INTEGER DEFAULT 1, -- multi-level approval
    is_active BOOLEAN DEFAULT 1,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (approver_role_id) REFERENCES roles(role_id),
    FOREIGN KEY (approver_user_id) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS approval_requests (
    request_id INTEGER PRIMARY KEY AUTOINCREMENT,
    workflow_id INTEGER,
    entity_type VARCHAR(50) NOT NULL,
    entity_id INTEGER NOT NULL,
    amount DECIMAL(15, 2),
    requested_by INTEGER NOT NULL,
    requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    current_approver INTEGER,
    status VARCHAR(50) DEFAULT 'pending', -- pending, approved, rejected, cancelled
    approved_by INTEGER,
    approved_at TIMESTAMP,
    rejection_reason TEXT,
    notes TEXT,
    FOREIGN KEY (workflow_id) REFERENCES approval_workflows(workflow_id),
    FOREIGN KEY (requested_by) REFERENCES users(user_id),
    FOREIGN KEY (current_approver) REFERENCES users(user_id),
    FOREIGN KEY (approved_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS document_attachments (
    attachment_id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type VARCHAR(50) NOT NULL, -- sales_order, expense, customer
    entity_id INTEGER NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_type VARCHAR(50),
    file_size_kb INTEGER,
    description TEXT,
    uploaded_by INTEGER,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uploaded_by) REFERENCES users(user_id)
);

CREATE TABLE IF NOT EXISTS system_settings (
    setting_id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER,
    setting_category VARCHAR(100) NOT NULL, -- general, sales, inventory, accounting
    setting_key VARCHAR(100) NOT NULL,
    setting_value TEXT,
    setting_type VARCHAR(50) DEFAULT 'text', -- text, number, boolean, json
    description TEXT,
    is_system_setting BOOLEAN DEFAULT 0,
    updated_by INTEGER,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (organization_id) REFERENCES organizations(organization_id),
    FOREIGN KEY (updated_by) REFERENCES users(user_id),
    UNIQUE(organization_id, setting_key)
);

-- =========================
-- INDEXES FOR PERFORMANCE
-- =========================

-- Organizations & Branches
CREATE INDEX idx_branches_org ON branches(organization_id);
CREATE INDEX idx_branches_parent ON branches(parent_branch_id);

-- Users & Security
CREATE INDEX idx_users_org ON users(organization_id);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_status ON users(status);
CREATE INDEX idx_user_sessions_user ON user_sessions(user_id);
CREATE INDEX idx_user_sessions_token ON user_sessions(session_token);

-- Employees
CREATE INDEX idx_employees_org ON employees(organization_id);
CREATE INDEX idx_employees_branch ON employees(branch_id);
CREATE INDEX idx_employees_dept ON employees(department_id);
CREATE INDEX idx_employees_status ON employees(employment_status);
CREATE INDEX idx_attendance_emp ON employee_attendance(employee_id);
CREATE INDEX idx_attendance_date ON employee_attendance(attendance_date);

-- Products & Inventory
CREATE INDEX idx_products_org ON products(organization_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_brand ON products(brand_id);
CREATE INDEX idx_products_sku ON products(sku);
CREATE INDEX idx_products_barcode ON products(barcode);
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_product_variants_product ON product_variants(product_id);
CREATE INDEX idx_inventory_branch ON inventory(branch_id);
CREATE INDEX idx_inventory_product ON inventory(product_id);
CREATE INDEX idx_inventory_txn_branch ON inventory_transactions(branch_id);
CREATE INDEX idx_inventory_txn_product ON inventory_transactions(product_id);
CREATE INDEX idx_inventory_txn_date ON inventory_transactions(transaction_date);
CREATE INDEX idx_serial_numbers_product ON serial_numbers(product_id);
CREATE INDEX idx_serial_numbers_number ON serial_numbers(serial_number);

-- Customers
CREATE INDEX idx_customers_org ON customers(organization_id);
CREATE INDEX idx_customers_code ON customers(customer_code);
CREATE INDEX idx_customers_email ON customers(email);
CREATE INDEX idx_customers_phone ON customers(phone);
CREATE INDEX idx_customers_status ON customers(status);

-- Sales
CREATE INDEX idx_sales_orders_org ON sales_orders(organization_id);
CREATE INDEX idx_sales_orders_branch ON sales_orders(branch_id);
CREATE INDEX idx_sales_orders_customer ON sales_orders(customer_id);
CREATE INDEX idx_sales_orders_number ON sales_orders(order_number);
CREATE INDEX idx_sales_orders_date ON sales_orders(order_date);
CREATE INDEX idx_sales_orders_status ON sales_orders(order_status);
CREATE INDEX idx_sales_order_items_order ON sales_order_items(order_id);
CREATE INDEX idx_sales_order_items_product ON sales_order_items(product_id);
CREATE INDEX idx_quotations_customer ON quotations(customer_id);
CREATE INDEX idx_quotations_status ON quotations(status);

-- Suppliers & Purchasing
CREATE INDEX idx_suppliers_org ON suppliers(organization_id);
CREATE INDEX idx_suppliers_code ON suppliers(supplier_code);
CREATE INDEX idx_po_org ON purchase_orders(organization_id);
CREATE INDEX idx_po_supplier ON purchase_orders(supplier_id);
CREATE INDEX idx_po_branch ON purchase_orders(branch_id);
CREATE INDEX idx_po_number ON purchase_orders(po_number);
CREATE INDEX idx_po_status ON purchase_orders(status);
CREATE INDEX idx_po_items_po ON purchase_order_items(purchase_order_id);
CREATE INDEX idx_po_items_product ON purchase_order_items(product_id);

-- Payments & Banking
CREATE INDEX idx_payments_org ON payments(organization_id);
CREATE INDEX idx_payments_customer ON payments(customer_id);
CREATE INDEX idx_payments_supplier ON payments(supplier_id);
CREATE INDEX idx_payments_date ON payments(payment_date);
CREATE INDEX idx_payments_status ON payments(payment_status);
CREATE INDEX idx_payments_reference ON payments(reference_type, reference_id);
CREATE INDEX idx_bank_accounts_org ON bank_accounts(organization_id);
CREATE INDEX idx_invoices_org ON invoices(organization_id);
CREATE INDEX idx_invoices_customer ON invoices(customer_id);
CREATE INDEX idx_invoices_number ON invoices(invoice_number);
CREATE INDEX idx_invoices_status ON invoices(payment_status);

-- Accounting
CREATE INDEX idx_coa_org ON chart_of_accounts(organization_id);
CREATE INDEX idx_coa_code ON chart_of_accounts(account_code);
CREATE INDEX idx_coa_type ON chart_of_accounts(account_type);
CREATE INDEX idx_journal_org ON journal_entries(organization_id);
CREATE INDEX idx_journal_date ON journal_entries(entry_date);
CREATE INDEX idx_journal_status ON journal_entries(status);
CREATE INDEX idx_journal_lines_journal ON journal_entry_lines(journal_id);
CREATE INDEX idx_journal_lines_account ON journal_entry_lines(account_id);

-- Tax
CREATE INDEX idx_tax_rates_org ON tax_rates(organization_id);
CREATE INDEX idx_tax_rates_code ON tax_rates(tax_code);
CREATE INDEX idx_tax_rates_active ON tax_rates(is_active);

-- Expenses
CREATE INDEX idx_expenses_org ON expenses(organization_id);
CREATE INDEX idx_expenses_branch ON expenses(branch_id);
CREATE INDEX idx_expenses_category ON expenses(category_id);
CREATE INDEX idx_expenses_date ON expenses(expense_date);
CREATE INDEX idx_expenses_status ON expenses(status);

-- Promotions & Loyalty
CREATE INDEX idx_promotions_org ON promotions(organization_id);
CREATE INDEX idx_promotions_code ON promotions(promotion_code);
CREATE INDEX idx_promotions_dates ON promotions(start_date, end_date);
CREATE INDEX idx_coupons_code ON coupons(coupon_code);
CREATE INDEX idx_loyalty_customer ON customer_loyalty(customer_id);
CREATE INDEX idx_loyalty_program ON customer_loyalty(program_id);
CREATE INDEX idx_gift_cards_number ON gift_cards(card_number);
CREATE INDEX idx_gift_cards_status ON gift_cards(status);

-- Register Sessions
CREATE INDEX idx_register_sessions_branch ON register_sessions(branch_id);
CREATE INDEX idx_register_sessions_employee ON register_sessions(employee_id);
CREATE INDEX idx_register_sessions_status ON register_sessions(status);

-- Audit & Reporting
CREATE INDEX idx_audit_log_user ON audit_log(user_id);
CREATE INDEX idx_audit_log_timestamp ON audit_log(timestamp);
CREATE INDEX idx_audit_log_table ON audit_log(table_name, record_id);
CREATE INDEX idx_daily_summary_branch_date ON daily_sales_summary(branch_id, summary_date);
CREATE INDEX idx_product_performance_product ON product_performance(product_id);
CREATE INDEX idx_product_performance_period ON product_performance(period_start, period_end);

-- =========================
-- TRIGGERS FOR AUTO-UPDATES
-- =========================

-- Update organization timestamp
CREATE TRIGGER update_organization_timestamp 
AFTER UPDATE ON organizations
BEGIN
    UPDATE organizations SET updated_at = CURRENT_TIMESTAMP WHERE organization_id = NEW.organization_id;
END;

-- Update product timestamp
CREATE TRIGGER update_product_timestamp 
AFTER UPDATE ON products
BEGIN
    UPDATE products SET updated_at = CURRENT_TIMESTAMP WHERE product_id = NEW.product_id;
END;

-- Update customer timestamp
CREATE TRIGGER update_customer_timestamp 
AFTER UPDATE ON customers
BEGIN
    UPDATE customers SET updated_at = CURRENT_TIMESTAMP WHERE customer_id = NEW.customer_id;
END;

-- Update employee timestamp
CREATE TRIGGER update_employee_timestamp 
AFTER UPDATE ON employees
BEGIN
    UPDATE employees SET updated_at = CURRENT_TIMESTAMP WHERE employee_id = NEW.employee_id;
END;

-- Update inventory timestamp
CREATE TRIGGER update_inventory_timestamp 
AFTER UPDATE ON inventory
BEGIN
    UPDATE inventory SET updated_at = CURRENT_TIMESTAMP 
    WHERE inventory_id = NEW.inventory_id;
END;

-- =========================
-- VIEWS FOR COMMON QUERIES
-- =========================

-- Stock levels with reorder alerts
CREATE VIEW v_stock_alerts AS
SELECT 
    i.inventory_id,
    b.branch_id,
    b.name AS branch_name,
    p.product_id,
    p.sku,
    p.product_name,
    i.quantity_available,
    p.reorder_level,
    p.reorder_quantity,
    CASE 
        WHEN i.quantity_available <= 0 THEN 'Out of Stock'
        WHEN i.quantity_available <= p.reorder_level THEN 'Low Stock'
        ELSE 'In Stock'
    END AS stock_status
FROM inventory i
JOIN products p ON i.product_id = p.product_id
JOIN branches b ON i.branch_id = b.branch_id
WHERE p.track_inventory = 1 AND p.status = 'active';

-- Customer lifetime value
CREATE VIEW v_customer_lifetime_value AS
SELECT 
    c.customer_id,
    c.customer_code,
    c.first_name || ' ' || COALESCE(c.last_name, '') AS customer_name,
    c.email,
    COUNT(DISTINCT so.order_id) AS total_orders,
    SUM(so.total_amount) AS total_revenue,
    AVG(so.total_amount) AS average_order_value,
    MAX(so.order_date) AS last_purchase_date,
    MIN(so.order_date) AS first_purchase_date
FROM customers c
LEFT JOIN sales_orders so ON c.customer_id = so.customer_id
WHERE so.order_status = 'completed'
GROUP BY c.customer_id;

-- Accounts receivable aging
CREATE VIEW v_accounts_receivable_aging AS
SELECT 
    i.invoice_id,
    i.invoice_number,
    c.customer_code,
    c.first_name || ' ' || COALESCE(c.last_name, '') AS customer_name,
    i.invoice_date,
    i.due_date,
    i.total_amount,
    i.paid_amount,
    i.balance_due,
    julianday('now') - julianday(i.due_date) AS days_overdue,
    CASE 
        WHEN julianday('now') <= julianday(i.due_date) THEN 'Current'
        WHEN julianday('now') - julianday(i.due_date) <= 30 THEN '1-30 Days'
        WHEN julianday('now') - julianday(i.due_date) <= 60 THEN '31-60 Days'
        WHEN julianday('now') - julianday(i.due_date) <= 90 THEN '61-90 Days'
        ELSE '90+ Days'
    END AS aging_bucket
FROM invoices i
JOIN customers c ON i.customer_id = c.customer_id
WHERE i.balance_due > 0 AND i.status != 'cancelled';

-- Product profitability
CREATE VIEW v_product_profitability AS
SELECT 
    p.product_id,
    p.sku,
    p.product_name,
    c.name AS category_name,
    p.cost_price,
    p.retail_price,
    p.retail_price - p.cost_price AS gross_profit_per_unit,
    CASE 
        WHEN p.retail_price > 0 THEN 
            ((p.retail_price - p.cost_price) / p.retail_price) * 100
        ELSE 0
    END AS gross_profit_margin_percentage,
    SUM(i.quantity_available) AS total_stock,
    SUM(i.quantity_available * p.cost_price) AS inventory_value
FROM products p
LEFT JOIN categories c ON p.category_id = c.category_id
LEFT JOIN inventory i ON p.product_id = i.product_id
WHERE p.status = 'active'
GROUP BY p.product_id;

-- =====================================================
-- END OF SCHEMA
-- =====================================================
`;
