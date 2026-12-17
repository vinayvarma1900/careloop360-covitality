
-- ==========================================
-- ANIMAL360 AI
-- PHARMACY SERVICES TABLES
-- ==========================================

-- 1. Pharmacy Providers
CREATE TABLE pharmacy_providers (
    pharmacy_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    business_name VARCHAR(150) NOT NULL,
    address TEXT NOT NULL,
    city VARCHAR(100) NOT NULL,
    state VARCHAR(100) NOT NULL,
    phone VARCHAR(15),
    verification_status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_pharmacy_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT chk_pharmacy_verification
        CHECK (
            verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')
        )
);


-- 2. Pharmacy Products
CREATE TABLE pharmacy_products (
    product_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    pharmacy_id BIGINT NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    category VARCHAR(100),
    description TEXT,
    price NUMERIC(10,2) NOT NULL,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    requires_prescription BOOLEAN DEFAULT FALSE,
    is_available BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_product_pharmacy
        FOREIGN KEY (pharmacy_id)
        REFERENCES pharmacy_providers(pharmacy_id),

    CONSTRAINT chk_product_price
        CHECK (price >= 0),

    CONSTRAINT chk_product_stock
        CHECK (stock_quantity >= 0),

    CONSTRAINT uq_product_pharmacy
        UNIQUE (product_id, pharmacy_id)
);


-- 3. Pharmacy Orders
CREATE TABLE pharmacy_orders (
    order_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL,
    animal_id BIGINT,
    pharmacy_id BIGINT NOT NULL,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    total_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
    delivery_address TEXT NOT NULL,
    order_status VARCHAR(30) DEFAULT 'PLACED',
    payment_status VARCHAR(30) DEFAULT 'PENDING',

    CONSTRAINT fk_order_user
        FOREIGN KEY (user_id) REFERENCES users(user_id),

    CONSTRAINT fk_order_animal
        FOREIGN KEY (animal_id) REFERENCES animals(animal_id),

    CONSTRAINT fk_order_pharmacy
        FOREIGN KEY (pharmacy_id)
        REFERENCES pharmacy_providers(pharmacy_id),

    CONSTRAINT chk_order_total
        CHECK (total_amount >= 0),

    CONSTRAINT chk_order_status
        CHECK (
            order_status IN (
                'PLACED',
                'CONFIRMED',
                'PROCESSING',
                'SHIPPED',
                'DELIVERED',
                'CANCELLED'
            )
        ),

    CONSTRAINT chk_payment_status
        CHECK (
            payment_status IN (
                'PENDING',
                'PAID',
                'FAILED',
                'REFUNDED'
            )
        )
);


-- 4. Individual Items in Pharmacy Orders
CREATE TABLE order_items (
    order_item_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    order_id BIGINT NOT NULL,
    product_id BIGINT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price NUMERIC(10,2) NOT NULL,
    subtotal NUMERIC(10,2) NOT NULL,
    prescription_id BIGINT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT fk_order_item_order
        FOREIGN KEY (order_id)
        REFERENCES pharmacy_orders(order_id),

    CONSTRAINT fk_order_item_product
        FOREIGN KEY (product_id)
        REFERENCES pharmacy_products(product_id),

    CONSTRAINT fk_order_item_prescription
        FOREIGN KEY (prescription_id)
        REFERENCES prescriptions(prescription_id),

    CONSTRAINT chk_order_item_quantity
        CHECK (quantity > 0),

    CONSTRAINT chk_order_item_price
        CHECK (unit_price >= 0),

    CONSTRAINT chk_order_item_subtotal
        CHECK (subtotal >= 0)
);


-- ==========================================
-- INDEXES
-- ==========================================

CREATE INDEX idx_pharmacy_providers_city
    ON pharmacy_providers(city);

CREATE INDEX idx_pharmacy_products_provider
    ON pharmacy_products(pharmacy_id);

CREATE INDEX idx_pharmacy_products_name
    ON pharmacy_products(product_name);

CREATE INDEX idx_pharmacy_orders_user
    ON pharmacy_orders(user_id);

CREATE INDEX idx_pharmacy_orders_status
    ON pharmacy_orders(order_status);

CREATE INDEX idx_order_items_order
    ON order_items(order_id);
